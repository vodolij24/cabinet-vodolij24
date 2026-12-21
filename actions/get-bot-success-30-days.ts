import { getAnalyticsCharts } from "@/lib/analytics-charts";
import type { BotSuccessDayPoint } from "@/lib/analytics-types";

export type { BotSuccessDayPoint };

export const getBotSuccessLast30Days = async (): Promise<
  BotSuccessDayPoint[]
> => {
  const data = await getAnalyticsCharts({ preset: "1m" });
  return data.botSuccess;
};
