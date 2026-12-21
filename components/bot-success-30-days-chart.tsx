"use client";

import {
  Bar,
  CartesianGrid,
  ComposedChart,
  Line,
  XAxis,
  YAxis,
} from "recharts";
import {
  ChartConfig,
  ChartContainer,
  ChartLegend,
  ChartLegendContent,
  ChartTooltip,
  ChartTooltipContent,
} from "@/components/ui/chart";
import type {
  BotSuccessDayPoint,
  BotSuccessSummary,
  WaterDayPoint,
} from "@/lib/analytics-types";
import { cn } from "@/lib/utils";

const chartConfig = {
  botLiters: {
    label: "Налито через бота, л",
    color: "#10b981",
  },
  botShare: {
    label: "Частка мережі",
    color: "#3b82f6",
  },
} satisfies ChartConfig;

const litersFmt = new Intl.NumberFormat("uk-UA");

function formatDelta(value: number | null, suffix: string) {
  if (value == null) return "немає попереднього періоду";
  const sign = value > 0 ? "+" : "";
  return `${sign}${value}${suffix} до попереднього періоду`;
}

function deltaClass(value: number | null) {
  if (value == null || value === 0) return "text-muted-foreground";
  return value > 0
    ? "text-emerald-600 dark:text-emerald-400"
    : "text-amber-600 dark:text-amber-400";
}

interface BotSuccess30DaysChartProps {
  data: BotSuccessDayPoint[];
  water: WaterDayPoint[];
  summary: BotSuccessSummary;
  showDots?: boolean;
}

export const BotSuccess30DaysChart: React.FC<BotSuccess30DaysChartProps> = ({
  data,
  water,
  summary,
  showDots = false,
}) => {
  const waterByDate = new Map(water.map((point) => [point.date, point.bot]));
  const chartData = data.map((point) => ({
    ...point,
    botLiters: waterByDate.get(point.date) ?? 0,
  }));
  const maxShare = Math.max(...chartData.map((point) => point.botShare), 1);
  const shareMax = Math.ceil(Math.max(maxShare * 1.25, 5));
  const targetProgress = Math.min(
    (summary.botShare / summary.targetShare) * 100,
    100
  );

  return (
    <div className="space-y-4">
      <div className="grid gap-3 px-2 sm:grid-cols-2 xl:grid-cols-4">
        <div className="rounded-lg border bg-muted/30 p-3">
          <p className="text-xs text-muted-foreground">Налито через бота</p>
          <p className="mt-1 text-2xl font-semibold">
            {litersFmt.format(summary.botLiters)} л
          </p>
          <p className={cn("mt-1 text-xs", deltaClass(summary.litersDeltaPct))}>
            {formatDelta(summary.litersDeltaPct, "%")}
          </p>
        </div>
        <div className="rounded-lg border bg-muted/30 p-3">
          <p className="text-xs text-muted-foreground">Середнє за день</p>
          <p className="mt-1 text-2xl font-semibold">
            {litersFmt.format(summary.avgDailyLiters)} л
          </p>
          <p className="mt-1 text-xs text-muted-foreground">
            {litersFmt.format(summary.networkLiters)} л мережа за період
          </p>
        </div>
        <div className="rounded-lg border bg-muted/30 p-3">
          <p className="text-xs text-muted-foreground">Частка мережі</p>
          <p className="mt-1 text-2xl font-semibold">{summary.botShare}%</p>
          <p className={cn("mt-1 text-xs", deltaClass(summary.shareDeltaPp))}>
            {formatDelta(summary.shareDeltaPp, " п.п.")}
          </p>
        </div>
        <div className="rounded-lg border bg-muted/30 p-3">
          <p className="text-xs text-muted-foreground">
            Прогрес до цілі {summary.targetShare}%
          </p>
          <p className="mt-1 text-2xl font-semibold">
            {summary.botShare}% / {summary.targetShare}%
          </p>
          <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-muted">
            <div
              className="h-full rounded-full bg-emerald-500"
              style={{ width: `${targetProgress}%` }}
            />
          </div>
        </div>
      </div>

      <ChartContainer
        config={chartConfig}
        className="min-h-[200px] w-full h-[350px]"
      >
        <ComposedChart accessibilityLayer data={chartData}>
          <CartesianGrid vertical={false} strokeDasharray="3 3" opacity={0.3} />

          <XAxis
            dataKey="name"
            stroke="#888888"
            fontSize={12}
            tickLine={false}
            axisLine={false}
            interval="preserveStartEnd"
            minTickGap={24}
          />

          <YAxis
            yAxisId="left"
            stroke="#10b981"
            fontSize={12}
            tickLine={false}
            axisLine={false}
            tickFormatter={(value) => `${value} л`}
          />

          <YAxis
            yAxisId="right"
            orientation="right"
            stroke="#3b82f6"
            fontSize={12}
            tickLine={false}
            axisLine={false}
            domain={[0, shareMax]}
            tickFormatter={(value) => `${value}%`}
          />

          <ChartTooltip
            cursor={{ fill: "rgba(16, 185, 129, 0.06)" }}
            content={<ChartTooltipContent />}
          />

          <ChartLegend content={<ChartLegendContent />} />

          <Bar
            yAxisId="left"
            dataKey="botLiters"
            fill="var(--color-botLiters)"
            name="Налито через бота, л"
            radius={[4, 4, 0, 0]}
          />
          <Line
            yAxisId="right"
            type="monotone"
            dataKey="botShare"
            stroke="var(--color-botShare)"
            strokeWidth={2}
            dot={showDots}
            name="Частка мережі"
          />
        </ComposedChart>
      </ChartContainer>
    </div>
  );
};
