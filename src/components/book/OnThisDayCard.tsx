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
      <article
        className={`rounded-[20px] border-[1.25px] p-5 md:p-6 flex flex-col gap-2.5 ${cardBg}`}
      >
        <div className="flex items-center justify-between">
          <span className="text-[12px] font-semibold flex items-center gap-1.5">
            <Sparkles className="w-4 h-4" />
            On This Day
          </span>
          <span className="text-[11px] font-semibold opacity-75">
            Memory Whisper
          </span>
        </div>
        <p className="text-[13px] leading-[20px] opacity-90">
          Your Life Book is just beginning — memories from past weeks, months,
          and years will whisper back to you right here.
        </p>
      </article>
    );
  }

  return (
    <article
      className={`rounded-[20px] border-[1.25px] p-5 md:p-6 flex flex-col gap-3.5 ${cardBg}`}
    >
      <div className="flex items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1.5 rounded-full border border-current/30 px-2.5 py-0.5 text-[11px] font-semibold">
          <Sparkles className="w-3 h-3" />
          On This Day • {memory.label}
        </span>
        <span className="text-[11px] font-semibold opacity-75 tabular-nums">
          {formatDisplayDate(memory.entry_date)}
        </span>
      </div>

      <div className="flex items-start gap-3">
        <div className="flex-1 min-w-0 flex flex-col gap-1.5">
          {memory.chapter_title && (
            <h3 className="font-display text-[22px] leading-[28px]">
              {memory.chapter_title}
            </h3>
          )}
          {memory.snippet && (
            <p className="text-[13px] leading-[19px] opacity-90">
              &ldquo;{memory.snippet}&rdquo;
            </p>
          )}
        </div>
        {memory.photo_url && (
          <img
            src={memory.photo_url}
            alt={memory.chapter_title || "Past memory"}
            className="w-16 h-16 rounded-[10px] border-[1.25px] border-current/40 object-cover shrink-0"
          />
        )}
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
          className="inline-flex items-center gap-1 text-[12px] font-semibold underline underline-offset-4 hover:opacity-80"
        >
          <span>Revisit Page</span>
          <ArrowRight className="w-3.5 h-3.5" />
        </Link>
      </div>
    </article>
  );
}
