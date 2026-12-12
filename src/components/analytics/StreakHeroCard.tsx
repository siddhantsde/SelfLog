"use client";

import React from "react";
import NumberFlow from "@number-flow/react";
import { SolarDuotone } from "@/components/icons/SolarIcons";
import type { StreakInfo } from "./types";

const FLAME_STYLES: Record<
  StreakInfo["flame_tier"],
  {
    label: string;
    iconColor: string;
    pillBg: string;
    cardTint: string;
  }
> = {
  spark: {
    label: "Spark",
    iconColor: "text-[#EA580C] dark:text-[#FB923C]",
    pillBg: "bg-[#FDEBC8] text-[#9A3412] dark:bg-[#382516] dark:text-[#FDBA74]",
    cardTint: "bg-[#FFFDF9] dark:bg-[#1C1F1B]",
  },
  steady: {
    label: "Steady Flame",
    iconColor: "text-[#D97706] dark:text-[#FBBF24]",
    pillBg: "bg-[#FEF3C7] text-[#92400E] dark:bg-[#2A251A] dark:text-[#FCD34D]",
    cardTint: "bg-[#FBF3D6]/45 dark:bg-[#2A251A]/75",
  },
  blaze: {
    label: "Electric Blaze",
    iconColor: "text-[#0D9488] dark:text-[#2DD4BF]",
    pillBg: "bg-[#CCFBF1] text-[#115E59] dark:bg-[#132E2B] dark:text-[#5EEAD4]",
    cardTint: "bg-[#E6F7F5]/60 dark:bg-[#162726]",
  },
  golden: {
    label: "Golden Fire",
    iconColor: "text-[#CA8A04] dark:text-[#FACC15]",
    pillBg: "bg-[#F4CE65] text-[#232721] dark:bg-[#E2BE5C] dark:text-[#121411]",
    cardTint: "bg-[#FEF5CC]/60 dark:bg-[#2B2516]",
  },
};

export function StreakHeroCard({ streak }: { streak: StreakInfo }) {
  const tone = FLAME_STYLES[streak.flame_tier] ?? FLAME_STYLES.spark;

  return (
    <section
      aria-label="Streak and freeze shield"
      className={`rounded-[20px] zine-border zine-shadow p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-5 ${tone.cardTint}`}
    >
      <div className="flex items-center gap-4">
        <SolarDuotone.Fire className={`w-11 h-11 shrink-0 ${tone.iconColor}`} />

        <div className="flex flex-col gap-1">
          <div className="flex flex-wrap items-center gap-2">
            <span
              className={`rounded-full px-2.5 py-0.5 text-[10.5px] font-bold uppercase tracking-wider ${tone.pillBg}`}
            >
              {tone.label}
            </span>
            {streak.freeze_used_yesterday && (
              <span className="rounded-full bg-[#DCEEFF] dark:bg-[#1E3347] px-2.5 py-0.5 text-[10.5px] font-bold text-[#1E40AF] dark:text-[#93C5FD]">
                ❄️ Streak saved by Freeze
              </span>
            )}
          </div>

          <div className="flex items-baseline gap-2">
            <NumberFlow
              value={streak.current_streak}
              className="font-headline text-[38px] leading-none font-semibold tracking-[-0.03em] text-ink tabular-nums"
            />
            <span className="text-[15px] font-semibold text-muted-ink">
              {streak.current_streak === 1 ? "day streak" : "day streak"}
            </span>
          </div>

          <p className="text-[12.5px] font-medium text-muted-ink tabular-nums">
            Best streak: <span className="font-bold text-ink">{streak.best_streak}d</span>
          </p>
        </div>
      </div>

      <div className="rounded-[14px] bg-card-surface zine-border p-4 flex flex-col gap-1 sm:max-w-[290px]">
        <div className="flex items-center justify-between gap-2">
          <span className="text-[12px] font-bold text-ink">
            Streak Freezes Banked
          </span>
          <span className="rounded-full bg-[#DCEEFF] dark:bg-[#1E3347] px-2.5 py-0.5 text-[11.5px] font-extrabold text-[#1E40AF] dark:text-[#93C5FD] tabular-nums">
            ❄️ {streak.streak_freezes_available} / 2
          </span>
        </div>
        <p className="text-[11.5px] text-muted-ink leading-snug">
          Auto-saves your streak if you miss a day. Earn +1 every 7-day streak.
        </p>
      </div>
    </section>
  );
}
