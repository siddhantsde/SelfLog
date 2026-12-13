"use client";

import React, { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  ReferenceArea,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { MoodFaceSvg } from "@/components/book/MoodFaceSvg";
import {
  ENERGY_OPTIONS,
  EnergyBatteryIcon,
} from "@/components/journal/EnergyBatteryIcon";
import { NEW_MOOD_META } from "./AnalyticsIcons";
import type { DailyTrendPoint, NewMoodKey } from "./types";

type TrendMetric = "rating" | "mood" | "energy" | "sleep";

const METRIC_TABS: Array<{ id: TrendMetric; label: string }> = [
  { id: "rating", label: "Day Rating" },
  { id: "mood", label: "Mood" },
  { id: "energy", label: "Energy" },
  { id: "sleep", label: "Sleep" },
];

const MOOD_TICK_LABELS: Record<number, string> = {
  1: "Rough",
  2: "Bad",
  3: "Okay",
  4: "Good",
  5: "Amazing",
};

const MOOD_BY_SCORE: Record<number, NewMoodKey> = {
  1: "rough",
  2: "bad",
  3: "okay",
  4: "good",
  5: "amazing",
};

const ENERGY_TICK_LABELS: Record<number, string> = {
  1: "Drained",
  2: "Low",
  3: "Steady",
  4: "High",
  5: "Full",
};

export function TrendsChartCard({
  series,
  isDark,
}: {
  series: DailyTrendPoint[];
  isDark: boolean;
}) {
  const router = useRouter();
  const [metric, setMetric] = useState<TrendMetric>("rating");

  const hasAnyMetricData = useMemo(() => {
    return series.some((d) => {
      if (metric === "rating") return d.day_score !== null;
      if (metric === "mood") return d.mood_score !== null;
      if (metric === "energy") return d.energy_level !== null;
      return d.sleep_hours !== null;
    });
  }, [series, metric]);

  const gridStroke = isDark ? "rgba(255,255,255,0.08)" : "rgba(35,39,33,0.08)";
  const axisTickColor = isDark ? "#A6ABA0" : "#6A6F64";
  const accentColor =
    metric === "rating"
      ? isDark
        ? "#7BA870"
        : "#2D533E"
      : metric === "mood"
      ? isDark
        ? "#E2BE5C"
        : "#D99B16"
      : metric === "energy"
      ? isDark
        ? "#6EE28B"
        : "#3E925B"
      : isDark
      ? "#7DA6E8"
      : "#4A6CF7";

  const handleChartClick = (state: unknown) => {
    const s = state as { activePayload?: Array<{ payload?: DailyTrendPoint }> } | null;
    const date = s?.activePayload?.[0]?.payload?.date;
    if (date) {
      router.push(`/journal?date=${encodeURIComponent(date)}`);
    }
  };

  const renderTooltip = ({
    active,
    payload,
  }: {
    active?: boolean;
    payload?: ReadonlyArray<{ payload?: DailyTrendPoint }>;
  }) => {
    if (!active || !payload || !payload[0]?.payload) return null;
    const pt = payload[0].payload;
    return (
      <div className="rounded-[10px] border-[1.5px] border-[#232721] dark:border-[#333931] bg-[#FFFDF9] dark:bg-[#1C1F1B] px-3 py-2 shadow-sm text-[12px]">
        <div className="font-semibold text-ink tabular-nums mb-1">
          {pt.label}
        </div>
        {metric === "rating" && (
          <div className="font-bold tabular-nums text-[#2D533E] dark:text-[#8CD49B]">
            {pt.day_score !== null ? `${pt.day_score} / 10` : "No rating"}
          </div>
        )}
        {metric === "mood" && (
          <div className="flex items-center gap-1.5">
            {pt.mood ? (
              <>
                <MoodFaceSvg mood={pt.mood} className="w-4 h-4 shrink-0" />
                <span className="font-semibold text-ink">
                  {NEW_MOOD_META[pt.mood].label}
                </span>
              </>
            ) : (
              <span className="text-muted-ink">No mood logged</span>
            )}
          </div>
        )}
        {metric === "energy" && (
          <div className="flex items-center gap-1.5">
            {pt.energy_level ? (
              <>
                <EnergyBatteryIcon
                  level={pt.energy_level as 1 | 2 | 3 | 4 | 5}
                  className="w-3.5 h-4 shrink-0"
                />
                <span className="font-semibold text-ink">
                  {ENERGY_OPTIONS.find((o) => o.value === pt.energy_level)
                    ?.label ?? "Steady"}
                </span>
              </>
            ) : (
              <span className="text-muted-ink">No energy logged</span>
            )}
          </div>
        )}
        {metric === "sleep" && (
          <div className="font-bold tabular-nums text-[#4A6CF7] dark:text-[#7DA6E8]">
            {pt.sleep_hours !== null ? `${pt.sleep_hours} hrs` : "No sleep logged"}
          </div>
        )}
      </div>
    );
  };

  return (
    <section className="rounded-[16px] border-[1.5px] border-[#232721] dark:border-[#333931] bg-[#FFFDF9] dark:bg-[#1C1F1B] zine-shadow p-4 sm:p-5">
      <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
        <div>
          <h2 className="font-headline text-[17px] sm:text-[18px] font-semibold tracking-[-0.02em] text-ink">
            Trends Over Time
          </h2>
          <p className="text-[11.5px] text-muted-ink">
            Tap any point to open that day&apos;s page
          </p>
        </div>

        <div className="inline-flex items-center rounded-full bg-paper-bg border-[1.5px] border-[#232721] dark:border-[#333931] p-0.5 gap-0.5">
          {METRIC_TABS.map((t) => {
            const active = metric === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setMetric(t.id)}
                className={`rounded-full px-2.5 sm:px-3 py-1 text-[11px] font-semibold transition-colors whitespace-nowrap ${
                  active
                    ? "bg-[#2D533E] text-[#FFFDF9] dark:bg-[#3D7356]"
                    : "text-muted-ink hover:text-ink"
                }`}
              >
                {t.label}
              </button>
            );
          })}
        </div>
      </div>

      {!hasAnyMetricData ? (
        <div className="h-[235px] w-full flex flex-col items-center justify-center text-center rounded-[12px] border border-dashed border-paper-grid bg-paper-bg/50 px-4">
          <p className="text-[13px] font-medium text-muted-ink">
            No {METRIC_TABS.find((t) => t.id === metric)?.label.toLowerCase()} data
            logged in this range yet.
          </p>
        </div>
      ) : (
        <div className="h-[235px] w-full">
          <ResponsiveContainer width="100%" height="100%" minWidth={0}>
            {metric === "sleep" ? (
              <BarChart
                data={series}
                onClick={handleChartClick}
                margin={{ top: 10, right: 8, left: -18, bottom: 0 }}
              >
                <CartesianGrid
                  strokeDasharray="3 3"
                  vertical={false}
                  stroke={gridStroke}
                />
                <XAxis
                  dataKey="label"
                  tick={{ fill: axisTickColor, fontSize: 11 }}
                  tickLine={false}
                  axisLine={false}
                  minTickGap={22}
                />
                <YAxis
                  domain={[0, 12]}
                  ticks={[0, 4, 7.5, 10, 12]}
                  tick={{ fill: axisTickColor, fontSize: 11 }}
                  tickLine={false}
                  axisLine={false}
                />
                <Tooltip
                  wrapperStyle={{ pointerEvents: "none" }}
                  content={renderTooltip}
                />
                <ReferenceArea
                  y1={7}
                  y2={9}
                  fill="#7BA870"
                  fillOpacity={0.14}
                  ifOverflow="extendDomain"
                  label={{
                    value: "7–9h Ideal Zone",
                    position: "insideTopLeft",
                    fill: isDark ? "#8CD49B" : "#2D533E",
                    fontSize: 10,
                    fontWeight: 600,
                  }}
                />
                <ReferenceLine
                  y={7.5}
                  stroke={isDark ? "#E2BE5C" : "#D99B16"}
                  strokeDasharray="4 4"
                />
                <Bar
                  dataKey="sleep_hours"
                  fill={accentColor}
                  radius={[6, 6, 0, 0]}
                  maxBarSize={24}
                  cursor="pointer"
                />
              </BarChart>
            ) : (
              <AreaChart
                data={series}
                onClick={handleChartClick}
                margin={{ top: 10, right: 8, left: metric === "rating" ? -22 : -4, bottom: 0 }}
              >
                <defs>
                  <linearGradient id={`grad-${metric}`} x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor={accentColor} stopOpacity={0.32} />
                    <stop offset="95%" stopColor={accentColor} stopOpacity={0.02} />
                  </linearGradient>
                </defs>
                <CartesianGrid
                  strokeDasharray="3 3"
                  vertical={false}
                  stroke={gridStroke}
                />
                <XAxis
                  dataKey="label"
                  tick={{ fill: axisTickColor, fontSize: 11 }}
                  tickLine={false}
                  axisLine={false}
                  minTickGap={22}
                />
                {metric === "rating" ? (
                  <YAxis
                    domain={[1, 10]}
                    ticks={[2, 4, 6, 8, 10]}
                    tick={{ fill: axisTickColor, fontSize: 11 }}
                    tickLine={false}
                    axisLine={false}
                  />
                ) : (
                  <YAxis
                    domain={[1, 5]}
                    ticks={[1, 2, 3, 4, 5]}
                    tickFormatter={(v) =>
                      metric === "mood"
                        ? MOOD_TICK_LABELS[v] ?? ""
                        : ENERGY_TICK_LABELS[v] ?? ""
                    }
                    tick={{ fill: axisTickColor, fontSize: 10.5 }}
                    tickLine={false}
                    axisLine={false}
                    width={52}
                  />
                )}
                <Tooltip
                  wrapperStyle={{ pointerEvents: "none" }}
                  content={renderTooltip}
                />
                <Area
                  type="monotone"
                  dataKey={
                    metric === "rating"
                      ? "day_score"
                      : metric === "mood"
                      ? "mood_score"
                      : "energy_level"
                  }
                  stroke={accentColor}
                  strokeWidth={2.25}
                  fillOpacity={1}
                  fill={`url(#grad-${metric})`}
                  connectNulls
                  activeDot={{ r: 5, strokeWidth: 1.5, cursor: "pointer" }}
                />
              </AreaChart>
            )}
          </ResponsiveContainer>
        </div>
      )}
    </section>
  );
}
