"use client";

import React from "react";
import Link from "next/link";
import { Sparkles, ArrowRight } from "lucide-react";
import { OnThisDayMemory } from "@/components/book/types";
import { formatDisplayDate } from "@/lib/date-utils";
import { InlineAudioPlayer } from "@/components/today/InlineAudioPlayer";
import { useAppContext } from "@/components/providers/AppProviders";

interface OnThisDayCardProps {
  memory: OnThisDayMemory | null;
}

export function OnThisDayCard({ memory }: OnThisDayCardProps) {
  const { resolvedTheme } = useAppContext();

  const cardBg =
    resolvedTheme === "night"
      ? "bg-[#25212C] text-[#F3EFE9] border-[#34302C]"
      : "bg-[#DDD4EE] text-[#1F1D1B] border-[#1F1D1B]";

  if (!memory) {
    return (
      <article className="ink-border ink-shadow bg-[var(--sl-card)] p-5 md:p-6 flex flex-col gap-2.5">
        <div className="flex items-center justify-between">
          <span className="font-mono text-[10px] font-semibold uppercase tracking-wider flex items-center gap-1.5">
            <Sparkles className="w-3.5 h-3.5" />
            ON THIS DAY
          </span>
          <span className="ink-border bg-[var(--sl-rose)] px-2 py-0.5 font-mono text-[9px] font-semibold uppercase">
            MEMORY WHISPER
          </span>
        </div>
        <p className="text-[13px] leading-[20px] text-[var(--sl-muted)]">
          Your Life Book is just beginning — memories from past weeks, months,
          and years will whisper back to you right here.
        </p>
      </article>
    );
  }

  return (
    <article className="ink-border ink-shadow bg-[var(--sl-card)] p-5 md:p-6 flex flex-col gap-3.5">
      <div className="flex items-center justify-between gap-2">
        <span className="font-mono text-[10px] font-semibold uppercase tracking-wider text-[var(--sl-muted)] flex items-center gap-1.5">
          <Sparkles className="w-3 h-3" />
          ON THIS DAY // {memory.label}
        </span>
        <span className="ink-border bg-[var(--sl-rose)] px-2 py-0.5 font-mono text-[10px] font-semibold uppercase tabular-nums">
          {formatDisplayDate(memory.entry_date)}
        </span>
      </div>

      <div className="flex items-start gap-3">
        {memory.photo_url && (
          <img
            src={memory.photo_url}
            alt={memory.chapter_title || "Past memory"}
            className="w-16 h-16 ink-border object-cover shrink-0"
          />
        )}
        <div className="flex-1 min-w-0 flex flex-col gap-1.5">
          {memory.chapter_title && (
            <h3 className="font-serif text-[22px] leading-[28px]">
              {memory.chapter_title}
            </h3>
          )}
          {memory.snippet && (
            <p className="text-[13px] leading-[19px] text-[var(--sl-muted)]">
              &ldquo;{memory.snippet}&rdquo;
            </p>
          )}
        </div>
      </div>

      {memory.audio_url && (
        <InlineAudioPlayer
          audioUrl={memory.audio_url}
          durationSec={memory.audio_duration_sec}
          isClosed={true}
          onDelete={() => {}}
        />
      )}

      <div className="flex justify-end">
        <Link
          href={`/journal?date=${memory.entry_date}`}
          className="inline-flex items-center gap-1 font-mono text-[10px] font-semibold uppercase tracking-wider underline underline-offset-4 hover:opacity-80"
        >
          <span>REVISIT PAGE</span>
          <ArrowRight className="w-3.5 h-3.5" />
        </Link>
      </div>
    </article>
  );
}
