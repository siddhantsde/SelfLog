"use client";

import React from "react";
import Link from "next/link";
import { Search, Mail, ArrowRight } from "lucide-react";
import { AppShell } from "@/components/shell/AppShell";
import { useAppContext } from "@/components/providers/AppProviders";

export default function InsightsPage() {
  const { resolvedTheme } = useAppContext();

  const searchPill = (
    <div className="w-full md:w-[340px]">
      <label htmlFor="past-self-search" className="sr-only">
        Ask your past self anything
      </label>
      <div className="rounded-full bg-[var(--sl-card)] border-[1.25px] border-[var(--sl-border)] px-4 py-2.5 flex items-center gap-2.5">
        <Search className="w-4 h-4 text-[var(--sl-muted)] shrink-0" />
        <input
          id="past-self-search"
          type="search"
          placeholder="Ask your past self anything..."
          className="w-full bg-transparent border-0 p-0 text-[13px] text-[var(--sl-ink)] placeholder:text-[var(--sl-muted)] focus:outline-none"
        />
      </div>
    </div>
  );

  return (
    <AppShell
      activeTab="insights"
      title="INSIGHTS"
      bandVariant="insights"
      headerRight={searchPill}
      mobileHeaderExtra={searchPill}
    >
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-start">
        {/* Sunday Life Letter Empty State */}
        <article className="rounded-[20px] border-[1.25px] border-[var(--sl-border)] bg-[var(--sl-card)] p-6 md:p-7 flex flex-col gap-4">
          <header className="flex items-start justify-between gap-3">
            <div>
              <span className="text-[11px] font-semibold uppercase tracking-wider text-[var(--sl-muted)]">
                Sunday Life Letter
              </span>
              <h2 className="font-display text-[26px] leading-[32px]">
                Your Week in Quiet Review
              </h2>
            </div>
            <span
              className={`w-9 h-9 rounded-full border-[1.25px] border-[var(--sl-border)] flex items-center justify-center shrink-0 ${
                resolvedTheme === "night"
                  ? "bg-[var(--sl-sheet)] text-[#E89976]"
                  : "bg-[#F7C59F] text-[#1F1D1B]"
              }`}
            >
              <Mail className="w-4 h-4" />
            </span>
          </header>

          <p className="text-[14px] leading-[21px] text-[var(--sl-muted)]">
            Every Sunday evening, Selflog distills your week into a warm
            5-line narrative—highlighting what restored your energy, what
            drained it, and the tasks you closed.
          </p>

          <div className="pt-2">
            <Link
              href="/today"
              className="inline-flex items-center gap-2 rounded-full border-[1.25px] border-[var(--sl-border)] bg-[var(--sl-sheet)] px-4 py-2 text-[12px] font-semibold hover:opacity-85 transition-opacity"
            >
              <span>Add your first entry</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
        </article>

        {/* Mood & Task Rhythm Empty State */}
        <section className="rounded-[20px] border-[1.25px] border-[var(--sl-border)] bg-[var(--sl-card)] p-6 md:p-7 flex flex-col gap-5">
          <div className="flex items-center justify-between">
            <h2 className="text-[15px] font-semibold">
              Mood &amp; Task Rhythm
            </h2>
            <span className="text-[11px] font-semibold text-[var(--sl-muted)]">
              0 pages written
            </span>
          </div>

          <div className="flex flex-col gap-4">
            {[
              { label: "Calm Days", color: "bg-[#C5E3D3]" },
              { label: "Tasks Closed", color: "bg-[#F7C59F]" },
              { label: "Pages Written", color: "bg-[#FBE29D]" },
            ].map((track) => (
              <div key={track.label} className="flex flex-col gap-1.5">
                <div className="flex items-center justify-between text-[12px] font-medium">
                  <span>{track.label}</span>
                  <span className="tabular-nums text-[var(--sl-muted)]">—</span>
                </div>
                <div className="w-full h-5 rounded-full border-[1.25px] border-[var(--sl-border)] bg-[var(--sl-sheet)] p-0.5">
                  <div
                    className={`h-full w-4 rounded-full border border-[var(--sl-border)] opacity-40 ${track.color}`}
                  />
                </div>
              </div>
            ))}
          </div>
        </section>
      </div>
    </AppShell>
  );
}
