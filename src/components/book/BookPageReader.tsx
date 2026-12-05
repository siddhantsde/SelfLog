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

  return (
    <article className="rounded-[20px] border-[1.25px] border-[var(--sl-border)] bg-[var(--sl-card)] p-6 flex flex-col gap-4">
      <header className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-[11px] font-semibold uppercase tracking-wider text-[var(--sl-muted)]">
          {displayDate}
        </span>
        <div className="flex items-center gap-1.5">
          {entry.completed_tasks_count > 0 && (
            <span className="inline-flex items-center gap-1 rounded-full border border-[var(--sl-border-subtle)] px-2.5 py-0.5 text-[11px] font-semibold text-[var(--sl-muted)] tabular-nums">
              <Check className="w-3 h-3" />
              {entry.completed_tasks_count}{" "}
              {entry.completed_tasks_count === 1 ? "task" : "tasks"}
            </span>
          )}
          {entry.is_closed === 1 && (
            <span className="inline-flex items-center gap-1 rounded-full border-[1.25px] border-[#1F1D1B] bg-[#C5E3D3] text-[#1F1D1B] px-2.5 py-0.5 text-[11px] font-semibold">
              <Check className="w-3 h-3" />
              Closed
            </span>
          )}
        </div>
      </header>

      <h3 className="font-display text-[26px] leading-[32px] tracking-[-0.2px]">
        {entry.chapter_title || displayDate}
      </h3>

      {(moodInfo || entry.activity_tags.length > 0) && (
        <div className="flex flex-wrap items-center gap-1.5">
          {moodInfo && (
            <span
              style={{ backgroundColor: moodInfo.bg, color: "#1F1D1B" }}
              className="rounded-full border-[1.25px] border-[#1F1D1B] px-2.5 py-0.5 text-[11px] font-semibold"
            >
              {moodInfo.label}
            </span>
          )}
          {entry.activity_tags.map((tag) => (
            <span
              key={tag}
              className="rounded-full border border-[var(--sl-border-subtle)] bg-[var(--sl-sheet)] px-2.5 py-0.5 text-[11px] font-medium text-[var(--sl-muted)]"
            >
              {tag}
            </span>
          ))}
        </div>
      )}

      {entry.photo_url && (
        <button
          type="button"
          onClick={() =>
            onExpandPhoto?.(
              entry.photo_url!,
              `${entry.chapter_title || displayDate}`
            )
          }
          className="relative group w-full h-44 rounded-[14px] border-[1.25px] border-[var(--sl-border)] overflow-hidden bg-[var(--sl-sheet)]"
          aria-label="View daily photo fullscreen"
        >
          <img
            src={entry.photo_url}
            alt={entry.chapter_title || displayDate}
            className="w-full h-full object-cover"
          />
          <span className="absolute top-2.5 right-2.5 w-8 h-8 rounded-full bg-black/50 text-white opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
            <Maximize2 className="w-3.5 h-3.5" />
          </span>
        </button>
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
          <span>Open / Edit Page</span>
          <ArrowRight className="w-3.5 h-3.5" />
        </Link>
      </footer>
    </article>
  );
}
