export const PNL_ROYALTY_RATE = 0.05;
export const PNL_TECHDIR_BONUS_RATE = 0.07;

export const PNL_STATIC_DEFAULTS = {
  amortAuto: 17000,
  filterCost: 75000,
  vchasno: 15000,
  salaryCallcenter: 37400,
  salaryTechdir: 33512,
  salaryFinmanager: 15000,
  salaryOlena: 10000,
} as const;

/** З цього місяця З/П колцентру в постійних витратах не підставляється: її ведуть у касі Кміть. */
export const PNL_CALLCENTER_MOVED_FROM = "2026-10";

/** З цього місяця каса Теребенець більше не ведеться і в фінзвіті не показується. */
export const PNL_TEREBENETS_HIDDEN_FROM = "2026-11";

export function terebenetsVisible(periodKey: string): boolean {
  return periodKey < PNL_TEREBENETS_HIDDEN_FROM;
}

export function callcenterSalaryFallback(periodKey: string): number {
  return periodKey >= PNL_CALLCENTER_MOVED_FROM
    ? 0
    : PNL_STATIC_DEFAULTS.salaryCallcenter;
}

export const PNL_SHEET_KINDS = ["kmitBn", "pozdnyakovaBn"] as const;

export type PnlSheetKind = (typeof PNL_SHEET_KINDS)[number];

export const PNL_SHEET_LABELS: Record<PnlSheetKind, string> = {
  kmitBn: "Кміть БН",
  pozdnyakovaBn: "Позднякова БН",
};

export const PNL_SHEET_SIGN: Record<PnlSheetKind, "income" | "expense"> = {
  kmitBn: "income",
  pozdnyakovaBn: "income",
};

export function isPnlSheetKind(value: unknown): value is PnlSheetKind {
  return (
    typeof value === "string" &&
    (PNL_SHEET_KINDS as readonly string[]).includes(value)
  );
}

export function kyivPeriodKey(date = new Date()): string {
  return date.toLocaleDateString("en-CA", { timeZone: "Europe/Kyiv" }).slice(0, 7);
}

export function shiftPeriodKey(periodKey: string, months: number): string {
  const [y, m] = periodKey.split("-").map(Number);
  const d = new Date(Date.UTC(y, m - 1 + months, 1));
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`;
}

export function periodKeyLabel(periodKey: string): string {
  const [y, m] = periodKey.split("-").map(Number);
  const raw = new Date(y, m - 1, 1).toLocaleDateString("uk-UA", {
    month: "long",
    year: "numeric",
  });
  return raw.charAt(0).toUpperCase() + raw.slice(1);
}

export function listPnlMonths(now = new Date(), count = 24) {
  const current = kyivPeriodKey(now);
  return Array.from({ length: count }, (_, i) => {
    const value = shiftPeriodKey(current, -i);
    return { value, label: periodKeyLabel(value) };
  });
}
