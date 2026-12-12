"use client";

import React from "react";
import Link from "next/link";
import { SolarDuotone } from "@/components/icons/SolarIcons";
import { MoodFaceSvg } from "@/components/book/MoodFaceSvg";
import { formatDisplayDate } from "@/lib/date-utils";
import type { HallOfFameData } from "./types";

export function HallOfFameGrid({
  hallOfFame,
}: {
  hallOfFame: HallOfFameData;
}) {
  const { best_day, longest_page, biggest_plot_twist, best_streak_record } =
    hallOfFame;

  return (
    <section aria-label="Your hall of fame" className="flex flex-col gap-2.5">
      <div className="flex items-center gap-2">
        <SolarDuotone.Trophy className="w-5 h-5 text-[#D9A438]" />
        <h2 className="font-headline text-[18px] font-semibold tracking-[-0.02em] text-ink">
          Your Hall of Fame
        </h2>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
        {/* 1. Best Day Ever */}
        {best_day ? (
          <Link
            href={`/journal?date=${best_day.date}`}
            className="rounded-[16px] bg-card-surface zine-border zine-shadow-sm p-4 flex flex-col justify-between gap-3 hover:-translate-y-0.5 transition-transform"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-bold uppercase tracking-wider text-muted-ink">
                Best Day Ever
              </span>
              <span className="rounded-full bg-[#F4CE65] dark:bg-[#E2BE5C] text-[#232721] zine-border px-2 py-0.5 text-[11px] font-extrabold tabular-nums">
                {best_day.day_score}/10
              </span>
            </div>

            <div className="flex items-center gap-2.5">
              {best_day.preview_photo_url ? (
                <img
                  src={best_day.preview_photo_url}
                  alt="Best day memory"
                  className="w-10 h-10 rounded-[8px] zine-border object-cover shrink-0"
                />
              ) : (
                <MoodFaceSvg mood={best_day.mood} className="w-9 h-9 shrink-0" />
              )}
              <div className="min-w-0">
                <p className="text-[13.5px] font-bold text-ink truncate">
                  {best_day.chapter_title || formatDisplayDate(best_day.date)}
                </p>
                <p className="text-[11.5px] text-muted-ink tabular-nums">
                  {formatDisplayDate(best_day.date)}
                </p>
              </div>
            </div>
          </Link>
        ) : (
          <div className="rounded-[16px] bg-card-surface/75 zine-dashed p-4 flex flex-col justify-between gap-2">
            <span className="text-[11px] font-bold uppercase tracking-wider text-muted-ink">
              Best Day Ever
            </span>
            <p className="text-[12.5px] text-muted-ink">
              Rate a day in Journal to crown your best day.
            </p>
          </div>
        )}

        {/* 2. Longest Page Written */}
        {longest_page ? (
          <Link
            href={`/journal?date=${longest_page.date}`}
            className="rounded-[16px] bg-card-surface zine-border zine-shadow-sm p-4 flex flex-col justify-between gap-3 hover:-translate-y-0.5 transition-transform"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-bold uppercase tracking-wider text-muted-ink">
                Longest Page
              </span>
              <span className="rounded-full bg-[#E7F0FA] dark:bg-[#1D252E] text-ink zine-border px-2 py-0.5 text-[11px] font-extrabold tabular-nums">
                {longest_page.word_count.toLocaleString()} words
              </span>
            </div>

            <div className="min-w-0">
              <p className="text-[13.5px] font-bold text-ink truncate">
                {longest_page.chapter_title ||
                  formatDisplayDate(longest_page.date)}
              </p>
              <p className="text-[11.5px] text-muted-ink tabular-nums">
                {formatDisplayDate(longest_page.date)}
              </p>
            </div>
          </Link>
        ) : (
          <div className="rounded-[16px] bg-card-surface/75 zine-dashed p-4 flex flex-col justify-between gap-2">
            <span className="text-[11px] font-bold uppercase tracking-wider text-muted-ink">
              Longest Page
            </span>
            <p className="text-[12.5px] text-muted-ink">
              Write in Journal to set your personal word record.
            </p>
          </div>
        )}

        {/* 3. Biggest Plot Twist */}
        {biggest_plot_twist ? (
          <Link
            href={`/journal?date=${biggest_plot_twist.to_date}`}
            className="rounded-[16px] bg-card-surface zine-border zine-shadow-sm p-4 flex flex-col justify-between gap-3 hover:-translate-y-0.5 transition-transform"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-bold uppercase tracking-wider text-muted-ink">
                Biggest Plot Twist
              </span>
              <span className="rounded-full bg-sage/55 text-ink px-2 py-0.5 text-[11px] font-extrabold tabular-nums">
                +{biggest_plot_twist.jump} jump
              </span>
            </div>

            <div>
              <p className="text-[14px] font-bold text-ink tabular-nums">
                {biggest_plot_twist.from_score}/10 →{" "}
                {biggest_plot_twist.to_score}/10
              </p>
              <p className="text-[11.5px] text-muted-ink tabular-nums">
                {formatDisplayDate(biggest_plot_twist.to_date)}
              </p>
            </div>
          </Link>
        ) : (
          <div className="rounded-[16px] bg-card-surface/75 zine-dashed p-4 flex flex-col justify-between gap-2">
            <span className="text-[11px] font-bold uppercase tracking-wider text-muted-ink">
              Biggest Plot Twist
            </span>
            <p className="text-[12.5px] text-muted-ink">
              Still writing your comeback story.
            </p>
          </div>
        )}

        {/* 4. All-Time Best Streak */}
        <div className="rounded-[16px] bg-card-surface zine-border zine-shadow-sm p-4 flex flex-col justify-between gap-3">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-bold uppercase tracking-wider text-muted-ink">
              All-Time Best Streak
            </span>
            <span className="inline-flex items-center gap-1 rounded-full bg-[#FDEBC8] text-[#9A3412] dark:bg-[#382516] dark:text-[#FDBA74] px-2 py-0.5 text-[10.5px] font-bold tabular-nums">
              <SolarDuotone.Fire className="w-3 h-3 text-[#EA580C]" />
              {best_streak_record.best_streak}d
            </span>
          </div>

          <div>
            <p className="text-[14px] font-bold text-ink tabular-nums">
              {best_streak_record.best_streak}{" "}
              {best_streak_record.best_streak === 1 ? "day" : "days"} in a row
            </p>
            <p className="text-[11.5px] text-muted-ink tabular-nums">
              {best_streak_record.total_days}{" "}
              {best_streak_record.total_days === 1 ? "day" : "days"} captured
              total
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}
