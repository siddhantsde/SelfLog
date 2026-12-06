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

const UNLOCKED_TINTS = ["#FBE29D", "#C5E3D3", "#F7C59F"];

export function AchievementsTrophyCard({
  achievements,
}: {
  achievements: AchievementBadgeItem[];
}) {
  const unlockedCount = achievements.filter((a) => a.unlocked).length;

  return (
    <section className="rounded-[20px] border-[1.25px] border-[var(--sl-border)] bg-[var(--sl-card)] p-5 md:p-6 flex flex-col gap-4">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Trophy className="w-4 h-4 text-[#E88D67]" />
          <h2 className="text-[15px] font-semibold">
            Milestones &amp; Achievements
          </h2>
        </div>
        <span className="text-[12px] font-semibold text-[var(--sl-muted)] tabular-nums">
          {unlockedCount} / {achievements.length} unlocked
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
                  ? { backgroundColor: tint, color: "#1F1D1B" }
                  : undefined
              }
              className={`rounded-[16px] border-[1.25px] p-3.5 flex flex-col justify-between gap-2 transition-opacity ${
                badge.unlocked
                  ? "border-[#1F1D1B]"
                  : "border-[var(--sl-border-subtle)] bg-[var(--sl-sheet)] opacity-70"
              }`}
            >
              <div className="flex items-start justify-between gap-2">
                <span className="text-[20px] leading-none">{badge.emoji}</span>
                {badge.unlocked && badge.unlocked_at && (
                  <span className="text-[10px] font-semibold opacity-75 tabular-nums">
                    {new Date(badge.unlocked_at).toLocaleDateString("en-US", {
                      month: "short",
                      day: "numeric",
                    })}
                  </span>
                )}
              </div>

              <div className="flex flex-col gap-0.5">
                <span className="text-[12px] font-bold leading-tight">
                  {badge.title}
                </span>
                <span className="text-[11px] opacity-80 leading-snug">
                  {badge.description}
                </span>
              </div>

              {!badge.unlocked && (
                <div className="pt-1 flex flex-col gap-1">
                  <div className="w-full h-1.5 rounded-full bg-[var(--sl-card)] border border-[var(--sl-border-subtle)] overflow-hidden">
                    <div
                      style={{ width: `${pct}%` }}
                      className="h-full bg-[#E88D67]"
                    />
                  </div>
                  <span className="text-[10px] font-semibold text-[var(--sl-muted)] tabular-nums">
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
