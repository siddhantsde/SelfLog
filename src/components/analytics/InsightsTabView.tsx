"use client";

import React from "react";
import dynamic from "next/dynamic";
import NumberFlow from "@number-flow/react";
import { SolarDuotone } from "@/components/icons/SolarIcons";
import { MoodFaceSvg } from "@/components/book/MoodFaceSvg";
import { EnergyBatteryIcon } from "@/components/journal/EnergyBatteryIcon";
import { NEW_MOOD_META } from "./AnalyticsIcons";
import { YearInPixelsCard } from "./YearInPixelsCard";
import { EnergyTowersCard } from "./EnergyTowersCard";
import { EmotionClusterCard } from "./EmotionClusterCard";
import { WeatherScoreTilesCard } from "./WeatherScoreTilesCard";
import { RecapsTabView } from "./RecapsTabView";
import type { AnalyticsDashboardPayload, AnalyticsRange } from "./types";

const TrendsChartCard = dynamic(
  () => import("./TrendsChartCard").then((m) => m.TrendsChartCard),
  {
    ssr: false,
    loading: () => (
      <div className="h-[315px] w-full rounded-[16px] border-[1.5px] border-[#232721] dark:border-[#333931] bg-[#FFFDF9] dark:bg-[#1C1F1B] p-5 animate-pulse" />
    ),
  }
);

const MoodDonutCard = dynamic(
  () => import("./MoodDonutCard").then((m) => m.MoodDonutCard),
  {
    ssr: false,
    loading: () => (
      <div className="h-[315px] w-full rounded-[16px] border-[1.5px] border-[#232721] dark:border-[#333931] bg-[#FFFDF9] dark:bg-[#1C1F1B] p-5 animate-pulse" />
    ),
  }
);

const RANGE_OPTIONS: Array<{ id: AnalyticsRange; label: string }> = [
  { id: "7", label: "7D" },
  { id: "30", label: "30D" },
  { id: "365", label: "Year" },
  { id: "all", label: "All" },
];

const CORRELATION_TONES: Record<"sage" | "gold" | "sky", string> = {
  sage: "bg-[#E7F3E6] border-[#A8C98E] dark:bg-[#1D2822] dark:border-[#3F7350]",
  gold: "bg-[#FBF3D6] border-[#E8CC70] dark:bg-[#2A251A] dark:border-[#8A7732]",
  sky: "bg-[#EAF3FA] border-[#9EC0DE] dark:bg-[#1D252E] dark:border-[#3D5A78]",
};

