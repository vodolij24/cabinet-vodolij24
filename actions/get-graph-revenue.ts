import { getAnalyticsCharts } from "@/lib/analytics-charts";
import type { RevenuePoint } from "@/lib/analytics-types";

export type MonthRevenuePoint = RevenuePoint;

export const getGraphRevenue = async (): Promise<RevenuePoint[]> => {
  const data = await getAnalyticsCharts({ preset: "1m" });
  return data.revenue;
};
