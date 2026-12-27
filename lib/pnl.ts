import "server-only";

import prismadb from "@/lib/prismadb";
import { decimalToNumber } from "@/lib/collection-fields";
import { kyivCustomPeriodBounds } from "@/lib/kyiv-date";
import { getFinanceMonth, isPeriodKey } from "@/lib/finance-month";
import { listAccountedPaymentsForPnl } from "@/lib/payment-requests";
import type { PaymentCalendarPnlTotals } from "@/lib/payment-requests-shared";
import {
  PNL_ROYALTY_RATE,
  PNL_STATIC_DEFAULTS,
  callcenterSalaryFallback,
  kyivPeriodKey,
  listPnlMonths,
  periodKeyLabel,
  type PnlSheetKind,
} from "@/lib/pnl-constants";
import type {
  PnlBnCostValues,
  PnlChannelValues,
  PnlManualValues,
  PnlPage,
  PnlPozdnyakovaBnValues,
  PnlKozakBnValues,
  PnlSheetSlot,
  PnlStaticValues,
  PnlKmitKasaValues,
  PnlTerebenetsKasaValues,
} from "@/lib/pnl-types";

export type {
  PnlBnCostValues,
  PnlChannelValues,
  PnlKmitKasaValues,
  PnlKozakBnValues,
  PnlManualValues,
  PnlPage,
  PnlPozdnyakovaBnValues,
  PnlSheetSlot,
  PnlStaticValues,
  PnlTerebenetsKasaValues,
} from "@/lib/pnl-types";

type PnlRow = {
  period_key: string;
  other_income: unknown;
  kmit_cash: unknown;
  terebenets_cash: unknown;
  terebenets_cashless: unknown;
  kmit_cashless: unknown;
  pozdnyakova_cashless: unknown;
  kozak_cashless: unknown;
  channels_accepted_at: Date | null;
  kmit_bn_utilities: unknown;
  kmit_bn_rent: unknown;
  kmit_bn_taxes: unknown;
  kmit_bn_bank_fee: unknown;
  kmit_bn_other: unknown;
  kmit_bn_costs_accepted_at: Date | null;
  pozdnyakova_bn_utilities: unknown;
  pozdnyakova_bn_rent: unknown;
  pozdnyakova_bn_taxes: unknown;
  pozdnyakova_bn_bank_fee: unknown;
  pozdnyakova_bn_other: unknown;
  pozdnyakova_bn_parts: unknown;
  pozdnyakova_bn_current: unknown;
  pozdnyakova_bn_movement: unknown;
  pozdnyakova_bn_costs_accepted_at: Date | null;
  kozak_bn_utilities: unknown;
  kozak_bn_rent: unknown;
  kozak_bn_taxes: unknown;
  kozak_bn_credit: unknown;
  kozak_bn_repair: unknown;
  kozak_bn_contracts: unknown;
  kozak_bn_vchasno: unknown;
  kozak_bn_costs_accepted_at: Date | null;
  terebenets_kasa_utilities: unknown;
  terebenets_kasa_rent: unknown;
  terebenets_kasa_taxes: unknown;
  terebenets_kasa_bank_fee: unknown;
  terebenets_kasa_other: unknown;
  terebenets_kasa_marketing: unknown;
  terebenets_kasa_salary: unknown;
  terebenets_kasa_credit: unknown;
  terebenets_kasa_fuel: unknown;
  terebenets_kasa_movement: unknown;
  terebenets_kasa_printing: unknown;
  terebenets_kasa_current: unknown;
  terebenets_kasa_accepted_at: Date | null;
  kmit_kasa_collection: unknown;
  kmit_kasa_salary: unknown;
  kmit_kasa_utilities: unknown;
  kmit_kasa_rent: unknown;
  kmit_kasa_fuel: unknown;
  kmit_kasa_collection_services: unknown;
  kmit_kasa_current: unknown;
  kmit_kasa_movement: unknown;
  kmit_kasa_accepted_at: Date | null;
  rent_total: unknown;
  salary_volodymyr: unknown;
  salary_terebenets: unknown;
  salary_dudar: unknown;
  salary_olena_manual: unknown;
  salary_sklad: unknown;
  marketing: unknown;
  sim_cards: unknown;
  kmit_fuel: unknown;
  kmit_current: unknown;
  tech_director_bonus: unknown;
  tech_director_bonus_at: Date | null;
  ops_director_salary: unknown;
  ops_director_salary_at: Date | null;
  manual_accepted_at: Date | null;
  amort_auto: unknown;
  filter_cost: unknown;
  vchasno: unknown;
  salary_callcenter: unknown;
  salary_techdir: unknown;
  salary_finmanager: unknown;
  salary_olena: unknown;
  static_accepted_at: Date | null;
  kmit_bn_amount: unknown;
  kmit_bn_file_url: string | null;
  kmit_bn_file_name: string | null;
  kmit_bn_note: string | null;
  kmit_bn_accepted_at: Date | null;
  pozdnyakova_bn_amount: unknown;
  pozdnyakova_bn_file_url: string | null;
  pozdnyakova_bn_file_name: string | null;
  pozdnyakova_bn_note: string | null;
  pozdnyakova_bn_accepted_at: Date | null;
  utilities_amount: unknown;
  utilities_file_url: string | null;
  utilities_file_name: string | null;
  utilities_note: string | null;
  utilities_accepted_at: Date | null;
  taxes_amount: unknown;
  taxes_file_url: string | null;
  taxes_file_name: string | null;
  taxes_note: string | null;
  taxes_accepted_at: Date | null;
};

function round2(n: number) {
  return Math.round(n * 100) / 100;
}

function moneyOr(value: unknown, fallback = 0) {
  if (value == null) return fallback;
  return round2(decimalToNumber(value));
}

function moneyOrNull(value: unknown): number | null {
  if (value == null) return null;
  return round2(decimalToNumber(value));
}

function isoOrNull(d: Date | null) {
  return d ? d.toISOString() : null;
}

function kyivMonthBounds(periodKey: string) {
  const [y, m] = periodKey.split("-").map(Number);
  const last = new Date(Date.UTC(y, m, 0)).getUTCDate();
  const fromKey = `${periodKey}-01`;
  const toKey = `${periodKey}-${String(last).padStart(2, "0")}`;
  const bounds = kyivCustomPeriodBounds(fromKey, toKey);
  if (!bounds) throw new Error("Invalid period");
  return bounds;
}

let tableReady = false;

