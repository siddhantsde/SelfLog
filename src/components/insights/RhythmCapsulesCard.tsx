"use client";

import React from "react";

interface RhythmCapsulesCardProps {
  calmDaysPercent: number;
  calmDaysCount: number;
  moodLogged30d: number;
  tasksClosedPercent: number;
  tasksCompleted30d: number;
  tasksTotal30d: number;
  totalPagesWritten: number;
  topThemes: Array<{ tag: string; count: number }>;
}

export function RhythmCapsulesCard({
  calmDaysPercent,
  calmDaysCount,
  moodLogged30d,
  tasksClosedPercent,
  tasksCompleted30d,
  tasksTotal30d,
  totalPagesWritten,
  topThemes,
}: RhythmCapsulesCardProps) {
  const bookProgressPercent = Math.min(
    100,
    Math.max(totalPagesWritten > 0 ? 12 : 0, Math.round((totalPagesWritten / 50) * 100))
  );

  return (
    <section className="rounded-[20px] border-[1.25px] border-[var(--sl-border)] bg-[var(--sl-card)] p-5 md:p-6 flex flex-col gap-5">
      <div className="flex items-center justify-between">
        <h2 className="text-[15px] font-semibold">Mood &amp; Task Rhythm</h2>
        <span className="text-[11px] font-semibold text-[var(--sl-muted)]">
          Last 30 Days
        </span>
      </div>

      <div className="flex flex-col gap-4">
        {/* Track 1: Calm & Radiant Days */}
        <div className="flex flex-col gap-1.5">
          <div className="flex items-center justify-between text-[12px] font-medium">
            <span>Calm &amp; Radiant Days</span>
            <span className="tabular-nums text-[var(--sl-muted)]">
              {moodLogged30d > 0
                ? `${calmDaysPercent}% (${calmDaysCount}/${moodLogged30d})`
                : "—"}
            </span>
          </div>
          <div className="w-full h-5 rounded-full border-[1.25px] border-[var(--sl-border)] bg-[var(--sl-sheet)] p-0.5">
            <div
              style={{ width: `${Math.max(calmDaysPercent, moodLogged30d > 0 ? 8 : 0)}%` }}
              className="h-full rounded-full bg-[#C5E3D3] border border-[#1F1D1B] transition-all duration-300"
            />
          </div>
        </div>

        {/* Track 2: Tasks Closed */}
        <div className="flex flex-col gap-1.5">
          <div className="flex items-center justify-between text-[12px] font-medium">
            <span>Tasks Closed</span>
            <span className="tabular-nums text-[var(--sl-muted)]">
              {tasksTotal30d > 0
                ? `${tasksCompleted30d} / ${tasksTotal30d}`
                : "—"}
            </span>
          </div>
          <div className="w-full h-5 rounded-full border-[1.25px] border-[var(--sl-border)] bg-[var(--sl-sheet)] p-0.5">
            <div
              style={{
                width: `${Math.max(tasksClosedPercent, tasksCompleted30d > 0 ? 8 : 0)}%`,
              }}
              className="h-full rounded-full bg-[#F7C59F] border border-[#1F1D1B] transition-all duration-300"
            />
          </div>
        </div>

        {/* Track 3: Pages in Your Life Book */}
        <div className="flex flex-col gap-1.5">
          <div className="flex items-center justify-between text-[12px] font-medium">
            <span>Pages in Your Life Book</span>
            <span className="tabular-nums text-[var(--sl-muted)]">
              {totalPagesWritten}{" "}
              {totalPagesWritten === 1 ? "page written" : "pages written"}
            </span>
          </div>
          <div className="w-full h-5 rounded-full border-[1.25px] border-[var(--sl-border)] bg-[var(--sl-sheet)] p-0.5">
            <div
              style={{ width: `${bookProgressPercent}%` }}
              className="h-full rounded-full bg-[#FBE29D] border border-[#1F1D1B] transition-all duration-300"
            />
          </div>
        </div>
      </div>

      {/* Top Recurring Themes */}
      <div className="pt-3 border-t border-[var(--sl-border-subtle)] flex flex-col gap-2.5">
        <span className="text-[11px] font-semibold uppercase tracking-wider text-[var(--sl-muted)]">
          Top Recurring Themes
        </span>
        {topThemes.length === 0 ? (
          <p className="text-[12px] text-[var(--sl-muted)]">
            Tag your days in Today to see your recurring themes here.
          </p>
        ) : (
          <div className="flex flex-wrap gap-1.5">
            {topThemes.map((t) => (
              <span
                key={t.tag}
                className="inline-flex items-center gap-1.5 rounded-full border-[1.25px] border-[var(--sl-border)] bg-[var(--sl-sheet)] px-3 py-1 text-[12px] font-medium"
              >
                <span>{t.tag}</span>
                <span className="text-[11px] text-[var(--sl-muted)] tabular-nums">
                  {t.count}
                </span>
              </span>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
