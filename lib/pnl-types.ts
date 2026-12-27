import type { PnlSheetKind } from "@/lib/pnl-constants";
import type { PaymentCalendarPnlTotals } from "@/lib/payment-requests-shared";

export type PnlSheetSlot = {
  amount: number | null;
  fileUrl: string | null;
  fileName: string | null;
  note: string | null;
  accepted: boolean;
  acceptedAt: string | null;
};

export type PnlPage = {
  periodKey: string;
  periodLabel: string;
  months: { value: string; label: string }[];
  computed: {
    cashRevenue: number;
    cashlessRevenue: number;
    totalRevenue: number;
    fuel: number;
    techFuel: { workerId: number; name: string; amount: number }[];
    otherExpenses: number;
    techOther: { workerId: number; name: string; amount: number }[];
    amortization: number;
    techAmortization: { workerId: number; name: string; amount: number }[];
    techAmortizationTotal: number;
    royalty: number;
    techSalaries: { workerId: number; name: string; amount: number }[];
    techSalariesTotal: number;
    paymentCalendar: PaymentCalendarPnlTotals;
  };
  channels: {
    terebenetsCash: number;
    terebenetsCashless: number;
    kmitCashless: number;
    kmitCash: number;
    pozdnyakovaCashless: number;
    kozakCashless: number;
    accepted: boolean;
    acceptedAt: string | null;
  };
  manual: {
    otherIncome: number;
    rentTotal: number;
    salaryVolodymyr: number;
    salaryTerebenets: number;
    salaryDudar: number;
    salaryOlenaManual: number;
    salarySklad: number;
    marketing: number;
    simCards: number;
    fuelKmit: number;
    currentKmit: number;
    accepted: boolean;
    acceptedAt: string | null;
  };
  staticCosts: {
    amortAuto: number;
    filterCost: number;
    vchasno: number;
    salaryCallcenter: number;
    salaryTechdir: number;
    salaryFinmanager: number;
    salaryOlena: number;
    salaryVolodymyr: number;
    marketing: number;
    accepted: boolean;
    acceptedAt: string | null;
  };
  kmitBnCosts: PnlBnCosts;
  pozdnyakovaBnCosts: PnlPozdnyakovaBnCosts;
  kozakBnCosts: PnlKozakBnCosts;
  terebenetsKasaCosts: PnlTerebenetsKasaCosts;
  kmitKasaCosts: PnlKmitKasaCosts;
  techDirectorBonus: {
    amount: number;
    updatedAt: string | null;
  };
  opsDirectorSalary: {
    amount: number;
    updatedAt: string | null;
  };
  sheets: Record<PnlSheetKind, PnlSheetSlot>;
  totals: {
    income: number;
    expenses: number;
    operatingProfit: number;
  };
};

export type PnlBnCostValues = {
  utilities: number;
  rent: number;
  taxes: number;
  bankFee: number;
  other: number;
};

export type PnlBnCosts = PnlBnCostValues & {
  accepted: boolean;
  acceptedAt: string | null;
};

export type PnlPozdnyakovaBnValues = PnlBnCostValues & {
  parts: number;
  currentExpenses: number;
  cashMovement: number;
};

export type PnlPozdnyakovaBnCosts = PnlPozdnyakovaBnValues & {
  accepted: boolean;
  acceptedAt: string | null;
};

export type PnlKozakBnValues = {
  utilities: number;
  rent: number;
  taxes: number;
  credit: number;
  repair: number;
  contracts: number;
  vchasno: number;
};

export type PnlKozakBnCosts = PnlKozakBnValues & {
  accepted: boolean;
  acceptedAt: string | null;
};

export type PnlTerebenetsKasaValues = PnlBnCostValues & {
  marketing: number;
  salary: number;
  credit: number;
  fuel: number;
  cashMovement: number;
  printing: number;
  currentExpenses: number;
};

export type PnlTerebenetsKasaCosts = PnlTerebenetsKasaValues & {
  accepted: boolean;
  acceptedAt: string | null;
};

export type PnlKmitKasaValues = {
  collection: number;
  salary: number;
  utilities: number;
  rent: number;
  fuel: number;
  collectionServices: number;
  currentExpenses: number;
  cashMovement: number;
};

export type PnlKmitKasaCosts = PnlKmitKasaValues & {
  accepted: boolean;
  acceptedAt: string | null;
};

export type PnlChannelValues = {
  terebenetsCash: number;
  terebenetsCashless: number;
  kmitCashless: number;
  kmitCash: number;
  pozdnyakovaCashless: number;
  kozakCashless: number;
};

export type PnlManualValues = {
  otherIncome: number;
  rentTotal: number;
  salaryVolodymyr: number;
  salaryTerebenets: number;
  salaryDudar: number;
  salaryOlenaManual: number;
  salarySklad: number;
  marketing: number;
  simCards: number;
  fuelKmit: number;
  currentKmit: number;
};

export type PnlStaticValues = {
  amortAuto: number;
  filterCost: number;
  vchasno: number;
  salaryCallcenter: number;
  salaryTechdir: number;
  salaryFinmanager: number;
  salaryOlena: number;
  salaryVolodymyr: number;
  marketing: number;
};
