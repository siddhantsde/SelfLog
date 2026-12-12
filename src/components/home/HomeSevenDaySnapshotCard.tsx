"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { SolarDuotone } from "@/components/icons/SolarIcons";
import { MoodFaceSvg, normalizeBookMood } from "@/components/book/MoodFaceSvg";
import { formatDisplayDate } from "@/lib/date-utils";

export interface HomeDayPoint {
  date: string;
  word_count: number;
  has_entry: boolean;
  has_voice: boolean;
  has_photo: boolean;
  mood?: string | null;
  day_score?: number | null;
  sleep_hours?: number | null;
  screen_time_min?: number | null;
}

export interface Home7dSummary {
  avg_day_score: number | null;
  avg_sleep_hours: number | null;
  avg_screen_time_min: number | null;
}

type SnapshotTab = "activity" | "mood" | "vitals";

function formatShortDay(dateKey: string): string {
  const [y, m, d] = dateKey.split("-").map(Number);
  const dt = new Date(y, (m || 1) - 1, d || 1);
  return dt.toLocaleDateString("en-US", { weekday: "short" }).slice(0, 3);
}

function formatScreenMin(min: number): string {
  const h = Math.floor(min / 60);
  const m = min % 60;
  if (h > 0 && m > 0) return `${h}h ${m}m`;
  if (h > 0) return `${h}h`;
  return `${m}m`;
}

