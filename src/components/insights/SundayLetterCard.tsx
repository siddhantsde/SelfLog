"use client";

import React from "react";
import Link from "next/link";
import {
  Mail,
  Sparkles,
  Bookmark,
  ChevronLeft,
  ChevronRight,
  Loader2,
  Calendar,
} from "lucide-react";
import { addDaysToDateKey, formatDisplayDate } from "@/lib/date-utils";
import { downloadWeeklyLetterPng } from "@/lib/letter-card-export";
import { useAppContext } from "@/components/providers/AppProviders";

export interface WeeklyLetterItem {
  id: string;
  weekStartDate: string;
  headline: string;
  narrativeBody: string;
  bestDayDate: string | null;
  energyPattern: string | null;
  tasksCompletedCount: number;
  pagesWrittenCount: number;
}

interface SundayLetterCardProps {
  letters: WeeklyLetterItem[];
  activeIndex: number;
  onChangeIndex: (index: number) => void;
  isGenerating: boolean;
  globalSilentPaper: boolean;
  onGenerate: () => void;
}

function formatWeekRange(weekStartDate: string): string {
  const end = addDaysToDateKey(weekStartDate, 6);
  const startLabel = formatDisplayDate(weekStartDate).replace(/^[^,]+,\s*/, "");
  const endLabel = formatDisplayDate(end).replace(/^[^,]+,\s*/, "");
  return `${startLabel} – ${endLabel}`;
}

