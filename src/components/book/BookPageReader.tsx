"use client";

import React, { useState } from "react";
import Link from "next/link";
import { ArrowRight, Check, PenLine, BookOpen, Maximize2 } from "lucide-react";
import { BookEntryItem, MOOD_STYLES } from "@/components/book/types";
import { formatDisplayDate } from "@/lib/date-utils";
import { InlineAudioPlayer } from "@/components/today/InlineAudioPlayer";

interface BookPageReaderProps {
  dateKey: string;
  entry: BookEntryItem | null;
  onExpandPhoto?: (url: string, caption: string) => void;
}

function formatScreenTime(min: number): string {
  const h = Math.floor(min / 60);
  const m = min % 60;
  return h > 0 ? `${h}h ${m}m` : `${m}m`;
}

export function BookPageReader({
  dateKey,
  entry,
  onExpandPhoto,
}: BookPageReaderProps) {
  const [textMode, setTextMode] = useState<"cleaned" | "raw">("cleaned");

  const displayDate = formatDisplayDate(dateKey);

  if (!entry) {
    return (
      <section className="relative rounded-[14px] zine-border zine-shadow bg-card-surface p-6 pt-7 flex flex-col items-center text-center gap-3 mt-2">
        <div
          className="washi-tape w-20 h-4 mx-auto -mt-10 mb-0 -rotate-[1deg]"
          aria-hidden="true"
        />
        <div className="w-10 h-10 rounded-full zine-border bg-rail-mint text-ink flex items-center justify-center">
          <BookOpen className="w-4 h-4" />
        </div>
        <div className="flex flex-col gap-1">
          <span className="text-[11px] font-bold uppercase tracking-wider text-muted-ink">
            {displayDate}
          </span>
          <h3 className="font-headline text-[21px] leading-[26px] font-bold">
            Nothing written on this day yet
          </h3>
          <p className="text-[13px] text-muted-ink">
            Your Field Notebook stays calm and guilt-free—add a memory anytime.
          </p>
        </div>
        <Link
          href={`/journal?date=${dateKey}`}
          className="mt-1 inline-flex items-center gap-1.5 rounded-full zine-border zine-shadow-sm bg-forest text-on-forest px-4 py-2 text-[12px] font-bold hover:opacity-95"
        >
          <span>Write a memory for this day</span>
          <ArrowRight className="w-3.5 h-3.5" />
        </Link>
      </section>
    );
  }

  const moodInfo = entry.mood ? MOOD_STYLES[entry.mood] : null;
  const hasBothVersions = Boolean(
    entry.cleaned_content?.trim() && entry.raw_content?.trim()
  );
  const bodyText =
    hasBothVersions && textMode === "raw"
      ? entry.raw_content
      : entry.cleaned_content || entry.raw_content;

  const hasVitals =
    entry.day_score !== null ||
    entry.sleep_hours !== null ||
    entry.screen_time_min !== null;

  return (
    <article className="relative w-full rounded-[14px] bg-card-surface zine-border zine-shadow p-6 pt-7 flex flex-col gap-4 mt-2">
      {/* Translucent Yellow Washi Tape Strip at Top Center */}
      <div
        className="washi-tape w-24 h-4 mx-auto -mt-10 mb-0 -rotate-[1deg]"
        aria-hidden="true"
      />

      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="flex flex-col gap-1">
          <span className="text-[11px] font-bold uppercase tracking-wider text-muted-ink tabular-nums">
            {displayDate}
          </span>
          <h3 className="font-headline text-[22px] leading-[28px] font-bold text-ink">
            {entry.chapter_title || displayDate}
          </h3>
        </div>
        {moodInfo && (
          <span className="rounded-full bg-sage text-on-sage zine-border px-2.5 py-0.5 text-[11px] font-bold">
            {moodInfo.emoji} {moodInfo.label}
          </span>
        )}
      </div>

      {/* Compact Vital Pills */}
      {hasVitals && (
        <div className="flex flex-wrap gap-1.5">
          {entry.day_score !== null && entry.day_score !== undefined && (
            <span className="rounded-full bg-paper-bg zine-border px-2.5 py-0.5 text-[11px] font-bold text-ink tabular-nums">
              {entry.day_score} Score
            </span>
          )}
          {entry.sleep_hours !== null && entry.sleep_hours !== undefined && (
            <span className="rounded-full bg-paper-bg zine-border px-2.5 py-0.5 text-[11px] font-bold text-ink tabular-nums">
              {entry.sleep_hours}h Sleep
            </span>
          )}
          {entry.screen_time_min !== null &&
            entry.screen_time_min !== undefined && (
              <span className="rounded-full bg-paper-bg zine-border px-2.5 py-0.5 text-[11px] font-bold text-ink tabular-nums">
                {formatScreenTime(entry.screen_time_min)} Screen
              </span>
            )}
        </div>
      )}

      {/* Tilted Daily Selfie Polaroid + Photo Strip */}
      {(entry.selfie_url || entry.photos.length > 0) && (
        <div className="flex items-center gap-3 pt-1">
          {entry.selfie_url && (
            <button
              type="button"
              onClick={() =>
                onExpandPhoto?.(
                  entry.selfie_url!,
                  `Daily Selfie · ${displayDate}`
                )
              }
              className="w-24 shrink-0 bg-card-surface zine-border p-1 pb-2 rounded-[6px] -rotate-[2deg] zine-shadow-sm hover:rotate-0 transition-transform"
              aria-label="View daily selfie"
            >
              <img
                src={entry.selfie_url}
                alt={`Daily selfie ${displayDate}`}
                className="w-full aspect-square object-cover rounded-[4px]"
              />
              <span className="block font-handwritten text-[14px] leading-tight font-semibold text-handwritten-ink text-center mt-1">
                Selfie
              </span>
            </button>
          )}
          {entry.photos.length > 0 && (
            <div className="grid grid-cols-2 gap-2 flex-1">
              {entry.photos.map((p) => (
                <button
                  key={p.key}
                  type="button"
                  onClick={() =>
                    onExpandPhoto?.(p.url, p.caption || displayDate)
                  }
                  className="relative group bg-card-surface zine-border p-1 rounded-[6px] overflow-hidden"
                  aria-label={p.caption || "View photo memory"}
                >
                  <img
                    src={p.url}
                    alt={p.caption || displayDate}
                    className="w-full aspect-square object-cover rounded-[4px]"
                  />
                  <span className="absolute top-2 right-2 w-6 h-6 rounded-full bg-black/55 text-white opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                    <Maximize2 className="w-3 h-3" />
                  </span>
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      {hasBothVersions && (
        <div className="flex items-center">
          <div className="inline-grid grid-cols-2 rounded-full zine-border bg-paper-bg p-0.5 gap-0.5">
            <button
              type="button"
              onClick={() => setTextMode("cleaned")}
              className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                textMode === "cleaned"
                  ? "bg-marigold text-on-marigold zine-border"
                  : "text-muted-ink"
              }`}
            >
              Cleaned
            </button>
            <button
              type="button"
              onClick={() => setTextMode("raw")}
              className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                textMode === "raw"
                  ? "bg-marigold text-on-marigold zine-border"
                  : "text-muted-ink"
              }`}
            >
              Raw
            </button>
          </div>
        </div>
      )}

      {bodyText && (
        <p className="text-[14px] leading-[22px] whitespace-pre-wrap text-ink">
          {bodyText}
        </p>
      )}

      {entry.highlight_line && (
        <div className="py-2 border-y border-paper-grid flex items-center gap-2">
          <PenLine className="w-3.5 h-3.5 text-handwritten-ink shrink-0" />
          <p className="font-handwritten text-[18px] leading-[22px] font-semibold text-handwritten-ink">
            &ldquo;{entry.highlight_line}&rdquo;
          </p>
        </div>
      )}

      {/* Completed Sage Habit Tags */}
      {entry.completed_habit_names.length > 0 && (
        <div className="flex flex-wrap gap-1.5">
          {entry.completed_habit_names.map((hName) => (
            <span
              key={hName}
              className="inline-flex items-center gap-1 rounded-full bg-sage text-on-sage zine-border px-2.5 py-0.5 text-[11px] font-bold"
            >
              <Check className="w-3 h-3" strokeWidth={2.5} />
              {hName}
            </span>
          ))}
        </div>
      )}

      {entry.audio_url && (
        <InlineAudioPlayer
          audioUrl={entry.audio_url}
          durationSec={entry.audio_duration_sec}
          isClosed={true}
          onDelete={() => {}}
        />
      )}

      <footer className="pt-2 border-t border-paper-grid flex justify-end">
        <Link
          href={`/journal?date=${entry.entry_date}`}
          className="inline-flex items-center gap-1.5 rounded-full bg-forest text-on-forest zine-border px-4 py-1.5 zine-shadow-sm text-[12px] font-bold active:translate-x-[1px] active:translate-y-[1px] active:shadow-none transition-transform"
        >
          <span>Edit in Journal</span>
          <ArrowRight className="w-3.5 h-3.5" />
        </Link>
      </footer>
    </article>
  );
}
