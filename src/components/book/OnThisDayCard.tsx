"use client";

import React from "react";
import Link from "next/link";
import { SolarDuotone, SolarLinear } from "@/components/icons/SolarIcons";
import { OnThisDayMemory } from "@/components/book/types";
import { formatDisplayDate } from "@/lib/date-utils";
import { InlineAudioPlayer } from "@/components/today/InlineAudioPlayer";
import { formatDurationSec } from "@/lib/audio-recorder";

interface OnThisDayCardProps {
  memory: OnThisDayMemory | null;
}

export function OnThisDayCard({ memory }: OnThisDayCardProps) {
  if (!memory) {
    return (
      <article className="w-full rounded-[14px] bg-card-surface zine-border zine-shadow overflow-hidden grid grid-cols-[64px_1fr]">
        <div className="bg-rail-blush border-r-[1.5px] border-outline flex flex-col items-center justify-center gap-1 py-4 px-2">
          <div className="w-8 h-8 rounded-full bg-card-surface zine-border flex items-center justify-center">
            <SolarDuotone.Sparkles className="w-4 h-4 text-ink" />
          </div>
          <span className="text-[10px] font-bold text-ink">Memory</span>
        </div>
        <div className="p-4 flex flex-col gap-1">
          <span className="text-[11px] font-bold uppercase tracking-wider text-muted-ink">
            On This Day
          </span>
          <p className="text-[13px] leading-[20px] text-ink">
            Your Field Notebook is just beginning—memories from past weeks,
            months, and years will whisper back to you right here.
          </p>
        </div>
      </article>
    );
  }

  return (
    <section className="flex flex-col gap-2.5">
      <h2 className="font-headline text-[20px] leading-[26px] font-bold text-ink">
        On This Day · {memory.label}
      </h2>

      <article className="w-full rounded-[14px] bg-card-surface zine-border zine-shadow overflow-hidden grid grid-cols-[64px_1fr] md:grid-cols-[68px_1fr]">
        <div className="bg-rail-blush border-r-[1.5px] border-outline flex flex-col items-center justify-center gap-1.5 py-3 px-2">
          <Link
            href={`/journal?date=${memory.entry_date}`}
            aria-label="Open memory"
            className="w-8 h-8 rounded-full bg-card-surface zine-border flex items-center justify-center"
          >
            {memory.audio_url ? (
              <SolarLinear.Play className="w-4 h-4 text-ink fill-current ml-0.5" />
            ) : (
              <SolarDuotone.Sparkles className="w-4 h-4 text-ink" />
            )}
          </Link>
          <span className="text-[11px] font-bold text-ink tabular-nums">
            {memory.audio_duration_sec
              ? formatDurationSec(memory.audio_duration_sec)
              : "Past"}
          </span>
        </div>

        <div className="p-3.5 flex flex-col gap-2.5">
          <div className="flex items-center gap-3.5">
            {memory.photo_url && (
              <div className="w-16 shrink-0 bg-card-surface zine-border p-1 pb-2 rounded-[6px] -rotate-[2deg]">
                <img
                  src={memory.photo_url}
                  alt={memory.chapter_title || "Past memory"}
                  className="w-full aspect-square object-cover rounded-[4px]"
                />
              </div>
            )}
            <div className="flex flex-col gap-0.5 min-w-0 flex-1">
              <span className="text-[11px] font-bold uppercase text-muted-ink tabular-nums">
                {formatDisplayDate(memory.entry_date)}
              </span>
              {memory.chapter_title && (
                <h3 className="text-[15px] font-bold text-ink leading-snug">
                  {memory.chapter_title}
                </h3>
              )}
              {memory.snippet && (
                <p className="font-handwritten text-[16px] leading-[20px] font-semibold text-handwritten-ink line-clamp-2">
                  {memory.snippet}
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
              className="inline-flex items-center gap-1 text-[12px] font-bold text-forest hover:underline"
            >
              <span>Revisit Page</span>
              <SolarLinear.ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
        </div>
      </article>
    </section>
  );
}
