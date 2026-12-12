"use client";

import React, { useMemo, useState } from "react";
import { motion } from "framer-motion";
import { SolarDuotone, SolarLinear } from "@/components/icons/SolarIcons";
import { SILKY_EASE } from "@/components/shell/PageTransition";
import type { AchievementBadgeItem } from "./types";

type TrophyFilter = "all" | "unlocked" | "locked" | "secret";

const RARITY_ACCENT: Record<
  AchievementBadgeItem["rarity"],
  { border: string; label: string; badgeBg: string }
> = {
  bronze: {
    border: "#CD854F",
    label: "Bronze",
    badgeBg: "bg-[#CD854F]/15 text-[#9A5B2A] dark:text-[#E5A472]",
  },
  silver: {
    border: "#8A94A6",
    label: "Silver",
    badgeBg: "bg-[#8A94A6]/18 text-[#525B6B] dark:text-[#C4CBD8]",
  },
  gold: {
    border: "#D9A438",
    label: "Gold",
    badgeBg: "bg-[#D9A438]/20 text-[#996B12] dark:text-[#F4CE65]",
  },
};

function formatUnlockStamp(ts: number | null): string {
  if (!ts) return "Unlocked";
  return `Unlocked ${new Date(ts).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
  })}`;
}

function getBadgeIcon(key: string) {
  if (key.includes("streak") || key.includes("golden")) {
    return (
      <SolarDuotone.Fire className="w-[26px] h-[26px] text-[#EA580C] dark:text-[#FB923C]" />
    );
  }
  if (key.includes("selfie") || key.includes("photo")) {
    return (
      <SolarDuotone.Camera className="w-[26px] h-[26px] text-[#E05A7A]" />
    );
  }
  if (key.includes("voice")) {
    return (
      <SolarDuotone.Mic className="w-[26px] h-[26px] text-[#2D533E] dark:text-[#7BA870]" />
    );
  }
  if (key.includes("sleep") || key.includes("midnight")) {
    return (
      <SolarDuotone.Moon className="w-[26px] h-[26px] text-[#5B7CFA] dark:text-[#93B4FF]" />
    );
  }
  if (key.includes("habit")) {
    return (
      <SolarDuotone.CheckSquare className="w-[26px] h-[26px] text-[#2D533E] dark:text-[#7BA870]" />
    );
  }
  if (key.includes("favorite")) {
    return (
      <SolarDuotone.Star className="w-[26px] h-[26px] text-[#D99B16]" />
    );
  }
  return <SolarDuotone.Trophy className="w-[26px] h-[26px] text-[#D9A438]" />;
}

