"use client";

import React from "react";
import Link from "next/link";
import { SolarDuotone, SolarLinear } from "@/components/icons/SolarIcons";
import { formatDisplayDate } from "@/lib/date-utils";

export interface CitedEntryItem {
  entry_date: string;
  chapter_title: string;
  reason: string;
}

interface AskPastSelfCardProps {
  query: string;
  answer: string;
  citedEntries: CitedEntryItem[];
  aiPausedReason: string | null;
  onClear: () => void;
}

export function AskPastSelfCard({
  query,
  answer,
  citedEntries,
  aiPausedReason,
  onClear,
}: AskPastSelfCardProps) {
  return (
    <section className="mb-6 rounded-[14px] zine-border zine-shadow bg-card-surface p-5 md:p-7 flex flex-col gap-4">
      <div className="flex items-start justify-between gap-3">
        <div className="flex flex-col gap-1">
          <span className="text-[11px] font-bold uppercase tracking-wider text-muted-ink flex items-center gap-1.5">
            <SolarDuotone.Sparkles className="w-3.5 h-3.5" />
            Ask Your Past Self
          </span>
          <h2 className="font-headline text-[22px] leading-[28px] font-bold">
            &ldquo;{query}&rdquo;
          </h2>
        </div>

        <button
          type="button"
          onClick={onClear}
          className="inline-flex items-center gap-1 rounded-full zine-border zine-shadow-sm bg-paper-bg px-3 py-1 text-[12px] font-bold hover:opacity-80 shrink-0"
        >
          <SolarLinear.Close className="w-3.5 h-3.5" />
          <span>Clear</span>
        </button>
      </div>

      {aiPausedReason && (
        <div className="rounded-[10px] zine-dashed bg-paper-bg px-3.5 py-2 text-[12px] text-muted-ink flex items-center gap-2">
          <SolarLinear.Lock className="w-3.5 h-3.5 shrink-0" />
          <span>{aiPausedReason}</span>
        </div>
      )}

      <p className="text-[14px] leading-[22px] text-ink max-w-prose">
        {answer}
      </p>

      {citedEntries.length > 0 && (
        <div className="pt-3 border-t border-paper-grid flex flex-col gap-2.5">
          <span className="text-[11px] font-bold uppercase tracking-wider text-muted-ink">
            Source Pages
          </span>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
            {citedEntries.map((cite) => (
              <Link
                key={`${cite.entry_date}-${cite.chapter_title}`}
                href={`/journal?date=${cite.entry_date}`}
                className="rounded-[12px] zine-border zine-shadow-sm bg-paper-bg p-3 flex flex-col justify-between gap-2 hover:bg-rail-mint/50 transition-colors"
              >
                <div className="flex flex-col gap-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-bold uppercase tracking-wider text-muted-ink tabular-nums">
                      {formatDisplayDate(cite.entry_date)}
                    </span>
                    <SolarLinear.ArrowRight className="w-3.5 h-3.5 text-muted-ink" />
                  </div>
                  <span className="font-headline text-[18px] leading-[23px] font-bold">
                    {cite.chapter_title}
                  </span>
                  {cite.reason && (
                    <p className="text-[12px] text-muted-ink line-clamp-2">
                      {cite.reason}
                    </p>
                  )}
                </div>
              </Link>
            ))}
          </div>
        </div>
      )}
    </section>
  );
}
