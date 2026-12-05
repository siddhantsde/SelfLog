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
      className="ink-border ink-shadow bg-[var(--sl-card)] p-4 md:p-6 flex flex-col gap-3"
    >
      <div className="grid grid-cols-7 gap-1.5 md:gap-2 text-center">
        {["M", "T", "W", "T", "F", "S", "S"].map((d, idx) => (
          <span
            key={idx}
            className="font-mono text-[10px] font-semibold uppercase text-[var(--sl-muted)]"
          >
            {d}
          </span>
        ))}
      </div>

      <div className="grid grid-cols-7 gap-1.5 md:gap-2">
        {Array.from({ length: leadingBlanks }).map((_, i) => (
          <div key={`blank-${i}`} className="aspect-square bg-[var(--sl-sheet)]/40" />
        ))}

        {days.map((dateKey) => {
          const dayNum = Number(dateKey.slice(-2));
          const entry = entriesByDate.get(dateKey);
          const isToday = dateKey === todayKey;
          const isSelected = dateKey === selectedDate;
          const moodInfo = entry?.mood ? MOOD_STYLES[entry.mood] : null;
          const thumbUrl = entry?.selfie_url || entry?.photo_url || null;

          const todayRing = isToday
            ? "ring-2 ring-[var(--sl-ink)]"
            : "";

          const selectedOutline = isSelected
            ? "ink-shadow-sm border-[2px]"
            : "";

          if (thumbUrl) {
            return (
              <button
                key={dateKey}
                type="button"
                onClick={() => onSelectDate(dateKey)}
                aria-label={`View ${dateKey} entry`}
                className={`aspect-square ink-border overflow-hidden relative group transition-transform hover:scale-[1.02] ${todayRing} ${selectedOutline}`}
              >
                <img
                  src={thumbUrl}
                  alt={entry?.chapter_title || dateKey}
                  className="w-full h-full object-cover"
                />
                <span className="absolute top-1 left-1 font-mono text-[9px] font-semibold tabular-nums leading-none bg-[#121212] text-[#FFFFFF] px-1 py-0.5">
                  {dayNum}
                </span>
                {moodInfo && (
                  <span
                    className="absolute bottom-1 right-1 text-[11px] leading-none"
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
                    ? { backgroundColor: `${moodInfo.bg}88` }
                    : undefined
                }
                className={`aspect-square bg-[var(--sl-sheet)] ink-border flex flex-col items-start justify-between p-1.5 transition-transform hover:scale-[1.02] ${todayRing} ${selectedOutline}`}
              >
                <div className="w-full flex items-center justify-between">
                  <span className="font-mono text-[10px] font-semibold tabular-nums leading-none text-[var(--sl-ink)]">
                    {dayNum}
                  </span>
                  {entry.day_score !== null && entry.day_score !== undefined && (
                    <span className="font-mono text-[8px] font-bold tabular-nums px-1 bg-[#121212] text-[#FFFFFF]">
                      {entry.day_score}
                    </span>
                  )}
                </div>
                <span className="text-[12px] leading-none self-end">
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
              className={`aspect-square bg-[var(--sl-sheet)]/60 border border-[var(--sl-border-subtle)] flex items-start justify-start p-1.5 hover:border-[var(--sl-border)] transition-colors ${todayRing} ${selectedOutline}`}
            >
              <span className="font-mono text-[10px] font-medium tabular-nums text-[var(--sl-muted)]">
                {dayNum}
              </span>
            </button>
          );
        })}
      </div>
    </section>
  );
}
