"use client";

import React, { useEffect, useMemo, useState } from "react";
import {
  ENERGY_OPTIONS,
  EnergyBatteryIcon,
} from "@/components/journal/EnergyBatteryIcon";
import type { EnergyBreakdownItem } from "./types";

const SHORT_LABELS: Record<1 | 2 | 3 | 4 | 5, string> = {
  1: "Drained",
  2: "Low",
  3: "Steady",
  4: "High",
  5: "Full",
};

export function EnergyTowersCard({
  breakdown,
}: {
  breakdown: EnergyBreakdownItem[];
}) {
  const ordered = useMemo(() => {
    const byLevel = new Map(breakdown.map((b) => [b.level, b]));
    return ([1, 2, 3, 4, 5] as const).map(
      (lvl) =>
        byLevel.get(lvl) ?? {
          level: lvl,
          label: SHORT_LABELS[lvl],
          count: 0,
          percent: 0,
          avg_sleep_hours: null,
          avg_day_score: null,
        }
    );
  }, [breakdown]);

  const totalCount = useMemo(
    () => ordered.reduce((s, o) => s + o.count, 0),
    [ordered]
  );
  const maxCount = useMemo(
    () => Math.max(1, ...ordered.map((o) => o.count)),
    [ordered]
  );

  // Default to the most frequent logged energy level (or highest logged level)
  const defaultLevel = useMemo(() => {
    const nonZero = ordered.filter((o) => o.count > 0);
    if (nonZero.length === 0) return 3 as const;
    return [...nonZero].sort((a, b) =>
      b.count !== a.count ? b.count - a.count : b.level - a.level
    )[0].level;
  }, [ordered]);

  const [selectedLevel, setSelectedLevel] = useState<1 | 2 | 3 | 4 | 5>(
    defaultLevel
  );

  useEffect(() => {
    setSelectedLevel(defaultLevel);
  }, [defaultLevel]);

  const inspected =
    ordered.find((o) => o.level === selectedLevel) ?? ordered[2];

  return (
    <section className="rounded-[16px] border-[1.5px] border-[#232721] dark:border-[#333931] bg-[#FFFDF9] dark:bg-[#1C1F1B] zine-shadow p-4 sm:p-5 flex flex-col gap-3">
      <div className="flex items-center justify-between gap-2">
        <h2 className="font-headline text-[17px] font-semibold tracking-[-0.02em] text-ink">
          Energy Towers
        </h2>
        <span className="text-[12px] font-medium text-muted-ink tabular-nums">
          {totalCount} logged
        </span>
      </div>

      {totalCount === 0 ? (
        <div className="flex-1 min-h-[210px] flex items-center justify-center text-center rounded-[12px] border border-dashed border-paper-grid bg-paper-bg/50 p-4">
          <p className="text-[13px] text-muted-ink">
            Log your energy battery in Quick Journal to see your towers rise.
          </p>
        </div>
      ) : (
        <>
          <div className="grid grid-cols-5 gap-2 sm:gap-2.5 items-end h-[175px] pt-4">
            {ordered.map((item) => {
              const opt = ENERGY_OPTIONS.find((o) => o.value === item.level);
              const color = opt?.barColor ?? "#7BC257";
              const heightPct =
                item.count > 0
                  ? Math.max(18, Math.round((item.count / maxCount) * 100))
                  : 8;
              const isActive = selectedLevel === item.level;

              return (
                <button
                  key={item.level}
                  type="button"
                  onClick={() => setSelectedLevel(item.level)}
                  className="h-full flex flex-col items-center justify-end gap-1.5 active:scale-95 transition-transform duration-100 focus:outline-none"
                >
                  <span className="text-[11px] font-semibold text-ink tabular-nums leading-none">
                    {item.count}
                  </span>

                  {/* Battery Column Tower */}
                  <div className="w-full max-w-[44px] flex-1 flex flex-col items-center justify-end">
                    <span className="w-3.5 h-1 rounded-t-[2px] bg-[#232721]/60 dark:bg-[#C7CBC4]/60" />
                    <div
                      className={`w-full flex-1 rounded-[9px] border-[1.5px] p-1 flex flex-col justify-end overflow-hidden transition-colors duration-150 ${
                        isActive
                          ? "border-[#232721] dark:border-[#F4CE65] ring-2 ring-[#232721]/15 dark:ring-[#F4CE65]/25"
                          : "border-[#232721]/25 dark:border-[#333931]"
                      } bg-paper-bg/70`}
                    >
                      <div
                        style={{
                          height: `${heightPct}%`,
                          backgroundColor: color,
                        }}
                        className="relative w-full rounded-[5px] transition-[height] duration-300 overflow-hidden"
                      >
                        <div
                          aria-hidden="true"
                          className="absolute inset-0 flex flex-col justify-evenly pointer-events-none"
                        >
                          <span className="h-[1px] w-full bg-black/15" />
                          <span className="h-[1px] w-full bg-black/15" />
                          <span className="h-[1px] w-full bg-black/15" />
                        </div>
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-col items-center gap-0.5">
                    <EnergyBatteryIcon
                      level={item.level}
                      className="w-3.5 h-4 shrink-0"
                    />
                    <span
                      className={`text-[10px] font-semibold truncate max-w-full ${
                        isActive ? "text-ink" : "text-muted-ink"
                      }`}
                    >
                      {SHORT_LABELS[item.level]}
                    </span>
                  </div>
                </button>
              );
            })}
          </div>

          {/* Fixed-Height Footer Readout */}
          <div className="h-5 flex items-center justify-center text-[11.5px] font-medium text-muted-ink tabular-nums pt-1 border-t border-dashed border-paper-grid truncate">
            <span className="text-ink truncate">
              <strong>{inspected.label}</strong> · {inspected.count}{" "}
              {inspected.count === 1 ? "day" : "days"}
              {inspected.avg_sleep_hours !== null
                ? ` · Avg ${inspected.avg_sleep_hours}h sleep`
                : ""}
              {inspected.avg_day_score !== null
                ? ` · ${inspected.avg_day_score}/10 rating`
                : ""}
            </span>
          </div>
        </>
      )}
    </section>
  );
}