export async function ensurePnlTable() {
  if (tableReady) return;
  await prismadb.$executeRawUnsafe(`
    CREATE TABLE IF NOT EXISTS monthly_pnl (
      id SERIAL PRIMARY KEY,
      period_key VARCHAR(16) NOT NULL UNIQUE,
      other_income DOUBLE PRECISION NOT NULL DEFAULT 0,
      kmit_cash DOUBLE PRECISION NOT NULL DEFAULT 0,
      rent_total DOUBLE PRECISION NOT NULL DEFAULT 0,
      salary_volodymyr DOUBLE PRECISION NOT NULL DEFAULT 0,
      salary_terebenets DOUBLE PRECISION NOT NULL DEFAULT 0,
      salary_dudar DOUBLE PRECISION NOT NULL DEFAULT 0,
      salary_olena_manual DOUBLE PRECISION NOT NULL DEFAULT 0,
      salary_sklad DOUBLE PRECISION NOT NULL DEFAULT 0,
      marketing DOUBLE PRECISION NOT NULL DEFAULT 0,
      sim_cards DOUBLE PRECISION NOT NULL DEFAULT 0,
      manual_accepted_at TIMESTAMPTZ,
      amort_auto DOUBLE PRECISION,
      filter_cost DOUBLE PRECISION,
      vchasno DOUBLE PRECISION,
      salary_callcenter DOUBLE PRECISION,
      salary_techdir DOUBLE PRECISION,
      salary_finmanager DOUBLE PRECISION,
      salary_olena DOUBLE PRECISION,
      static_accepted_at TIMESTAMPTZ,
      kmit_bn_amount DOUBLE PRECISION,
      kmit_bn_file_url TEXT,
      kmit_bn_file_name TEXT,
      kmit_bn_note TEXT,
      kmit_bn_accepted_at TIMESTAMPTZ,
      pozdnyakova_bn_amount DOUBLE PRECISION,
      pozdnyakova_bn_file_url TEXT,
      pozdnyakova_bn_file_name TEXT,
      pozdnyakova_bn_note TEXT,
      pozdnyakova_bn_accepted_at TIMESTAMPTZ,
      utilities_amount DOUBLE PRECISION,
      utilities_file_url TEXT,
      utilities_file_name TEXT,
      utilities_note TEXT,
      utilities_accepted_at TIMESTAMPTZ,
      taxes_amount DOUBLE PRECISION,
      taxes_file_url TEXT,
      taxes_file_name TEXT,
      taxes_note TEXT,
      taxes_accepted_at TIMESTAMPTZ,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `);
  await prismadb.$executeRawUnsafe(`
    ALTER TABLE monthly_pnl
      ADD COLUMN IF NOT EXISTS terebenets_cash DOUBLE PRECISION NOT NULL DEFAULT 0,
      ADD COLUMN IF NOT EXISTS terebenets_cashless DOUBLE PRECISION NOT NULL DEFAULT 0,
      ADD COLUMN IF NOT EXISTS kmit_cashless DOUBLE PRECISION,
      ADD COLUMN IF NOT EXISTS pozdnyakova_cashless DOUBLE PRECISION,
      ADD COLUMN IF NOT EXISTS kozak_cashless DOUBLE PRECISION,
      ADD COLUMN IF NOT EXISTS channels_accepted_at TIMESTAMPTZ,
      ADD COLUMN IF NOT EXISTS kmit_bn_utilities DOUBLE PRECISION NOT NULL DEFAULT 0,
      ADD COLUMN IF NOT EXISTS kmit_bn_rent DOUBLE PRECISION NOT NULL DEFAULT 0,
      ADD COLUMN IF NOT EXISTS kmit_bn_taxes DOUBLE PRECISION NOT NULL DEFAULT 0,
      ADD COLUMN IF NOT EXISTS kmit_bn_bank_fee DOUBLE PRECISION NOT NULL DEFAULT 0,
      ADD COLUMN IF NOT EXISTS kmit_bn_other DOUBLE PRECISION NOT NULL DEFAULT 0,
      ADD COLUMN IF NOT EXISTS kmit_bn_costs_accepted_at TIMESTAMPTZ,
      ADD COLUMN IF NOT EXISTS pozdnyakova_bn_utilities DOUBLE PRECISION NOT NULL DEFAULT 0,
      ADD COLUMN IF NOT EXISTS pozdnyakova_bn_rent DOUBLE PRECISION NOT NULL DEFAULT 0,
      ADD COLUMN IF NOT EXISTS pozdnyakova_bn_taxes DOUBLE PRECISION NOT NULL DEFAULT 0,
      ADD COLUMN IF NOT EXISTS pozdnyakova_bn_bank_fee DOUBLE PRECISION NOT NULL DEFAULT 0,
      ADD COLUMN IF NOT EXISTS pozdnyakova_bn_other DOUBLE PRECISION NOT NULL DEFAULT 0,
      ADD COLUMN IF NOT EXISTS pozdnyakova_bn_parts DOUBLE PRECISION NOT NULL DEFAULT 0,
      ADD COLUMN IF NOT EXISTS pozdnyakova_bn_current DOUBLE PRECISION NOT NULL DEFAULT 0,
      ADD COLUMN IF NOT EXISTS pozdnyakova_bn_movement DOUBLE PRECISION NOT NULL DEFAULT 0,
      ADD COLUMN IF NOT EXISTS pozdnyakova_bn_costs_accepted_at TIMESTAMPTZ,
      ADD COLUMN IF NOT EXISTS kozak_bn_utilities DOUBLE PRECISION NOT NULL DEFAULT 0,
      ADD COLUMN IF NOT EXISTS kozak_bn_rent DOUBLE PRECISION NOT NULL DEFAULT 0,
      ADD COLUMN IF NOT EXISTS kozak_bn_taxes DOUBLE PRECISION NOT NULL DEFAULT 0,
      ADD COLUMN IF NOT EXISTS kozak_bn_credit DOUBLE PRECISION NOT NULL DEFAULT 0,
      ADD COLUMN IF NOT EXISTS kozak_bn_repair DOUBLE PRECISION NOT NULL DEFAULT 0,
      ADD COLUMN IF NOT EXISTS kozak_bn_contracts DOUBLE PRECISION NOT NULL DEFAULT 0,
      ADD COLUMN IF NOT EXISTS kozak_bn_vchasno DOUBLE PRECISION NOT NULL DEFAULT 0,
      ADD COLUMN IF NOT EXISTS kozak_bn_costs_accepted_at TIMESTAMPTZ,
      ADD COLUMN IF NOT EXISTS terebenets_kasa_utilities DOUBLE PRECISION NOT NULL DEFAULT 0,
      ADD COLUMN IF NOT EXISTS terebenets_kasa_rent DOUBLE PRECISION NOT NULL DEFAULT 0,
      ADD COLUMN IF NOT EXISTS terebenets_kasa_taxes DOUBLE PRECISION NOT NULL DEFAULT 0,
      ADD COLUMN IF NOT EXISTS terebenets_kasa_bank_fee DOUBLE PRECISION NOT NULL DEFAULT 0,
      ADD COLUMN IF NOT EXISTS terebenets_kasa_other DOUBLE PRECISION NOT NULL DEFAULT 0,
      ADD COLUMN IF NOT EXISTS terebenets_kasa_marketing DOUBLE PRECISION NOT NULL DEFAULT 0,
      ADD COLUMN IF NOT EXISTS terebenets_kasa_salary DOUBLE PRECISION NOT NULL DEFAULT 0,
      ADD COLUMN IF NOT EXISTS terebenets_kasa_credit DOUBLE PRECISION NOT NULL DEFAULT 0,
      ADD COLUMN IF NOT EXISTS terebenets_kasa_fuel DOUBLE PRECISION NOT NULL DEFAULT 0,
      ADD COLUMN IF NOT EXISTS terebenets_kasa_movement DOUBLE PRECISION NOT NULL DEFAULT 0,
      ADD COLUMN IF NOT EXISTS terebenets_kasa_printing DOUBLE PRECISION NOT NULL DEFAULT 0,
      ADD COLUMN IF NOT EXISTS terebenets_kasa_current DOUBLE PRECISION NOT NULL DEFAULT 0,
      ADD COLUMN IF NOT EXISTS terebenets_kasa_accepted_at TIMESTAMPTZ,
      ADD COLUMN IF NOT EXISTS kmit_fuel DOUBLE PRECISION NOT NULL DEFAULT 0,
      ADD COLUMN IF NOT EXISTS kmit_current DOUBLE PRECISION NOT NULL DEFAULT 0,
      ADD COLUMN IF NOT EXISTS tech_director_bonus DOUBLE PRECISION NOT NULL DEFAULT 0,
      ADD COLUMN IF NOT EXISTS tech_director_bonus_at TIMESTAMPTZ,
      ADD COLUMN IF NOT EXISTS ops_director_salary DOUBLE PRECISION NOT NULL DEFAULT 0,
      ADD COLUMN IF NOT EXISTS ops_director_salary_at TIMESTAMPTZ,
      ADD COLUMN IF NOT EXISTS kmit_kasa_collection DOUBLE PRECISION NOT NULL DEFAULT 0,
      ADD COLUMN IF NOT EXISTS kmit_kasa_salary DOUBLE PRECISION NOT NULL DEFAULT 0,
      ADD COLUMN IF NOT EXISTS kmit_kasa_utilities DOUBLE PRECISION NOT NULL DEFAULT 0,
      ADD COLUMN IF NOT EXISTS kmit_kasa_rent DOUBLE PRECISION NOT NULL DEFAULT 0,
      ADD COLUMN IF NOT EXISTS kmit_kasa_fuel DOUBLE PRECISION NOT NULL DEFAULT 0,
      ADD COLUMN IF NOT EXISTS kmit_kasa_collection_services DOUBLE PRECISION NOT NULL DEFAULT 0,
      ADD COLUMN IF NOT EXISTS kmit_kasa_current DOUBLE PRECISION NOT NULL DEFAULT 0,
      ADD COLUMN IF NOT EXISTS kmit_kasa_movement DOUBLE PRECISION NOT NULL DEFAULT 0,
      ADD COLUMN IF NOT EXISTS kmit_kasa_accepted_at TIMESTAMPTZ,
      ADD COLUMN IF NOT EXISTS salary_dudar DOUBLE PRECISION NOT NULL DEFAULT 0,
      ADD COLUMN IF NOT EXISTS salary_olena_manual DOUBLE PRECISION NOT NULL DEFAULT 0,
      ADD COLUMN IF NOT EXISTS salary_sklad DOUBLE PRECISION NOT NULL DEFAULT 0
  `);
  tableReady = true;
}

