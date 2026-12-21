"use client";

import {
  Area,
  AreaChart,
  CartesianGrid,
  Line,
  LineChart,
  XAxis,
  YAxis,
} from "recharts";
import {
  ChartConfig,
  ChartContainer,
  ChartLegend,
  ChartLegendContent,
  ChartTooltip,
  ChartTooltipContent,
} from "@/components/ui/chart";
import type { BotSuccessDayPoint } from "@/lib/analytics-types";
import { cn } from "@/lib/utils";

const stackConfig = {
  activeCount: {
    label: "Активні (наливали)",
    color: "#10b981",
  },
  inactiveCount: {
    label: "Неактивні (з карткою)",
    color: "#f59e0b",
  },
  unregisteredCount: {
    label: "Недореєстровані",
    color: "#ef4444",
  },
} satisfies ChartConfig;

const activeConfig = {
  activeCount: {
    label: "Активні (наливали)",
    color: "#10b981",
  },
} satisfies ChartConfig;

const countFmt = new Intl.NumberFormat("uk-UA");

function pct(part: number, whole: number) {
  if (!whole) return 0;
  return Math.round((part / whole) * 1000) / 10;
}

function deltaLabel(delta: number) {
  if (delta === 0) return "без змін за період";
  const sign = delta > 0 ? "+" : "";
  return `${sign}${countFmt.format(delta)} за період`;
}

function deltaClass(delta: number) {
  if (delta === 0) return "text-muted-foreground";
  return delta > 0
    ? "text-emerald-600 dark:text-emerald-400"
    : "text-amber-600 dark:text-amber-400";
}

interface BotInactive30DaysChartProps {
  data: BotSuccessDayPoint[];
  showDots?: boolean;
}