export function InsightsTabView({
  dashboard,
  range,
  onChangeRange,
  isDark,
}: {
  dashboard: AnalyticsDashboardPayload;
  range: AnalyticsRange;
  onChangeRange: (next: AnalyticsRange) => void;
  isDark: boolean;
}) {
  const {
    kpis,
    daily_series,
    mood_breakdown,
    energy_breakdown,
    top_emotions,
    emotion_balance,
    weather_stats,
    correlations,
    activity_graph_365d,
    recaps,
  } = dashboard;

  const scoreDelta =
    kpis.avg_day_score !== null && kpis.prev_avg_day_score !== null
      ? Math.round((kpis.avg_day_score - kpis.prev_avg_day_score) * 10) / 10
      : null;

  const avgEnergyLevel =
    kpis.avg_energy !== null
      ? (Math.min(5, Math.max(1, Math.round(kpis.avg_energy))) as
          | 1
          | 2
          | 3
          | 4
          | 5)
      : 3;

  return (
    <div className="space-y-5">
      {/* 1. RANGE BAR + 4 HERO KPI CARDS */}
      <div className="flex flex-col gap-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="inline-flex items-center rounded-full bg-card-surface border-[1.5px] border-[#232721] dark:border-[#333931] p-0.5 gap-0.5">
            {RANGE_OPTIONS.map((opt) => {
              const active = range === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => onChangeRange(opt.id)}
                  className={`rounded-full px-3 py-1 text-[12px] font-semibold transition-colors ${
                    active
                      ? "bg-[#F4CE65] text-[#232721] dark:bg-[#E2BE5C] dark:text-[#121411]"
                      : "text-muted-ink hover:text-ink"
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>

          <span className="text-[12px] font-medium text-muted-ink tabular-nums">
            {kpis.days_logged} {kpis.days_logged === 1 ? "day" : "days"} logged
          </span>
        </div>

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          {/* KPI 1: Avg Day Rating */}
          <div className="rounded-[16px] border-[1.5px] border-[#232721] dark:border-[#333931] bg-[#FFFDF9] dark:bg-[#1C1F1B] zine-shadow-sm p-3.5 sm:p-4 flex flex-col justify-between gap-2">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-muted-ink">
                Avg Day Rating
              </span>
              <SolarDuotone.Star className="w-5 h-5 text-[#E5A022] shrink-0" />
            </div>
            <div className="flex items-baseline justify-between gap-2">
              {kpis.avg_day_score !== null ? (
                <div className="flex items-baseline gap-1 tabular-nums">
                  <span className="font-headline text-[24px] sm:text-[26px] font-semibold tracking-[-0.02em] text-ink">
                    <NumberFlow value={kpis.avg_day_score} />
                  </span>
                  <span className="text-[12px] font-semibold text-muted-ink">
                    / 10
                  </span>
                </div>
              ) : (
                <span className="font-headline text-[22px] font-semibold text-muted-ink">
                  —
                </span>
              )}

              {scoreDelta !== null && scoreDelta !== 0 && (
                <span
                  className={`rounded-full px-2 py-0.5 text-[11px] font-bold tabular-nums ${
                    scoreDelta > 0
                      ? "bg-[#E6F3E8] text-[#1D5231] dark:bg-[#1D3125] dark:text-[#8CD49B]"
                      : "bg-[#FDECE8] text-[#B93829] dark:bg-[#351F1D] dark:text-[#FF8A7A]"
                  }`}
                >
                  {scoreDelta > 0 ? `+${scoreDelta}` : scoreDelta}
                </span>
              )}
            </div>
          </div>

          {/* KPI 2: Top Mood */}
          <div className="rounded-[16px] border-[1.5px] border-[#232721] dark:border-[#333931] bg-[#FFFDF9] dark:bg-[#1C1F1B] zine-shadow-sm p-3.5 sm:p-4 flex flex-col justify-between gap-2">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-muted-ink">
                Top Mood
              </span>
              {kpis.top_mood && (
                <MoodFaceSvg
                  mood={kpis.top_mood}
                  className="w-7 h-7 shrink-0"
                />
              )}
            </div>
            <div className="flex items-baseline justify-between gap-2">
              {kpis.top_mood ? (
                <>
                  <span className="font-headline text-[22px] sm:text-[24px] font-semibold tracking-[-0.02em] text-ink">
                    {NEW_MOOD_META[kpis.top_mood].label}
                  </span>
                  <span className="text-[12px] font-semibold text-muted-ink tabular-nums">
                    {kpis.top_mood_percent}% of days
                  </span>
                </>
              ) : (
                <span className="font-headline text-[22px] font-semibold text-muted-ink">
                  —
                </span>
              )}
            </div>
          </div>

          {/* KPI 3: Avg Energy */}
          <div className="rounded-[16px] border-[1.5px] border-[#232721] dark:border-[#333931] bg-[#FFFDF9] dark:bg-[#1C1F1B] zine-shadow-sm p-3.5 sm:p-4 flex flex-col justify-between gap-2">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-muted-ink">
                Avg Energy
              </span>
              <EnergyBatteryIcon
                level={avgEnergyLevel}
                className="w-5 h-6 shrink-0"
              />
            </div>
            <div className="flex items-baseline justify-between gap-2">
              {kpis.avg_energy !== null && kpis.avg_energy_label ? (
                <>
                  <span className="font-headline text-[20px] sm:text-[22px] font-semibold tracking-[-0.02em] text-ink truncate">
                    {kpis.avg_energy_label}
                  </span>
                  <span className="text-[12px] font-semibold text-muted-ink tabular-nums shrink-0">
                    <NumberFlow value={kpis.avg_energy} /> / 5
                  </span>
                </>
              ) : (
                <span className="font-headline text-[22px] font-semibold text-muted-ink">
                  —
                </span>
              )}
            </div>
          </div>

          {/* KPI 4: Avg Sleep */}
          <div className="rounded-[16px] border-[1.5px] border-[#232721] dark:border-[#333931] bg-[#FFFDF9] dark:bg-[#1C1F1B] zine-shadow-sm p-3.5 sm:p-4 flex flex-col justify-between gap-2">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-muted-ink">
                Avg Sleep
              </span>
              <SolarDuotone.Moon className="w-5 h-5 text-[#4A6CF7] shrink-0" />
            </div>
            <div className="flex items-baseline gap-1">
              {kpis.avg_sleep_hours !== null ? (
                <div className="flex items-baseline gap-1 tabular-nums">
                  <span className="font-headline text-[24px] sm:text-[26px] font-semibold tracking-[-0.02em] text-ink">
                    <NumberFlow value={kpis.avg_sleep_hours} />
                  </span>
                  <span className="text-[12px] font-semibold text-muted-ink">
                    hrs
                  </span>
                </div>
              ) : (
                <span className="font-headline text-[22px] font-semibold text-muted-ink">
                  —
                </span>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* 2. DETAILED GITHUB-LIKE GRAPH */}
      <YearInPixelsCard days={activity_graph_365d} isDark={isDark} />

      {/* 3. 4-IN-1 TRENDS GRAPH + HEALTHY SLEEP SWEET-SPOT */}
      <TrendsChartCard series={daily_series} isDark={isDark} />

      {/* 4. ROW A: MOOD DONUT RING + ENERGY BATTERY TOWERS */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <MoodDonutCard breakdown={mood_breakdown} isDark={isDark} />
        <EnergyTowersCard breakdown={energy_breakdown} />
      </div>

      {/* 5. ROW B: EMOTION BUBBLE CLUSTER + SKY & MOOD WEATHER TILES */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <EmotionClusterCard emotions={top_emotions} balance={emotion_balance} />
        <WeatherScoreTilesCard weatherStats={weather_stats} />
      </div>

      {/* 6. ROW C: SMART CORRELATIONS ("WHAT SHAPES YOUR DAYS") */}
      <section className="flex flex-col gap-3">
        <div className="flex items-baseline justify-between gap-2">
          <h2 className="font-headline text-[17px] sm:text-[18px] font-semibold tracking-[-0.02em] text-ink">
            What Shapes Your Days
          </h2>
          <span className="text-[12px] text-muted-ink">
            Computed privately from your history
          </span>
        </div>

        {correlations.items.length === 0 ? (
          <div className="rounded-[14px] border border-dashed border-paper-grid bg-card-surface/70 px-4 py-3 text-[13px] text-muted-ink">
            {correlations.days_needed > 0
              ? `Log ${correlations.days_needed} more ${
                  correlations.days_needed === 1 ? "day" : "days"
                } with ratings, sleep, or energy to uncover personal patterns.`
              : "Keep logging sleep, energy, and weather — your personal correlations will appear here automatically."}
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
            {correlations.items.map((item) => (
              <div
                key={item.id}
                className={`rounded-[14px] border-[1.5px] p-4 flex flex-col gap-1.5 ${
                  CORRELATION_TONES[item.tone]
                }`}
              >
                <h3 className="font-headline text-[15px] font-semibold text-ink leading-snug">
                  {item.title}
                </h3>
                <p className="text-[12.5px] text-muted-ink leading-relaxed">
                  {item.detail}
                </p>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* 7. ROW D: INTEGRATED WEEKLY / MONTHLY / YEARLY RECAPS */}
      <RecapsTabView recaps={recaps} />
    </div>
  );
}
