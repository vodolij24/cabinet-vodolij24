import { kyivDayKey } from "@/lib/kyiv-date";

export type RentLeaseRow = {
  id: number;
  sourceNo: number | null;
  landlordName: string | null;
  contactName: string | null;
  phone: string | null;
  tenantName: string | null;
  address: string;
  legalName: string | null;
  edrpou: string | null;
  contractDate: string | null;
  iban: string | null;
  rentAmount: number | null;
  utilitiesAmount: number | null;
  machineId: number | null;
  machineLabel: string | null;
};

/** Скільки календарних місяців минуло з місяця договору включно з поточним. */
export function accrualMonths(contractDate: string | null, now = new Date()) {
  if (!contractDate) return null;
  const [year, month] = contractDate.split("-").map(Number);
  if (!year || !month) return null;
  const [nowYear, nowMonth] = kyivDayKey(now).split("-").map(Number);
  const months = (nowYear - year) * 12 + (nowMonth - month) + 1;
  return months > 0 ? months : 0;
}

export function accruedAmount(
  monthly: number | null,
  contractDate: string | null,
  now = new Date()
) {
  if (monthly == null) return null;
  const months = accrualMonths(contractDate, now);
  if (months == null) return null;
  return monthly * months;
}

export function formatMoney(value: number | null | undefined) {
  if (value == null) return "—";
  return `${value.toLocaleString("uk-UA")} грн`;
}

export function formatContractDate(value: string | null) {
  if (!value) return "—";
  const [year, month, day] = value.split("-");
  if (!year || !month || !day) return value;
  return `${day}.${month}.${year}`;
}
