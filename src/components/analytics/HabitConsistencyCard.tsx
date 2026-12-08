"use client";

import React, { useState } from "react";
import { SolarDuotone } from "@/components/icons/SolarIcons";

interface HabitStatItem {
  id: string;
  name: string;
  emoji: string;
  color_tint: string;
  completion_rate_percent: number;
  current_streak: number;
}

interface DailyHeatmapPoint {
  date: string;
  habits_done: number;
  habits_total: number;
}

interface HabitConsistencyCardProps {
  habitStats: HabitStatItem[];
  dailySeries30: DailyHeatmapPoint[];
}

export function HabitConsistencyCard({
  habitStats,
  dailySeries30,
}: HabitConsistencyCardProps) {
  const [hoveredDay, setHoveredDay] = useState<DailyHeatmapPoint | null>(null);

  return (
    <section className="rounded-[14px] zine-border zine-shadow bg-card-surface p-5 md:p-6 flex flex-col gap-5">
      <div className="flex items-center justify-between gap-2">
        <h2 className="font-headline text-[20px] leading-[26px] font-bold text-ink">
          Habit Consistency &amp; Heatmap
        </h2>
        <span className="text-[11px] font-bold text-muted-ink">
          Last 30 Days
        </span>
      </div>

      {habitStats.length === 0 ? (
        <p className="text-[13px] text-muted-ink">
          Add custom habits in Home or Journal to track your discipline
          consistency here.
        </p>
      ) : (
        <>
          <div className="flex flex-col gap-3.5">
            {habitStats.map((h) => (
              <div key={h.id} className="flex flex-col gap-1.5">
                <div className="flex items-center justify-between text-[12px] font-bold">
                  <span className="flex items-center gap-1.5">
                    <span>{h.emoji}</span>
                    <span>{h.name}</span>
                  </span>
                  <span className="flex items-center gap-2 tabular-nums text-muted-ink">
                    {h.current_streak > 0 && (
                      <span className="inline-flex items-center gap-0.5 text-[11px] font-bold text-handwritten-ink">
                        <SolarDuotone.Fire className="w-3 h-3" />
                        {h.current_streak}d
                      </span>
                    )}
                    <span>{h.completion_rate_percent}%</span>
                  </span>
                </div>
                <div className="w-full h-4 rounded-full zine-border bg-paper-bg p-0.5">
                  <div
                    style={{
                      width: `${Math.max(
                        h.completion_rate_percent,
                        h.completion_rate_percent > 0 ? 6 : 0
                      )}%`,
                    }}
                    className="h-full rounded-full bg-sage zine-border transition-all duration-300"
                  />
                </div>
              </div>
            ))}
          </div>

          {/* 30-Day Discipline Square Grid */}
          <div className="pt-3 border-t border-paper-grid flex flex-col gap-2.5">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold uppercase tracking-wider text-muted-ink">
                30-Day Habit Consistency
              </span>
              <span className="text-[11px] text-muted-ink tabular-nums">
                {hoveredDay
                  ? `${hoveredDay.date}: ${hoveredDay.habits_done}/${hoveredDay.habits_total}`
                  : "Hover or tap square"}
              </span>
            </div>

            <div className="grid grid-cols-10 sm:grid-cols-15 gap-1.5">
              {dailySeries30.slice(-30).map((d) => {
                const ratio =
                  d.habits_total > 0 ? d.habits_done / d.habits_total : 0;
                const bgClass =
                  d.habits_total === 0 || d.habits_done === 0
                    ? "bg-paper-bg"
                    : ratio >= 1
                    ? "bg-marigold"
                    : "bg-sage";
                return (
                  <button
                    key={d.date}
                    type="button"
                    onMouseEnter={() => setHoveredDay(d)}
                    onClick={() => setHoveredDay(d)}
                    aria-label={`${d.date}: ${d.habits_done} of ${d.habits_total} habits`}
                    className={`aspect-square rounded-[4px] zine-border ${bgClass} transition-transform hover:scale-110`}
                  />
                );
              })}
            </div>
          </div>
        </>
      )}
    </section>
  );
}