async function loadRow(periodKey: string): Promise<PnlRow | null> {
  await ensurePnlTable();
  const rows = await prismadb.$queryRaw<PnlRow[]>`
    SELECT * FROM monthly_pnl WHERE period_key = ${periodKey} LIMIT 1
  `;
  return rows[0] ?? null;
}

export async function ensurePnlRow(periodKey: string): Promise<PnlRow> {
  const existing = await loadRow(periodKey);
  if (existing) return existing;
  await prismadb.$executeRaw`
    INSERT INTO monthly_pnl (period_key) VALUES (${periodKey})
    ON CONFLICT (period_key) DO NOTHING
  `;
  const created = await loadRow(periodKey);
  if (!created) throw new Error("Не вдалося створити фінзвіт");
  return created;
}

function sheetSlot(
  amount: unknown,
  fileUrl: string | null,
  fileName: string | null,
  note: string | null,
  acceptedAt: Date | null
): PnlSheetSlot {
  return {
    amount: moneyOrNull(amount),
    fileUrl,
    fileName,
    note,
    accepted: acceptedAt != null,
    acceptedAt: isoOrNull(acceptedAt),
  };
}

export function emptySheetSlot(): PnlSheetSlot {
  return {
    amount: null,
    fileUrl: null,
    fileName: null,
    note: null,
    accepted: false,
    acceptedAt: null,
  };
}

async function getComputed(periodKey: string) {
  const bounds = kyivMonthBounds(periodKey);
  const [tx, finance] = await Promise.all([
    prismadb.transactions.aggregate({
      where: { date: { gte: bounds.from, lte: bounds.to } },
      _sum: {
        cashPaymant: true,
        cardPaymant: true,
        onlinePaymant: true,
      },
    }),
    getFinanceMonth(periodKey),
  ]);

  const cashRevenue = round2(tx._sum.cashPaymant || 0);
  const cashlessRevenue = round2(
    (tx._sum.cardPaymant || 0) + (tx._sum.onlinePaymant || 0)
  );
  const totalRevenue = round2(cashRevenue + cashlessRevenue);
  const fuel = finance.totals.fuelAmount;
  const otherExpenses = finance.totals.otherAmount;
  const amortization = finance.totals.amortizationAmount;
  const royalty = round2(totalRevenue * PNL_ROYALTY_RATE);

  const techAmountRows = (
    pick: (row: (typeof finance.rows)[number]) => number
  ) =>
    finance.rows
      .map((r) => ({
        workerId: r.workerId,
        name: r.name,
        amount: round2(pick(r)),
      }))
      .filter((r) => r.amount !== 0)
      .sort((a, b) => a.name.localeCompare(b.name, "uk"));

  const techFuel = techAmountRows((r) => r.fuelAmount);
  const techOther = techAmountRows((r) => r.otherAmount);

  const techSalaries = finance.rows
    .map((r) => ({
      workerId: r.workerId,
      name: r.name,
      amount: round2(
        r.baseSalary + r.performanceBonus + r.manualBonuses - r.deductions
      ),
    }))
    .filter((r) => r.amount !== 0)
    .sort((a, b) => a.name.localeCompare(b.name, "uk"));

  const techSalariesTotal = round2(
    techSalaries.reduce((s, r) => s + r.amount, 0)
  );

  const techAmortization = techAmountRows((r) => r.amortizationAmount);

  const techAmortizationTotal = round2(
    techAmortization.reduce((s, r) => s + r.amount, 0)
  );

  return {
    cashRevenue,
    cashlessRevenue,
    totalRevenue,
    fuel,
    techFuel,
    otherExpenses,
    techOther,
    amortization,
    techAmortization,
    techAmortizationTotal,
    royalty,
    techSalaries,
    techSalariesTotal,
  };
}

