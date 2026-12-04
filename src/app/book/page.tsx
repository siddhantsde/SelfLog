"use client";

import React, { useState } from "react";
import Link from "next/link";
import {
  ChevronLeft,
  ChevronRight,
  BookOpen,
  Sparkles,
  ArrowRight,
} from "lucide-react";
import { AppShell } from "@/components/shell/AppShell";
import { useAppContext } from "@/components/providers/AppProviders";

export default function LifeBookPage() {
  const { resolvedTheme } = useAppContext();
  const [view, setView] = useState<"calendar" | "book">("calendar");

  const viewToggle = (
    <div
      role="tablist"
      aria-label="Life Book view"
      className="inline-grid grid-cols-2 rounded-full bg-[var(--sl-card)] border-[1.25px] border-[var(--sl-border)] p-1 gap-1"
    >
      <button
        role="tab"
        aria-selected={view === "calendar"}
        type="button"
        onClick={() => setView("calendar")}
        className={`rounded-full px-4 py-1.5 text-[12px] font-medium transition-colors ${
          view === "calendar"
            ? resolvedTheme === "night"
              ? "bg-[#E89976] text-[#141312]"
              : "bg-[#1F1D1B] text-[#FFFFFF]"
            : "text-[var(--sl-ink)]"
        }`}
      >
        Photo Calendar
      </button>
      <button
        role="tab"
        aria-selected={view === "book"}
        type="button"
        onClick={() => setView("book")}
        className={`rounded-full px-4 py-1.5 text-[12px] font-medium transition-colors ${
          view === "book"
            ? resolvedTheme === "night"
              ? "bg-[#E89976] text-[#141312]"
              : "bg-[#1F1D1B] text-[#FFFFFF]"
            : "text-[var(--sl-ink)]"
        }`}
      >
        Book View
      </button>
    </div>
  );

  const monthSelector = (
    <div className="flex items-center justify-between md:justify-center gap-4 px-1">
      <button
        type="button"
        aria-label="Previous month"
        className="w-8 h-8 rounded-full bg-[var(--sl-card)] border-[1.25px] border-[var(--sl-border)] flex items-center justify-center hover:opacity-80 transition-opacity"
      >
        <ChevronLeft className="w-4 h-4" />
      </button>
      <span className="font-display text-[22px] leading-[28px]">
        December 2026
      </span>
      <button
        type="button"
        aria-label="Next month"
        className="w-8 h-8 rounded-full bg-[var(--sl-card)] border-[1.25px] border-[var(--sl-border)] flex items-center justify-center hover:opacity-80 transition-opacity"
      >
        <ChevronRight className="w-4 h-4" />
      </button>
    </div>
  );

  return (
    <AppShell
      activeTab="book"
      title="LIFE BOOK"
      bandVariant="book"
      headerCenter={monthSelector}
      headerRight={viewToggle}
      mobileHeaderExtra={
        <div className="flex flex-col gap-3 items-center">
          {viewToggle}
          <div className="w-full">{monthSelector}</div>
        </div>
      }
    >
      <div className="grid grid-cols-1 lg:grid-cols-[1.25fr_1fr] gap-6 items-start">
        {/* Empty State Calendar / Book Card */}
        <section className="rounded-[20px] border-[1.25px] border-[var(--sl-border)] bg-[var(--sl-card)] p-6 md:p-8 flex flex-col items-center text-center gap-4">
          <div
            className={`w-12 h-12 rounded-full border-[1.25px] border-[var(--sl-border)] flex items-center justify-center ${
              resolvedTheme === "night"
                ? "bg-[var(--sl-sheet)] text-[#E89976]"
                : "bg-[#C5E3D3] text-[#1F1D1B]"
            }`}
          >
            <BookOpen className="w-5 h-5" />
          </div>

          <div className="flex flex-col gap-1.5 max-w-md">
            <h2 className="font-display text-[26px] leading-[32px]">
              {view === "calendar"
                ? "Your Photo Calendar begins with page one"
                : "Your chronological Life Book awaits"}
            </h2>
            <p className="text-[14px] leading-[21px] text-[var(--sl-muted)]">
              Each evening you close a day with a note, mood, or single photo,
              a new square fills in here—quietly building your private
              autobiography without streak pressure.
            </p>
          </div>

          <Link
            href="/today"
            className="mt-1 inline-flex items-center gap-2 rounded-full border-[1.25px] border-[var(--sl-border)] bg-[var(--sl-cta)] text-[var(--sl-cta-text)] px-5 py-2.5 text-[13px] font-semibold hover:opacity-90 transition-opacity"
          >
            <span>Write Today&apos;s Page</span>
            <ArrowRight className="w-4 h-4" />
          </Link>
        </section>

        {/* On This Day Placeholder Card */}
        <article
          className={`rounded-[20px] border-[1.25px] border-[var(--sl-border)] p-6 flex flex-col gap-3 ${
            resolvedTheme === "night"
              ? "bg-[var(--sl-card)]"
              : "bg-[#DDD4EE] text-[#1F1D1B]"
          }`}
        >
          <div className="flex items-center justify-between">
            <h3 className="text-[13px] font-semibold flex items-center gap-1.5">
              <Sparkles className="w-4 h-4" />
              <span>On This Day</span>
            </h3>
            <span className="text-[11px] font-semibold opacity-75">
              Memory Card
            </span>
          </div>
          <p className="text-[13px] leading-[20px] opacity-85">
            In a month, six months, and a year from now, your past pages and
            voice dumps will resurface gently right here.
          </p>
        </article>
      </div>
    </AppShell>
  );
}
