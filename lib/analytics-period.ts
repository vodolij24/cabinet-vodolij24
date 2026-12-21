import { format, parseISO } from "date-fns";
import { uk } from "date-fns/locale";

export const ANALYTICS_DATA_LAG_DAYS = 2;
export const ANALYTICS_MAX_CUSTOM_DAYS = 366 * 5;

export const ANALYTICS_PERIOD_PRESETS = [
  { value: "7d", label: "7Д" },
  { value: "1m", label: "1М" },
  { value: "3m", label: "3М" },
  { value: "6m", label: "6М" },
  { value: "ytd", label: "YTD" },
  { value: "1y", label: "1Р" },
  { value: "all", label: "Усе" },
  { value: "custom", label: "Період" },
] as const;

export type AnalyticsPeriodPreset =
  (typeof ANALYTICS_PERIOD_PRESETS)[number]["value"];

export const DEFAULT_ANALYTICS_PRESET: AnalyticsPeriodPreset = "1m";

export type AnalyticsRange = {
  preset: AnalyticsPeriodPreset;
  from: string;
  to: string;
};

export function isAnalyticsPeriodPreset(
  value: unknown
): value is AnalyticsPeriodPreset {
  return (
    typeof value === "string" &&
    ANALYTICS_PERIOD_PRESETS.some((p) => p.value === value)
  );
}

export function isDayKey(value: unknown): value is string {
  return typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value);
}

export function addDaysToDayKey(dayKey: string, days: number): string {
  const [y, m, d] = dayKey.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + days));
  return [
    dt.getUTCFullYear(),
    String(dt.getUTCMonth() + 1).padStart(2, "0"),
    String(dt.getUTCDate()).padStart(2, "0"),
  ].join("-");
}

export function eachDayKeys(from: string, to: string): string[] {
  const days: string[] = [];
  let cursor = from;
  while (cursor <= to) {
    days.push(cursor);
    cursor = addDaysToDayKey(cursor, 1);
  }
  return days;
}

export function daySpan(from: string, to: string): number {
  const [fy, fm, fd] = from.split("-").map(Number);
  const [ty, tm, td] = to.split("-").map(Number);
  const fromUtc = Date.UTC(fy, fm - 1, fd);
  const toUtc = Date.UTC(ty, tm - 1, td);
  return Math.round((toUtc - fromUtc) / 86_400_000) + 1;
}

export function formatAnalyticsDayLabel(dayKey: string, span: number): string {
  const date = parseISO(dayKey);
  if (span > 90) return format(date, "d MMM yy", { locale: uk });
  return format(date, "d MMM", { locale: uk });
}

export function formatAnalyticsRangeLabel(from: string, to: string): string {
  const start = format(parseISO(from), "d MMM yyyy", { locale: uk });
  const end = format(parseISO(to), "d MMM yyyy", { locale: uk });
  return `${start} — ${end}`;
}

export function clampDayKey(value: string, min: string, max: string): string {
  if (value < min) return min;
  if (value > max) return max;
  return value;
}
