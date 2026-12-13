"use client";

import React from "react";
import { SolarDuotone } from "@/components/icons/SolarIcons";
import { ANALYTICS_EMOTIONS } from "./AnalyticsIcons";
import type { EmotionBalancePayload, EmotionRankItem } from "./types";

export function EmotionClusterCard({
  emotions,
  balance,
}: {
  emotions: EmotionRankItem[];
  balance: EmotionBalancePayload;
}) {
  const topList = emotions.slice(0, 10);
  const maxCount = topList.length > 0 ? Math.max(...topList.map((e) => e.count)) : 1;
  const hasBalance = balance.light_count + balance.heavy_count > 0;

  return (
    <section className="rounded-[16px] border-[1.5px] border-[#232721] dark:border-[#333931] bg-[#FFFDF9] dark:bg-[#1C1F1B] zine-shadow p-4 sm:p-5 flex flex-col gap-3">
      <div className="flex items-center justify-between gap-2">
        <h2 className="font-headline text-[17px] font-semibold tracking-[-0.02em] text-ink">
          Emotion Cluster
        </h2>
        <span className="text-[12px] font-medium text-muted-ink">
          12 feelings
        </span>
      </div>

      {topList.length === 0 ? (
        <div className="flex-1 min-h-[170px] flex items-center justify-center text-center rounded-[12px] border border-dashed border-paper-grid bg-paper-bg/50 p-4">
          <p className="text-[13px] text-muted-ink">
            Tap emotion tags in Quick Journal to see your emotional cluster.
          </p>
        </div>
      ) : (
        <>
          <div className="flex-1 flex flex-wrap items-center justify-center gap-2 py-2">
            {topList.map((em) => {
              const meta = ANALYTICS_EMOTIONS[em.id];
              const Icon = meta?.Icon ?? SolarDuotone.Heart;
              const color = meta?.color ?? "#2D533E";
              const ratio = maxCount > 0 ? em.count / maxCount : 0;

              // 3 visual frequency tiers
              const tierClass =
                ratio >= 0.72
                  ? "px-3.5 py-2 text-[13.5px]"
                  : ratio >= 0.42
                  ? "px-3 py-1.5 text-[12.5px]"
                  : "px-2.5 py-1 text-[11.5px]";
              const iconClass =
                ratio >= 0.72
                  ? "w-[21px] h-[21px]"
                  : ratio >= 0.42
                  ? "w-[18px] h-[18px]"
                  : "w-[15px] h-[15px]";

              return (
                <div
                  key={em.id}
                  style={{
                    backgroundColor: `${color}1A`,
                    borderColor: `${color}55`,
                  }}
                  className={`inline-flex items-center gap-1.5 rounded-full border-[1.25px] font-semibold text-ink transition-transform hover:scale-[1.03] ${tierClass}`}
                >
                  <Icon
                    className={`${iconClass} shrink-0`}
                    style={{ color }}
                  />
                  <span>{em.label}</span>
                  <span className="text-[11px] font-bold opacity-70 tabular-nums">
                    · {em.count}
                  </span>
                </div>
              );
            })}
          </div>

          {/* 2-Tone Emotional Balance Tug-of-War Bar */}
          {hasBalance && (
            <div className="pt-3 mt-auto border-t border-dashed border-paper-grid flex flex-col gap-1.5">
              <div className="flex items-center justify-between text-[11.5px] font-semibold tabular-nums">
                <span className="text-[#2D533E] dark:text-[#7BA870]">
                  Light · {balance.light_percent}%
                </span>
                <span className="text-[#C7642A] dark:text-[#E59A6C]">
                  Heavy · {balance.heavy_percent}%
                </span>
              </div>
              <div className="h-2.5 w-full rounded-full overflow-hidden bg-paper-bg border border-[#232721]/15 dark:border-[#333931] flex">
                {balance.light_percent > 0 && (
                  <div
                    style={{ width: `${balance.light_percent}%` }}
                    className="h-full bg-[#5DBB46] dark:bg-[#7BA870] transition-[width] duration-300"
                  />
                )}
                {balance.heavy_percent > 0 && (
                  <div
                    style={{ width: `${balance.heavy_percent}%` }}
                    className="h-full bg-[#DF7A3B] dark:bg-[#6E7BB8] transition-[width] duration-300"
                  />
                )}
              </div>
            </div>
          )}
        </>
      )}
    </section>
  );
}
