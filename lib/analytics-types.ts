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
};
