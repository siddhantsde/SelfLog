"use client";

import React, { useState } from "react";
import Link from "next/link";
import { ArrowRight, Check, PenLine, BookOpen, Maximize2 } from "lucide-react";
import { BookEntryItem, MOOD_STYLES } from "@/components/book/types";
import { formatDisplayDate } from "@/lib/date-utils";
import { InlineAudioPlayer } from "@/components/today/InlineAudioPlayer";
import { useAppContext } from "@/components/providers/AppProviders";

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
  const { resolvedTheme } = useAppContext();
  const [textMode, setTextMode] = useState<"cleaned" | "raw">("cleaned");

  const displayDate = formatDisplayDate(dateKey);

  if (!entry) {
    return (
      <section className="rounded-[20px] border-[1.25px] border-[var(--sl-border)] bg-[var(--sl-card)] p-6 flex flex-col items-center text-center gap-3">
        <div
          className={`w-10 h-10 rounded-full border-[1.25px] border-[var(--sl-border)] flex items-center justify-center ${
            resolvedTheme === "night"
              ? "bg-[var(--sl-sheet)] text-[#E89976]"
              : "bg-[#C5E3D3] text-[#1F1D1B]"
          }`}
        >
          <BookOpen className="w-4 h-4" />
        </div>
        <div className="flex flex-col gap-1">
          <span className="text-[11px] font-semibold uppercase tracking-wider text-[var(--sl-muted)]">
            {displayDate}
          </span>
          <h3 className="font-display text-[22px] leading-[28px]">
            Nothing written on this day yet
          </h3>
          <p className="text-[13px] text-[var(--sl-muted)]">
            Your Life Book stays calm and guilt-free—add a memory anytime.
          </p>
        </div>
        <Link
          href={`/journal?date=${dateKey}`}
          className="mt-1 inline-flex items-center gap-1.5 rounded-full border-[1.25px] border-[var(--sl-border)] bg-[var(--sl-cta)] text-[var(--sl-cta-text)] px-4 py-2 text-[12px] font-semibold hover:opacity-90"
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
    <article className="rounded-[20px] border-[1.25px] border-[var(--sl-border)] bg-[var(--sl-card)] p-6 flex flex-col gap-4">
      <header className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-[11px] font-semibold uppercase tracking-wider text-[var(--sl-muted)]">
          {displayDate}
        </span>
        {moodInfo && (
          <span
            style={{ backgroundColor: moodInfo.bg, color: "#1F1D1B" }}
            className="rounded-full border-[1.25px] border-[#1F1D1B] px-2.5 py-0.5 text-[11px] font-semibold"
          >
            {moodInfo.emoji} {moodInfo.label}
          </span>
        )}
      </header>

      <h3 className="font-display text-[26px] leading-[32px] tracking-[-0.2px]">
        {entry.chapter_title || displayDate}
      </h3>

      {/* Compact Vitals Strip */}
      {hasVitals && (
        <div className="flex flex-wrap items-center gap-2">
          {entry.day_score !== null && entry.day_score !== undefined && (
            <span className="rounded-full border border-[var(--sl-border)] bg-[var(--sl-sheet)] px-2.5 py-0.5 text-[11px] font-semibold tabular-nums">
              Score {entry.day_score}/10
            </span>
          )}
          {entry.sleep_hours !== null && entry.sleep_hours !== undefined && (
            <span className="rounded-full border border-[var(--sl-border)] bg-[var(--sl-sheet)] px-2.5 py-0.5 text-[11px] font-semibold tabular-nums">
              Sleep {entry.sleep_hours}h
            </span>
          )}
          {entry.screen_time_min !== null &&
            entry.screen_time_min !== undefined && (
              <span className="rounded-full border border-[var(--sl-border)] bg-[var(--sl-sheet)] px-2.5 py-0.5 text-[11px] font-semibold tabular-nums">
                Screen {formatScreenTime(entry.screen_time_min)}
              </span>
            )}
        </div>
      )}

      {/* Habits Completed Pills */}
      {entry.completed_habit_names.length > 0 && (
        <div className="flex flex-wrap items-center gap-1.5">
          {entry.completed_habit_names.map((hName) => (
            <span
              key={hName}
              className="inline-flex items-center gap-1 rounded-full border border-[#1F1D1B] bg-[#C5E3D3] text-[#1F1D1B] px-2.5 py-0.5 text-[11px] font-semibold"
            >
              <Check className="w-2.5 h-2.5" strokeWidth={2.5} />
              {hName}
            </span>
          ))}
        </div>
      )}

      {/* Daily Selfie + Multi-Photo Memories */}
      {(entry.selfie_url || entry.photos.length > 0) && (
        <div className="flex flex-wrap gap-2.5">
          {entry.selfie_url && (
            <button
              type="button"
              onClick={() =>
                onExpandPhoto?.(
                  entry.selfie_url!,
                  `Daily Selfie • ${displayDate}`
                )
              }
              className="relative group w-24 h-28 rounded-[12px] border-[1.25px] border-[var(--sl-border)] overflow-hidden bg-[var(--sl-sheet)] shrink-0"
              aria-label="View daily selfie"
            >
              <img
                src={entry.selfie_url}
                alt={`Daily selfie ${displayDate}`}
                className="w-full h-full object-cover"
              />
              <span className="absolute bottom-1 left-1 rounded-full bg-[#1F1D1B]/80 text-[#FFFFFF] px-1.5 py-0.5 text-[9px] font-semibold">
                Selfie
              </span>
            </button>
          )}
          {entry.photos.map((p) => (
            <button
              key={p.key}
              type="button"
              onClick={() =>
                onExpandPhoto?.(p.url, p.caption || displayDate)
              }
              className="relative group w-24 h-28 rounded-[12px] border-[1.25px] border-[var(--sl-border)] overflow-hidden bg-[var(--sl-sheet)] shrink-0"
              aria-label={p.caption || "View photo memory"}
            >
              <img
                src={p.url}
                alt={p.caption || displayDate}
                className="w-full h-full object-cover"
              />
              <span className="absolute top-1.5 right-1.5 w-6 h-6 rounded-full bg-black/50 text-white opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                <Maximize2 className="w-3 h-3" />
              </span>
              {p.caption && (
                <span className="absolute inset-x-0 bottom-0 bg-black/60 text-white px-1.5 py-0.5 text-[9px] truncate">
                  {p.caption}
                </span>
              )}
            </button>
          ))}
        </div>
      )}

      {entry.highlight_line && (
        <div className="py-2.5 border-y border-[var(--sl-border-subtle)] flex items-center gap-2">
          <PenLine className="w-3.5 h-3.5 text-[var(--sl-muted)] shrink-0" />
          <p className="text-[13px] italic text-[var(--sl-ink)]">
            &ldquo;{entry.highlight_line}&rdquo;
          </p>
        </div>
      )}

      {hasBothVersions && (
        <div className="flex items-center">
          <div className="inline-grid grid-cols-2 rounded-full border-[1.25px] border-[var(--sl-border)] bg-[var(--sl-sheet)] p-0.5 gap-0.5">
            <button
              type="button"
              onClick={() => setTextMode("cleaned")}
              className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                textMode === "cleaned"
                  ? resolvedTheme === "night"
                    ? "bg-[#E89976] text-[#141312]"
                    : "bg-[#1F1D1B] text-[#FFFFFF]"
                  : "text-[var(--sl-muted)]"
              }`}
            >
              Cleaned
            </button>
            <button
              type="button"
              onClick={() => setTextMode("raw")}
              className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                textMode === "raw"
                  ? resolvedTheme === "night"
                    ? "bg-[#E89976] text-[#141312]"
                    : "bg-[#1F1D1B] text-[#FFFFFF]"
                  : "text-[var(--sl-muted)]"
              }`}
            >
              Raw
            </button>
          </div>
        </div>
      )}

      {bodyText && (
        <p className="text-[14px] leading-[21px] whitespace-pre-wrap text-[var(--sl-ink)]">
          {bodyText}
        </p>
      )}

      {entry.audio_url && (
        <InlineAudioPlayer
          audioUrl={entry.audio_url}
          durationSec={entry.audio_duration_sec}
          isClosed={true}
          onDelete={() => {}}
        />
      )}

      <footer className="pt-2 border-t border-[var(--sl-border-subtle)] flex justify-end">
        <Link
          href={`/journal?date=${entry.entry_date}`}
          className="inline-flex items-center gap-1.5 rounded-full border-[1.25px] border-[var(--sl-border)] bg-[var(--sl-sheet)] px-4 py-1.5 text-[12px] font-semibold hover:opacity-85"
        >
          <span>Edit in Journal</span>
          <ArrowRight className="w-3.5 h-3.5" />
        </Link>
      </footer>
    </article>
  );
}
