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
    <section className="ink-border ink-shadow bg-[var(--sl-card)] p-5 md:p-6 flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="font-mono text-[11px] font-semibold uppercase tracking-[0.1em]">
            {showSleep && showScreen
              ? "SLEEP VS. SCREEN TIME"
              : showSleep
              ? "SLEEP HOURS"
              : "SCREEN TIME"}
          </h2>
          <span className="font-mono text-[10px] text-[var(--sl-muted)] tabular-nums uppercase">
            {active
              ? `${active.date}${
                  active.sleep_hours !== null ? ` // SLEEP ${active.sleep_hours}H` : ""
                }${
                  active.screen_time_min !== null
                    ? ` // SCREEN ${(active.screen_time_min / 60).toFixed(1)}H`
                    : ""
                }`
              : `${
                  showSleep
                    ? `AVG SLEEP: ${avgSleepHours ?? "—"}H`
                    : ""
                }${showSleep && showScreen ? "  //  " : ""}${
                  showScreen ? `AVG SCREEN: ${avgScreenLabel}` : ""
                }`}
          </span>
        </div>

        <div className="flex items-center gap-3 font-mono text-[10px] font-semibold uppercase">
          {showSleep && (
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 bg-[#BDD6C2] border border-[#121212]" />
              SLEEP
            </span>
          )}
          {showScreen && (
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 bg-[#F2C94C] border border-[#121212]" />
              SCREEN
            </span>
          )}
        </div>
      </div>

      {!hasAnyData ? (
        <div className="h-[130px] ink-border bg-[var(--sl-sheet)] flex items-center justify-center font-mono text-[11px] uppercase text-[var(--sl-muted)]">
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
                    rx={0}
                    fill="#BDD6C2"
                    stroke="#121212"
                    strokeWidth="1.25"
                  />
                )}
                {showScreen && screenBarH > 0 && (
                  <rect
                    x={showSleep ? xCenter + 1 : xCenter - barW / 2}
                    y={height - padY - screenBarH}
                    width={barW}
                    height={screenBarH}
                    rx={0}
                    fill="#F2C94C"
                    stroke="#121212"
                    strokeWidth="1.25"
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
