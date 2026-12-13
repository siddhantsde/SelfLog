"use client";

import React from "react";
import { motion } from "framer-motion";
import { SolarDuotone, SolarLinear } from "@/components/icons/SolarIcons";
import { BookEntryItem } from "./types";
import {
  BOOK_MOOD_META,
  BOOK_SCORE_SPECTRUM,
  MoodFaceSvg,
  normalizeBookMood,
} from "./MoodFaceSvg";
import { formatMonthTitle } from "@/lib/date-utils";
import { SILKY_EASE } from "@/components/shell/PageTransition";

export type CalendarViewMode = "photos" | "moods" | "score";

interface PhotoCalendarGridProps {
  monthKey: string;
  monthDirection: 1 | -1;
  selectedDate: string;
  todayKey: string;
  entries: BookEntryItem[];
  calendarView: CalendarViewMode;
  onChangeCalendarView: (mode: CalendarViewMode) => void;
  onSelectDate: (dateKey: string) => void;
  onPrevMonth: () => void;
  onNextMonth: () => void;
  onJumpToday: () => void;
}

const WEEKDAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

const VIEW_MODES: Array<{
  id: CalendarViewMode;
  label: string;
  color: string;
  Icon: React.ComponentType<{ className?: string; style?: React.CSSProperties }>;
}> = [
  { id: "photos", label: "Photos", color: "#EA7C30", Icon: SolarDuotone.Gallery },
  { id: "moods", label: "Moods", color: "#D99B16", Icon: SolarDuotone.Smile },
  { id: "score", label: "Score", color: "#1E9B71", Icon: SolarDuotone.Star },
];

