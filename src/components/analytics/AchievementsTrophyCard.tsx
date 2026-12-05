"use client";

import React from "react";
import { Trophy } from "lucide-react";

export interface AchievementBadgeItem {
  key: string;
  title: string;
  emoji: string;
  description: string;
  target: number;
  current_progress: number;
  unlocked: boolean;
  unlocked_at: number | null;
}

const UNLOCKED_TINTS = ["#F2C94C", "#BDD6C2", "#C9DCE8"];

export function AchievementsTrophyCard({
  achievements,
}: {
  achievements: AchievementBadgeItem[];
}) {
  const unlockedCount = achievements.filter((a) => a.unlocked).length;

  return (
    <section className="ink-border ink-shadow bg-[var(--sl-card)] p-5 md:p-6 flex flex-col gap-4">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Trophy className="w-4 h-4 text-[var(--sl-ink)]" />
          <h2 className="font-mono text-[11px] font-semibold uppercase tracking-[0.1em]">
            MILESTONES &amp; ACHIEVEMENTS
          </h2>
        </div>
        <span className="font-mono text-[11px] font-semibold text-[var(--sl-muted)] tabular-nums uppercase">
          {unlockedCount} / {achievements.length} UNLOCKED
        </span>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
        {achievements.map((badge, idx) => {
          const tint = UNLOCKED_TINTS[idx % UNLOCKED_TINTS.length];
          const pct = Math.min(
            100,
            Math.round((badge.current_progress / Math.max(1, badge.target)) * 100)
          );

          return (
            <div
              key={badge.key}
              style={
                badge.unlocked
                  ? { backgroundColor: tint, color: "#121212" }
                  : undefined
              }
              className={`ink-border p-3.5 flex flex-col justify-between gap-2 transition-opacity ${
                badge.unlocked
                  ? "ink-shadow-sm"
                  : "bg-[var(--sl-sheet)] opacity-70"
              }`}
            >
              <div className="flex items-start justify-between gap-2">
                <span className="text-[20px] leading-none">{badge.emoji}</span>
                {badge.unlocked && badge.unlocked_at && (
                  <span className="font-mono text-[9px] font-semibold uppercase opacity-80 tabular-nums">
                    {new Date(badge.unlocked_at).toLocaleDateString("en-US", {
                      month: "short",
                      day: "numeric",
                    })}
                  </span>
                )}
              </div>

              <div className="flex flex-col gap-0.5">
                <span className="font-mono text-[11px] font-semibold uppercase leading-tight">
                  {badge.title}
                </span>
                <span className="text-[11px] opacity-80 leading-snug">
                  {badge.description}
                </span>
              </div>

              {!badge.unlocked && (
                <div className="pt-1 flex flex-col gap-1">
                  <div className="w-full h-2 bg-[var(--sl-card)] ink-border overflow-hidden">
                    <div
                      style={{ width: `${pct}%` }}
                      className="h-full bg-[var(--sl-ochre)]"
                    />
                  </div>
                  <span className="font-mono text-[10px] font-semibold text-[var(--sl-muted)] tabular-nums">
                    {badge.current_progress} / {badge.target}
                  </span>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </section>
  );
}