export function SundayLetterCard({
  letters,
  activeIndex,
  onChangeIndex,
  isGenerating,
  globalSilentPaper,
  onGenerate,
}: SundayLetterCardProps) {
  const { resolvedTheme } = useAppContext();
  const letter = letters[activeIndex] ?? null;

  const hasOlder = activeIndex < letters.length - 1;
  const hasNewer = activeIndex > 0;

  if (!letter) {
    return (
      <article className="relative rounded-[14px] zine-border zine-shadow bg-card-surface p-6 pt-7 md:p-7 flex flex-col gap-5 mt-2">
        <div
          className="washi-tape w-20 h-4 mx-auto -mt-10 mb-0 -rotate-[1deg]"
          aria-hidden="true"
        />
        <header className="flex items-start justify-between gap-3">
          <div>
            <span className="text-[11px] font-bold uppercase tracking-wider text-muted-ink">
              Sunday Life Letter
            </span>
            <h2 className="font-headline text-[24px] leading-[30px] font-bold">
              Your Week in Quiet Review
            </h2>
          </div>
          <span className="w-9 h-9 rounded-full zine-border bg-rail-butter text-ink flex items-center justify-center shrink-0">
            <Mail className="w-4 h-4" />
          </span>
        </header>

        <p className="text-[14px] leading-[22px] text-muted-ink">
          Distill your last 7 days into a warm 5-line keepsake letter—covering
          your biggest win, mood shifts, and energy patterns.
        </p>

        <div>
          <button
            type="button"
            onClick={onGenerate}
            disabled={isGenerating || globalSilentPaper}
            className="inline-flex items-center gap-2 rounded-full zine-border zine-shadow-sm bg-forest text-on-forest px-5 py-2.5 text-[13px] font-bold hover:opacity-95 disabled:opacity-55"
          >
            {isGenerating ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <Sparkles className="w-4 h-4" />
            )}
            <span>
              {isGenerating
                ? "Writing your letter..."
                : globalSilentPaper
                ? "Silent Paper ON — AI Paused"
                : "Generate My First Letter"}
            </span>
          </button>
        </div>
      </article>
    );
  }

  const weekRange = formatWeekRange(letter.weekStartDate);

  return (
    <article className="relative rounded-[14px] zine-border zine-shadow bg-card-surface p-5 pt-7 md:p-7 flex flex-col gap-4 mt-2">
      {/* Translucent Yellow Washi Tape Strip at Top Center */}
      <div
        className="washi-tape w-20 h-4 mx-auto -mt-10 mb-0 -rotate-[1deg]"
        aria-hidden="true"
      />

      <header className="flex items-start justify-between gap-3">
        <div className="flex flex-col gap-1">
          <div className="flex items-center gap-2">
            <span className="text-[11px] font-bold uppercase tracking-wider text-muted-ink">
              Sunday Life Letter
            </span>
            <span className="text-[11px] font-medium text-muted-ink tabular-nums">
              · {weekRange}
            </span>
          </div>
          <h2 className="font-headline text-[22px] md:text-[26px] leading-[28px] md:leading-[32px] font-bold">
            {letter.headline}
          </h2>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          {letters.length > 1 && (
            <>
              <button
                type="button"
                disabled={!hasOlder}
                onClick={() => onChangeIndex(activeIndex + 1)}
                aria-label="Previous week letter"
                className="w-8 h-8 rounded-full zine-border zine-shadow-sm bg-paper-bg flex items-center justify-center disabled:opacity-35"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button
                type="button"
                disabled={!hasNewer}
                onClick={() => onChangeIndex(activeIndex - 1)}
                aria-label="Next week letter"
                className="w-8 h-8 rounded-full zine-border zine-shadow-sm bg-paper-bg flex items-center justify-center disabled:opacity-35"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </>
          )}
          <span className="w-9 h-9 rounded-full zine-border bg-rail-butter text-ink flex items-center justify-center">
            <Mail className="w-4 h-4" />
          </span>
        </div>
      </header>

      <p className="text-[14px] leading-[23px] text-ink whitespace-pre-wrap max-w-prose">
        {letter.narrativeBody}
      </p>

      {letter.energyPattern && (
        <p className="font-handwritten text-[19px] leading-[24px] font-semibold text-handwritten-ink">
          &ldquo;{letter.energyPattern}&rdquo;
        </p>
      )}

      {/* Mini stats strip */}
      <div className="flex flex-wrap items-center gap-2 pt-1 text-[12px] font-bold text-muted-ink tabular-nums">
        <span>{letter.pagesWrittenCount} Pages Written</span>
        <span>·</span>
        <span>{letter.tasksCompletedCount} Habits Closed</span>
        {letter.bestDayDate && (
          <>
            <span>·</span>
            <Link
              href={`/journal?date=${letter.bestDayDate}`}
              className="inline-flex items-center gap-1 rounded-full zine-border bg-paper-bg px-2.5 py-0.5 text-[11px] text-ink hover:bg-rail-mint"
            >
              <Calendar className="w-3 h-3" />
              Best Day: {formatDisplayDate(letter.bestDayDate)}
            </Link>
          </>
        )}
      </div>

      {/* Bottom action row */}
      <footer className="pt-2 border-t border-paper-grid flex flex-wrap items-center justify-between gap-2.5">
        <button
          type="button"
          onClick={onGenerate}
          disabled={isGenerating || globalSilentPaper}
          className="inline-flex items-center gap-1.5 rounded-full zine-border zine-shadow-sm bg-paper-bg px-4 py-2 text-[12px] font-bold hover:opacity-85 disabled:opacity-50"
        >
          {isGenerating ? (
            <Loader2 className="w-3.5 h-3.5 animate-spin" />
          ) : (
            <Sparkles className="w-3.5 h-3.5" />
          )}
          <span>
            {isGenerating ? "Refreshing..." : "Generate / Refresh"}
          </span>
        </button>

        <button
          type="button"
          onClick={() =>
            downloadWeeklyLetterPng({
              weekStartDate: letter.weekStartDate,
              weekRangeLabel: weekRange,
              headline: letter.headline,
              narrativeBody: letter.narrativeBody,
              energyPattern: letter.energyPattern,
              pagesWrittenCount: letter.pagesWrittenCount,
              tasksCompletedCount: letter.tasksCompletedCount,
              isNightMode: resolvedTheme === "night",
            })
          }
          className="inline-flex items-center gap-1.5 rounded-full zine-border zine-shadow-sm bg-forest text-on-forest px-4 py-2 text-[12px] font-bold active:translate-x-[1px] active:translate-y-[1px] active:shadow-none transition-transform"
        >
          <Bookmark className="w-3.5 h-3.5" />
          <span>Save Card</span>
        </button>
      </footer>
    </article>
  );
}
