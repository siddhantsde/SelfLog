"use client";

import React, { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { motion } from "framer-motion";
import { Mic } from "lucide-react";
import { SILKY_EASE } from "@/components/shell/PageTransition";

export interface UsageDayPoint {
  date: string;
  word_count: number;
  has_entry: boolean;
  has_voice: boolean;
  audio_duration_sec: number;
  has_photo: boolean;
  habits_done: number;
  chapter_title: string | null;
  mood: string | null;
  activity_score: number;
}

export interface LifetimeStats {
  total_pages: number;
  total_words: number;
  total_voice_clips: number;
  current_streak: number;
  best_streak: number;
  streak_freezes_available: number;
}

interface WritingActivityChartProps {
  series30d: UsageDayPoint[];
  lifetimeStats: LifetimeStats;
  todayKey: string;
}

function formatShortDate(dateKey: string): string {
  const [y, m, d] = dateKey.split("-").map(Number);
  const dt = new Date(y, (m || 1) - 1, d || 1);
  return dt.toLocaleDateString("en-US", {
    weekday: "short",
    month: "short",
    day: "numeric",
  });
}

function formatAxisDay(dateKey: string, range: 7 | 14): string {
  const [y, m, d] = dateKey.split("-").map(Number);
  const dt = new Date(y, (m || 1) - 1, d || 1);
  if (range === 7) {
    return dt.toLocaleDateString("en-US", { weekday: "short" });
  }
  return dt.toLocaleDateString("en-US", { month: "short", day: "numeric" });
}

export function WritingActivityChart({
  series30d,
  lifetimeStats,
  todayKey,
}: WritingActivityChartProps) {
  const router = useRouter();
  const [range, setRange] = useState<7 | 14>(7);
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);

  const visibleSeries = useMemo(() => {
    return range === 7 ? series30d.slice(-7) : series30d.slice(-14);
  }, [series30d, range]);

  const maxWords = useMemo(() => {
    const rawMax = Math.max(
      0,
      ...visibleSeries.map((d) =>
        d.word_count > 0 ? d.word_count : d.has_entry ? 25 : 0
      )
    );
    if (rawMax === 0) return 200;
    const step = rawMax <= 100 ? 50 : 100;
    return Math.ceil(rawMax / step) * step;
  }, [visibleSeries]);

  const hasAnyWords = useMemo(
    () => visibleSeries.some((d) => d.word_count > 0 || d.has_entry),
    [visibleSeries]
  );

  const activeBar = hoveredIdx !== null ? visibleSeries[hoveredIdx] ?? null : null;

  return (
    <article className="w-full rounded-[14px] bg-card-surface zine-border zine-shadow p-5 md:p-6 flex flex-col gap-3.5">
      {/* Header Row */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-col">
          <h2 className="font-headline text-[21px] leading-[26px] font-bold text-ink">
            Your Writing Activity
          </h2>
          <span className="text-[12px] font-medium text-muted-ink">
            Words written each day
          </span>
        </div>

        <div className="inline-grid grid-cols-2 rounded-full zine-border bg-paper-bg p-0.5 gap-0.5 shrink-0">
          {([7, 14] as const).map((r) => {
            const active = range === r;
            return (
              <button
                key={r}
                type="button"
                onClick={() => {
                  setRange(r);
                  setHoveredIdx(null);
                }}
                className={`relative rounded-full px-3 py-1 text-[11px] font-bold transition-colors ${
                  active ? "text-on-marigold" : "text-muted-ink"
                }`}
              >
                {active && (
                  <motion.span
                    layoutId="writingActivityRange"
                    className="absolute inset-0 rounded-full bg-marigold zine-border"
                    transition={{ duration: 0.2, ease: SILKY_EASE }}
                  />
                )}
                <span className="relative z-10">{r} Days</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* STRICTLY FIXED-HEIGHT (h-9) INFO STRIP — Zero hover jump */}
      <div className="h-9 rounded-[10px] bg-paper-bg zine-border px-3 flex items-center justify-between gap-2 text-[12px] overflow-hidden">
        {activeBar ? (
          <>
            <div className="flex items-center gap-2 min-w-0">
              <span className="font-bold text-ink tabular-nums shrink-0">
                {formatShortDate(activeBar.date)}
              </span>
              <span className="text-muted-ink">·</span>
              <span className="font-bold text-ink tabular-nums shrink-0">
                {activeBar.word_count} words
              </span>
              {activeBar.has_voice && (
                <span className="hidden sm:inline-flex items-center gap-1 text-[11px] font-bold text-forest shrink-0">
                  · <Mic className="w-3 h-3" /> Voice saved
                </span>
              )}
            </div>
            {activeBar.has_entry || activeBar.word_count > 0 ? (
              <span className="text-[11px] font-bold text-forest shrink-0">
                Click to open →
              </span>
            ) : (
              <span className="text-[11px] text-muted-ink shrink-0">
                No entry
              </span>
            )}
          </>
        ) : (
          <div className="flex items-center gap-2 text-ink font-bold tabular-nums truncate">
            <span>
              {lifetimeStats.total_pages}{" "}
              {lifetimeStats.total_pages === 1 ? "page" : "pages"} written
            </span>
            <span className="text-muted-ink">·</span>
            <span>{lifetimeStats.total_words.toLocaleString()} total words</span>
            <span className="text-muted-ink">·</span>
            <span>
              {lifetimeStats.total_voice_clips}{" "}
              {lifetimeStats.total_voice_clips === 1
                ? "voice note"
                : "voice notes"}
            </span>
          </div>
        )}
      </div>

      {/* LOCKED-HEIGHT PLOT AREA (h-[170px]) */}
      <div className="relative h-[170px] flex gap-2.5 pt-4 select-none">
        {/* Y-Axis Word Numbers */}
        <div className="w-8 h-[132px] flex flex-col justify-between items-end text-[10px] font-bold text-muted-ink tabular-nums shrink-0">
          <span>{maxWords}</span>
          <span>{Math.round(maxWords / 2)}</span>
          <span>0</span>
        </div>

        {/* Plot Frame + Bars */}
        <div className="relative flex-1 flex flex-col justify-between">
          {/* 3 Horizontal Dashed Guides */}
          <div
            className="absolute inset-x-0 top-0 h-[132px] pointer-events-none flex flex-col justify-between"
            aria-hidden="true"
          >
            <div className="w-full border-t border-dashed border-paper-grid" />
            <div className="w-full border-t border-dashed border-paper-grid" />
            <div className="w-full border-t border-outline" />
          </div>

          {!hasAnyWords && (
            <div className="absolute inset-x-2 top-0 h-[132px] flex items-center justify-center pointer-events-none z-10">
              <p className="rounded-full bg-card-surface/95 zine-dashed px-3.5 py-1.5 text-[12px] font-medium text-muted-ink text-center">
                Nothing written yet. Talk or write today to see your first bar
                grow.
              </p>
            </div>
          )}

          {/* Vertical Bars */}
          <div
            className="relative z-10 h-[132px] grid items-end gap-1.5 sm:gap-2 px-1"
            style={{
              gridTemplateColumns: `repeat(${Math.max(
                1,
                visibleSeries.length
              )}, minmax(0, 1fr))`,
            }}
          >
            {visibleSeries.map((day, idx) => {
              const isToday = day.date === todayKey;
              const isActive = day.word_count > 0 || day.has_entry;
              const isHovered = hoveredIdx === idx;
              const displayWords =
                day.word_count > 0 ? day.word_count : day.has_entry ? 20 : 0;
              const heightPct = isActive
                ? Math.max(10, Math.min(100, (displayWords / maxWords) * 100))
                : 0;

              return (
                <button
                  key={day.date}
                  type="button"
                  onMouseEnter={() => setHoveredIdx(idx)}
                  onMouseLeave={() => setHoveredIdx(null)}
                  onClick={() => {
                    if (isActive) {
                      router.push(`/journal?date=${day.date}`);
                    } else {
                      setHoveredIdx(idx);
                    }
                  }}
                  aria-label={`${formatShortDate(day.date)}: ${day.word_count} words`}
                  className={`relative h-full flex flex-col justify-end items-center group focus:outline-none ${
                    isActive ? "cursor-pointer" : "cursor-default"
                  }`}
                >
                  {/* Exact word count shown cleanly inside existing height when hovered */}
                  {isHovered && isActive && (
                    <span className="text-[10px] font-bold text-ink tabular-nums mb-0.5 leading-none">
                      {day.word_count}
                    </span>
                  )}

                  {isActive ? (
                    <motion.div
                      key={`${range}-${day.date}`}
                      initial={{ height: 0 }}
                      animate={{ height: `${heightPct}%` }}
                      transition={{ duration: 0.35, ease: SILKY_EASE }}
                      className={`w-full max-w-[34px] rounded-t-[6px] zine-border transition-transform ${
                        isToday
                          ? "bg-marigold"
                          : "bg-sage"
                      } ${isHovered ? "-translate-y-0.5 brightness-105" : ""}`}
                    />
                  ) : (
                    <span className="w-full max-w-[26px] h-[4px] rounded-full border border-dashed border-muted-ink/40 mb-[1px]" />
                  )}
                </button>
              );
            })}
          </div>

          {/* Date Labels Underneath */}
          <div
            className="grid gap-1 text-center pt-1.5"
            style={{
              gridTemplateColumns: `repeat(${Math.max(
                1,
                visibleSeries.length
              )}, minmax(0, 1fr))`,
            }}
          >
            {visibleSeries.map((day, idx) => {
              const isToday = day.date === todayKey;
              const showLabel =
                range === 7 ||
                idx === 0 ||
                idx === visibleSeries.length - 1 ||
                idx % 3 === 0;
              return (
                <span
                  key={`lbl-${day.date}`}
                  className={`text-[10px] font-bold tabular-nums truncate ${
                    isToday ? "text-ink" : "text-muted-ink"
                  }`}
                >
                  {showLabel
                    ? isToday
                      ? "Today"
                      : formatAxisDay(day.date, range)
                    : ""}
                </span>
              );
            })}
          </div>
        </div>
      </div>
    </article>
  );
}
