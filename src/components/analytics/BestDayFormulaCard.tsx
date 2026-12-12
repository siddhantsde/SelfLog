"use client";

import React from "react";
import { SolarDuotone } from "@/components/icons/SolarIcons";
import type { BestDayFormulaData } from "./types";

function formatHrs(h: number): string {
  const hrs = Math.floor(h);
  const mins = Math.round((h - hrs) * 60);
  return mins > 0 ? `${hrs}h ${mins}m` : `${hrs}h`;
}

export function BestDayFormulaCard({
  formula,
  hasSleep,
  hasScreen,
}: {
  formula: BestDayFormulaData;
  hasSleep: boolean;
  hasScreen: boolean;
}) {
  if (!formula.ready) {
    return (
      <section className="rounded-[18px] bg-[#F4F7EF] dark:bg-[#1D2822] zine-dashed p-5 flex items-center gap-3">
        <SolarDuotone.Sparkles className="w-6 h-6 text-[#D99B16] shrink-0" />
        <div>
          <h3 className="font-headline text-[16px] font-semibold text-ink">
            Your Formula for a Great Day
          </h3>
          <p className="text-[13px] text-muted-ink">
            Log {Math.max(1, formula.days_needed)} more rated{" "}
            {formula.days_needed === 1 ? "day" : "days"} in Journal to unlock
            your personal Best-Day Formula.
          </p>
        </div>
      </section>
    );
  }

  const ingredients: string[] = [];
  if (hasSleep && formula.best_sleep_hours !== null) {
    ingredients.push(`${formula.best_sleep_hours}h+ Sleep`);
  }
  if (hasScreen && formula.best_screen_hours !== null) {
    ingredients.push(`Under ${formatHrs(formula.best_screen_hours)} Screen`);
  }
  if (formula.top_habit_name) {
    ingredients.push(`${formula.top_habit_name} ✓`);
  }
  if (ingredients.length === 0) {
    ingredients.push("Consistent Daily Check-In");
  }

  const contrastParts: string[] = [];
  if (hasScreen && formula.rough_avg_screen !== null) {
    contrastParts.push(`screen time rose to ${formatHrs(formula.rough_avg_screen)}`);
  }
  if (hasSleep && formula.rough_avg_sleep !== null) {
    contrastParts.push(`sleep dipped to ${formula.rough_avg_sleep}h`);
  }

  return (
    <section
      aria-label="Best day formula"
      className="rounded-[18px] bg-[#F4F7EF] dark:bg-[#1D2822] zine-border zine-shadow-sm p-5 sm:p-6 flex flex-col gap-3.5"
    >
      <div className="flex items-center gap-2.5">
        <SolarDuotone.Sparkles className="w-6 h-6 text-[#D99B16] dark:text-[#E2BE5C] shrink-0" />
        <h2 className="font-headline text-[18px] font-semibold tracking-[-0.02em] text-ink">
          Your Formula for a Great Day
        </h2>
      </div>

      {/* Visual Equation Row */}
      <div className="flex flex-wrap items-center gap-2.5">
        {ingredients.map((item, idx) => (
          <React.Fragment key={item}>
            {idx > 0 && (
              <span className="text-[16px] font-bold text-muted-ink">+</span>
            )}
            <span className="rounded-full bg-card-surface zine-border px-3.5 py-1.5 text-[13px] font-bold text-ink">
              {item}
            </span>
          </React.Fragment>
        ))}

        <span className="text-[16px] font-bold text-muted-ink">→</span>

        <span className="rounded-full bg-[#F4CE65] dark:bg-[#E2BE5C] text-[#232721] zine-border zine-shadow-sm px-4 py-1.5 text-[13.5px] font-extrabold tabular-nums">
          Avg {formula.best_avg_score.toFixed(1)} / 10
        </span>
      </div>

      {contrastParts.length > 0 && (
        <p className="text-[12.5px] font-medium text-muted-ink">
          On your tougher days, {contrastParts.join(" and ")}.
        </p>
      )}
    </section>
  );
}