export const PhotoCalendarGrid = React.memo(function PhotoCalendarGrid({
  monthKey,
  monthDirection,
  selectedDate,
  todayKey,
  entries,
  calendarView,
  onChangeCalendarView,
  onSelectDate,
  onPrevMonth,
  onNextMonth,
  onJumpToday,
}: PhotoCalendarGridProps) {
  const [year, month] = monthKey.split("-").map(Number);
  const firstDay = new Date(Date.UTC(year, month - 1, 1));
  const daysInMonth = new Date(Date.UTC(year, month, 0)).getUTCDate();
  const leadingEmpty = (firstDay.getUTCDay() + 6) % 7;
  const totalCells = leadingEmpty + daysInMonth;
  const exactRows = Math.ceil(totalCells / 7);
  const totalSlots = exactRows * 7;

  const entryMap = new Map<string, BookEntryItem>();
  for (const e of entries) {
    entryMap.set(e.entry_date, e);
  }

  const cells: Array<{ day: number | null; dateKey: string | null }> = [];
  for (let i = 0; i < leadingEmpty; i++) {
    cells.push({ day: null, dateKey: null });
  }
  for (let d = 1; d <= daysInMonth; d++) {
    const dd = String(d).padStart(2, "0");
    cells.push({ day: d, dateKey: `${monthKey}-${dd}` });
  }
  while (cells.length < totalSlots) {
    cells.push({ day: null, dateKey: null });
  }

  const todayMonthKey = todayKey.slice(0, 7);
  const showTodayBtn = monthKey !== todayMonthKey || selectedDate !== todayKey;

  return (
    <motion.div
      layout
      transition={{ duration: 0.28, ease: SILKY_EASE }}
      className="rounded-[16px] bg-card-surface zine-border zine-shadow px-4 pt-4 pb-5 sm:px-5 sm:pt-5 sm:pb-5 flex flex-col gap-3.5 overflow-hidden"
    >
      {/* Card Header: Static Month Switcher + Today Jump + 3-Way View Toggle */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5 pb-3 border-b border-dashed border-paper-grid">
        <div className="flex items-center justify-center sm:justify-start gap-1.5 shrink-0">
          <motion.button
            whileTap={{ scale: 0.92 }}
            type="button"
            onClick={onPrevMonth}
            aria-label="Previous month"
            className="w-8 h-8 rounded-full zine-border bg-paper-bg flex items-center justify-center hover:bg-rail-butter/60 transition-colors shrink-0"
          >
            <SolarLinear.ChevronLeft className="w-4 h-4" />
          </motion.button>

          <h2 className="w-[156px] sm:w-[172px] text-center whitespace-nowrap tabular-nums font-semibold shrink-0 font-headline text-[18px] sm:text-[20px] text-ink">
            {formatMonthTitle(monthKey)}
          </h2>

          <motion.button
            whileTap={{ scale: 0.92 }}
            type="button"
            onClick={onNextMonth}
            aria-label="Next month"
            className="w-8 h-8 rounded-full zine-border bg-paper-bg flex items-center justify-center hover:bg-rail-butter/60 transition-colors shrink-0"
          >
            <SolarLinear.ChevronRight className="w-4 h-4" />
          </motion.button>

          {showTodayBtn && (
            <button
              type="button"
              onClick={onJumpToday}
              className="rounded-full zine-border bg-marigold text-on-marigold px-2.5 py-1 text-[11px] font-bold hover:opacity-90 whitespace-nowrap shrink-0"
            >
              Today
            </button>
          )}
        </div>

        {/* 3-Way View Switcher (Photos | Moods | Score) with Micro-Icons */}
        <div className="flex items-center justify-center sm:justify-end shrink-0">
          <div className="inline-flex items-center rounded-full bg-paper-bg zine-border p-0.5 gap-0.5 shrink-0">
            {VIEW_MODES.map((m) => {
              const active = calendarView === m.id;
              const Icon = m.Icon;
              return (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => onChangeCalendarView(m.id)}
                  className={`inline-flex items-center gap-1 rounded-full px-2.5 sm:px-3 py-1 text-[11px] font-bold transition-colors whitespace-nowrap shrink-0 ${
                    active
                      ? "bg-marigold text-on-marigold border border-[#232721]"
                      : "text-muted-ink hover:text-ink"
                  }`}
                >
                  <Icon
                    className="w-3 h-3 shrink-0"
                    style={{ color: active ? "#232721" : m.color }}
                  />
                  <span>{m.label}</span>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Airy Weekday Column Headers */}
      <div className="grid grid-cols-7 gap-1 sm:gap-2">
        {WEEKDAYS.map((w) => (
          <div
            key={w}
            className="text-center text-[10.5px] font-bold uppercase tracking-wider text-muted-ink"
          >
            {w}
          </div>
        ))}
      </div>

      {/* Exact-Row Month Grid with Silky Directional Slide */}
      <div className="overflow-hidden p-1 -m-1">
        <motion.div
          key={monthKey}
          initial={{ opacity: 0.35, x: monthDirection * 12 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ duration: 0.2, ease: SILKY_EASE }}
          className="grid grid-cols-7 gap-1 sm:gap-2"
        >
          {cells.map((cell, idx) => {
            if (!cell.day || !cell.dateKey) {
              return (
                <div
                  key={`empty-${idx}`}
                  className="min-h-[60px] sm:min-h-[76px] rounded-[10px] border border-dashed border-paper-grid/55 opacity-25"
                />
              );
            }

            const entry = entryMap.get(cell.dateKey);
            const isSelected = cell.dateKey === selectedDate;
            const isToday = cell.dateKey === todayKey;
            const isFav = entry?.is_favorite === 1;
            const thumbUrl = entry?.selfie_url || entry?.photo_url || null;
            const canonMood = normalizeBookMood(entry?.mood);
            const moodMeta = canonMood ? BOOK_MOOD_META[canonMood] : null;
            const scoreVal = entry?.day_score ?? null;
            const scoreSpec =
              scoreVal && BOOK_SCORE_SPECTRUM[scoreVal]
                ? BOOK_SCORE_SPECTRUM[scoreVal]
                : null;
            const hasContent = Boolean(entry);
            const hasVoiceOrNote = Boolean(
              entry?.has_audio ||
                entry?.raw_content?.trim() ||
                entry?.cleaned_content?.trim()
            );

            let cellStyle: React.CSSProperties | undefined;
            let cellBgClass =
              "bg-[#F5F2EA] hover:bg-paper-hover dark:bg-[#1B1F1A] dark:hover:bg-[#232821]";
            let cellBorderClass = hasContent
              ? "border-[1.25px] border-[#232721]/50 dark:border-[#3A4036]"
              : "border border-[#232721]/12 dark:border-[#343B32]";

            if (calendarView === "photos") {
              if (hasContent && !thumbUrl) {
                cellBgClass = "bg-rail-mint/65 hover:bg-rail-mint";
              } else if (thumbUrl) {
                cellBgClass = "bg-paper-bg";
              }
            } else if (calendarView === "moods" && moodMeta) {
              cellStyle = {
                "--c-bg": moodMeta.bg,
                "--c-dark-bg": moodMeta.darkBg,
              } as React.CSSProperties;
              cellBgClass =
                "bg-[var(--c-bg)] dark:bg-[var(--c-dark-bg)] hover:brightness-95";
            } else if (calendarView === "score" && scoreSpec) {
              cellStyle = {
                "--c-bg": scoreSpec.tint,
                "--c-fg": scoreSpec.text,
                "--c-bd": scoreSpec.border,
                "--c-dark-bg": scoreSpec.darkTint,
                "--c-dark-fg": scoreSpec.darkText,
                "--c-dark-bd": scoreSpec.darkBorder,
              } as React.CSSProperties;
              cellBgClass =
                "bg-[var(--c-bg)] dark:bg-[var(--c-dark-bg)] text-[var(--c-fg)] dark:text-[var(--c-dark-fg)] hover:brightness-95";
              cellBorderClass =
                "border-[1.25px] border-[var(--c-bd)] dark:border-[var(--c-dark-bd)]";
            }

            return (
              <motion.button
                key={cell.dateKey}
                whileTap={{ scale: 0.94 }}
                type="button"
                onClick={() => onSelectDate(cell.dateKey!)}
                aria-label={`${cell.dateKey}${isToday ? " (Today)" : ""}`}
                aria-pressed={isSelected}
                style={cellStyle}
                className={`relative min-h-[60px] sm:min-h-[76px] p-1 sm:p-2 rounded-[10px] overflow-hidden flex flex-col justify-between transition-transform hover:-translate-y-0.5 ${cellBgClass} ${
                  isSelected
                    ? "ring-2 ring-[#232721] dark:ring-[#ECECE3] border-[1.5px] border-[#232721] dark:border-[#ECECE3] zine-shadow-sm"
                    : isToday
                    ? "ring-[1.5px] ring-[#2D533E] dark:ring-[#A8C98E] border border-[#2D533E] dark:border-[#A8C98E]"
                    : cellBorderClass
                }`}
              >
                {/* PHOTOS MODE */}
                {calendarView === "photos" && thumbUrl ? (
                  <>
                    <img
                      src={thumbUrl}
                      alt={`Memory on ${cell.dateKey}`}
                      loading="lazy"
                      decoding="async"
                      className="absolute inset-0 w-full h-full object-cover"
                    />
                    <span className="absolute inset-0 bg-gradient-to-t from-black/45 via-transparent to-black/15" />
                    <span className="relative z-10 self-start rounded-[5px] bg-black/65 text-white px-1 py-0.5 text-[10px] font-bold tabular-nums leading-none">
                      {cell.day}
                    </span>
                    {hasVoiceOrNote && (
                      <span
                        aria-hidden="true"
                        className="relative z-10 self-start w-1.5 h-1.5 rounded-full bg-[#F4CE65] border border-black/40"
                      />
                    )}
                  </>
                ) : calendarView === "moods" && canonMood ? (
                  <>
                    <span className="self-start text-[10px] sm:text-xs font-medium leading-none opacity-75 tabular-nums text-ink">
                      {cell.day}
                    </span>
                    <div className="flex-1 flex items-center justify-center w-full">
                      <MoodFaceSvg
                        mood={canonMood}
                        className="w-6 h-6 sm:w-7 sm:h-7"
                      />
                    </div>
                  </>
                ) : calendarView === "score" && scoreVal && scoreSpec ? (
                  <>
                    <span className="self-start text-[10px] sm:text-xs font-medium leading-none opacity-75 tabular-nums">
                      {cell.day}
                    </span>
                    <span className="flex-1 flex items-baseline justify-center w-full pt-1">
                      <span className="text-[13px] sm:text-lg font-bold tabular-nums leading-none tracking-tight">
                        {scoreVal}
                      </span>
                      <span className="text-[9px] sm:text-[11px] font-bold opacity-65 ml-0.5 leading-none">
                        /10
                      </span>
                    </span>
                  </>
                ) : (
                  <>
                    <span
                      className={`self-start text-[10px] sm:text-xs font-medium leading-none tabular-nums ${
                        isToday
                          ? "text-[#2D533E] dark:text-[#A8C98E] font-bold"
                          : hasContent
                          ? "text-ink"
                          : "text-muted-ink/70"
                      }`}
                    >
                      {cell.day}
                    </span>
                    <div className="flex-1 flex items-center justify-center w-full">
                      {hasContent && (
                        <span
                          className="w-1.5 h-1.5 rounded-full"
                          style={{
                            backgroundColor: moodMeta?.color ?? "#A8C98E",
                          }}
                        />
                      )}
                    </div>
                  </>
                )}

                {/* Tiny Gold Star Corner Mark for Favorited Days */}
                {isFav && (
                  <span
                    aria-label="Favorite memory"
                    className="absolute top-1 right-1 w-3.5 h-3.5 rounded-full bg-[#F4CE65] border border-[#232721] flex items-center justify-center"
                  >
                    <SolarDuotone.Star className="w-2 h-2 text-[#232721]" />
                  </span>
                )}

                {/* Tiny Today corner dot */}
                {isToday && !isSelected && (
                  <span className="absolute bottom-1 right-1 w-1.5 h-1.5 rounded-full bg-[#2D533E] dark:bg-[#A8C98E]" />
                )}
              </motion.button>
            );
          })}
        </motion.div>
      </div>
    </motion.div>
  );
});
