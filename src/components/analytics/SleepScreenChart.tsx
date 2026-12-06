"use client";

import React, { useState } from "react";

interface SleepScreenPoint {
  date: string;
  sleep_hours: number | null;
  screen_time_min: number | null;
}

interface SleepScreenChartProps {
  series: SleepScreenPoint[];
  avgSleepHours: number | null;
  avgScreenTimeMin: number | null;
  showSleep: boolean;
  showScreen: boolean;
}

export function SleepScreenChart({
  series,
  avgSleepHours,
  avgScreenTimeMin,
  showSleep,
  showScreen,
}: SleepScreenChartProps) {
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);

  const width = 560;
  const height = 160;
  const padX = 14;
  const padY = 16;
  const maxHours = 12;

  const hasAnyData = series.some(
    (s) =>
      (showSleep && s.sleep_hours !== null) ||
      (showScreen && s.screen_time_min !== null)
  );

  const slotW = (width - padX * 2) / Math.max(1, series.length);
  const barW = Math.max(3, Math.min(12, slotW * 0.36));
  const healthyY = padY + ((maxHours - 7.5) / maxHours) * (height - padY * 2);

  const active = hoveredIdx !== null ? series[hoveredIdx] : null;
  const avgScreenLabel =
    avgScreenTimeMin !== null
      ? `${Math.floor(avgScreenTimeMin / 60)}h ${avgScreenTimeMin % 60}m`
      : "—";

  return (
    <section className="rounded-[20px] border-[1.25px] border-[var(--sl-border)] bg-[var(--sl-card)] p-5 md:p-6 flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-[15px] font-semibold">
            {showSleep && showScreen
              ? "Sleep vs. Screen Time"
              : showSleep
              ? "Sleep Hours"
              : "Screen Time"}
          </h2>
          <span className="text-[12px] text-[var(--sl-muted)] tabular-nums">
            {active
              ? `${active.date}${
                  active.sleep_hours !== null ? ` • Sleep ${active.sleep_hours}h` : ""
                }${
                  active.screen_time_min !== null
                    ? ` • Screen ${(active.screen_time_min / 60).toFixed(1)}h`
                    : ""
                }`
              : `${
                  showSleep
                    ? `Avg Sleep: ${avgSleepHours ?? "—"}h`
                    : ""
                }${showSleep && showScreen ? "  •  " : ""}${
                  showScreen ? `Avg Screen: ${avgScreenLabel}` : ""
                }`}
          </span>
        </div>

        <div className="flex items-center gap-3 text-[11px] font-semibold">
          {showSleep && (
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-[#C5E3D3] border border-[#1F1D1B]" />
              Sleep
            </span>
          )}
          {showScreen && (
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-[#F7C59F] border border-[#1F1D1B]" />
              Screen
            </span>
          )}
        </div>
      </div>

      {!hasAnyData ? (
        <div className="h-[130px] rounded-[14px] border border-[var(--sl-border-subtle)] bg-[var(--sl-sheet)] flex items-center justify-center text-[13px] text-[var(--sl-muted)]">
          Log your sleep or screen time in Journal to compare your balance.
        </div>
      ) : (
        <svg
          viewBox={`0 0 ${width} ${height}`}
          className="w-full h-auto overflow-visible"
          role="img"
          aria-label="Sleep and Screen Time chart"
        >
          {showSleep && (
            <line
              x1={padX}
              x2={width - padX}
              y1={healthyY}
              y2={healthyY}
              stroke="#6F6A64"
              strokeDasharray="3 4"
              strokeWidth="1"
            />
          )}

          {series.map((pt, idx) => {
            const xCenter = padX + idx * slotW + slotW / 2;
            const sleepH =
              showSleep && pt.sleep_hours !== null
                ? Math.min(maxHours, pt.sleep_hours)
                : 0;
            const screenH =
              showScreen && pt.screen_time_min !== null
                ? Math.min(maxHours, pt.screen_time_min / 60)
                : 0;

            const sleepBarH = (sleepH / maxHours) * (height - padY * 2);
            const screenBarH = (screenH / maxHours) * (height - padY * 2);

            return (
              <g
                key={pt.date}
                className="cursor-pointer"
                onMouseEnter={() => setHoveredIdx(idx)}
                onClick={() => setHoveredIdx(idx)}
              >
                {showSleep && sleepBarH > 0 && (
                  <rect
                    x={showScreen ? xCenter - barW - 1 : xCenter - barW / 2}
                    y={height - padY - sleepBarH}
                    width={barW}
                    height={sleepBarH}
                    rx={3}
                    fill="#C5E3D3"
                    stroke="#1F1D1B"
                    strokeWidth="1"
                  />
                )}
                {showScreen && screenBarH > 0 && (
                  <rect
                    x={showSleep ? xCenter + 1 : xCenter - barW / 2}
                    y={height - padY - screenBarH}
                    width={barW}
                    height={screenBarH}
                    rx={3}
                    fill="#F7C59F"
                    stroke="#1F1D1B"
                    strokeWidth="1"
                  />
                )}
              </g>
            );
          })}
        </svg>
      )}
    </section>
  );
}
