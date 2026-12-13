"use client";

import React from "react";
import { AnalyticsWeatherIcon } from "./AnalyticsIcons";
import type { WeatherIconKey, WeatherStatsPayload } from "./types";

function getTileSurface(iconKey: WeatherIconKey): string {
  if (iconKey === "clear" || iconKey === "partly_cloudy") {
    return "bg-[#FBF3DC] dark:bg-[#292418]";
  }
  if (iconKey === "cloudy" || iconKey === "rain" || iconKey === "drizzle" || iconKey === "snow") {
    return "bg-[#EAF3FA] dark:bg-[#1A242E]";
  }
  return "bg-[#EEF1F6] dark:bg-[#1F2329]";
}

function getRingStroke(score: number): string {
  if (score >= 8) return "#2D533E";
  if (score >= 6) return "#5DBB46";
  if (score >= 4) return "#E59A2B";
  return "#DF7A3B";
}

function ScoreRing({ score }: { score: number | null }) {
  const size = 42;
  const stroke = 3.5;
  const radius = (size - stroke) / 2;
  const circumference = 2 * Math.PI * radius;
  const pct = score !== null ? Math.min(1, Math.max(0, score / 10)) : 0;
  const offset = circumference * (1 - pct);

  return (
    <div className="relative w-[42px] h-[42px] flex items-center justify-center shrink-0">
      <svg width={size} height={size} className="-rotate-90">
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="currentColor"
          strokeWidth={stroke}
          className="text-[#232721]/12 dark:text-[#ECECE3]/12"
        />
        {score !== null && (
          <circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            fill="none"
            stroke={getRingStroke(score)}
            strokeWidth={stroke}
            strokeLinecap="round"
            strokeDasharray={circumference}
            strokeDashoffset={offset}
          />
        )}
      </svg>
      <span className="absolute text-[11px] font-bold text-ink tabular-nums">
        {score !== null ? score.toFixed(1) : "—"}
      </span>
    </div>
  );
}

export function WeatherScoreTilesCard({
  weatherStats,
}: {
  weatherStats: WeatherStatsPayload;
}) {
  const tiles = weatherStats.conditions.slice(0, 6);

  return (
    <section className="rounded-[16px] border-[1.5px] border-[#232721] dark:border-[#333931] bg-[#FFFDF9] dark:bg-[#1C1F1B] zine-shadow p-4 sm:p-5 flex flex-col gap-3">
      <div className="flex items-center justify-between gap-2">
        <h2 className="font-headline text-[17px] font-semibold tracking-[-0.02em] text-ink">
          Sky &amp; Mood
        </h2>
        {weatherStats.most_visited_city && (
          <span className="text-[12px] font-medium text-muted-ink truncate max-w-[165px]">
            Top city: {weatherStats.most_visited_city}
          </span>
        )}
      </div>

      {tiles.length === 0 ? (
        <div className="flex-1 min-h-[170px] flex items-center justify-center text-center rounded-[12px] border border-dashed border-paper-grid bg-paper-bg/50 p-4">
          <p className="text-[13px] text-muted-ink">
            Tag your city &amp; weather in Quick Journal to unlock Sky &amp; Mood
            tiles.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          {tiles.map((w) => (
            <div
              key={w.icon_key}
              className={`rounded-[12px] border-[1.5px] border-[#232721]/80 dark:border-[#333931] px-3 py-2.5 flex items-center justify-between gap-2.5 ${getTileSurface(
                w.icon_key
              )}`}
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <AnalyticsWeatherIcon
                  iconKey={w.icon_key}
                  className="w-[26px] h-[26px] shrink-0"
                />
                <div className="flex flex-col min-w-0">
                  <span className="text-[13px] font-bold text-ink truncate">
                    {w.label}
                  </span>
                  <span className="text-[11px] font-medium text-muted-ink tabular-nums truncate">
                    {w.count} {w.count === 1 ? "day" : "days"}
                    {w.avg_temp_c !== null ? ` · ${w.avg_temp_c}°C` : ""}
                  </span>
                </div>
              </div>

              <ScoreRing score={w.avg_day_score} />
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
