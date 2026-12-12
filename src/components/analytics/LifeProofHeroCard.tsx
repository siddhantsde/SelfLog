"use client";

import React from "react";
import NumberFlow from "@number-flow/react";
import { motion } from "framer-motion";
import { SolarDuotone, SolarLinear } from "@/components/icons/SolarIcons";
import { SILKY_EASE } from "@/components/shell/PageTransition";
import { downloadRecapPosterPng } from "@/lib/recap-card-export";
import type {
  AnalyticsRange,
  HallOfFameData,
  LifeProofData,
  StreakInfo,
} from "./types";

const RANGE_PILLS: Array<{ id: AnalyticsRange; label: string }> = [
  { id: "month", label: "This Month" },
  { id: "year", label: "This Year" },
  { id: "all", label: "All Time" },
];

export function LifeProofHeroCard({
  lifeProof,
  streak,
  hallOfFame,
  range,
  onChangeRange,
}: {
  lifeProof: LifeProofData;
  streak: StreakInfo;
  hallOfFame: HallOfFameData;
  range: AnalyticsRange;
  onChangeRange: (r: AnalyticsRange) => void;
}) {
  const activeRangeLabel =
    RANGE_PILLS.find((r) => r.id === range)?.label ?? "This Month";

  return (
    <section
      aria-label="Life proof hero"
      className="relative overflow-hidden rounded-[20px] bg-card-surface zine-border zine-shadow p-5 sm:p-7 flex flex-col gap-5"
    >
      {/* Subtle warm sage/gold corner tint */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-20 -right-20 w-64 h-64 rounded-full bg-[#F4CE65]/22 dark:bg-[#E2BE5C]/10 blur-2xl"
      />

      {/* Top Strip: Current Era + Range Switcher + Save Recap Card */}
      <div className="relative z-10 flex flex-wrap items-start justify-between gap-4">
        <div className="flex flex-col gap-1.5 min-w-0">
          <span className="inline-flex w-fit items-center gap-1.5 rounded-full bg-[#F4CE65] dark:bg-[#E2BE5C] text-[#232721] zine-border px-2.5 py-0.5 text-[10.5px] font-bold uppercase tracking-wider">
            <SolarDuotone.Sparkles className="w-3.5 h-3.5" />
            Your Current Era
          </span>
          <h2 className="font-headline text-[26px] sm:text-[32px] leading-tight font-semibold tracking-[-0.025em] text-ink">
            {lifeProof.era_title}
          </h2>
          <p className="text-[13.5px] text-muted-ink">
            {lifeProof.era_subtitle}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <div className="inline-grid grid-cols-3 rounded-full zine-border bg-paper-bg p-0.5 gap-0.5">
            {RANGE_PILLS.map((pill) => {
              const active = range === pill.id;
              return (
                <button
                  key={pill.id}
                  type="button"
                  onClick={() => onChangeRange(pill.id)}
                  className={`relative rounded-full px-3 py-1 text-[11.5px] font-bold transition-colors whitespace-nowrap ${
                    active ? "text-on-marigold" : "text-muted-ink hover:text-ink"
                  }`}
                >
                  {active && (
                    <motion.span
                      layoutId="lifeProofRangePill"
                      transition={{ duration: 0.2, ease: SILKY_EASE }}
                      className="absolute inset-0 rounded-full bg-[#F4CE65] dark:bg-[#E2BE5C] zine-border"
                    />
                  )}
                  <span className="relative z-10">{pill.label}</span>
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onClick={() =>
              downloadRecapPosterPng({
                lifeProof,
                streak,
                hallOfFame,
                rangeLabel: activeRangeLabel,
              })
            }
            className="inline-flex items-center gap-1.5 rounded-full bg-forest text-on-forest zine-border zine-shadow-sm px-3.5 py-1.5 text-[12px] font-bold hover:opacity-92 transition-opacity whitespace-nowrap"
          >
            <SolarLinear.Download className="w-3.5 h-3.5" />
            <span>Save Recap Card</span>
          </button>
        </div>
      </div>

      {/* Hero Real-World Sentence + Rolling Counter */}
      <div className="relative z-10 flex flex-wrap items-baseline gap-x-3 gap-y-1">
        {lifeProof.total_words > 0 ? (
          <>
            <NumberFlow
              value={lifeProof.total_words}
              className="font-headline text-[40px] sm:text-[48px] leading-none font-semibold tracking-[-0.03em] text-forest dark:text-[#A8C98E] tabular-nums"
            />
            <p className="text-[15px] sm:text-[17px] font-medium text-ink">
              words written —{" "}
              <span className="font-semibold">
                that&apos;s already a{" "}
                <span className="underline decoration-[#F4CE65] decoration-2 underline-offset-4">
                  {lifeProof.book_pages}-page book
                </span>{" "}
                about your life.
              </span>
            </p>
          </>
        ) : (
          <>
            <NumberFlow
              value={lifeProof.days_captured}
              className="font-headline text-[40px] sm:text-[48px] leading-none font-semibold tracking-[-0.03em] text-forest dark:text-[#A8C98E] tabular-nums"
            />
            <p className="text-[15px] sm:text-[17px] font-medium text-ink">
              {lifeProof.days_captured === 1 ? "day" : "days"} captured so far —{" "}
              <span className="text-muted-ink">
                write a few lines in Journal to watch your book grow.
              </span>
            </p>
          </>
        )}
      </div>

      {/* 4-Column Proof Row */}
      <div className="relative z-10 grid grid-cols-2 sm:grid-cols-4 gap-3 pt-4 border-t border-paper-grid">
        <div className="flex flex-col gap-0.5">
          <div className="flex items-center gap-1.5 text-[11.5px] font-semibold text-muted-ink">
            <SolarDuotone.Book className="w-4 h-4 text-[#2D533E] dark:text-[#7BA870]" />
            <span>Days Captured</span>
          </div>
          <NumberFlow
            value={lifeProof.days_captured}
            className="font-headline text-[24px] font-semibold text-ink tabular-nums"
          />
        </div>

        <div className="flex flex-col gap-0.5">
          <div className="flex items-center gap-1.5 text-[11.5px] font-semibold text-muted-ink">
            <SolarDuotone.Mic className="w-4 h-4 text-[#E05A7A]" />
            <span>Real Voice Saved</span>
          </div>
          <div className="flex items-baseline gap-1">
            <NumberFlow
              value={lifeProof.voice_minutes}
              format={{ maximumFractionDigits: 1 }}
              className="font-headline text-[24px] font-semibold text-ink tabular-nums"
            />
            <span className="text-[12px] font-semibold text-muted-ink">min</span>
          </div>
        </div>

        <div className="flex flex-col gap-0.5">
          <div className="flex items-center gap-1.5 text-[11.5px] font-semibold text-muted-ink">
            <SolarDuotone.Gallery className="w-4 h-4 text-[#EA7C30]" />
            <span>Photo Memories</span>
          </div>
          <NumberFlow
            value={lifeProof.photos_preserved}
            className="font-headline text-[24px] font-semibold text-ink tabular-nums"
          />
        </div>

        <div className="flex flex-col gap-0.5">
          <div className="flex items-center gap-1.5 text-[11.5px] font-semibold text-muted-ink">
            <SolarDuotone.Fire className="w-4 h-4 text-[#EA580C]" />
            <span>Best Streak</span>
          </div>
          <div className="flex items-baseline gap-1">
            <NumberFlow
              value={lifeProof.best_streak}
              className="font-headline text-[24px] font-semibold text-ink tabular-nums"
            />
            <span className="text-[12px] font-semibold text-muted-ink">days</span>
          </div>
        </div>
      </div>
    </section>
  );
}
