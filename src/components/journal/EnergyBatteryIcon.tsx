"use client";

import React from "react";

export type EnergyLevelValue = 1 | 2 | 3 | 4 | 5;

export const ENERGY_OPTIONS: Array<{
  value: EnergyLevelValue;
  label: string;
  barColor: string;
}> = [
  { value: 1, label: "Drained", barColor: "#E05246" },
  { value: 2, label: "Low", barColor: "#F5A631" },
  { value: 3, label: "Steady", barColor: "#C2D94C" },
  { value: 4, label: "Energized", barColor: "#7BC257" },
  { value: 5, label: "Fully charged", barColor: "#45B35A" },
];

export function normalizeEnergyLevel(
  val: string | number | null | undefined
): EnergyLevelValue | null {
  if (val === null || val === undefined) return null;
  if (typeof val === "number") {
    if (val >= 1 && val <= 5) return Math.round(val) as EnergyLevelValue;
    return null;
  }
  const s = String(val).trim().toLowerCase();
  if (s === "1" || s === "drained") return 1;
  if (s === "2" || s === "low") return 2;
  if (s === "3" || s === "steady") return 3;
  if (s === "4" || s === "high" || s === "energized") return 4;
  if (s === "5" || s === "charged" || s === "fully charged") return 5;
  return null;
}

export function EnergyBatteryIcon({
  level,
  className = "w-8 h-10",
}: {
  level: EnergyLevelValue;
  className?: string;
}) {
  const opt = ENERGY_OPTIONS.find((o) => o.value === level) ?? ENERGY_OPTIONS[2];
  // 5 stacked horizontal bars inside the battery body, bottom-up (y: 30, 25.5, 21, 16.5, 12)
  const barYPositions = [30, 25.5, 21, 16.5, 12];

  return (
    <svg viewBox="0 0 32 40" className={className} aria-hidden="true">
      {/* Top terminal cap */}
      <rect
        x="11"
        y="2.5"
        width="10"
        height="3.5"
        rx="1.5"
        className="fill-[#232721] dark:fill-[#C7CBC4]"
      />
      {/* Battery outer rounded frame */}
      <rect
        x="5"
        y="6.5"
        width="22"
        height="30.5"
        rx="4"
        fill="none"
        strokeWidth="2"
        className="stroke-[#232721] dark:stroke-[#C7CBC4]"
      />
      {/* Stacked colored bars from bottom up */}
      {barYPositions.slice(0, level).map((y, idx) => (
        <rect
          key={idx}
          x="8.2"
          y={y}
          width="15.6"
          height="3.2"
          rx="1.2"
          fill={opt.barColor}
        />
      ))}
    </svg>
  );
}
