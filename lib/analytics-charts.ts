import { parseISO, startOfDay } from "date-fns";

import { toDayKey } from "@/lib/analytics-day-key";
import {
  ANALYTICS_DATA_LAG_DAYS,
  ANALYTICS_MAX_CUSTOM_DAYS,
  addDaysToDayKey,
  clampDayKey,
  daySpan,
  DEFAULT_ANALYTICS_PRESET,
  eachDayKeys,
  formatAnalyticsDayLabel,
  formatAnalyticsRangeLabel,
  isAnalyticsPeriodPreset,
  isDayKey,
  type AnalyticsPeriodPreset,
  type AnalyticsRange,
} from "@/lib/analytics-period";
import type {
  AnalyticsChartsPayload,
  BotSuccessDayPoint,
  BotSuccessSummary,
  RevenuePoint,
  WaterDayPoint,
} from "@/lib/analytics-types";
import { kyivDayKey } from "@/lib/kyiv-date";
import prismadb from "@/lib/prismadb";

export type {
  AnalyticsChartsPayload,
  BotSuccessDayPoint,
  BotSuccessSummary,
  RevenuePoint,
  WaterDayPoint,
};

const BOT_SHARE_TARGET = 25;

function pct(part: number, whole: number): number {
  if (!whole || whole <= 0) return 0;
  return Math.round((part / whole) * 1000) / 10;
}

function lastOnOrBefore(days: string[], key: string): string | undefined {
  let lo = 0;
  let hi = days.length - 1;
  let found: string | undefined;
  while (lo <= hi) {
    const mid = (lo + hi) >> 1;
    if (days[mid] <= key) {
      found = days[mid];
      lo = mid + 1;
    } else {
      hi = mid - 1;
    }
  }
  return found;
}

export function analyticsLagEndKey(now = new Date()): string {
  return addDaysToDayKey(kyivDayKey(now), -ANALYTICS_DATA_LAG_DAYS);
}

async function earliestStatsDayKey(lagEnd: string): Promise<string> {
  const rows = await prismadb.daily_statistics.findMany({
    select: { date: true, createdAt: true },
  });

  let min = lagEnd;
  for (const row of rows) {
    const key = toDayKey(row.date, row.createdAt);
    if (key && key < min) min = key;
  }
  return min > lagEnd ? lagEnd : min;
}

function presetBounds(
  preset: Exclude<AnalyticsPeriodPreset, "custom" | "all">,
  lagEnd: string
): { from: string; to: string } {
  if (preset === "7d") return { from: addDaysToDayKey(lagEnd, -6), to: lagEnd };
  if (preset === "1m") return { from: addDaysToDayKey(lagEnd, -29), to: lagEnd };
  if (preset === "3m") return { from: addDaysToDayKey(lagEnd, -89), to: lagEnd };
  if (preset === "6m") return { from: addDaysToDayKey(lagEnd, -179), to: lagEnd };
  if (preset === "1y") return { from: addDaysToDayKey(lagEnd, -364), to: lagEnd };

  const yearStart = `${lagEnd.slice(0, 4)}-01-01`;
  return { from: yearStart > lagEnd ? lagEnd : yearStart, to: lagEnd };
}

export async function resolveAnalyticsRange(input: {
  preset?: string | null;
  from?: string | null;
  to?: string | null;
}): Promise<AnalyticsRange> {
  const lagEnd = analyticsLagEndKey();
  const preset = isAnalyticsPeriodPreset(input.preset)
    ? input.preset
    : DEFAULT_ANALYTICS_PRESET;

  if (preset === "all") {
    const from = await earliestStatsDayKey(lagEnd);
    return { preset, from, to: lagEnd };
  }

  if (preset === "custom") {
    const rawFrom = isDayKey(input.from) ? input.from : addDaysToDayKey(lagEnd, -29);
    const rawTo = isDayKey(input.to) ? input.to : lagEnd;
    let from = rawFrom <= rawTo ? rawFrom : rawTo;
    let to = rawFrom <= rawTo ? rawTo : rawFrom;
    to = clampDayKey(to, from, lagEnd);
    from = clampDayKey(from, addDaysToDayKey(to, -(ANALYTICS_MAX_CUSTOM_DAYS - 1)), to);
    if (from > to) from = to;
    return { preset, from, to };
  }

  const bounds = presetBounds(preset, lagEnd);
  return { preset, ...bounds };
}

