"use client";

import React, { useMemo, useState } from "react";
import { Cell, Pie, PieChart, ResponsiveContainer } from "recharts";
import { MoodFaceSvg } from "@/components/book/MoodFaceSvg";
import type { MoodBreakdownItem, NewMoodKey } from "./types";

const DONUT_MOOD_COLORS: Record<NewMoodKey, string> = {
  rough: "#EA5B35",
  bad: "#F59B38",
  okay: "#F7CA24",
  good: "#B8C832",
  amazing: "#5DBB46",
};

export function MoodDonutCard({
  breakdown,
  isDark,
}: {
  breakdown: MoodBreakdownItem[];
  isDark: boolean;
}) {
  const [hoveredMood, setHoveredMood] = useState<NewMoodKey | null>(null);

  const totalCount = useMemo(
    () => breakdown.reduce((sum, m) => sum + m.count, 0),
    [breakdown]
  );

  const nonZeroSlices = useMemo(
    () => breakdown.filter((m) => m.count > 0),
    [breakdown]
  );

  const topMood = useMemo(() => {
    if (nonZeroSlices.length === 0) return null;
    return [...nonZeroSlices].sort((a, b) => b.count - a.count)[0];
  }, [nonZeroSlices]);

  const activeMood =
    (hoveredMood && breakdown.find((m) => m.mood === hoveredMood)) || topMood;

  return (
    <section className="rounded-[16px] border-[1.5px] border-[#232721] dark:border-[#333931] bg-[#FFFDF9] dark:bg-[#1C1F1B] zine-shadow p-4 sm:p-5 flex flex-col gap-3">
      <div className="flex items-center justify-between gap-2">
        <h2 className="font-headline text-[17px] font-semibold tracking-[-0.02em] text-ink">
          Mood Spectrum
        </h2>
        <span className="text-[12px] font-medium text-muted-ink tabular-nums">
          {totalCount} logged
        </span>
      </div>

      {totalCount === 0 ? (
        <div className="flex-1 min-h-[210px] flex items-center justify-center text-center rounded-[12px] border border-dashed border-paper-grid bg-paper-bg/50 p-4">
          <p className="text-[13px] text-muted-ink">
            Pick your mood in Quick Journal to see your spectrum ring.
          </p>
        </div>
      ) : (
        <>
          <div className="relative h-[185px] w-full flex items-center justify-center">
            <ResponsiveContainer width="100%" height="100%" minWidth={0}>
              <PieChart>
                <Pie
                  data={nonZeroSlices}
                  dataKey="count"
                  nameKey="label"
                  cx="50%"
                  cy="50%"
                  innerRadius="62%"
                  outerRadius="86%"
                  paddingAngle={3}
                  cornerRadius={6}
                  stroke={isDark ? "#1C1F1B" : "#FFFDF9"}
                  strokeWidth={2}
                  isAnimationActive={false}
                  onMouseEnter={(_, idx) => {
                    const item = nonZeroSlices[idx];
                    if (item) setHoveredMood(item.mood);
                  }}
                  onMouseLeave={() => setHoveredMood(null)}
                >
                  {nonZeroSlices.map((entry) => {
                    const dimmed =
                      hoveredMood !== null && hoveredMood !== entry.mood;
                    return (
                      <Cell
                        key={entry.mood}
                        fill={DONUT_MOOD_COLORS[entry.mood]}
                        fillOpacity={dimmed ? 0.35 : 1}
                        style={{ cursor: "pointer", transition: "fill-opacity 150ms" }}
                      />
                    );
                  })}
                </Pie>
              </PieChart>
            </ResponsiveContainer>

            {/* Centered Inside Donut Hole */}
            {activeMood && (
              <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center gap-0.5">
                <MoodFaceSvg
                  mood={activeMood.mood}
                  className="w-9 h-9 shrink-0"
                />
                <span className="font-headline text-[18px] font-bold leading-none text-ink tabular-nums mt-0.5">
                  {activeMood.percent}%
                </span>
                <span className="text-[11px] font-semibold text-muted-ink leading-none">
                  {activeMood.label}
                </span>
              </div>
            )}
          </div>

          {/* 5-Pill Interactive Legend Strip */}
          <div className="flex flex-wrap items-center justify-center gap-1.5 pt-1">
            {breakdown.map((m) => {
              const isHighlighted = hoveredMood === m.mood;
              return (
                <button
                  key={m.mood}
                  type="button"
                  onMouseEnter={() => m.count > 0 && setHoveredMood(m.mood)}
                  onMouseLeave={() => setHoveredMood(null)}
                  onClick={() =>
                    m.count > 0 &&
                    setHoveredMood((prev) => (prev === m.mood ? null : m.mood))
                  }
                  className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-semibold transition-colors tabular-nums ${
                    isHighlighted
                      ? "border-[#232721] dark:border-[#ECECE3] bg-paper-hover text-ink"
                      : "border-[#232721]/15 dark:border-[#333931] bg-paper-bg/60 text-muted-ink hover:text-ink"
                  }`}
                >
                  <span
                    className="w-2 h-2 rounded-full shrink-0"
                    style={{ backgroundColor: DONUT_MOOD_COLORS[m.mood] }}
                  />
                  <span>{m.label}</span>
                  <span className="opacity-75">{m.count}</span>
                </button>
              );
            })}
          </div>
        </>
      )}
    </section>
  );
}
