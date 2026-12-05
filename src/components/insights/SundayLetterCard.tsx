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
      <article className="ink-border ink-shadow bg-[var(--sl-card)] p-6 md:p-7 flex flex-col gap-5">
        <header className="flex items-start justify-between gap-3">
          <div>
            <span className="font-mono text-[10px] font-semibold uppercase tracking-[0.12em] text-[var(--sl-muted)]">
              SUNDAY LIFE LETTER
            </span>
            <h2 className="font-serif text-[28px] leading-[34px]">
              Your Week in Quiet Review
            </h2>
          </div>
          <span className="w-9 h-9 ink-border bg-[var(--sl-ochre)] text-[var(--sl-ink)] flex items-center justify-center shrink-0">
            <Mail className="w-4 h-4" />
          </span>
        </header>

        <p className="text-[14px] leading-[22px] text-[var(--sl-muted)]">
          Distill your last 7 days into a warm 5-line keepsake letter—covering
          your biggest win, mood shifts, and energy patterns.
        </p>

        <div>
          <button
            type="button"
            onClick={onGenerate}
            disabled={isGenerating || globalSilentPaper}
            className="inline-flex items-center gap-2 ink-border ink-shadow-sm bg-[var(--sl-cta)] text-[var(--sl-cta-text)] px-5 py-2.5 font-mono text-[11px] font-semibold uppercase tracking-wider ink-press disabled:opacity-55"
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
    <article className="ink-border ink-shadow bg-[var(--sl-card)] p-6 md:p-7 flex flex-col gap-5">
      <header className="flex items-start justify-between gap-3">
        <div className="flex flex-col gap-1">
          <div className="flex items-center gap-2">
            <span className="font-mono text-[10px] font-semibold uppercase tracking-[0.12em] text-[var(--sl-muted)]">
              SUNDAY LIFE LETTER
            </span>
            <span className="font-mono text-[10px] font-medium text-[var(--sl-muted)] tabular-nums uppercase">
              // {weekRange}
            </span>
          </div>
          <h2 className="font-serif text-[28px] md:text-[32px] leading-[34px] md:leading-[38px]">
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
                className="w-8 h-8 ink-border bg-[var(--sl-sheet)] flex items-center justify-center disabled:opacity-35"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button
                type="button"
                disabled={!hasNewer}
                onClick={() => onChangeIndex(activeIndex - 1)}
                aria-label="Next week letter"
                className="w-8 h-8 ink-border bg-[var(--sl-sheet)] flex items-center justify-center disabled:opacity-35"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </>
          )}
          <span className="w-9 h-9 ink-border bg-[var(--sl-ochre)] text-[var(--sl-ink)] flex items-center justify-center">
            <Mail className="w-4 h-4" />
          </span>
        </div>
      </header>

      <p className="text-[14px] leading-[23px] text-[var(--sl-ink)] whitespace-pre-wrap max-w-prose">
        {letter.narrativeBody}
      </p>

      {letter.energyPattern && (
        <div className="ink-border bg-[var(--sl-sage)] text-[var(--sl-ink)] px-4 py-3 text-[13px] leading-[19px]">
          <span className="font-mono text-[10px] font-semibold uppercase tracking-wider block opacity-75 mb-0.5">
            ENERGY PATTERN
          </span>
          {letter.energyPattern}
        </div>
      )}

      {/* Mini stats strip */}
      <div className="flex flex-wrap items-center gap-2 pt-1 font-mono text-[11px] font-semibold text-[var(--sl-muted)] tabular-nums uppercase">
        <span>{letter.pagesWrittenCount} PAGES WRITTEN</span>
        <span>//</span>
        <span>{letter.tasksCompletedCount} TASKS CLOSED</span>
        {letter.bestDayDate && (
          <>
            <span>//</span>
            <Link
              href={`/journal?date=${letter.bestDayDate}`}
              className="inline-flex items-center gap-1 ink-border bg-[var(--sl-sheet)] px-2.5 py-0.5 font-mono text-[10px] text-[var(--sl-ink)] hover:opacity-80"
            >
              <Calendar className="w-3 h-3" />
              BEST DAY: {formatDisplayDate(letter.bestDayDate)}
            </Link>
          </>
        )}
      </div>

      {/* Bottom action row */}
      <footer className="pt-2 border-t border-[var(--sl-border-subtle)] flex flex-wrap items-center justify-between gap-2.5">
        <button
          type="button"
          onClick={onGenerate}
          disabled={isGenerating || globalSilentPaper}
          className="inline-flex items-center gap-1.5 ink-border ink-shadow-sm bg-[var(--sl-sheet)] px-4 py-2 font-mono text-[10px] font-semibold uppercase tracking-wider ink-press disabled:opacity-50"
        >
          {isGenerating ? (
            <Loader2 className="w-3.5 h-3.5 animate-spin" />
          ) : (
            <Sparkles className="w-3.5 h-3.5" />
          )}
          <span>
            {isGenerating ? "REFRESHING..." : "REFRESH LETTER"}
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
          className="inline-flex items-center gap-1.5 ink-border ink-shadow-sm bg-[var(--sl-ochre)] text-[var(--sl-ink)] px-4 py-2 font-mono text-[10px] font-semibold uppercase tracking-wider ink-press"
        >
          <Bookmark className="w-3.5 h-3.5" />
          <span>SAVE CARD</span>
        </button>
      </footer>
    </article>
  );
}
