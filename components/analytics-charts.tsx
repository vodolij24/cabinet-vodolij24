"use client";

import { useEffect, useMemo, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";

import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Overview } from "@/components/overview";
import { Water30DaysChart } from "@/components/water-30-days-chart";
import { BotWater30DaysChart } from "@/components/bot-water-30-days-chart";
import { BotSuccess30DaysChart } from "@/components/bot-success-30-days-chart";
import { BotInactive30DaysChart } from "@/components/bot-inactive-30-days-chart";
import {
  ANALYTICS_PERIOD_PRESETS,
  DEFAULT_ANALYTICS_PRESET,
  isAnalyticsPeriodPreset,
  type AnalyticsPeriodPreset,
} from "@/lib/analytics-period";
import type { AnalyticsChartsPayload } from "@/lib/analytics-types";
import { cn } from "@/lib/utils";

function ChartSkeleton() {
  return (
    <div className="space-y-4">
      {Array.from({ length: 5 }).map((_, i) => (
        <div
          key={i}
          className="h-[390px] animate-pulse rounded-xl border bg-muted/40"
        />
      ))}
    </div>
  );
}

export function AnalyticsCharts({
  initial,
}: {
  initial: AnalyticsChartsPayload;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const [mounted, setMounted] = useState(false);
  const [payload, setPayload] = useState(initial);
  const [preset, setPreset] = useState<AnalyticsPeriodPreset>(
    isAnalyticsPeriodPreset(initial.range.preset)
      ? initial.range.preset
      : DEFAULT_ANALYTICS_PRESET
  );
  const [customFrom, setCustomFrom] = useState(initial.range.from);
  const [customTo, setCustomTo] = useState(initial.range.to);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setMounted(true);
  }, []);

  const showDots = payload.water.length <= 14;
  const spanHint = useMemo(() => payload.rangeLabel, [payload.rangeLabel]);

  async function loadCharts(next: {
    preset: AnalyticsPeriodPreset;
    from?: string;
    to?: string;
  }) {
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams({ preset: next.preset });
      if (next.preset === "custom") {
        if (next.from) params.set("from", next.from);
        if (next.to) params.set("to", next.to);
      }
      const res = await fetch(`/api/analytics/charts?${params.toString()}`, {
        cache: "no-store",
      });
      if (!res.ok) throw new Error("Не вдалося завантажити графіки");
      const data = (await res.json()) as AnalyticsChartsPayload;
      setPayload(data);
      setPreset(
        isAnalyticsPeriodPreset(data.range.preset)
          ? data.range.preset
          : next.preset
      );
      setCustomFrom(data.range.from);
      setCustomTo(data.range.to);

      const urlParams = new URLSearchParams(searchParams.toString());
      urlParams.set("range", data.range.preset);
      if (data.range.preset === "custom") {
        urlParams.set("from", data.range.from);
        urlParams.set("to", data.range.to);
      } else {
        urlParams.delete("from");
        urlParams.delete("to");
      }
      router.replace(`${pathname}?${urlParams.toString()}`, { scroll: false });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Помилка завантаження");
    } finally {
      setLoading(false);
    }
  }

  if (!mounted) {
    return <ChartSkeleton />;
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 rounded-lg border bg-card p-3 sm:flex-row sm:flex-wrap sm:items-end sm:justify-between">
        <div className="space-y-2">
          <p className="text-sm text-muted-foreground">Період графіків</p>
          <div className="flex flex-wrap gap-1">
            {ANALYTICS_PERIOD_PRESETS.map((item) => (
              <Button
                key={item.value}
                type="button"
                size="sm"
                variant={preset === item.value ? "default" : "outline"}
                disabled={loading}
                className={cn("min-w-11 px-2.5", preset === item.value && "shadow-sm")}
                onClick={() => {
                  if (item.value === "custom") {
                    setPreset("custom");
                    return;
                  }
                  void loadCharts({ preset: item.value });
                }}
              >
                {item.label}
              </Button>
            ))}
          </div>
        </div>

        {preset === "custom" ? (
          <div className="flex flex-wrap items-end gap-2">
            <div className="space-y-1">
              <label className="text-xs text-muted-foreground">Від</label>
              <Input
                type="date"
                value={customFrom}
                disabled={loading}
                onChange={(e) => setCustomFrom(e.target.value)}
                className="w-[160px]"
              />
            </div>
            <div className="space-y-1">
              <label className="text-xs text-muted-foreground">До</label>
              <Input
                type="date"
                value={customTo}
                disabled={loading}
                onChange={(e) => setCustomTo(e.target.value)}
                className="w-[160px]"
              />
            </div>
            <Button
              type="button"
              size="sm"
              disabled={loading || !customFrom || !customTo}
              onClick={() =>
                void loadCharts({
                  preset: "custom",
                  from: customFrom,
                  to: customTo,
                })
              }
            >
              Показати
            </Button>
          </div>
        ) : (
          <p className="text-sm text-muted-foreground">{spanHint}</p>
        )}
      </div>

      {error ? <p className="text-sm text-destructive">{error}</p> : null}
      <p className="text-xs text-muted-foreground">
        {spanHint}. Останні 2 дні приховані, бо денна статистика дописується із
        затримкою.
        {loading ? " Оновлення…" : ""}
      </p>

      <div className={cn("space-y-4", loading && "opacity-60")}>
        <Card className="col-span-4">
          <CardHeader>
            <CardTitle>Мережа: налито води та частка готівки</CardTitle>
          </CardHeader>
          <CardContent className="pl-2">
            <Water30DaysChart data={payload.water} showDots={showDots} />
          </CardContent>
        </Card>

        <Card className="col-span-4">
          <CardHeader>
            <CardTitle>Бот: налито води та активні користувачі</CardTitle>
          </CardHeader>
          <CardContent className="pl-2">
            <BotWater30DaysChart data={payload.water} showDots={showDots} />
          </CardContent>
        </Card>

        <Card className="col-span-4">
          <CardHeader>
            <CardTitle>Отримано коштів</CardTitle>
          </CardHeader>
          <CardContent className="pl-2">
            <Overview data={payload.revenue} />
          </CardContent>
        </Card>

        <Card className="col-span-4">
          <CardHeader>
            <CardTitle>Успіх бота</CardTitle>
            <CardDescription>
              Літри через бота видно в абсолюті, частка мережі — на своїй шкалі,
              щоб малі зміни не губились біля нуля. Ціль — {payload.botSuccessSummary.targetShare}%.
            </CardDescription>
          </CardHeader>
          <CardContent className="pl-2">
            <BotSuccess30DaysChart
              data={payload.botSuccess}
              water={payload.water}
              summary={payload.botSuccessSummary}
              showDots={showDots}
            />
          </CardContent>
        </Card>

        <Card className="col-span-4">
          <CardHeader>
            <CardTitle>База бота: склад і активність</CardTitle>
            <CardDescription>
              Усього, активні, неактивні та недореєстровані показані окремо:
              спочатку цифри й зміна за період, потім склад бази, потім активні
              на власній шкалі.
            </CardDescription>
          </CardHeader>
          <CardContent className="pl-2">
            <BotInactive30DaysChart
              data={payload.botSuccess}
              showDots={showDots}
            />
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
