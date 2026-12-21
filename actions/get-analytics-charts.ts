"use server";

import { getAnalyticsCharts as loadAnalyticsCharts } from "@/lib/analytics-charts";
import { assertApprovedAccess } from "@/lib/cabinet-access";
import type { AnalyticsChartsPayload } from "@/lib/analytics-types";

export async function getAnalyticsCharts(input: {
  preset?: string | null;
  from?: string | null;
  to?: string | null;
}): Promise<AnalyticsChartsPayload> {
  await assertApprovedAccess();
  return loadAnalyticsCharts(input);
}
