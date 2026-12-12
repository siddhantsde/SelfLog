"use client";

import React from "react";
import { motion } from "framer-motion";
import { SolarDuotone } from "@/components/icons/SolarIcons";
import { SILKY_EASE } from "@/components/shell/PageTransition";
import type { TimeReclaimedData, WeekdayRhythmItem } from "./types";

function formatScreenMin(min: number | null): string {
  if (min === null) return "—";
  const h = Math.floor(min / 60);
  const m = min % 60;
  return h > 0 ? `${h}h ${m}m` : `${m}m`;
}

export function TimeReclaimedRow({
  timeReclaimed,
  weekdayRhythm,
}: {
  timeReclaimed: TimeReclaimedData;
  weekdayRhythm: WeekdayRhythmItem[];
}) {
  const peakDay = weekdayRhythm.find((w) => w.is_peak && w.avg_score !== null);
  const toughDay = weekdayRhythm.find(
    (w) => w.is_toughest && w.avg_score !== null
  );

  const sleepPct =
    timeReclaimed.avg_sleep_hours !== null
      ? Math.min(100, Math.round((timeReclaimed.avg_sleep_hours / 10) * 100))
      : 0;
  const screenPct =
    timeReclaimed.avg_screen_time_min !== null
      ? Math.min(
          100,
          Math.round((timeReclaimed.avg_screen_time_min / 480) * 100)
        )
      : 0;

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
      {/* Left Card: Real-Life Wins (Time Reclaimed) */}
      <article className="rounded-[18px] bg-card-surface zine-border zine-shadow p-5 flex flex-col justify-between gap-4">
        <div className="flex items-center gap-2.5">
          <SolarDuotone.Clock className="w-6 h-6 text-[#5B7CFA] dark:text-[#93B4FF] shrink-0" />
          <div>
            <h2 className="font-headline text-[17px] font-semibold tracking-[-0.02em] text-ink">
              Real-Life Wins
            </h2>
            <p className="text-[12px] text-muted-ink">
              Screen balance &amp; rest bank
            </p>
          </div>
        </div>

        {timeReclaimed.has_comparison ? (
          <div className="flex flex-col gap-3">
            <div className="rounded-[12px] bg-[#E7F0FA] dark:bg-[#1D252E] zine-border p-3.5">
              <p className="text-[13.5px] font-medium text-ink leading-snug">
                {timeReclaimed.hours_won_back > 0 ? (
                  <>
                    You won back{" "}
                    <span className="font-extrabold tabular-nums">
                      {timeReclaimed.hours_won_back} hours
                    </span>{" "}
                    of your life from lower screen time over the last 2 weeks.
                  </>
                ) : (
                  <>
                    Your screen time averaged{" "}
                    <span className="font-bold tabular-nums">
                      {formatScreenMin(timeReclaimed.avg_screen_time_min)}
                    </span>{" "}
                    per day over the last 2 weeks.
                  </>
                )}
              </p>
            </div>

            <div className="rounded-[12px] bg-[#EAF3E3] dark:bg-[#1D2822] zine-border p-3.5">
              <p className="text-[13.5px] font-medium text-ink leading-snug">
                {timeReclaimed.sleep_bank_hours >= 0 ? (
                  <>
                    <span className="font-extrabold tabular-nums">
                      +{timeReclaimed.sleep_bank_hours}h
                    </span>{" "}
                    extra rest banked compared to the stretch before.
                  </>
                ) : (
                  <>
                    Sleep averaged{" "}
                    <span className="font-bold tabular-nums">
                      {timeReclaimed.avg_sleep_hours ?? "—"}h
                    </span>{" "}
                    per night lately — aim for an earlier wind-down tonight.
                  </>
                )}
              </p>
            </div>
          </div>
        ) : (
          <div className="flex flex-col gap-3">
            <div className="flex flex-col gap-1">
              <div className="flex justify-between text-[12.5px] font-bold">
                <span className="text-ink">Avg Sleep</span>
                <span className="text-muted-ink tabular-nums">
                  {timeReclaimed.avg_sleep_hours !== null
                    ? `${timeReclaimed.avg_sleep_hours}h`
                    : "—"}
                </span>
              </div>
              <div className="w-full h-2.5 rounded-full bg-paper-bg zine-border overflow-hidden">
                <div
                  style={{ width: `${sleepPct}%` }}
                  className="h-full rounded-full bg-[#A8C98E] dark:bg-[#7BA870]"
                />
              </div>
            </div>

            <div className="flex flex-col gap-1">
              <div className="flex justify-between text-[12.5px] font-bold">
                <span className="text-ink">Avg Screen Time</span>
                <span className="text-muted-ink tabular-nums">
                  {formatScreenMin(timeReclaimed.avg_screen_time_min)}
                </span>
              </div>
              <div className="w-full h-2.5 rounded-full bg-paper-bg zine-border overflow-hidden">
                <div
                  style={{ width: `${screenPct}%` }}
                  className="h-full rounded-full bg-[#E08A67]"
                />
              </div>
            </div>

            <p className="text-[11.5px] text-muted-ink">
              Keep logging for 2 weeks to track hours won back.
            </p>
          </div>
        )}
      </article>

      {/* Right Card: Your Weekly Rhythm */}
      <article className="rounded-[18px] bg-card-surface zine-border zine-shadow p-5 flex flex-col justify-between gap-4">
        <div className="flex items-center gap-2.5">
          <SolarDuotone.Sun className="w-6 h-6 text-[#D99B16] dark:text-[#E2BE5C] shrink-0" />
          <div>
            <h2 className="font-headline text-[17px] font-semibold tracking-[-0.02em] text-ink">
              Your Weekly Rhythm
            </h2>
            <p className="text-[12px] text-muted-ink">
              Average day rating by weekday
            </p>
          </div>
        </div>

        <div className="grid grid-cols-7 gap-2 items-end h-[116px] pt-2">
          {weekdayRhythm.map((w) => {
            const pct =
              w.avg_score !== null
                ? Math.max(14, Math.round((w.avg_score / 10) * 100))
                : 8;
            return (
              <div
                key={w.day}
                className="h-full flex flex-col items-center justify-end gap-1"
              >
                <span className="text-[10.5px] font-bold tabular-nums text-muted-ink">
                  {w.avg_score !== null ? w.avg_score.toFixed(1) : "—"}
                </span>
                <div className="w-full flex-1 flex items-end justify-center">
                  <motion.div
                    initial={{ height: 0 }}
                    animate={{ height: `${pct}%` }}
                    transition={{ duration: 0.4, ease: SILKY_EASE }}
                    className={`w-full max-w-[26px] rounded-t-[7px] border-[1.25px] border-[#232721] dark:border-[#3A4138] ${
                      w.avg_score === null
                        ? "bg-paper-grid/60 border-dashed"
                        : w.is_peak
                        ? "bg-[#F4CE65] dark:bg-[#E2BE5C]"
                        : w.is_toughest
                        ? "bg-[#E08A67]"
                        : "bg-[#A8C98E] dark:bg-[#7BA870]"
                    }`}
                  />
                </div>
                <span
                  className={`text-[11px] font-bold ${
                    w.is_peak ? "text-ink" : "text-muted-ink"
                  }`}
                >
                  {w.day}
                </span>
              </div>
            );
          })}
        </div>

        <p className="text-[12.5px] font-medium text-muted-ink">
          {peakDay && toughDay ? (
            <>
              <span className="font-bold text-ink">{peakDay.day}s</span> are
              your peak ({peakDay.avg_score?.toFixed(1)}) ·{" "}
              <span className="font-bold text-ink">{toughDay.day}s</span> test
              your patience ({toughDay.avg_score?.toFixed(1)}).
            </>
          ) : peakDay ? (
            <>
              <span className="font-bold text-ink">{peakDay.day}s</span> are
              your highest-rated days ({peakDay.avg_score?.toFixed(1)}).
            </>
          ) : (
            "Rate a few days across the week to reveal your weekly rhythm."
          )}
        </p>
      </article>
    </div>
  );
}
