"use client";

import React from "react";
import { BookEntryItem, MOOD_STYLES } from "@/components/book/types";
import { getMonthGridMeta } from "@/lib/date-utils";
import { useAppContext } from "@/components/providers/AppProviders";

interface PhotoCalendarGridProps {
  monthKey: string;
  todayKey: string;
  selectedDate: string;
  entriesByDate: Map<string, BookEntryItem>;
  onSelectDate: (dateKey: string) => void;
}

export function PhotoCalendarGrid({
  monthKey,
  todayKey,
  selectedDate,
  entriesByDate,
  onSelectDate,
}: PhotoCalendarGridProps) {
  const { resolvedTheme } = useAppContext();
  const { leadingBlanks, days } = getMonthGridMeta(monthKey);

  return (
    <section
      aria-label="Memory calendar"
      className="rounded-[20px] border-[1.25px] border-[var(--sl-border)] bg-[var(--sl-card)] p-4 md:p-6 flex flex-col gap-3.5"
    >
      <div className="grid grid-cols-7 gap-1.5 md:gap-2 text-center">
        {["MON", "TUE", "WED", "THU", "FRI", "SAT", "SUN"].map((d) => (
          <span
            key={d}
            className="text-[10px] md:text-[11px] font-semibold text-[var(--sl-muted)]"
          >
            {d}
          </span>
        ))}
      </div>

      <div className="grid grid-cols-7 gap-1.5 md:gap-2">
        {Array.from({ length: leadingBlanks }).map((_, i) => (
          <div key={`blank-${i}`} className="aspect-square" />
        ))}

        {days.map((dateKey) => {
          const dayNum = Number(dateKey.slice(-2));
          const entry = entriesByDate.get(dateKey);
          const isToday = dateKey === todayKey;
          const isSelected = dateKey === selectedDate;
          const moodInfo = entry?.mood ? MOOD_STYLES[entry.mood] : null;
          const thumbUrl = entry?.selfie_url || entry?.photo_url || null;

          const todayRing = isToday
            ? resolvedTheme === "night"
              ? "ring-[1.5px] ring-[#E89976] ring-offset-1 ring-offset-[#1E1C1A]"
              : "ring-[1.5px] ring-[#1F1D1B] ring-offset-1 ring-offset-[#FFFFFF]"
            : "";

          const selectedOutline = isSelected
            ? resolvedTheme === "night"
              ? "border-[#E89976] border-[1.75px]"
              : "border-[#1F1D1B] border-[1.75px]"
            : "";

          if (thumbUrl) {
            return (
              <button
                key={dateKey}
                type="button"
                onClick={() => onSelectDate(dateKey)}
                aria-label={`View ${dateKey} entry`}
                className={`aspect-square rounded-[10px] border-[1.25px] border-[var(--sl-border)] overflow-hidden relative group transition-transform hover:scale-[1.02] ${todayRing} ${selectedOutline}`}
              >
                <img
                  src={thumbUrl}
                  alt={entry?.chapter_title || dateKey}
                  className="w-full h-full object-cover"
                />
                <span className="absolute top-1 left-1 text-[10px] font-semibold tabular-nums leading-none bg-[#1F1D1B]/85 text-[#FFFFFF] px-1.5 py-0.5 rounded-[5px]">
                  {dayNum}
                </span>
                {moodInfo && (
                  <span
                    className="absolute bottom-1 right-1 text-[11px] leading-none drop-shadow-xs"
                    aria-hidden="true"
                  >
                    {moodInfo.emoji}
                  </span>
                )}
              </button>
            );
          }

          if (entry) {
            return (
              <button
                key={dateKey}
                type="button"
                onClick={() => onSelectDate(dateKey)}
                aria-label={`View ${dateKey} entry`}
                style={
                  moodInfo && resolvedTheme === "day"
                    ? { backgroundColor: `${moodInfo.bg}66` }
                    : undefined
                }
                className={`aspect-square rounded-[10px] bg-[var(--sl-sheet)] border-[1.25px] border-[var(--sl-border)] flex flex-col items-center justify-between p-1.5 transition-transform hover:scale-[1.02] ${todayRing} ${selectedOutline}`}
              >
                <div className="w-full flex items-center justify-between">
                  <span className="text-[11px] font-semibold tabular-nums leading-none text-[var(--sl-ink)]">
                    {dayNum}
                  </span>
                  {entry.day_score !== null && entry.day_score !== undefined && (
                    <span className="text-[9px] font-bold tabular-nums px-1 rounded-full bg-[#1F1D1B] text-[#FFFFFF]">
                      {entry.day_score}
                    </span>
                  )}
                </div>
                <span className="text-[13px] leading-none">
                  {moodInfo ? moodInfo.emoji : "•"}
                </span>
              </button>
            );
          }

          return (
            <button
              key={dateKey}
              type="button"
              onClick={() => onSelectDate(dateKey)}
              aria-label={`Select ${dateKey}`}
              className={`aspect-square rounded-[10px] bg-[var(--sl-sheet)]/60 border border-[var(--sl-border-subtle)] flex items-center justify-center hover:border-[var(--sl-border)] transition-colors ${todayRing} ${selectedOutline}`}
            >
              <span className="text-[11px] font-medium tabular-nums text-[var(--sl-muted)]">
                {dayNum}
              </span>
            </button>
          );
        })}
      </div>
    </section>
  );
}
