"use client";

import React from "react";
import { BookEntryItem, MOOD_STYLES } from "@/components/book/types";
import { getMonthGridMeta } from "@/lib/date-utils";

interface PhotoCalendarGridProps {
  monthKey: string;
  todayKey: string;
  selectedDate: string;
  entriesByDate: Map<string, BookEntryItem>;
  onSelectDate: (dateKey: string) => void;
}

const MOOD_ZINE_BG: Record<string, string> = {
  radiant: "bg-rail-butter",
  calm: "bg-sage",
  okay: "bg-rail-sky",
  heavy: "bg-rail-blush",
  stressed: "bg-rail-blush",
};

export function PhotoCalendarGrid({
  monthKey,
  todayKey,
  selectedDate,
  entriesByDate,
  onSelectDate,
}: PhotoCalendarGridProps) {
  const { leadingBlanks, days } = getMonthGridMeta(monthKey);

  return (
    <section
      aria-label="Memory calendar"
      className="w-full rounded-[14px] bg-card-surface zine-border zine-shadow p-3.5 md:p-5 flex flex-col gap-3"
    >
      <div className="grid grid-cols-7 gap-1.5 md:gap-2 text-center">
        {["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((d) => (
          <span key={d} className="text-[11px] font-bold text-muted-ink">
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

          const activeHighlight = isSelected
            ? "ring-2 ring-ink ring-offset-1 ring-offset-card-surface"
            : isToday
            ? "zine-shadow-sm"
            : "";

          if (thumbUrl) {
            return (
              <button
                key={dateKey}
                type="button"
                onClick={() => onSelectDate(dateKey)}
                aria-label={`View ${dateKey} entry`}
                className={`aspect-square rounded-[6px] zine-border overflow-hidden relative group transition-transform hover:scale-[1.02] ${
                  isToday ? "bg-sage p-0.5 zine-shadow-sm" : ""
                } ${activeHighlight}`}
              >
                <img
                  src={thumbUrl}
                  alt={entry?.chapter_title || dateKey}
                  className="w-full h-full object-cover rounded-[4px]"
                />
                <span
                  className={`absolute bottom-0.5 right-0.5 px-1 rounded-[4px] text-[10px] font-bold tabular-nums leading-tight ${
                    isToday
                      ? "bg-sage text-on-sage"
                      : "bg-card-surface/90 text-ink"
                  }`}
                >
                  {dayNum}
                </span>
              </button>
            );
          }

          if (entry) {
            const moodBg =
              (entry.mood && MOOD_ZINE_BG[entry.mood]) || "bg-rail-mint";
            return (
              <button
                key={dateKey}
                type="button"
                onClick={() => onSelectDate(dateKey)}
                aria-label={`View ${dateKey} entry`}
                title={moodInfo ? `${moodInfo.label}` : undefined}
                className={`aspect-square rounded-[6px] zine-border ${moodBg} flex items-center justify-center text-[13px] font-bold text-ink tabular-nums transition-transform hover:scale-[1.02] ${activeHighlight}`}
              >
                {dayNum}
              </button>
            );
          }

          return (
            <button
              key={dateKey}
              type="button"
              onClick={() => onSelectDate(dateKey)}
              aria-label={`Select ${dateKey}`}
              className={`aspect-square rounded-[6px] bg-paper-bg border border-paper-grid flex items-center justify-center text-[13px] font-medium tabular-nums text-muted-ink hover:border-outline transition-colors ${activeHighlight}`}
            >
              {dayNum}
            </button>
          );
        })}
      </div>
    </section>
  );
}