export function HomeSevenDaySnapshotCard({
  series7d,
  summary,
  todayKey,
}: {
  series7d: HomeDayPoint[];
  summary?: Home7dSummary;
  todayKey: string;
}) {
  const [tab, setTab] = useState<SnapshotTab>("activity");

  const days = useMemo(() => series7d.slice(-7), [series7d]);

  const activeDaysCount = useMemo(
    () => days.filter((d) => d.has_entry || d.word_count > 0).length,
    [days]
  );

  const totalWords7d = useMemo(
    () => days.reduce((sum, d) => sum + d.word_count, 0),
    [days]
  );

  const maxWords = useMemo(() => {
    const m = Math.max(...days.map((d) => d.word_count), 0);
    return Math.max(40, m);
  }, [days]);

  return (
    <section
      aria-label="Last 7 days snapshot"
      className="w-full h-full min-h-[214px] rounded-[14px] bg-card-surface zine-border zine-shadow p-4 sm:p-5 flex flex-col justify-between gap-3"
    >
      {/* Header Row */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <h2 className="font-headline text-base sm:text-[17px] font-semibold tracking-[-0.02em] text-ink">
            Last 7 Days
          </h2>
          <Link
            href="/analytics"
            className="text-[11px] font-bold text-muted-ink hover:text-ink transition-colors"
          >
            All →
          </Link>
        </div>

        {/* 3-Pill Switcher */}
        <div className="inline-flex items-center rounded-full bg-paper-bg zine-border p-0.5 gap-0.5">
          {(
            [
              { id: "activity", label: "Activity" },
              { id: "mood", label: "Mood" },
              { id: "vitals", label: "Vitals" },
            ] as const
          ).map((t) => {
            const active = tab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setTab(t.id)}
                className={`rounded-full px-2.5 py-1 text-[11px] font-bold transition-colors ${
                  active
                    ? "bg-marigold text-on-marigold zine-border"
                    : "text-muted-ink hover:text-ink"
                }`}
              >
                {t.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* 1. ACTIVITY VIEW */}
      {tab === "activity" && (
        <div className="flex flex-col justify-between gap-3 flex-1">
          <div className="flex items-end justify-between gap-2 h-[96px] pt-2">
            {days.map((d) => {
              const isToday = d.date === todayKey;
              const isLogged = d.has_entry || d.word_count > 0;
              const pct = isLogged
                ? Math.max(16, Math.round((d.word_count / maxWords) * 100))
                : 8;

              return (
                <Link
                  key={d.date}
                  href={`/journal?date=${d.date}`}
                  title={`${formatDisplayDate(d.date)} · ${d.word_count} words`}
                  className="group flex-1 flex flex-col items-center justify-end gap-1.5 h-full"
                >
                  <div className="w-full max-w-[28px] flex-1 flex items-end justify-center">
                    <span
                      style={{ height: `${pct}%` }}
                      className={`w-full rounded-t-[6px] transition-opacity group-hover:opacity-80 ${
                        isLogged
                          ? isToday
                            ? "bg-[#F4CE65] dark:bg-[#E2BE5C] border-[1.5px] border-[#232721] dark:border-[#3A4138]"
                            : "bg-[#A8C98E] dark:bg-[#7BA870] border-[1.5px] border-[#232721] dark:border-[#3A4138]"
                          : "bg-paper-grid/70 rounded-full"
                      }`}
                    />
                  </div>
                  <span
                    className={`text-[10.5px] font-bold tabular-nums ${
                      isToday ? "text-ink" : "text-muted-ink"
                    }`}
                  >
                    {formatShortDay(d.date)}
                  </span>
                </Link>
              );
            })}
          </div>

          <div className="flex items-center justify-between text-[12px] font-semibold text-muted-ink pt-2 border-t border-paper-grid tabular-nums">
            <span>
              <strong className="text-ink">{activeDaysCount}/7</strong> days
              logged
            </span>
            <span>
              <strong className="text-ink">
                {totalWords7d.toLocaleString()}
              </strong>{" "}
              words
            </span>
          </div>
        </div>
      )}

      {/* 2. MOOD VIEW */}
      {tab === "mood" && (
        <div className="flex flex-col justify-between gap-3 flex-1">
          <div className="flex items-baseline justify-between">
            <span className="text-[12px] font-semibold text-muted-ink">
              Avg Day Rating
            </span>
            <span className="font-headline text-[24px] font-bold text-ink tabular-nums">
              {summary?.avg_day_score !== null &&
              summary?.avg_day_score !== undefined
                ? `${summary.avg_day_score.toFixed(1)} / 10`
                : "—"}
            </span>
          </div>

          <div className="grid grid-cols-7 gap-1.5 items-center pt-1">
            {days.map((d) => {
              const normMood = normalizeBookMood(d.mood);
              const isToday = d.date === todayKey;
              return (
                <Link
                  key={d.date}
                  href={`/journal?date=${d.date}`}
                  title={`${formatDisplayDate(d.date)}${
                    d.day_score ? ` · ${d.day_score}/10` : ""
                  }`}
                  className="flex flex-col items-center gap-1.5 py-1 rounded-[10px] hover:bg-paper-bg transition-colors"
                >
                  <div className="w-8 h-8 flex items-center justify-center">
                    {normMood ? (
                      <MoodFaceSvg mood={normMood} className="w-7 h-7" />
                    ) : (
                      <span className="w-2.5 h-2.5 rounded-full bg-paper-grid" />
                    )}
                  </div>
                  <span
                    className={`text-[10.5px] font-bold tabular-nums ${
                      isToday ? "text-ink" : "text-muted-ink"
                    }`}
                  >
                    {formatShortDay(d.date)}
                  </span>
                </Link>
              );
            })}
          </div>
        </div>
      )}

      {/* 3. VITALS VIEW */}
      {tab === "vitals" && (
        <div className="grid grid-cols-2 gap-3 flex-1 items-center py-1">
          <div className="h-full rounded-[12px] bg-paper-bg zine-border p-3.5 flex flex-col justify-between gap-2">
            <div className="flex items-center gap-1.5 text-[11.5px] font-bold text-muted-ink">
              <SolarDuotone.Moon className="w-4 h-4 text-[#4A6CF7]" />
              <span>Avg Sleep</span>
            </div>
            <span className="font-headline text-[24px] font-bold text-ink tabular-nums leading-none">
              {summary?.avg_sleep_hours !== null &&
              summary?.avg_sleep_hours !== undefined
                ? `${summary.avg_sleep_hours.toFixed(1)}h`
                : "—"}
            </span>
          </div>

          <div className="h-full rounded-[12px] bg-paper-bg zine-border p-3.5 flex flex-col justify-between gap-2">
            <div className="flex items-center gap-1.5 text-[11.5px] font-bold text-muted-ink">
              <SolarDuotone.Smartphone className="w-4 h-4 text-[#8E54D1]" />
              <span>Avg Screen</span>
            </div>
            <span className="font-headline text-[24px] font-bold text-ink tabular-nums leading-none">
              {summary?.avg_screen_time_min !== null &&
              summary?.avg_screen_time_min !== undefined
                ? formatScreenMin(summary.avg_screen_time_min)
                : "—"}
            </span>
          </div>
        </div>
      )}
    </section>
  );
}