export async function getAnalyticsCharts(input: {
  preset?: string | null;
  from?: string | null;
  to?: string | null;
}): Promise<AnalyticsChartsPayload> {
  const range = await resolveAnalyticsRange(input);
  const { from, to } = range;
  const span = daySpan(from, to);
  const dayKeys = eachDayKeys(from, to);
  const poursFrom = addDaysToDayKey(from, -29);
  const endExclusive = startOfDay(parseISO(addDaysToDayKey(to, 1)));
  const poursFromDate = startOfDay(parseISO(poursFrom));

  const [networkStats, botStats, menuUsers, allUsers, apiUsers, pourRows] =
    await Promise.all([
      prismadb.daily_statistics.findMany({
        select: {
          totalWater: true,
          cashRevenue: true,
          totalRevenue: true,
          date: true,
          createdAt: true,
        },
      }),
      prismadb.botAnalyticsDaylySnapshot.findMany({
        select: { totalWater: true, createdAt: true },
      }),
      prismadb.users.findMany({
        where: {
          updatedAt: {
            gte: startOfDay(parseISO(addDaysToDayKey(from, -1))),
            lt: startOfDay(parseISO(addDaysToDayKey(to, 2))),
          },
        },
        select: { id: true, createdAt: true, updatedAt: true },
      }),
      prismadb.users.findMany({
        select: { id: true, chat_id: true, createdAt: true },
      }),
      prismadb.apiusers.findMany({
        select: { chat_id: true, cardId: true },
      }),
      prismadb.$queryRaw<Array<{ cardId: number; days: string[] }>>`
        SELECT "cardId",
               array_agg(
                 DISTINCT to_char(("date")::date, 'YYYY-MM-DD')
                 ORDER BY to_char(("date")::date, 'YYYY-MM-DD')
               ) AS days
        FROM transactions
        WHERE "cardId" IS NOT NULL
          AND "cardId" > 0
          AND "date" >= ${poursFromDate}
          AND "date" < ${endExclusive}
          AND (
            COALESCE("waterFullfilled", 0) > 0
            OR COALESCE("waterRequested", 0) > 0
          )
        GROUP BY "cardId"
      `,
    ]);

  const networkByDay = new Map<
    string,
    { water: number; cashShare: number; revenue: number }
  >();
  for (const row of networkStats) {
    const key = toDayKey(row.date, row.createdAt);
    if (!key) continue;

    const cash = row.cashRevenue || 0;
    const total = row.totalRevenue || 0;
    networkByDay.set(key, {
      water: Math.round(row.totalWater || 0),
      cashShare: total > 0 ? Math.round((cash / total) * 1000) / 10 : 0,
      revenue: Math.round(total),
    });
  }

  const botWaterByDay = new Map<string, number>();
  for (const row of botStats) {
    const key = toDayKey(row.createdAt);
    if (!key) continue;
    botWaterByDay.set(
      key,
      (botWaterByDay.get(key) || 0) + Math.round(row.totalWater || 0)
    );
  }

  const botActiveByDay = new Map<string, Set<number>>();
  const menuActiveByDay = new Map<
    string,
    { total: number; returning: number }
  >();
  for (const user of menuUsers) {
    const key = toDayKey(user.updatedAt);
    if (!key || key < from || key > to) continue;

    if (!botActiveByDay.has(key)) botActiveByDay.set(key, new Set());
    botActiveByDay.get(key)!.add(user.id);

    const bucket = menuActiveByDay.get(key) || { total: 0, returning: 0 };
    bucket.total += 1;
    if (user.createdAt < startOfDay(user.updatedAt)) {
      bucket.returning += 1;
    }
    menuActiveByDay.set(key, bucket);
  }

  const userIdByChatId = new Map<string, number>();
  for (const u of allUsers) {
    userIdByChatId.set(u.chat_id.toString(), u.id);
  }

  const userIdByCardId = new Map<number, number>();
  for (const api of apiUsers) {
    const uid = userIdByChatId.get(api.chat_id.toString());
    if (uid == null || api.cardId == null || api.cardId <= 0) continue;
    userIdByCardId.set(api.cardId, uid);
  }

  const registeredUserIds: number[] = [];
  const unregisteredUserIds: number[] = [];
  const userCreatedKey = new Map<number, string>();
  const registeredSet = new Set<number>();

  for (const u of allUsers) {
    userCreatedKey.set(u.id, toDayKey(u.createdAt) || from);
  }

  for (const uid of userIdByCardId.values()) {
    registeredSet.add(uid);
  }

  for (const u of allUsers) {
    if (registeredSet.has(u.id)) registeredUserIds.push(u.id);
    else unregisteredUserIds.push(u.id);
  }

  const pourDaysByUser = new Map<number, string[]>();
  for (const row of pourRows) {
    if (row.cardId == null || row.cardId <= 0) continue;
    const uid = userIdByCardId.get(row.cardId);
    if (uid == null) continue;
    const days = (row.days || []).filter((day) => isDayKey(day));
    if (!days.length) continue;
    const prev = pourDaysByUser.get(uid);
    if (!prev) {
      pourDaysByUser.set(uid, days);
      continue;
    }
    pourDaysByUser.set(
      uid,
      [...prev, ...days].sort().filter((day, i, arr) => i === 0 || day !== arr[i - 1])
    );
  }

  const revenue: RevenuePoint[] = [];
  const water: WaterDayPoint[] = [];
  const botSuccess: BotSuccessDayPoint[] = [];

  for (const key of dayKeys) {
    const name = formatAnalyticsDayLabel(key, span);
    const network = networkByDay.get(key);
    const bot = botWaterByDay.get(key) || 0;
    const menuActive = menuActiveByDay.get(key);
    const windowStartKey = addDaysToDayKey(key, -29);

    let registeredTotal = 0;
    let activeRegistered = 0;
    for (const uid of registeredUserIds) {
      const created = userCreatedKey.get(uid)!;
      if (created > key) continue;
      registeredTotal += 1;
      const lastPour = lastOnOrBefore(pourDaysByUser.get(uid) || [], key);
      if (lastPour && lastPour >= windowStartKey) activeRegistered += 1;
    }

    let unregisteredTotal = 0;
    for (const uid of unregisteredUserIds) {
      const created = userCreatedKey.get(uid)!;
      if (created > key) continue;
      unregisteredTotal += 1;
    }

    revenue.push({
      date: key,
      name,
      total: network?.revenue || 0,
    });
    water.push({
      date: key,
      name,
      network: network?.water || 0,
      cashShare: network?.cashShare || 0,
      bot,
      botUsers: botActiveByDay.get(key)?.size || 0,
    });
    botSuccess.push({
      date: key,
      name,
      botShare: pct(bot, network?.water || 0),
      returningPct: menuActive
        ? pct(menuActive.returning, menuActive.total)
        : 0,
      totalCount: registeredTotal + unregisteredTotal,
      activeCount: activeRegistered,
      inactiveCount: registeredTotal - activeRegistered,
      unregisteredCount: unregisteredTotal,
    });
  }

  const summary = buildBotSuccessSummary({
    from,
    to,
    networkByDay,
    botWaterByDay,
  });

  return {
    range,
    rangeLabel: formatAnalyticsRangeLabel(from, to),
    revenue,
    water,
    botSuccess,
    botSuccessSummary: summary,
  };
}

