"use client";

import React, { useState } from "react";
import { MOOD_STYLES } from "@/components/book/types";

interface DailyPoint {
  date: string;
  day_score: number | null;
  mood: string | null;
}

interface DayScoreMoodChartProps {
  series: DailyPoint[];
  moodDistribution: Record<string, number>;
  showScoreChart: boolean;
}

export function DayScoreMoodChart({
  series,
  moodDistribution,
  showScoreChart,
}: DayScoreMoodChartProps) {
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);

  const width = 560;
  const height = 160;
  const padX = 18;
  const padY = 18;

  const scoredPoints = series
    .map((pt, idx) => ({ ...pt, idx }))
    .filter((pt) => pt.day_score !== null && pt.day_score !== undefined);

  const getX = (idx: number) =>
    series.length <= 1
      ? width / 2
      : padX + (idx / (series.length - 1)) * (width - padX * 2);

  const getY = (score: number) =>
    padY + ((10 - score) / 9) * (height - padY * 2);

  const linePath = scoredPoints
    .map((pt, i) => {
      const x = getX(pt.idx);
      const y = getY(pt.day_score!);
      return `${i === 0 ? "M" : "L"} ${x.toFixed(1)} ${y.toFixed(1)}`;
    })
    .join(" ");

  const areaPath =
    scoredPoints.length >= 2
      ? `${linePath} L ${getX(
          scoredPoints[scoredPoints.length - 1].idx
        ).toFixed(1)} ${(height - padY).toFixed(1)} L ${getX(
          scoredPoints[0].idx
        ).toFixed(1)} ${(height - padY).toFixed(1)} Z`
      : "";

  const totalMoods = Object.values(moodDistribution).reduce((a, b) => a + b, 0);
  const activePoint = hoveredIdx !== null ? series[hoveredIdx] : null;

  return (
    <section className="rounded-[20px] border-[1.25px] border-[var(--sl-border)] bg-[var(--sl-card)] p-5 md:p-6 flex flex-col gap-4">
      <div className="flex items-center justify-between gap-2">
        <div>
          <h2 className="text-[15px] font-semibold">
            {showScoreChart ? "Day Score & Mood Rhythm" : "Mood Distribution"}
          </h2>
          <span className="text-[12px] text-[var(--sl-muted)]">
            {activePoint
              ? `${activePoint.date} • ${
                  activePoint.day_score ? `${activePoint.day_score}/10` : "No score"
                } ${
                  activePoint.mood
                    ? MOOD_STYLES[activePoint.mood]?.emoji || ""
                    : ""
                }`
              : "Tap or hover any point for details"}
          </span>
        </div>
      </div>

      {showScoreChart && (
        <div className="w-full overflow-hidden">
          {scoredPoints.length === 0 ? (
            <div className="h-[130px] rounded-[14px] border border-[var(--sl-border-subtle)] bg-[var(--sl-sheet)] flex items-center justify-center text-[13px] text-[var(--sl-muted)]">
              Log your Day Score (1–10) in Journal to see your curve here.
            </div>
          ) : (
            <svg
              viewBox={`0 0 ${width} ${height}`}
              className="w-full h-auto overflow-visible"
              role="img"
              aria-label="Day Score trend chart"
            >
              {/* Subtle reference lines (10, 5, 1) */}
              {[10, 5, 1].map((val) => {
                const y = getY(val);
                return (
                  <line
                    key={val}
                    x1={padX}
                    x2={width - padX}
                    y1={y}
                    y2={y}
                    stroke="var(--sl-border-subtle)"
                    strokeDasharray="3 4"
                    strokeWidth="1"
                  />
                );
              })}

              {areaPath && (
                <path d={areaPath} fill="#F7C59F" fillOpacity="0.28" />
              )}

              {linePath && (
                <path
                  d={linePath}
                  fill="none"
                  stroke="#E88D67"
                  strokeWidth="2.5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              )}

              {scoredPoints.map((pt) => {
                const cx = getX(pt.idx);
                const cy = getY(pt.day_score!);
                const isHovered = hoveredIdx === pt.idx;
                return (
                  <g key={pt.date}>
                    <circle
                      cx={cx}
                      cy={cy}
                      r={isHovered ? 6 : 4.2}
                      fill="#FDFBF7"
                      stroke="#1F1D1B"
                      strokeWidth="1.5"
                      className="cursor-pointer transition-all"
                      onMouseEnter={() => setHoveredIdx(pt.idx)}
                      onClick={() => setHoveredIdx(pt.idx)}
                    />
                  </g>
                );
              })}
            </svg>
          )}
        </div>
      )}

      {/* 5-Mood Distribution Bar */}
      <div className="pt-2 border-t border-[var(--sl-border-subtle)] flex flex-col gap-2">
        <div className="w-full h-5 rounded-full border-[1.25px] border-[var(--sl-border)] bg-[var(--sl-sheet)] overflow-hidden flex">
          {totalMoods === 0 ? (
            <div className="w-full h-full opacity-30" />
          ) : (
            Object.entries(MOOD_STYLES).map(([id, info]) => {
              const count = moodDistribution[id] ?? 0;
              if (count === 0) return null;
              const pct = (count / totalMoods) * 100;
              return (
                <div
                  key={id}
                  style={{ width: `${pct}%`, backgroundColor: info.bg }}
                  title={`${info.label}: ${count}`}
                  className="h-full border-r border-[#1F1D1B]/40 last:border-r-0"
                />
              );
            })
          )}
        </div>

        <div className="flex flex-wrap items-center gap-3 text-[11px] font-medium text-[var(--sl-muted)]">
          {Object.entries(MOOD_STYLES).map(([id, info]) => (
            <span key={id} className="inline-flex items-center gap-1 tabular-nums">
              <span>{info.emoji}</span>
              <span>{moodDistribution[id] ?? 0}</span>
            </span>
          ))}
        </div>
      </div>
    </section>
  );
}