function bnCostsFromRow(
  utilities: unknown,
  rent: unknown,
  taxes: unknown,
  bankFee: unknown,
  other: unknown,
  acceptedAt: Date | null | undefined
) {
  return {
    utilities: moneyOr(utilities),
    rent: moneyOr(rent),
    taxes: moneyOr(taxes),
    bankFee: moneyOr(bankFee),
    other: moneyOr(other),
    accepted: acceptedAt != null,
    acceptedAt: isoOrNull(acceptedAt ?? null),
  };
}

function bnCostsTotal(c: {
  utilities: number;
  rent: number;
  taxes: number;
  bankFee: number;
  other: number;
}) {
  return round2(c.utilities + c.rent + c.taxes + c.bankFee + c.other);
}

function pozdnyakovaBnFromRow(row: PnlRow | null) {
  return {
    ...bnCostsFromRow(
      row?.pozdnyakova_bn_utilities,
      row?.pozdnyakova_bn_rent,
      row?.pozdnyakova_bn_taxes,
      row?.pozdnyakova_bn_bank_fee,
      row?.pozdnyakova_bn_other,
      row?.pozdnyakova_bn_costs_accepted_at
    ),
    parts: moneyOr(row?.pozdnyakova_bn_parts),
    currentExpenses: moneyOr(row?.pozdnyakova_bn_current),
    cashMovement: moneyOr(row?.pozdnyakova_bn_movement),
  };
}

function pozdnyakovaBnTotal(c: {
  utilities: number;
  rent: number;
  taxes: number;
  bankFee: number;
  other: number;
  parts: number;
  currentExpenses: number;
}) {
  return round2(bnCostsTotal(c) + c.parts + c.currentExpenses);
}

function kozakBnFromRow(row: PnlRow | null) {
  return {
    utilities: moneyOr(row?.kozak_bn_utilities),
    rent: moneyOr(row?.kozak_bn_rent),
    taxes: moneyOr(row?.kozak_bn_taxes),
    credit: moneyOr(row?.kozak_bn_credit),
    repair: moneyOr(row?.kozak_bn_repair),
    contracts: moneyOr(row?.kozak_bn_contracts),
    vchasno: moneyOr(row?.kozak_bn_vchasno),
    accepted: row?.kozak_bn_costs_accepted_at != null,
    acceptedAt: isoOrNull(row?.kozak_bn_costs_accepted_at ?? null),
  };
}

function kozakBnTotal(c: {
  utilities: number;
  rent: number;
  taxes: number;
  credit: number;
  repair: number;
  contracts: number;
  vchasno: number;
}) {
  return round2(
    c.utilities + c.rent + c.taxes + c.credit + c.repair + c.contracts + c.vchasno
  );
}

function terebenetsKasaFromRow(row: PnlRow | null) {
  return {
    utilities: moneyOr(row?.terebenets_kasa_utilities),
    rent: moneyOr(row?.terebenets_kasa_rent),
    taxes: moneyOr(row?.terebenets_kasa_taxes),
    bankFee: moneyOr(row?.terebenets_kasa_bank_fee),
    other: moneyOr(row?.terebenets_kasa_other),
    marketing: moneyOr(row?.terebenets_kasa_marketing),
    salary: moneyOr(row?.terebenets_kasa_salary),
    credit: moneyOr(row?.terebenets_kasa_credit),
    fuel: moneyOr(row?.terebenets_kasa_fuel),
    cashMovement: moneyOr(row?.terebenets_kasa_movement),
    printing: moneyOr(row?.terebenets_kasa_printing),
    currentExpenses: moneyOr(row?.terebenets_kasa_current),
    accepted: row?.terebenets_kasa_accepted_at != null,
    acceptedAt: isoOrNull(row?.terebenets_kasa_accepted_at ?? null),
  };
}

function terebenetsKasaTotal(c: ReturnType<typeof terebenetsKasaFromRow>) {
  return round2(
    bnCostsTotal(c) +
      c.marketing +
      c.salary +
      c.credit +
      c.fuel +
      c.printing +
      c.currentExpenses
  );
}

function kmitKasaFromRow(row: PnlRow | null) {
  return {
    collection: moneyOr(row?.kmit_kasa_collection),
    salary: moneyOr(row?.kmit_kasa_salary),
    utilities: moneyOr(row?.kmit_kasa_utilities),
    rent: moneyOr(row?.kmit_kasa_rent),
    fuel: moneyOr(row?.kmit_kasa_fuel),
    collectionServices: moneyOr(row?.kmit_kasa_collection_services),
    currentExpenses: moneyOr(row?.kmit_kasa_current),
    cashMovement: moneyOr(row?.kmit_kasa_movement),
    accepted: row?.kmit_kasa_accepted_at != null,
    acceptedAt: isoOrNull(row?.kmit_kasa_accepted_at ?? null),
  };
}

function kmitKasaTotal(c: ReturnType<typeof kmitKasaFromRow>) {
  return round2(
    c.collection +
      c.salary +
      c.utilities +
      c.rent +
      c.fuel +
      c.collectionServices +
      c.currentExpenses
  );
}

