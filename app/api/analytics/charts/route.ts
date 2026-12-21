import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

import { getAnalyticsCharts } from "@/lib/analytics-charts";
import { assertApprovedAccess } from "@/lib/cabinet-access";

function accessErrorResponse(error: unknown) {
  const message = error instanceof Error ? error.message : "";
  if (message === "UNAUTHORIZED") {
    return new NextResponse("Unauthenticated", { status: 401 });
  }
  if (message === "FORBIDDEN") {
    return new NextResponse("Forbidden", { status: 403 });
  }
  return null;
}

export async function GET(req: Request) {
  try {
    await assertApprovedAccess();
    const { searchParams } = new URL(req.url);
    const result = await getAnalyticsCharts({
      preset: searchParams.get("preset"),
      from: searchParams.get("from"),
      to: searchParams.get("to"),
    });
    return NextResponse.json(result);
  } catch (error) {
    const access = accessErrorResponse(error);
    if (access) return access;
    console.error("[analytics/charts]", error);
    return new NextResponse("Internal error", { status: 500 });
  }
}
