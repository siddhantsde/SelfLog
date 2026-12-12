"use client";

import React from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import { SolarDuotone, SolarLinear } from "@/components/icons/SolarIcons";
import { SILKY_EASE } from "@/components/shell/PageTransition";
import type { HabitStatItem } from "./types";

export function HabitConsistencyCard({
  habits,
}: {
  habits: HabitStatItem[];
}) {
  return (
    <article className="rounded-[18px] bg-card-surface zine-border zine-shadow p-5 flex flex-col justify-between gap-4">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <SolarDuotone.CheckSquare className="w-6 h-6 text-[#2D533E] dark:text-[#7BA870] shrink-0" />
          <div>
            <h2 className="font-headline text-[17px] font-semibold tracking-[-0.02em] text-ink">
              Habit Consistency
            </h2>
            <p className="text-[12px] text-muted-ink">Last 30 days</p>
          </div>
        </div>
      </div>

      {habits.length === 0 ? (
        <div className="flex-1 min-h-[180px] rounded-[12px] zine-dashed bg-paper-bg/60 flex flex-col items-center justify-center gap-3 p-5 text-center">
          <p className="text-[13px] font-medium text-muted-ink max-w-xs">
            No daily habits tracked yet. Add your first habit in Journal to see
            your consistency here.
          </p>
          <Link
            href="/journal"
            className="inline-flex items-center gap-1.5 rounded-full bg-forest text-on-forest zine-border px-4 py-1.5 text-[12px] font-bold hover:opacity-92"
          >
            <span>Add Habits in Journal</span>
            <SolarLinear.ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>
      ) : (
        <div className="flex flex-col gap-3 flex-1 justify-center">
          {habits.map((h) => (
            <div key={h.id} className="flex flex-col gap-1.5">
              <div className="flex items-center justify-between gap-2 text-[12.5px]">
                <span className="font-bold text-ink truncate">{h.name}</span>
                <div className="flex items-center gap-2 shrink-0 tabular-nums">
                  {h.current_streak > 0 && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-[#FDEBC8] text-[#9A3412] dark:bg-[#382516] dark:text-[#FDBA74] px-2 py-0.5 text-[10.5px] font-bold">
                      <SolarDuotone.Fire className="w-3 h-3 text-[#EA580C] dark:text-[#FB923C]" />
                      {h.current_streak}d
                    </span>
                  )}
                  <span className="font-bold text-ink">
                    {h.completion_rate_percent}%
                  </span>
                </div>
              </div>

              <div className="w-full h-2.5 rounded-full bg-paper-bg zine-border overflow-hidden">
                <motion.div
                  initial={{ width: 0 }}
                  animate={{
                    width: `${Math.max(4, h.completion_rate_percent)}%`,
                  }}
                  transition={{ duration: 0.45, ease: SILKY_EASE }}
                  className="h-full rounded-full bg-[#A8C98E] dark:bg-[#7BA870]"
                />
              </div>
            </div>
          ))}
        </div>
      )}
    </article>
  );
}