function mapPage(
  periodKey: string,
  row: PnlRow | null,
  computed: Awaited<ReturnType<typeof getComputed>>,
  paymentCalendar: PaymentCalendarPnlTotals
): PnlPage {
  const d = PNL_STATIC_DEFAULTS;
  const manual = {
    otherIncome: moneyOr(row?.other_income),
    rentTotal: moneyOr(row?.rent_total),
    salaryVolodymyr: moneyOr(row?.salary_volodymyr),
    salaryTerebenets: moneyOr(row?.salary_terebenets),
    salaryDudar: moneyOr(row?.salary_dudar),
    salaryOlenaManual: moneyOr(row?.salary_olena_manual),
    salarySklad: moneyOr(row?.salary_sklad),
    marketing: moneyOr(row?.marketing),
    simCards: moneyOr(row?.sim_cards),
    fuelKmit: moneyOr(row?.kmit_fuel),
    currentKmit: moneyOr(row?.kmit_current),
    accepted: row?.manual_accepted_at != null,
    acceptedAt: isoOrNull(row?.manual_accepted_at ?? null),
  };
  const staticCosts = {
    amortAuto: moneyOr(row?.amort_auto, d.amortAuto),
    filterCost: moneyOr(row?.filter_cost, d.filterCost),
    vchasno: moneyOr(row?.vchasno, d.vchasno),
    salaryCallcenter: moneyOr(
      row?.salary_callcenter,
      callcenterSalaryFallback(periodKey)
    ),
    salaryTechdir: moneyOr(row?.salary_techdir, d.salaryTechdir),
    salaryFinmanager: moneyOr(row?.salary_finmanager, d.salaryFinmanager),
    salaryOlena: moneyOr(row?.salary_olena, d.salaryOlena),
    salaryVolodymyr: moneyOr(row?.salary_volodymyr),
    marketing: moneyOr(row?.marketing),
    accepted: row?.static_accepted_at != null,
    acceptedAt: isoOrNull(row?.static_accepted_at ?? null),
  };
  const sheets: Record<PnlSheetKind, PnlSheetSlot> = {
    kmitBn: sheetSlot(
      row?.kmit_bn_amount,
      row?.kmit_bn_file_url ?? null,
      row?.kmit_bn_file_name ?? null,
      row?.kmit_bn_note ?? null,
      row?.kmit_bn_accepted_at ?? null
    ),
    pozdnyakovaBn: sheetSlot(
      row?.pozdnyakova_bn_amount,
      row?.pozdnyakova_bn_file_url ?? null,
      row?.pozdnyakova_bn_file_name ?? null,
      row?.pozdnyakova_bn_note ?? null,
      row?.pozdnyakova_bn_accepted_at ?? null
    ),
  };

  const channels = {
    terebenetsCash: moneyOr(row?.terebenets_cash),
    terebenetsCashless: moneyOr(row?.terebenets_cashless),
    kmitCash: moneyOr(row?.kmit_cash),
    kmitCashless: moneyOr(row?.kmit_cashless),
    pozdnyakovaCashless: moneyOr(row?.pozdnyakova_cashless),
    kozakCashless: moneyOr(row?.kozak_cashless),
    accepted: row?.channels_accepted_at != null,
    acceptedAt: isoOrNull(row?.channels_accepted_at ?? null),
  };
  const kmitBnCosts = bnCostsFromRow(
    row?.kmit_bn_utilities,
    row?.kmit_bn_rent,
    row?.kmit_bn_taxes,
    row?.kmit_bn_bank_fee,
    row?.kmit_bn_other,
    row?.kmit_bn_costs_accepted_at
  );
  const pozdnyakovaBnCosts = pozdnyakovaBnFromRow(row);
  const kozakBnCosts = kozakBnFromRow(row);
  const terebenetsKasaCosts = terebenetsKasaFromRow(row);
  const kmitKasaCosts = kmitKasaFromRow(row);
  const techDirectorBonus = {
    amount: moneyOr(row?.tech_director_bonus),
    updatedAt: isoOrNull(row?.tech_director_bonus_at ?? null),
  };
  const opsDirectorSalary = {
    amount: moneyOr(row?.ops_director_salary),
    updatedAt: isoOrNull(row?.ops_director_salary_at ?? null),
  };
  const rentTotal = manual.rentTotal + paymentCalendar.rent;
  const otherExpensesWithCalendar =
    computed.otherExpenses + paymentCalendar.other;

  const income = round2(computed.totalRevenue + manual.otherIncome);
  const expenses = round2(
    computed.fuel +
      otherExpensesWithCalendar +
      computed.amortization +
      computed.royalty +
      computed.techSalariesTotal +
      rentTotal +
      manual.salaryVolodymyr +
      manual.salaryTerebenets +
      manual.salaryDudar +
      manual.salaryOlenaManual +
      manual.salarySklad +
      manual.marketing +
      manual.simCards +
      manual.fuelKmit +
      manual.currentKmit +
      staticCosts.amortAuto +
      staticCosts.filterCost +
      staticCosts.vchasno +
      staticCosts.salaryCallcenter +
      staticCosts.salaryTechdir +
      staticCosts.salaryFinmanager +
      staticCosts.salaryOlena +
      bnCostsTotal(kmitBnCosts) +
      pozdnyakovaBnTotal(pozdnyakovaBnCosts) +
      kozakBnTotal(kozakBnCosts) +
      terebenetsKasaTotal(terebenetsKasaCosts) +
      kmitKasaTotal(kmitKasaCosts) +
      techDirectorBonus.amount +
      opsDirectorSalary.amount
  );

  return {
    periodKey,
    periodLabel: periodKeyLabel(periodKey),
    months: listPnlMonths(),
    computed: {
      ...computed,
      otherExpenses: otherExpensesWithCalendar,
      paymentCalendar,
    },
    channels,
    kmitBnCosts,
    pozdnyakovaBnCosts,
    kozakBnCosts,
    terebenetsKasaCosts,
    kmitKasaCosts,
    techDirectorBonus,
    opsDirectorSalary,
    manual,
    staticCosts,
    sheets,
    totals: {
      income,
      expenses,
      operatingProfit: round2(income - expenses),
    },
  };
}

export async function getPnlPage(periodKey = kyivPeriodKey()): Promise<PnlPage> {
  if (!isPeriodKey(periodKey)) {
    throw new Error("Некоректний місяць");
  }
  const [row, computed, paymentCalendar] = await Promise.all([
    loadRow(periodKey),
    getComputed(periodKey),
    listAccountedPaymentsForPnl(periodKey),
  ]);
  return mapPage(periodKey, row, computed, paymentCalendar);
}

export async function savePnlManual(
  periodKey: string,
  values: PnlManualValues,
  action: "save" | "accept" | "edit"
) {
  await ensurePnlRow(periodKey);
  const acceptedSql =
    action === "accept"
      ? prismadb.$executeRaw`
          UPDATE monthly_pnl SET
            other_income = ${values.otherIncome},
            rent_total = ${values.rentTotal},
            salary_terebenets = ${values.salaryTerebenets},
            salary_dudar = ${values.salaryDudar},
            salary_olena_manual = ${values.salaryOlenaManual},
            salary_sklad = ${values.salarySklad},
            sim_cards = ${values.simCards},
            kmit_fuel = ${values.fuelKmit},
            kmit_current = ${values.currentKmit},
            manual_accepted_at = NOW(),
            updated_at = NOW()
          WHERE period_key = ${periodKey}`
      : action === "edit"
        ? prismadb.$executeRaw`
            UPDATE monthly_pnl SET
              other_income = ${values.otherIncome},
              rent_total = ${values.rentTotal},
              salary_terebenets = ${values.salaryTerebenets},
              salary_dudar = ${values.salaryDudar},
              salary_olena_manual = ${values.salaryOlenaManual},
              salary_sklad = ${values.salarySklad},
              sim_cards = ${values.simCards},
              kmit_fuel = ${values.fuelKmit},
              kmit_current = ${values.currentKmit},
              manual_accepted_at = NULL,
              updated_at = NOW()
            WHERE period_key = ${periodKey}`
        : prismadb.$executeRaw`
            UPDATE monthly_pnl SET
              other_income = ${values.otherIncome},
              rent_total = ${values.rentTotal},
              salary_terebenets = ${values.salaryTerebenets},
              salary_dudar = ${values.salaryDudar},
              salary_olena_manual = ${values.salaryOlenaManual},
              salary_sklad = ${values.salarySklad},
              sim_cards = ${values.simCards},
              kmit_fuel = ${values.fuelKmit},
              kmit_current = ${values.currentKmit},
              updated_at = NOW()
            WHERE period_key = ${periodKey}`;
  await acceptedSql;
  return getPnlPage(periodKey);
}