function sumRange(
  from: string,
  to: string,
  networkByDay: Map<string, { water: number }>,
  botWaterByDay: Map<string, number>
) {
  let networkLiters = 0;
  let botLiters = 0;
  for (const key of eachDayKeys(from, to)) {
    networkLiters += networkByDay.get(key)?.water || 0;
    botLiters += botWaterByDay.get(key) || 0;
  }
  return { networkLiters, botLiters };
}

function buildBotSuccessSummary(input: {
  from: string;
  to: string;
  networkByDay: Map<string, { water: number }>;
  botWaterByDay: Map<string, number>;
}): BotSuccessSummary {
  const span = daySpan(input.from, input.to);
  const current = sumRange(
    input.from,
    input.to,
    input.networkByDay,
    input.botWaterByDay
  );
  const prevTo = addDaysToDayKey(input.from, -1);
  const prevFrom = addDaysToDayKey(prevTo, -(span - 1));
  const previous = sumRange(
    prevFrom,
    prevTo,
    input.networkByDay,
    input.botWaterByDay
  );
  const hasPrevious = previous.networkLiters > 0 || previous.botLiters > 0;
  const botShare = pct(current.botLiters, current.networkLiters);
  const prevBotShare = hasPrevious
    ? pct(previous.botLiters, previous.networkLiters)
    : null;

  return {
    botLiters: current.botLiters,
    networkLiters: current.networkLiters,
    botShare,
    avgDailyLiters: span > 0 ? Math.round(current.botLiters / span) : 0,
    targetShare: BOT_SHARE_TARGET,
    prevBotLiters: hasPrevious ? previous.botLiters : null,
    prevBotShare,
    litersDeltaPct:
      hasPrevious && previous.botLiters > 0
        ? Math.round(
            ((current.botLiters - previous.botLiters) / previous.botLiters) *
              1000
          ) / 10
        : null,
    shareDeltaPp:
      prevBotShare == null
        ? null
        : Math.round((botShare - prevBotShare) * 10) / 10,
  };
}