export const BotInactive30DaysChart: React.FC<BotInactive30DaysChartProps> = ({
  data,
  showDots = false,
}) => {
  const first = data[0];
  const last = data[data.length - 1];
  if (!first || !last) {
    return (
      <p className="px-2 text-sm text-muted-foreground">Немає даних за період</p>
    );
  }

  const registered = last.activeCount + last.inactiveCount;
  const activeShare = pct(last.activeCount, registered);
  const unregisteredShare = pct(last.unregisteredCount, last.totalCount);
  const activeMin = Math.min(...data.map((point) => point.activeCount));
  const activeMax = Math.max(...data.map((point) => point.activeCount));
  const activePad = Math.max(8, Math.round((activeMax - activeMin) * 0.35) || 8);
  const activeDomain: [number, number] = [
    Math.max(0, activeMin - activePad),
    activeMax + activePad,
  ];

  const cards = [
    {
      label: "Усього в боті",
      value: last.totalCount,
      delta: last.totalCount - first.totalCount,
      hint: "усі, хто вже є в базі",
    },
    {
      label: "Активні",
      value: last.activeCount,
      delta: last.activeCount - first.activeCount,
      hint: `${activeShare}% від карток · налив за 30 днів`,
    },
    {
      label: "Неактивні з карткою",
      value: last.inactiveCount,
      delta: last.inactiveCount - first.inactiveCount,
      hint: "картка є, наливу за 30 днів немає",
    },
    {
      label: "Недореєстровані",
      value: last.unregisteredCount,
      delta: last.unregisteredCount - first.unregisteredCount,
      hint: `${unregisteredShare}% бази без картки`,
    },
  ];

  return (
    <div className="space-y-5">
      <div className="grid gap-3 px-2 sm:grid-cols-2 xl:grid-cols-4">
        {cards.map((card) => (
          <div key={card.label} className="rounded-lg border bg-muted/30 p-3">
            <p className="text-xs text-muted-foreground">{card.label}</p>
            <p className="mt-1 text-2xl font-semibold">
              {countFmt.format(card.value)}
            </p>
            <p className={cn("mt-1 text-xs", deltaClass(card.delta))}>
              {deltaLabel(card.delta)}
            </p>
            <p className="mt-1 text-xs text-muted-foreground">{card.hint}</p>
          </div>
        ))}
      </div>

      <div className="space-y-2 px-2">
        <p className="text-sm font-medium">Склад бази на останній день</p>
        <div className="flex h-3 w-full overflow-hidden rounded-full bg-muted">
          <div
            className="h-full bg-emerald-500"
            style={{ width: `${pct(last.activeCount, last.totalCount)}%` }}
            title={`Активні ${last.activeCount}`}
          />
          <div
            className="h-full bg-amber-500"
            style={{ width: `${pct(last.inactiveCount, last.totalCount)}%` }}
            title={`Неактивні ${last.inactiveCount}`}
          />
          <div
            className="h-full bg-rose-500"
            style={{ width: `${pct(last.unregisteredCount, last.totalCount)}%` }}
            title={`Недореєстровані ${last.unregisteredCount}`}
          />
        </div>
        <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
          <span>Активні {pct(last.activeCount, last.totalCount)}%</span>
          <span>Неактивні {pct(last.inactiveCount, last.totalCount)}%</span>
          <span>
            Недореєстровані {pct(last.unregisteredCount, last.totalCount)}%
          </span>
        </div>
      </div>

      <div className="space-y-2">
        <p className="px-2 text-sm font-medium">
          Як змінювався склад бази
        </p>
        <ChartContainer
          config={stackConfig}
          className="min-h-[200px] h-[300px] w-full"
        >
          <AreaChart accessibilityLayer data={data}>
            <CartesianGrid vertical={false} strokeDasharray="3 3" opacity={0.3} />
            <XAxis
              dataKey="name"
              stroke="#888888"
              fontSize={12}
              tickLine={false}
              axisLine={false}
              interval="preserveStartEnd"
              minTickGap={24}
            />
            <YAxis
              stroke="#888888"
              fontSize={12}
              tickLine={false}
              axisLine={false}
              allowDecimals={false}
              tickFormatter={(value) => countFmt.format(value)}
            />
            <ChartTooltip
              cursor={{ stroke: "rgba(100, 116, 139, 0.35)" }}
              content={<ChartTooltipContent />}
            />
            <ChartLegend content={<ChartLegendContent />} />
            <Area
              type="monotone"
              dataKey="activeCount"
              stackId="base"
              stroke="var(--color-activeCount)"
              fill="var(--color-activeCount)"
              fillOpacity={0.85}
              name="Активні (наливали), шт"
            />
            <Area
              type="monotone"
              dataKey="inactiveCount"
              stackId="base"
              stroke="var(--color-inactiveCount)"
              fill="var(--color-inactiveCount)"
              fillOpacity={0.7}
              name="Неактивні (з карткою), шт"
            />
            <Area
              type="monotone"
              dataKey="unregisteredCount"
              stackId="base"
              stroke="var(--color-unregisteredCount)"
              fill="var(--color-unregisteredCount)"
              fillOpacity={0.65}
              name="Недореєстровані, шт"
            />
          </AreaChart>
        </ChartContainer>
      </div>

      <div className="space-y-2">
        <p className="px-2 text-sm font-medium">
          Активні окремо: своя шкала, щоб було видно рух
        </p>
        <ChartContainer
          config={activeConfig}
          className="min-h-[180px] h-[240px] w-full"
        >
          <LineChart accessibilityLayer data={data}>
            <CartesianGrid vertical={false} strokeDasharray="3 3" opacity={0.3} />
            <XAxis
              dataKey="name"
              stroke="#888888"
              fontSize={12}
              tickLine={false}
              axisLine={false}
              interval="preserveStartEnd"
              minTickGap={24}
            />
            <YAxis
              stroke="#10b981"
              fontSize={12}
              tickLine={false}
              axisLine={false}
              allowDecimals={false}
              domain={activeDomain}
              tickFormatter={(value) => countFmt.format(value)}
            />
            <ChartTooltip
              cursor={{ stroke: "rgba(16, 185, 129, 0.35)" }}
              content={<ChartTooltipContent />}
            />
            <Line
              type="monotone"
              dataKey="activeCount"
              stroke="var(--color-activeCount)"
              strokeWidth={2}
              dot={showDots}
              name="Активні (наливали), шт"
            />
          </LineChart>
        </ChartContainer>
      </div>
    </div>
  );
};