export async function savePnlTechDirectorBonus(
  periodKey: string,
  amount: number,
  opsDirectorSalary: number
) {
  await ensurePnlRow(periodKey);
  await prismadb.$executeRaw`
    UPDATE monthly_pnl SET
      tech_director_bonus = ${amount},
      tech_director_bonus_at = NOW(),
      ops_director_salary = ${opsDirectorSalary},
      ops_director_salary_at = NOW(),
      updated_at = NOW()
    WHERE period_key = ${periodKey}`;
  return getPnlPage(periodKey);
}

export async function savePnlChannels(
  periodKey: string,
  values: PnlChannelValues,
  action: "save" | "accept" | "edit"
) {
  await ensurePnlRow(periodKey);
  const acceptedSql =
    action === "accept"
      ? prismadb.$executeRaw`
          UPDATE monthly_pnl SET
            terebenets_cash = ${values.terebenetsCash},
            terebenets_cashless = ${values.terebenetsCashless},
            kmit_cashless = ${values.kmitCashless},
            kmit_cash = ${values.kmitCash},
            pozdnyakova_cashless = ${values.pozdnyakovaCashless},
            kozak_cashless = ${values.kozakCashless},
            channels_accepted_at = NOW(),
            updated_at = NOW()
          WHERE period_key = ${periodKey}`
      : action === "edit"
        ? prismadb.$executeRaw`
            UPDATE monthly_pnl SET
              terebenets_cash = ${values.terebenetsCash},
              terebenets_cashless = ${values.terebenetsCashless},
              kmit_cashless = ${values.kmitCashless},
              kmit_cash = ${values.kmitCash},
              pozdnyakova_cashless = ${values.pozdnyakovaCashless},
              kozak_cashless = ${values.kozakCashless},
              channels_accepted_at = NULL,
              updated_at = NOW()
            WHERE period_key = ${periodKey}`
        : prismadb.$executeRaw`
            UPDATE monthly_pnl SET
              terebenets_cash = ${values.terebenetsCash},
              terebenets_cashless = ${values.terebenetsCashless},
              kmit_cashless = ${values.kmitCashless},
              kmit_cash = ${values.kmitCash},
              pozdnyakova_cashless = ${values.pozdnyakovaCashless},
              kozak_cashless = ${values.kozakCashless},
              updated_at = NOW()
            WHERE period_key = ${periodKey}`;
  await acceptedSql;
  return getPnlPage(periodKey);
}

export async function savePnlBnCosts(
  periodKey: string,
  who: "kmit" | "pozdnyakova",
  values: PnlBnCostValues | PnlPozdnyakovaBnValues,
  action: "save" | "accept" | "edit"
) {
  await ensurePnlRow(periodKey);
  if (who === "kmit") {
    const acceptedSql =
      action === "accept"
        ? prismadb.$executeRaw`
            UPDATE monthly_pnl SET
              kmit_bn_utilities = ${values.utilities},
              kmit_bn_rent = ${values.rent},
              kmit_bn_taxes = ${values.taxes},
              kmit_bn_bank_fee = ${values.bankFee},
              kmit_bn_other = ${values.other},
              kmit_bn_costs_accepted_at = NOW(),
              updated_at = NOW()
            WHERE period_key = ${periodKey}`
        : action === "edit"
          ? prismadb.$executeRaw`
              UPDATE monthly_pnl SET
                kmit_bn_utilities = ${values.utilities},
                kmit_bn_rent = ${values.rent},
                kmit_bn_taxes = ${values.taxes},
                kmit_bn_bank_fee = ${values.bankFee},
                kmit_bn_other = ${values.other},
                kmit_bn_costs_accepted_at = NULL,
                updated_at = NOW()
              WHERE period_key = ${periodKey}`
          : prismadb.$executeRaw`
              UPDATE monthly_pnl SET
                kmit_bn_utilities = ${values.utilities},
                kmit_bn_rent = ${values.rent},
                kmit_bn_taxes = ${values.taxes},
                kmit_bn_bank_fee = ${values.bankFee},
                kmit_bn_other = ${values.other},
                updated_at = NOW()
              WHERE period_key = ${periodKey}`;
    await acceptedSql;
  } else {
    const pozd = values as PnlPozdnyakovaBnValues;
    const acceptedSql =
      action === "accept"
        ? prismadb.$executeRaw`
            UPDATE monthly_pnl SET
              pozdnyakova_bn_utilities = ${pozd.utilities},
              pozdnyakova_bn_rent = ${pozd.rent},
              pozdnyakova_bn_taxes = ${pozd.taxes},
              pozdnyakova_bn_bank_fee = ${pozd.bankFee},
              pozdnyakova_bn_other = ${pozd.other},
              pozdnyakova_bn_parts = ${pozd.parts},
              pozdnyakova_bn_current = ${pozd.currentExpenses},
              pozdnyakova_bn_movement = ${pozd.cashMovement},
              pozdnyakova_bn_costs_accepted_at = NOW(),
              updated_at = NOW()
            WHERE period_key = ${periodKey}`
        : action === "edit"
          ? prismadb.$executeRaw`
              UPDATE monthly_pnl SET
                pozdnyakova_bn_utilities = ${pozd.utilities},
                pozdnyakova_bn_rent = ${pozd.rent},
                pozdnyakova_bn_taxes = ${pozd.taxes},
                pozdnyakova_bn_bank_fee = ${pozd.bankFee},
                pozdnyakova_bn_other = ${pozd.other},
                pozdnyakova_bn_parts = ${pozd.parts},
                pozdnyakova_bn_current = ${pozd.currentExpenses},
                pozdnyakova_bn_movement = ${pozd.cashMovement},
                pozdnyakova_bn_costs_accepted_at = NULL,
                updated_at = NOW()
              WHERE period_key = ${periodKey}`
          : prismadb.$executeRaw`
              UPDATE monthly_pnl SET
                pozdnyakova_bn_utilities = ${pozd.utilities},
                pozdnyakova_bn_rent = ${pozd.rent},
                pozdnyakova_bn_taxes = ${pozd.taxes},
                pozdnyakova_bn_bank_fee = ${pozd.bankFee},
                pozdnyakova_bn_other = ${pozd.other},
                pozdnyakova_bn_parts = ${pozd.parts},
                pozdnyakova_bn_current = ${pozd.currentExpenses},
                pozdnyakova_bn_movement = ${pozd.cashMovement},
                updated_at = NOW()
              WHERE period_key = ${periodKey}`;
    await acceptedSql;
  }
  return getPnlPage(periodKey);
}

