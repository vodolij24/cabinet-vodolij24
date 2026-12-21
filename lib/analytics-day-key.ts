import { format } from "date-fns";

/** Нормалізує рядок дати з БД до yyyy-MM-dd */
export function toDayKey(
  raw: string | Date | null | undefined,
  fallback?: Date
): string | null {
  if (raw instanceof Date && !Number.isNaN(raw.getTime())) {
    return format(raw, "yyyy-MM-dd");
  }

  const s = typeof raw === "string" ? raw.trim() : "";
  if (!s) {
    return fallback ? format(fallback, "yyyy-MM-dd") : null;
  }

  if (/^\d{4}-\d{2}-\d{2}/.test(s)) return s.slice(0, 10);

  const dmy = s.match(/^(\d{1,2})[./](\d{1,2})[./](\d{4})/);
  if (dmy) {
    return `${dmy[3]}-${dmy[2].padStart(2, "0")}-${dmy[1].padStart(2, "0")}`;
  }

  const parsed = new Date(s);
  if (!Number.isNaN(parsed.getTime())) return format(parsed, "yyyy-MM-dd");
  return fallback ? format(fallback, "yyyy-MM-dd") : null;
}
