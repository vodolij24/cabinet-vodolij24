import { getAnalyticsCharts } from "@/lib/analytics-charts";
import type { WaterDayPoint } from "@/lib/analytics-types";

export type { WaterDayPoint };

export const getWaterLast30Days = async (): Promise<WaterDayPoint[]> => {
  const data = await getAnalyticsCharts({ preset: "1m" });
  return data.water;
};