export async function savePnlKozakBn(
  periodKey: string,
  values: PnlKozakBnValues,
  action: "save" | "accept" | "edit"
) {
  await ensurePnlRow(periodKey);
  const acceptedSql =
    action === "accept"
      ? prismadb.$executeRaw`
          UPDATE monthly_pnl SET
            kozak_bn_utilities = ${values.utilities},
            kozak_bn_rent = ${values.rent},
            kozak_bn_taxes = ${values.taxes},
            kozak_bn_credit = ${values.credit},
            kozak_bn_repair = ${values.repair},
            kozak_bn_contracts = ${values.contracts},
            kozak_bn_vchasno = ${values.vchasno},
            kozak_bn_costs_accepted_at = NOW(),
            updated_at = NOW()
          WHERE period_key = ${periodKey}`
      : action === "edit"
        ? prismadb.$executeRaw`
            UPDATE monthly_pnl SET
              kozak_bn_utilities = ${values.utilities},
              kozak_bn_rent = ${values.rent},
              kozak_bn_taxes = ${values.taxes},
              kozak_bn_credit = ${values.credit},
              kozak_bn_repair = ${values.repair},
              kozak_bn_contracts = ${values.contracts},
              kozak_bn_vchasno = ${values.vchasno},
              kozak_bn_costs_accepted_at = NULL,
              updated_at = NOW()
            WHERE period_key = ${periodKey}`
        : prismadb.$executeRaw`
            UPDATE monthly_pnl SET
              kozak_bn_utilities = ${values.utilities},
              kozak_bn_rent = ${values.rent},
              kozak_bn_taxes = ${values.taxes},
              kozak_bn_credit = ${values.credit},
              kozak_bn_repair = ${values.repair},
              kozak_bn_contracts = ${values.contracts},
              kozak_bn_vchasno = ${values.vchasno},
              updated_at = NOW()
            WHERE period_key = ${periodKey}`;
  await acceptedSql;
  return getPnlPage(periodKey);
}

export async function savePnlTerebenetsKasa(
  periodKey: string,
  values: PnlTerebenetsKasaValues,
  action: "save" | "accept" | "edit"
) {
  await ensurePnlRow(periodKey);
  const acceptedSql =
    action === "accept"
      ? prismadb.$executeRaw`
          UPDATE monthly_pnl SET
            terebenets_kasa_utilities = ${values.utilities},
            terebenets_kasa_rent = ${values.rent},
            terebenets_kasa_taxes = ${values.taxes},
            terebenets_kasa_bank_fee = ${values.bankFee},
            terebenets_kasa_other = ${values.other},
            terebenets_kasa_marketing = ${values.marketing},
            terebenets_kasa_salary = ${values.salary},
            terebenets_kasa_credit = ${values.credit},
            terebenets_kasa_fuel = ${values.fuel},
            terebenets_kasa_movement = ${values.cashMovement},
            terebenets_kasa_printing = ${values.printing},
            terebenets_kasa_current = ${values.currentExpenses},
            terebenets_kasa_accepted_at = NOW(),
            updated_at = NOW()
          WHERE period_key = ${periodKey}`
      : action === "edit"
        ? prismadb.$executeRaw`
            UPDATE monthly_pnl SET
              terebenets_kasa_utilities = ${values.utilities},
              terebenets_kasa_rent = ${values.rent},
              terebenets_kasa_taxes = ${values.taxes},
              terebenets_kasa_bank_fee = ${values.bankFee},
              terebenets_kasa_other = ${values.other},
              terebenets_kasa_marketing = ${values.marketing},
              terebenets_kasa_salary = ${values.salary},
              terebenets_kasa_credit = ${values.credit},
              terebenets_kasa_fuel = ${values.fuel},
              terebenets_kasa_movement = ${values.cashMovement},
              terebenets_kasa_printing = ${values.printing},
              terebenets_kasa_current = ${values.currentExpenses},
              terebenets_kasa_accepted_at = NULL,
              updated_at = NOW()
            WHERE period_key = ${periodKey}`
        : prismadb.$executeRaw`
            UPDATE monthly_pnl SET
              terebenets_kasa_utilities = ${values.utilities},
              terebenets_kasa_rent = ${values.rent},
              terebenets_kasa_taxes = ${values.taxes},
              terebenets_kasa_bank_fee = ${values.bankFee},
              terebenets_kasa_other = ${values.other},
              terebenets_kasa_marketing = ${values.marketing},
              terebenets_kasa_salary = ${values.salary},
              terebenets_kasa_credit = ${values.credit},
              terebenets_kasa_fuel = ${values.fuel},
              terebenets_kasa_movement = ${values.cashMovement},
              terebenets_kasa_printing = ${values.printing},
              terebenets_kasa_current = ${values.currentExpenses},
              updated_at = NOW()
            WHERE period_key = ${periodKey}`;
  await acceptedSql;
  return getPnlPage(periodKey);
}

