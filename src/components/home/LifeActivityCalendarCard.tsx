"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ActivityCalendar } from "react-activity-calendar";
import { useAppContext } from "@/components/providers/AppProviders";
import { formatDisplayDate } from "@/lib/date-utils";

export interface OverallStatsPayload {
  total_days_logged: number;
  total_words: number;
  avg_day_score: number | null;
  avg_sleep_hours: number | null;
  best_streak: number;
}

export interface ContributionPoint {
  date: string;
  count: number;
  level: 0 | 1 | 2 | 3 | 4;
  day_score?: number | null;
  words?: number;
  has_voice?: boolean;
  has_photo?: boolean;
}

export function LifeActivityCalendarCard({
  overallStats,
  contributions,
}: {
  overallStats: OverallStatsPayload;
  contributions: ContributionPoint[];
}) {
  const router = useRouter();
  const { resolvedTheme } = useAppContext();
  const isDark = resolvedTheme === "night";

  const [mounted, setMounted] = useState(false);
  const [hovered, setHovered] = useState<ContributionPoint | null>(null);
  const scrollRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    if (!mounted) return;
    const el = scrollRef.current;
    if (el) {
      el.scrollLeft = el.scrollWidth;
    }
  }, [mounted, contributions.length]);

  const byDate = useMemo(() => {
    const map = new Map<string, ContributionPoint>();
    for (const c of contributions) {
      map.set(c.date, c);
    }
    return map;
  }, [contributions]);

  const activeDaysLastYear = useMemo(
    () => contributions.filter((c) => c.level > 0).length,
    [contributions]
  );

  const hoverLine = useMemo(() => {
    if (!hovered) {
      return "Hover a square to inspect · Click any day to open";
    }
    const parts: string[] = [formatDisplayDate(hovered.date)];
    if (hovered.level === 0) {
      parts.push("No entry logged");
    } else {
      if (hovered.day_score !== null && hovered.day_score !== undefined) {
        parts.push(`${hovered.day_score}/10`);
      }
      if (hovered.words && hovered.words > 0) {
        parts.push(`${hovered.words} words`);
      }
      if (hovered.has_voice) parts.push("Voice");
      if (hovered.has_photo) parts.push("Photo");
    }
    parts.push("Click to open");
    return parts.join(" · ");
  }, [hovered]);

  return (
    <section
      aria-label="Your life activity"
      className="w-full rounded-[16px] border-[1.5px] border-[#232721] dark:border-[#333931] shadow-[2px_3px_0px_#232721] dark:shadow-[2px_3px_0px_#080907] p-4 sm:p-5 bg-[#FFFDF9] dark:bg-[#1C1F1B]"
    >
      {/* Top Header Row */}
      <div className="flex flex-wrap items-center justify-between gap-2 mb-3.5">
        <div className="flex flex-wrap items-center gap-2.5">
          <h2 className="font-headline text-lg sm:text-[19px] font-semibold tracking-[-0.025em] text-ink">
            Your Life Activity
          </h2>
          <span className="inline-flex items-center rounded-full bg-[#F5F2EA] dark:bg-[#161915] border border-[#232721]/15 dark:border-[#333931] px-2.5 py-0.5 text-[11px] font-bold text-muted-ink tabular-nums">
            {activeDaysLastYear} active{" "}
            {activeDaysLastYear === 1 ? "day" : "days"} in the last year
          </span>
        </div>

        <Link
          href="/analytics"
          className="text-[12px] font-bold text-forest dark:text-sage hover:underline whitespace-nowrap"
        >
          Full Analytics →
        </Link>
      </div>

      {/* 4-Stat Compact Inline Bar */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 mb-4">
        <div className="px-3 py-2 rounded-[10px] bg-[#F5F2EA] dark:bg-[#161915] border border-[#232721]/10 dark:border-[#333931] flex flex-col gap-0.5">
          <span className="text-[11px] font-semibold text-muted-ink">
            Days Logged
          </span>
          <span className="font-headline text-[19px] font-bold text-ink tabular-nums leading-tight">
            {overallStats.total_days_logged.toLocaleString()}
          </span>
        </div>

        <div className="px-3 py-2 rounded-[10px] bg-[#F5F2EA] dark:bg-[#161915] border border-[#232721]/10 dark:border-[#333931] flex flex-col gap-0.5">
          <span className="text-[11px] font-semibold text-muted-ink">
            Avg Rating
          </span>
          <span className="font-headline text-[19px] font-bold text-ink tabular-nums leading-tight">
            {overallStats.avg_day_score !== null
              ? `${overallStats.avg_day_score.toFixed(1)}/10`
              : "—"}
          </span>
        </div>

        <div className="px-3 py-2 rounded-[10px] bg-[#F5F2EA] dark:bg-[#161915] border border-[#232721]/10 dark:border-[#333931] flex flex-col gap-0.5">
          <span className="text-[11px] font-semibold text-muted-ink">
            Words Written
          </span>
          <span className="font-headline text-[19px] font-bold text-ink tabular-nums leading-tight">
            {overallStats.total_words.toLocaleString()}
          </span>
        </div>

        <div className="px-3 py-2 rounded-[10px] bg-[#F5F2EA] dark:bg-[#161915] border border-[#232721]/10 dark:border-[#333931] flex flex-col gap-0.5">
          <span className="text-[11px] font-semibold text-muted-ink">
            Best Streak
          </span>
          <span className="font-headline text-[19px] font-bold text-ink tabular-nums leading-tight">
            {overallStats.best_streak}d
          </span>
        </div>
      </div>

      {/* Fixed-Height Hover Readout Line (Zero Layout Shift) */}
      <div className="h-5 flex items-center mb-2">
        <p className="text-[11.5px] font-medium text-muted-ink tabular-nums truncate">
          {hoverLine}
        </p>
      </div>

      {/* GitHub-Style 365-Day Contribution Graph */}
      <div ref={scrollRef} className="w-full overflow-x-auto pb-1">
        {mounted && contributions.length > 0 ? (
          <div className="min-w-max">
            <ActivityCalendar
              data={contributions}
              colorScheme={isDark ? "dark" : "light"}
              theme={{
                light: [
                  "#EAE6DC",
                  "#CBE4B8",
                  "#8FC472",
                  "#4D9152",
                  "#2D533E",
                ],
                dark: [
                  "#242823",
                  "#233F2B",
                  "#326340",
                  "#4D8F5D",
                  "#7BA870",
                ],
              }}
              blockSize={12}
              blockMargin={3}
              blockRadius={3}
              fontSize={11}
              showWeekdayLabels={["mon", "wed", "fri"]}
              showTotalCount={false}
              renderBlock={(block, activity) => {
                const detail = byDate.get(activity.date);
                return React.cloneElement(block, {
                  onMouseEnter: () =>
                    setHovered(
                      detail ?? {
                        date: activity.date,
                        count: activity.count,
                        level: activity.level as 0 | 1 | 2 | 3 | 4,
                      }
                    ),
                  onMouseLeave: () => setHovered(null),
                  onClick: () =>
                    router.push(`/journal?date=${activity.date}`),
                  className:
                    "cursor-pointer transition-opacity hover:opacity-85",
                });
              }}
            />
          </div>
        ) : (
          <div className="h-[132px] w-full rounded-[10px] bg-paper-bg/60 animate-pulse" />
        )}
      </div>
    </section>
  );
}