export const AchievementsTrophyCard = React.memo(function AchievementsTrophyCard({
  achievements,
  closestNext,
}: {
  achievements: AchievementBadgeItem[];
  closestNext: AchievementBadgeItem[];
}) {
  const [filter, setFilter] = useState<TrophyFilter>("all");

  const unlockedCount = useMemo(
    () => achievements.filter((a) => a.unlocked).length,
    [achievements]
  );

  const visible = useMemo(() => {
    switch (filter) {
      case "unlocked":
        return achievements.filter((a) => a.unlocked);
      case "locked":
        return achievements.filter((a) => !a.unlocked);
      case "secret":
        return achievements.filter((a) => a.is_secret);
      default:
        return achievements;
    }
  }, [achievements, filter]);

  return (
    <section
      aria-label="Trophy shelf"
      className="rounded-[18px] bg-card-surface zine-border zine-shadow p-5 md:p-6 flex flex-col gap-5"
    >
      {/* Header + Filter Pills */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <SolarDuotone.Trophy className="w-6 h-6 text-[#D9A438] shrink-0" />
          <div>
            <div className="flex items-center gap-2">
              <h2 className="font-headline text-[19px] font-semibold tracking-[-0.02em] text-ink">
                Trophy Shelf
              </h2>
              <span className="rounded-full bg-marigold text-on-marigold zine-border px-2.5 py-0.5 text-[11px] font-bold tabular-nums">
                {unlockedCount} / {achievements.length} Unlocked
              </span>
            </div>
            <p className="text-[12px] text-muted-ink">
              Collect milestones across your writing, sleep, and habits
            </p>
          </div>
        </div>

        <div className="inline-flex items-center rounded-full zine-border bg-paper-bg p-0.5 gap-0.5">
          {(
            [
              { id: "all", label: "All" },
              { id: "unlocked", label: "Unlocked" },
              { id: "locked", label: "Locked" },
              { id: "secret", label: "Secret" },
            ] as const
          ).map((tab) => {
            const active = filter === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setFilter(tab.id)}
                className={`relative rounded-full px-3 py-1 text-[11.5px] font-bold transition-colors ${
                  active
                    ? "bg-marigold text-on-marigold zine-border"
                    : "text-muted-ink hover:text-ink"
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* "Almost Yours" Spotlight Strip */}
      {closestNext.length > 0 && filter !== "unlocked" && (
        <div className="flex flex-col gap-2">
          <span className="text-[11px] font-bold uppercase tracking-wider text-muted-ink">
            Almost Yours
          </span>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {closestNext.map((badge) => {
              const pct = Math.min(
                100,
                Math.round((badge.current_progress / badge.target) * 100)
              );
              return (
                <div
                  key={`next-${badge.key}`}
                  className="rounded-[14px] bg-[#FBF3D6]/70 dark:bg-[#2A251A] zine-border p-3.5 flex items-center gap-3"
                >
                  {getBadgeIcon(badge.key)}
                  <div className="flex-1 min-w-0 flex flex-col gap-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[13px] font-bold text-ink truncate">
                        {badge.title}
                      </span>
                      <span className="text-[11.5px] font-bold text-muted-ink tabular-nums shrink-0">
                        {badge.current_progress} / {badge.target}
                      </span>
                    </div>
                    <div className="w-full h-2 rounded-full bg-card-surface zine-border overflow-hidden">
                      <div
                        style={{ width: `${Math.max(6, pct)}%` }}
                        className="h-full rounded-full bg-forest dark:bg-sage"
                      />
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* 24-Badge Zine Medallion Grid */}
      {visible.length === 0 ? (
        <div className="rounded-[14px] zine-dashed bg-paper-bg/60 p-6 text-center text-[13px] text-muted-ink">
          No trophies match this filter yet.
        </div>
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
          {visible.map((badge) => {
            if (badge.is_secret && !badge.unlocked) {
              return (
                <div
                  key={badge.key}
                  className="rounded-[14px] border-[1.5px] border-[#3B3847] bg-[#25232E] text-[#EDE9FE] p-3.5 flex flex-col justify-between gap-2.5 min-h-[132px]"
                >
                  <div className="flex items-center justify-between">
                    <SolarLinear.Lock className="w-5 h-5 text-[#A78BFA]" />
                    <span className="rounded-full bg-[#9B7EDE]/25 px-2 py-0.5 text-[10px] font-bold text-[#DDD6FE]">
                      Secret
                    </span>
                  </div>
                  <div>
                    <h3 className="font-headline text-[15px] font-bold tracking-wide">
                      ???
                    </h3>
                    <p className="text-[11.5px] italic opacity-80 leading-snug mt-0.5">
                      {badge.hint || "Keep journaling to discover this secret."}
                    </p>
                  </div>
                </div>
              );
            }

            const rarity = RARITY_ACCENT[badge.rarity];
            const pct = Math.min(
              100,
              Math.round((badge.current_progress / badge.target) * 100)
            );

            return (
              <motion.div
                key={badge.key}
                whileHover={badge.unlocked ? { y: -2 } : undefined}
                transition={{ duration: 0.16, ease: SILKY_EASE }}
                style={
                  badge.unlocked
                    ? { borderTopColor: rarity.border, borderTopWidth: "3px" }
                    : undefined
                }
                className={`rounded-[14px] zine-border p-3.5 flex flex-col justify-between gap-2.5 min-h-[132px] ${
                  badge.unlocked
                    ? "bg-card-surface zine-shadow-sm"
                    : "bg-paper-bg/75 opacity-75"
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  {getBadgeIcon(badge.key)}
                  <span
                    className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${rarity.badgeBg}`}
                  >
                    {rarity.label}
                  </span>
                </div>

                <div className="flex flex-col gap-0.5">
                  <h3 className="text-[13px] font-bold text-ink leading-snug">
                    {badge.title}
                  </h3>
                  <p className="text-[11px] text-muted-ink leading-snug">
                    {badge.description}
                  </p>
                </div>

                {badge.unlocked ? (
                  <span className="text-[10.5px] font-bold text-forest dark:text-sage tabular-nums">
                    ✓ {formatUnlockStamp(badge.unlocked_at)}
                  </span>
                ) : (
                  <div className="flex flex-col gap-1">
                    <div className="flex justify-between text-[10.5px] font-bold text-muted-ink tabular-nums">
                      <span>Progress</span>
                      <span>
                        {badge.current_progress} / {badge.target}
                      </span>
                    </div>
                    <div className="w-full h-1.5 rounded-full bg-card-surface zine-border overflow-hidden">
                      <div
                        style={{ width: `${Math.max(4, pct)}%` }}
                        className="h-full rounded-full bg-sage"
                      />
                    </div>
                  </div>
                )}
              </motion.div>
            );
          })}
        </div>
      )}
    </section>
  );
});