export async function savePnlKmitKasa(
  periodKey: string,
  values: PnlKmitKasaValues,
  action: "save" | "accept" | "edit"
) {
  await ensurePnlRow(periodKey);
  const acceptedSql =
    action === "accept"
      ? prismadb.$executeRaw`
          UPDATE monthly_pnl SET
            kmit_kasa_collection = ${values.collection},
            kmit_kasa_salary = ${values.salary},
            kmit_kasa_utilities = ${values.utilities},
            kmit_kasa_rent = ${values.rent},
            kmit_kasa_fuel = ${values.fuel},
            kmit_kasa_collection_services = ${values.collectionServices},
            kmit_kasa_current = ${values.currentExpenses},
            kmit_kasa_movement = ${values.cashMovement},
            kmit_kasa_accepted_at = NOW(),
            updated_at = NOW()
          WHERE period_key = ${periodKey}`
      : action === "edit"
        ? prismadb.$executeRaw`
            UPDATE monthly_pnl SET
              kmit_kasa_collection = ${values.collection},
              kmit_kasa_salary = ${values.salary},
              kmit_kasa_utilities = ${values.utilities},
              kmit_kasa_rent = ${values.rent},
              kmit_kasa_fuel = ${values.fuel},
              kmit_kasa_collection_services = ${values.collectionServices},
              kmit_kasa_current = ${values.currentExpenses},
              kmit_kasa_movement = ${values.cashMovement},
              kmit_kasa_accepted_at = NULL,
              updated_at = NOW()
            WHERE period_key = ${periodKey}`
        : prismadb.$executeRaw`
            UPDATE monthly_pnl SET
              kmit_kasa_collection = ${values.collection},
              kmit_kasa_salary = ${values.salary},
              kmit_kasa_utilities = ${values.utilities},
              kmit_kasa_rent = ${values.rent},
              kmit_kasa_fuel = ${values.fuel},
              kmit_kasa_collection_services = ${values.collectionServices},
              kmit_kasa_current = ${values.currentExpenses},
              kmit_kasa_movement = ${values.cashMovement},
              updated_at = NOW()
            WHERE period_key = ${periodKey}`;
  await acceptedSql;
  return getPnlPage(periodKey);
}

export async function savePnlStatic(
  periodKey: string,
  values: PnlStaticValues,
  action: "save" | "accept" | "edit"
) {
  await ensurePnlRow(periodKey);
  const acceptedSql =
    action === "accept"
      ? prismadb.$executeRaw`
          UPDATE monthly_pnl SET
            amort_auto = ${values.amortAuto},
            filter_cost = ${values.filterCost},
            vchasno = ${values.vchasno},
            salary_callcenter = ${values.salaryCallcenter},
            salary_techdir = ${values.salaryTechdir},
            salary_finmanager = ${values.salaryFinmanager},
            salary_olena = ${values.salaryOlena},
            salary_volodymyr = ${values.salaryVolodymyr},
            marketing = ${values.marketing},
            static_accepted_at = NOW(),
            updated_at = NOW()
          WHERE period_key = ${periodKey}`
      : action === "edit"
        ? prismadb.$executeRaw`
            UPDATE monthly_pnl SET
              amort_auto = ${values.amortAuto},
              filter_cost = ${values.filterCost},
              vchasno = ${values.vchasno},
              salary_callcenter = ${values.salaryCallcenter},
              salary_techdir = ${values.salaryTechdir},
              salary_finmanager = ${values.salaryFinmanager},
              salary_olena = ${values.salaryOlena},
              salary_volodymyr = ${values.salaryVolodymyr},
              marketing = ${values.marketing},
              static_accepted_at = NULL,
              updated_at = NOW()
            WHERE period_key = ${periodKey}`
        : prismadb.$executeRaw`
            UPDATE monthly_pnl SET
              amort_auto = ${values.amortAuto},
              filter_cost = ${values.filterCost},
              vchasno = ${values.vchasno},
              salary_callcenter = ${values.salaryCallcenter},
              salary_techdir = ${values.salaryTechdir},
              salary_finmanager = ${values.salaryFinmanager},
              salary_olena = ${values.salaryOlena},
              salary_volodymyr = ${values.salaryVolodymyr},
              marketing = ${values.marketing},
              updated_at = NOW()
            WHERE period_key = ${periodKey}`;
  await acceptedSql;
  return getPnlPage(periodKey);
}

const SHEET_COLS: Record<
  PnlSheetKind,
  { amount: string; url: string; name: string; note: string; accepted: string }
> = {
  kmitBn: {
    amount: "kmit_bn_amount",
    url: "kmit_bn_file_url",
    name: "kmit_bn_file_name",
    note: "kmit_bn_note",
    accepted: "kmit_bn_accepted_at",
  },
  pozdnyakovaBn: {
    amount: "pozdnyakova_bn_amount",
    url: "pozdnyakova_bn_file_url",
    name: "pozdnyakova_bn_file_name",
    note: "pozdnyakova_bn_note",
    accepted: "pozdnyakova_bn_accepted_at",
  },
};

export function sheetAcceptedAt(row: PnlRow, kind: PnlSheetKind): Date | null {
  if (kind === "kmitBn") return row.kmit_bn_accepted_at;
  return row.pozdnyakova_bn_accepted_at;
}

async function syncChannelFromSheet(
  periodKey: string,
  kind: PnlSheetKind,
  amount: number,
  channelsLocked: boolean
) {
  if (channelsLocked) return;
  if (kind === "kmitBn") {
    await prismadb.$executeRaw`
      UPDATE monthly_pnl SET
        kmit_cashless = ${amount},
        updated_at = NOW()
      WHERE period_key = ${periodKey}`;
  } else if (kind === "pozdnyakovaBn") {
    await prismadb.$executeRaw`
      UPDATE monthly_pnl SET
        pozdnyakova_cashless = ${amount},
        updated_at = NOW()
      WHERE period_key = ${periodKey}`;
  }
}

export async function savePnlSheetUpload(
  periodKey: string,
  kind: PnlSheetKind,
  input: { amount: number; fileUrl: string; fileName: string; note: string }
) {
  const row = await ensurePnlRow(periodKey);
  if (sheetAcceptedAt(row, kind)) {
    throw new Error("SHEET_LOCKED");
  }
  const c = SHEET_COLS[kind];
  await prismadb.$executeRawUnsafe(
    `UPDATE monthly_pnl SET
       ${c.amount} = $1,
       ${c.url} = $2,
       ${c.name} = $3,
       ${c.note} = $4,
       ${c.accepted} = NULL,
       updated_at = NOW()
     WHERE period_key = $5`,
    input.amount,
    input.fileUrl,
    input.fileName,
    input.note,
    periodKey
  );
  await syncChannelFromSheet(
    periodKey,
    kind,
    input.amount,
    row.channels_accepted_at != null
  );
  return getPnlPage(periodKey);
}

export async function savePnlSheetValues(
  periodKey: string,
  kind: PnlSheetKind,
  values: { amount: number; note: string },
  action: "save" | "accept" | "edit"
) {
  const row = await ensurePnlRow(periodKey);
  const c = SHEET_COLS[kind];
  const acceptedExpr =
    action === "accept" ? "NOW()" : action === "edit" ? "NULL" : c.accepted;
  await prismadb.$executeRawUnsafe(
    `UPDATE monthly_pnl SET
       ${c.amount} = $1,
       ${c.note} = $2,
       ${c.accepted} = ${acceptedExpr},
       updated_at = NOW()
     WHERE period_key = $3`,
    values.amount,
    values.note,
    periodKey
  );
  await syncChannelFromSheet(
    periodKey,
    kind,
    values.amount,
    row.channels_accepted_at != null
  );
  return getPnlPage(periodKey);
}
