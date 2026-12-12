"use client";

import React, { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { SolarDuotone } from "@/components/icons/SolarIcons";
import { formatDisplayDate } from "@/lib/date-utils";
import { BOOK_MOOD_META } from "@/components/book/MoodFaceSvg";
import type { HeatmapPixel } from "./types";

function getPixelBgClass(p: HeatmapPixel): string {
  if (p.is_freeze && !p.has_entry) {
    return "bg-[#DCEEFF] dark:bg-[#1E3347]";
  }
  if (!p.has_entry && p.day_score === null) {
    return "bg-[#EEEBE1] dark:bg-[#222621]";
  }
  if (p.day_score !== null) {
    if (p.day_score >= 8) return "bg-[#2D533E] dark:bg-[#7BA870]";
    if (p.day_score >= 5) return "bg-[#8FBC74] dark:bg-[#558454]";
  }
  return "bg-[#CFE3BE] dark:bg-[#344D36]";
}

export const LifePixelsHeatmap = React.memo(function LifePixelsHeatmap({ pixels }: { pixels: HeatmapPixel[] }) {
  const router = useRouter();
  const [hovered, setHovered] = useState<HeatmapPixel | null>(null);

  const weeks = useMemo(() => {
    const cols: HeatmapPixel[][] = [];
    for (let i = 0; i < pixels.length; i += 7) {
      cols.push(pixels.slice(i, i + 7));
    }
    return cols;
  }, [pixels]);

  const loggedCount = useMemo(
    () => pixels.filter((p) => p.has_entry || p.day_score !== null).length,
    [pixels]
  );

  return (
    <article className="rounded-[18px] bg-card-surface zine-border zine-shadow p-5 flex flex-col gap-3.5">
      {/* Header with Fixed-Height Inline Hover Readout */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <SolarDuotone.Memories className="w-6 h-6 text-[#2D533E] dark:text-[#7BA870] shrink-0" />
          <div>
            <h2 className="font-headline text-[17px] font-semibold tracking-[-0.02em] text-ink">
              Life in Pixels (Last 90 Days)
            </h2>
            <p className="text-[12px] text-muted-ink tabular-nums">
              {loggedCount} active days in the last 13 weeks
            </p>
          </div>
        </div>

        <div className="h-8 rounded-full bg-paper-bg zine-border px-3.5 flex items-center gap-2 text-[11.5px] font-semibold tabular-nums max-w-full sm:max-w-[340px] truncate">
          {hovered ? (
            hovered.is_freeze && !hovered.has_entry ? (
              <span className="text-[#1E40AF] dark:text-[#93C5FD] truncate">
                {formatDisplayDate(hovered.date)} · ❄️ Streak Freeze
              </span>
            ) : hovered.has_entry || hovered.day_score !== null ? (
              <span className="text-ink truncate">
                {formatDisplayDate(hovered.date)}
                {hovered.day_score !== null ? ` · ${hovered.day_score}/10` : ""}
                {hovered.mood
                  ? ` · Felt ${BOOK_MOOD_META[hovered.mood]?.label}`
                  : ""}
                {" — Click to open"}
              </span>
            ) : (
              <span className="text-muted-ink truncate">
                {formatDisplayDate(hovered.date)} · No entry
              </span>
            )
          ) : (
            <span className="text-muted-ink truncate">
              Hover any square to inspect — click to open
            </span>
          )}
        </div>
      </div>

      {/* 13-week x 7-day Grid */}
      <div className="w-full overflow-x-auto pb-1">
        <div className="grid grid-cols-13 gap-1.5 min-w-[340px]">
          {weeks.map((week, wIdx) => (
            <div key={wIdx} className="grid grid-rows-7 gap-1.5">
              {week.map((day) => {
                const clickable = day.has_entry || day.day_score !== null;
                return (
                  <button
                    key={day.date}
                    type="button"
                    onMouseEnter={() => setHovered(day)}
                    onMouseLeave={() => setHovered(null)}
                    onClick={() => {
                      if (clickable) {
                        router.push(`/journal?date=${day.date}`);
                      }
                    }}
                    aria-label={formatDisplayDate(day.date)}
                    className={`w-full aspect-square rounded-[4px] transition-transform duration-150 ${getPixelBgClass(
                      day
                    )} ${
                      clickable
                        ? "cursor-pointer hover:scale-115 hover:ring-1 hover:ring-ink/50"
                        : "cursor-default"
                    }`}
                  />
                );
              })}
            </div>
          ))}
        </div>
      </div>

      {/* Legend */}
      <div className="flex items-center justify-between text-[11px] font-medium text-muted-ink">
        <span className="inline-flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-[3px] bg-[#DCEEFF] dark:bg-[#1E3347] inline-block" />
          Freeze
        </span>
        <div className="flex items-center gap-1.5">
          <span>Less</span>
          <span className="w-2.5 h-2.5 rounded-[3px] bg-[#EEEBE1] dark:bg-[#222621]" />
          <span className="w-2.5 h-2.5 rounded-[3px] bg-[#CFE3BE] dark:bg-[#344D36]" />
          <span className="w-2.5 h-2.5 rounded-[3px] bg-[#8FBC74] dark:bg-[#558454]" />
          <span className="w-2.5 h-2.5 rounded-[3px] bg-[#2D533E] dark:bg-[#7BA870]" />
          <span>More</span>
        </div>
      </div>
    </article>
  );
});
