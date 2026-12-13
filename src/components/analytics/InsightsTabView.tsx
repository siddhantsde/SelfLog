"use client";

import React from "react";
import dynamic from "next/dynamic";
import NumberFlow from "@number-flow/react";
import { SolarDuotone } from "@/components/icons/SolarIcons";
import { MoodFaceSvg } from "@/components/book/MoodFaceSvg";
import {
  ENERGY_OPTIONS,
  EnergyBatteryIcon,
} from "@/components/journal/EnergyBatteryIcon";
import {
  ANALYTICS_EMOTIONS,
  AnalyticsWeatherIcon,
  NEW_MOOD_META,
} from "./AnalyticsIcons";
import { YearInPixelsCard } from "./YearInPixelsCard";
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
    weather_stats,
    correlations,
    activity_graph_365d,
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

  const totalMoodCount = mood_breakdown.reduce((s, m) => s + m.count, 0);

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
            {kpis.days_logged} {kpis.days_logged === 1 ? "day" : "days"} logged ·{" "}
            {kpis.total_words.toLocaleString()} words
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

      {/* 3. 4-IN-1 TRENDS GRAPH */}
      <TrendsChartCard series={daily_series} isDark={isDark} />

      {/* 4. MOOD ANALYTICS + ENERGY ANALYTICS */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {/* Left: Mood Analytics */}
        <section className="rounded-[16px] border-[1.5px] border-[#232721] dark:border-[#333931] bg-[#FFFDF9] dark:bg-[#1C1F1B] zine-shadow p-4 sm:p-5 flex flex-col gap-3.5">
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-headline text-[17px] font-semibold tracking-[-0.02em] text-ink">
              Mood Breakdown
            </h2>
            <span className="text-[12px] font-medium text-muted-ink tabular-nums">
              {totalMoodCount} logged
            </span>
          </div>

          {totalMoodCount > 0 && (
            <div className="h-2.5 w-full rounded-full overflow-hidden bg-paper-bg border border-[#232721]/15 dark:border-[#333931] flex">
              {mood_breakdown.map((m) =>
                m.count > 0 ? (
                  <div
                    key={m.mood}
                    style={{
                      width: `${m.percent}%`,
                      backgroundColor: NEW_MOOD_META[m.mood].color,
                    }}
                    title={`${m.label}: ${m.percent}%`}
                  />
                ) : null
              )}
            </div>
          )}

          <div className="flex flex-col gap-2.5">
            {mood_breakdown.map((m) => {
              const color = NEW_MOOD_META[m.mood].color;
              return (
                <div
                  key={m.mood}
                  className="flex items-center gap-2.5 text-[12.5px]"
                >
                  <MoodFaceSvg mood={m.mood} className="w-6 h-6 shrink-0" />
                  <span className="w-16 font-semibold text-ink shrink-0">
                    {m.label}
                  </span>
                  <div className="flex-1 h-2.5 rounded-full bg-paper-bg overflow-hidden">
                    <div
                      className="h-full rounded-full transition-[width] duration-300"
                      style={{
                        width: `${m.percent}%`,
                        backgroundColor: color,
                      }}
                    />
                  </div>
                  <span className="w-14 text-right font-semibold text-muted-ink tabular-nums shrink-0">
                    {m.count} ({m.percent}%)
                  </span>
                </div>
              );
            })}
          </div>
        </section>

        {/* Right: Energy Analytics */}
        <section className="rounded-[16px] border-[1.5px] border-[#232721] dark:border-[#333931] bg-[#FFFDF9] dark:bg-[#1C1F1B] zine-shadow p-4 sm:p-5 flex flex-col gap-3.5">
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-headline text-[17px] font-semibold tracking-[-0.02em] text-ink">
              Energy Levels
            </h2>
            <span className="text-[12px] font-medium text-muted-ink tabular-nums">
              {energy_breakdown.reduce((s, e) => s + e.count, 0)} logged
            </span>
          </div>

          <div className="flex flex-col gap-2.5">
            {energy_breakdown.map((e) => {
              const opt = ENERGY_OPTIONS.find((o) => o.value === e.level);
              return (
                <div
                  key={e.level}
                  className="flex items-center gap-2.5 text-[12.5px]"
                >
                  <EnergyBatteryIcon
                    level={e.level}
                    className="w-5 h-6 shrink-0"
                  />
                  <span className="w-24 font-semibold text-ink shrink-0 truncate">
                    {e.label}
                  </span>
                  <div className="flex-1 h-2.5 rounded-full bg-paper-bg overflow-hidden">
                    <div
                      className="h-full rounded-full transition-[width] duration-300"
                      style={{
                        width: `${e.percent}%`,
                        backgroundColor: opt?.barColor ?? "#7BC257",
                      }}
                    />
                  </div>
                  <span className="w-14 text-right font-semibold text-muted-ink tabular-nums shrink-0">
                    {e.count} ({e.percent}%)
                  </span>
                </div>
              );
            })}
          </div>
        </section>
      </div>

      {/* 5. EMOTIONS + WEATHER ANALYTICS */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {/* Left: Top Emotions */}
        <section className="rounded-[16px] border-[1.5px] border-[#232721] dark:border-[#333931] bg-[#FFFDF9] dark:bg-[#1C1F1B] zine-shadow p-4 sm:p-5 flex flex-col gap-3.5">
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-headline text-[17px] font-semibold tracking-[-0.02em] text-ink">
              Top Emotions
            </h2>
            <span className="text-[12px] font-medium text-muted-ink">
              12 emotion tags
            </span>
          </div>

          {top_emotions.length === 0 ? (
            <div className="flex-1 min-h-[140px] flex items-center justify-center text-center rounded-[12px] border border-dashed border-paper-grid bg-paper-bg/50 p-4">
              <p className="text-[13px] text-muted-ink">
                Tap emotion tags in Quick Journal to see what shows up most.
              </p>
            </div>
          ) : (
            <div className="flex flex-col gap-2.5">
              {top_emotions.slice(0, 6).map((em) => {
                const meta = ANALYTICS_EMOTIONS[em.id];
                const Icon = meta?.Icon ?? SolarDuotone.Heart;
                const color = meta?.color ?? "#2D533E";
                return (
                  <div
                    key={em.id}
                    className="flex items-center gap-2.5 text-[12.5px]"
                  >
                    <Icon
                      className="w-5 h-5 shrink-0"
                      style={{ color }}
                    />
                    <span className="w-24 font-semibold text-ink shrink-0 truncate">
                      {em.label}
                    </span>
                    <div className="flex-1 h-2.5 rounded-full bg-paper-bg overflow-hidden">
                      <div
                        className="h-full rounded-full transition-[width] duration-300"
                        style={{
                          width: `${Math.min(100, em.percent)}%`,
                          backgroundColor: color,
                        }}
                      />
                    </div>
                    <span className="w-16 text-right font-semibold text-muted-ink tabular-nums shrink-0">
                      {em.count}d ({em.percent}%)
                    </span>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        {/* Right: Weather & Mood */}
        <section className="rounded-[16px] border-[1.5px] border-[#232721] dark:border-[#333931] bg-[#FFFDF9] dark:bg-[#1C1F1B] zine-shadow p-4 sm:p-5 flex flex-col gap-3.5">
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-headline text-[17px] font-semibold tracking-[-0.02em] text-ink">
              Weather &amp; Mood
            </h2>
            {weather_stats.most_visited_city && (
              <span className="text-[12px] font-medium text-muted-ink truncate max-w-[160px]">
                Top city: {weather_stats.most_visited_city}
              </span>
            )}
          </div>

          {weather_stats.conditions.length === 0 ? (
            <div className="flex-1 min-h-[140px] flex items-center justify-center text-center rounded-[12px] border border-dashed border-paper-grid bg-paper-bg/50 p-4">
              <p className="text-[13px] text-muted-ink">
                Add Location &amp; Weather in Quick Journal to unlock weather
                insights.
              </p>
            </div>
          ) : (
            <div className="flex flex-col gap-2.5">
              {weather_stats.conditions.slice(0, 5).map((w) => (
                <div
                  key={w.icon_key}
                  className="flex items-center justify-between gap-3 rounded-[10px] border border-[#232721]/12 dark:border-[#333931] bg-paper-bg/60 px-3 py-2"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <AnalyticsWeatherIcon
                      iconKey={w.icon_key}
                      className="w-5 h-5 shrink-0"
                    />
                    <div className="flex flex-col min-w-0">
                      <span className="text-[13px] font-semibold text-ink truncate">
                        {w.label}
                      </span>
                      <span className="text-[11px] text-muted-ink tabular-nums">
                        {w.count} {w.count === 1 ? "day" : "days"}
                        {w.avg_temp_c !== null ? ` · ${w.avg_temp_c}°C avg` : ""}
                      </span>
                    </div>
                  </div>

                  {w.avg_day_score !== null && (
                    <span className="rounded-full bg-[#E6F3E8] text-[#1D5231] dark:bg-[#1D3125] dark:text-[#8CD49B] px-2.5 py-0.5 text-[11.5px] font-bold tabular-nums shrink-0">
                      {w.avg_day_score}/10 avg
                    </span>
                  )}
                </div>
              ))}
            </div>
          )}
        </section>
      </div>

      {/* 6. SMART CORRELATIONS ("WHAT SHAPES YOUR DAYS") */}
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
    </div>
  );
}
