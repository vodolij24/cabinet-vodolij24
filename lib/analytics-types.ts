export type RevenuePoint = {
  date: string;
  name: string;
  total: number;
};

export type WaterDayPoint = {
  date: string;
  name: string;
  network: number;
  /** Частка готівки від виручки, % */
  cashShare: number;
  bot: number;
  botUsers: number;
};

export type BotSuccessDayPoint = {
  date: string;
  name: string;
  botShare: number;
  returningPct: number;
  totalCount: number;
  activeCount: number;
  inactiveCount: number;
  unregisteredCount: number;
};

export type BotSuccessSummary = {
  botLiters: number;
  networkLiters: number;
  botShare: number;
  avgDailyLiters: number;
  targetShare: number;
  prevBotLiters: number | null;
  prevBotShare: number | null;
  litersDeltaPct: number | null;
  shareDeltaPp: number | null;
};

export type AnalyticsChartsPayload = {
  range: {
    preset: string;
    from: string;
    to: string;
  };
  rangeLabel: string;
  revenue: RevenuePoint[];
  water: WaterDayPoint[];
  botSuccess: BotSuccessDayPoint[];
  botSuccessSummary: BotSuccessSummary;
};
