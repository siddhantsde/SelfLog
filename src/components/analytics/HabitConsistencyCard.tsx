"use client";

import React, { useState } from "react";
import { Flame } from "lucide-react";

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
    <section className="ink-border ink-shadow bg-[var(--sl-card)] p-5 md:p-6 flex flex-col gap-5">
      <div className="flex items-center justify-between gap-2">
        <h2 className="font-mono text-[11px] font-semibold uppercase tracking-[0.1em]">
          HABIT CONSISTENCY &amp; HEATMAP
        </h2>
        <span className="font-mono text-[10px] font-semibold uppercase text-[var(--sl-muted)]">
          LAST 30 DAYS
        </span>
      </div>

      {habitStats.length === 0 ? (
        <p className="text-[13px] text-[var(--sl-muted)]">
          Add custom habits in Home or Journal to track your discipline
          consistency here.
        </p>
      ) : (
        <>
          <div className="flex flex-col gap-3.5">
            {habitStats.map((h) => (
              <div key={h.id} className="flex flex-col gap-1.5">
                <div className="flex items-center justify-between font-mono text-[11px] font-semibold uppercase">
                  <span className="flex items-center gap-1.5">
                    <span>{h.emoji}</span>
                    <span>{h.name}</span>
                  </span>
                  <span className="flex items-center gap-2 tabular-nums text-[var(--sl-muted)]">
                    {h.current_streak > 0 && (
                      <span className="inline-flex items-center gap-0.5 text-[10px] font-semibold text-[var(--sl-ink)]">
                        <Flame className="w-3 h-3" />
                        {h.current_streak}D
                      </span>
                    )}
                    <span>{h.completion_rate_percent}%</span>
                  </span>
                </div>
                <div className="w-full h-4 ink-border bg-[var(--sl-sheet)] p-0.5">
                  <div
                    style={{
                      width: `${Math.max(
                        h.completion_rate_percent,
                        h.completion_rate_percent > 0 ? 6 : 0
                      )}%`,
                      backgroundColor: h.color_tint || "#BDD6C2",
                    }}
                    className="h-full border-r border-[#121212] transition-all duration-300"
                  />
                </div>
              </div>
            ))}
          </div>

          {/* 30-Day Discipline Square Grid */}
          <div className="pt-3 border-t border-[var(--sl-border-subtle)] flex flex-col gap-2.5">
            <div className="flex items-center justify-between">
              <span className="font-mono text-[10px] font-semibold uppercase tracking-wider text-[var(--sl-muted)]">
                30-DAY DISCIPLINE GRID
              </span>
              <span className="font-mono text-[10px] text-[var(--sl-muted)] tabular-nums">
                {hoveredDay
                  ? `${hoveredDay.date}: ${hoveredDay.habits_done}/${hoveredDay.habits_total}`
                  : "HOVER OR TAP SQUARE"}
              </span>
            </div>

            <div className="grid grid-cols-10 sm:grid-cols-15 gap-1.5">
              {dailySeries30.slice(-30).map((d) => {
                const ratio =
                  d.habits_total > 0 ? d.habits_done / d.habits_total : 0;
                const bgClass =
                  d.habits_total === 0 || d.habits_done === 0
                    ? "bg-[var(--sl-sheet)] border-[var(--sl-border-subtle)]"
                    : ratio >= 1
                    ? "bg-[#E88D67] border-[#1F1D1B]"
                    : "bg-[#C5E3D3] border-[#1F1D1B]";
                return (
                  <button
                    key={d.date}
                    type="button"
                    onMouseEnter={() => setHoveredDay(d)}
                    onClick={() => setHoveredDay(d)}
                    aria-label={`${d.date}: ${d.habits_done} of ${d.habits_total} habits`}
                    className={`aspect-square rounded-[5px] border ${bgClass} transition-transform hover:scale-110`}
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
