"use client";

import React from "react";
import Link from "next/link";
import { Sparkles, ArrowRight, X, Lock } from "lucide-react";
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
    <section className="mb-6 rounded-[20px] border-[1.25px] border-[var(--sl-border)] bg-[var(--sl-card)] p-5 md:p-7 flex flex-col gap-4">
      <div className="flex items-start justify-between gap-3">
        <div className="flex flex-col gap-1">
          <span className="text-[11px] font-semibold uppercase tracking-wider text-[var(--sl-muted)] flex items-center gap-1.5">
            <Sparkles className="w-3.5 h-3.5" />
            Ask Your Past Self
          </span>
          <h2 className="font-display text-[24px] leading-[30px]">
            &ldquo;{query}&rdquo;
          </h2>
        </div>

        <button
          type="button"
          onClick={onClear}
          className="inline-flex items-center gap-1 rounded-full border-[1.25px] border-[var(--sl-border)] bg-[var(--sl-sheet)] px-3 py-1 text-[12px] font-semibold hover:opacity-80 shrink-0"
        >
          <X className="w-3.5 h-3.5" />
          <span>Clear</span>
        </button>
      </div>

      {aiPausedReason && (
        <div className="rounded-[12px] border border-[var(--sl-border-subtle)] bg-[var(--sl-sheet)] px-3.5 py-2 text-[12px] text-[var(--sl-muted)] flex items-center gap-2">
          <Lock className="w-3.5 h-3.5 shrink-0" />
          <span>{aiPausedReason}</span>
        </div>
      )}

      <p className="text-[14px] leading-[22px] text-[var(--sl-ink)] max-w-prose">
        {answer}
      </p>

      {citedEntries.length > 0 && (
        <div className="pt-3 border-t border-[var(--sl-border-subtle)] flex flex-col gap-2.5">
          <span className="text-[11px] font-semibold uppercase tracking-wider text-[var(--sl-muted)]">
            Source Pages
          </span>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
            {citedEntries.map((cite) => (
              <Link
                key={`${cite.entry_date}-${cite.chapter_title}`}
                href={`/journal?date=${cite.entry_date}`}
                className="rounded-[14px] border-[1.25px] border-[var(--sl-border)] bg-[var(--sl-sheet)] p-3 flex flex-col justify-between gap-2 hover:opacity-85 transition-opacity"
              >
                <div className="flex flex-col gap-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-semibold uppercase tracking-wider text-[var(--sl-muted)] tabular-nums">
                      {formatDisplayDate(cite.entry_date)}
                    </span>
                    <ArrowRight className="w-3.5 h-3.5 text-[var(--sl-muted)]" />
                  </div>
                  <span className="font-display text-[19px] leading-[24px]">
                    {cite.chapter_title}
                  </span>
                  {cite.reason && (
                    <p className="text-[12px] text-[var(--sl-muted)] line-clamp-2">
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
