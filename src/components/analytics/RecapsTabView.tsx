"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { SolarDuotone, SolarLinear } from "@/components/icons/SolarIcons";
import { MoodFaceSvg } from "@/components/book/MoodFaceSvg";
import {
  ENERGY_OPTIONS,
  EnergyBatteryIcon,
} from "@/components/journal/EnergyBatteryIcon";
import { parseDateKeyUTC } from "@/lib/date-utils";
import {
  ANALYTICS_EMOTIONS,
  AnalyticsWeatherIcon,
  NEW_MOOD_META,
} from "./AnalyticsIcons";
import type { NewMoodKey, RecapBucket, RecapsPayload } from "./types";

type RecapPeriod = "weekly" | "monthly" | "yearly";

const PERIOD_TABS: Array<{ id: RecapPeriod; label: string }> = [
  { id: "weekly", label: "Weekly" },
  { id: "monthly", label: "Monthly" },
  { id: "yearly", label: "Yearly" },
];

const MOOD_KEYS: NewMoodKey[] = ["amazing", "good", "okay", "bad", "rough"];

function formatBestDayDate(dateKey: string): string {
  return parseDateKeyUTC(dateKey).toLocaleDateString("en-US", {
    weekday: "short",
    month: "short",
    day: "numeric",
    timeZone: "UTC",
  });
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function exportRecapPng(recap: RecapBucket) {
  const canvas = document.createElement("canvas");
  canvas.width = 1080;
  canvas.height = 1350;
  const ctx = canvas.getContext("2d");
  if (!ctx) return;

  ctx.fillStyle = "#F7F6EE";
  ctx.fillRect(0, 0, 1080, 1350);

  ctx.strokeStyle = "rgba(35, 39, 33, 0.06)";
  ctx.lineWidth = 1;
  for (let x = 0; x <= 1080; x += 36) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, 1350);
    ctx.stroke();
  }
  for (let y = 0; y <= 1350; y += 36) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(1080, y);
    ctx.stroke();
  }

  ctx.fillStyle = "#232721";
  drawRoundedRect(ctx, 76, 86, 940, 1180, 32);
  ctx.fill();

  ctx.fillStyle = "#FFFDF9";
  drawRoundedRect(ctx, 68, 76, 940, 1180, 32);
  ctx.fill();
  ctx.lineWidth = 4;
  ctx.strokeStyle = "#232721";
  ctx.stroke();

  ctx.fillStyle = "#A8C98E";
  drawRoundedRect(ctx, 118, 126, 840, 14, 7);
  ctx.fill();

  ctx.fillStyle = "#2D533E";
  ctx.font = "700 26px system-ui, -apple-system, sans-serif";
  ctx.fillText("SELFLOG RECAP", 118, 198);

  ctx.fillStyle = "#232721";
  ctx.font = "700 58px system-ui, -apple-system, sans-serif";
  ctx.fillText(recap.label, 118, 272);

  ctx.fillStyle = "#6A6F64";
  ctx.font = "500 28px system-ui, -apple-system, sans-serif";
  ctx.fillText(
    `${recap.date_range}  •  ${recap.days_logged} / ${recap.total_days_in_period} days logged`,
    118,
    322
  );

  const energyRounded =
    recap.avg_energy !== null
      ? Math.min(5, Math.max(1, Math.round(recap.avg_energy)))
      : null;
  const energyLabel = energyRounded
    ? ENERGY_OPTIONS.find((o) => o.value === energyRounded)?.label ?? "Steady"
    : "—";

  const stats = [
    {
      label: "AVG RATING",
      val: recap.avg_day_score !== null ? `${recap.avg_day_score} / 10` : "—",
    },
    {
      label: "TOP MOOD",
      val: recap.top_mood ? NEW_MOOD_META[recap.top_mood].label : "—",
    },
    { label: "AVG ENERGY", val: energyLabel },
    {
      label: "AVG SLEEP",
      val: recap.avg_sleep_hours !== null ? `${recap.avg_sleep_hours} hrs` : "—",
    },
  ];

  stats.forEach((st, idx) => {
    const col = idx % 2;
    const row = Math.floor(idx / 2);
    const bx = 118 + col * 432;
    const by = 382 + row * 198;
    ctx.fillStyle = "#F7F6EE";
    drawRoundedRect(ctx, bx, by, 408, 172, 22);
    ctx.fill();
    ctx.lineWidth = 3;
    ctx.strokeStyle = "#232721";
    ctx.stroke();

    ctx.fillStyle = "#6A6F64";
    ctx.font = "700 21px system-ui, -apple-system, sans-serif";
    ctx.fillText(st.label, bx + 28, by + 54);

    ctx.fillStyle = "#232721";
    ctx.font = "700 44px system-ui, -apple-system, sans-serif";
    ctx.fillText(st.val, bx + 28, by + 124);
  });

  ctx.fillStyle = "#FBF3D6";
  drawRoundedRect(ctx, 118, 804, 840, 210, 22);
  ctx.fill();
  ctx.lineWidth = 3;
  ctx.strokeStyle = "#232721";
  ctx.stroke();

  ctx.fillStyle = "#6A6F64";
  ctx.font = "700 21px system-ui, -apple-system, sans-serif";
  ctx.fillText("HIGHLIGHTS", 148, 854);

  const emotionStr =
    recap.top_emotions.length > 0
      ? recap.top_emotions
          .map((id) => ANALYTICS_EMOTIONS[id]?.label ?? id)
          .join(", ")
      : "No emotions tagged";
  ctx.fillStyle = "#232721";
  ctx.font = "600 30px system-ui, -apple-system, sans-serif";
  ctx.fillText(`Top feelings: ${emotionStr}`, 148, 912);

  const bestDayText = recap.best_day
    ? `Best day: ${formatBestDayDate(recap.best_day.date)} (${recap.best_day.day_score}/10)`
    : `${recap.days_logged} days captured`;
  ctx.fillText(bestDayText, 148, 968);

  ctx.fillStyle = "#232721";
  ctx.font = "600 28px system-ui, -apple-system, sans-serif";
  ctx.fillText(
    `${recap.photos_count} photos preserved  •  ${recap.voice_count} voice notes`,
    118,
    1086
  );

  const totalM = MOOD_KEYS.reduce((s, m) => s + (recap.mood_counts[m] ?? 0), 0);
  if (totalM > 0) {
    let curX = 118;
    const totalW = 840;
    MOOD_KEYS.forEach((m) => {
      const cnt = recap.mood_counts[m] ?? 0;
      if (cnt <= 0) return;
      const segW = (cnt / totalM) * totalW;
      ctx.fillStyle = NEW_MOOD_META[m].color;
      ctx.fillRect(curX, 1134, segW, 24);
      curX += segW;
    });
  }

  ctx.fillStyle = "#6A6F64";
  ctx.font = "600 22px system-ui, -apple-system, sans-serif";
  ctx.fillText("selflog.app", 118, 1214);

  const link = document.createElement("a");
  link.download = `selflog-recap-${recap.id}.png`;
  link.href = canvas.toDataURL("image/png");
  link.click();
}

export function RecapsTabView({ recaps }: { recaps: RecapsPayload }) {
  const [period, setPeriod] = useState<RecapPeriod>("weekly");
  const [index, setIndex] = useState(0);

  const list = recaps[period] ?? [];
  const safeIdx = Math.min(index, Math.max(0, list.length - 1));
  const current = list[safeIdx] ?? null;

  useEffect(() => {
    setIndex(0);
  }, [period]);

  if (!current) {
    return (
      <section className="space-y-3">
        <h2 className="font-headline text-[17px] sm:text-[18px] font-semibold tracking-[-0.02em] text-ink">
          Your Recaps
        </h2>
        <div className="rounded-[16px] border-[1.5px] border-[#232721] dark:border-[#333931] bg-[#FFFDF9] dark:bg-[#1C1F1B] zine-shadow p-6 text-center">
          <p className="text-[13.5px] text-muted-ink">
            Start logging in Journal to build your weekly, monthly, and yearly
            recaps.
          </p>
        </div>
      </section>
    );
  }

  const totalMoods = MOOD_KEYS.reduce(
    (s, m) => s + (current.mood_counts[m] ?? 0),
    0
  );
  const avgEnergyLevel =
    current.avg_energy !== null
      ? (Math.min(5, Math.max(1, Math.round(current.avg_energy))) as
          | 1
          | 2
          | 3
          | 4
          | 5)
      : null;
  const avgEnergyLabel = avgEnergyLevel
    ? ENERGY_OPTIONS.find((o) => o.value === avgEnergyLevel)?.label ?? "Steady"
    : null;

  return (
    <section className="space-y-3.5">
      {/* Section Header + Controls */}
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex items-center gap-3 flex-wrap">
          <h2 className="font-headline text-[17px] sm:text-[18px] font-semibold tracking-[-0.02em] text-ink">
            Your Recaps
          </h2>
          <div className="inline-flex items-center rounded-full bg-card-surface border-[1.5px] border-[#232721] dark:border-[#333931] p-0.5 gap-0.5">
            {PERIOD_TABS.map((t) => {
              const active = period === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setPeriod(t.id)}
                  className={`rounded-full px-3 py-1 text-[11.5px] font-semibold transition-colors ${
                    active
                      ? "bg-[#F4CE65] text-[#232721] dark:bg-[#E2BE5C] dark:text-[#121411]"
                      : "text-muted-ink hover:text-ink"
                  }`}
                >
                  {t.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Fixed-Width < Prev | Label | Next > + Save Card */}
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              disabled={safeIdx >= list.length - 1}
              onClick={() => setIndex((i) => Math.min(list.length - 1, i + 1))}
              aria-label="Previous period"
              className="w-8 h-8 shrink-0 rounded-full border-[1.5px] border-[#232721] dark:border-[#333931] bg-card-surface flex items-center justify-center text-ink hover:bg-paper-hover disabled:opacity-35 transition-colors"
            >
              <SolarLinear.ChevronLeft className="w-4 h-4" />
            </button>
            <span className="w-[148px] sm:w-[164px] text-center whitespace-nowrap truncate text-[12.5px] font-semibold text-ink tabular-nums shrink-0">
              {current.label}
            </span>
            <button
              type="button"
              disabled={safeIdx <= 0}
              onClick={() => setIndex((i) => Math.max(0, i - 1))}
              aria-label="Next period"
              className="w-8 h-8 shrink-0 rounded-full border-[1.5px] border-[#232721] dark:border-[#333931] bg-card-surface flex items-center justify-center text-ink hover:bg-paper-hover disabled:opacity-35 transition-colors"
            >
              <SolarLinear.ChevronRight className="w-4 h-4" />
            </button>
          </div>

          <button
            type="button"
            onClick={() => exportRecapPng(current)}
            className="inline-flex items-center gap-1.5 rounded-full bg-[#2D533E] dark:bg-[#3D7356] text-[#FFFDF9] border-[1.5px] border-[#232721] dark:border-[#333931] px-3.5 py-1.5 text-[11.5px] font-semibold hover:opacity-95 transition-opacity shrink-0"
          >
            <SolarLinear.Download className="w-3.5 h-3.5" />
            <span>Save Card</span>
          </button>
        </div>
      </div>

      {/* Signature Recap Card */}
      <article className="rounded-[18px] border-[1.5px] border-[#232721] dark:border-[#333931] bg-[#FFFDF9] dark:bg-[#1C1F1B] zine-shadow overflow-hidden">
        <div className="h-2 w-full bg-gradient-to-r from-[#A8C98E] via-[#F4CE65] to-[#2D533E] dark:from-[#3D7356] dark:via-[#E2BE5C] dark:to-[#7BA870]" />

        <div className="p-5 sm:p-6 flex flex-col gap-5">
          {/* Card Header */}
          <div className="flex flex-wrap items-center justify-between gap-2 pb-3.5 border-b border-dashed border-paper-grid">
            <div className="flex flex-col gap-0.5">
              <h3 className="font-headline text-[22px] sm:text-[24px] font-semibold tracking-[-0.02em] text-ink leading-tight">
                {current.label}
              </h3>
              <span className="text-[12.5px] text-muted-ink">
                {current.date_range}
              </span>
            </div>

            <span className="rounded-full bg-[#E6F3E8] text-[#1D5231] dark:bg-[#1D3125] dark:text-[#8CD49B] px-3 py-1 text-[12px] font-bold tabular-nums">
              {current.days_logged} / {current.total_days_in_period} days logged
            </span>
          </div>

          {/* Core 4-Up Stats Grid */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="rounded-[12px] border border-[#232721]/12 dark:border-[#333931] bg-paper-bg/70 p-3.5 flex flex-col gap-1">
              <span className="text-[10.5px] font-semibold uppercase tracking-wider text-muted-ink">
                Avg Rating
              </span>
              <span className="font-headline text-[21px] font-semibold text-ink tabular-nums">
                {current.avg_day_score !== null
                  ? `${current.avg_day_score} / 10`
                  : "—"}
              </span>
            </div>

            <div className="rounded-[12px] border border-[#232721]/12 dark:border-[#333931] bg-paper-bg/70 p-3.5 flex flex-col gap-1">
              <span className="text-[10.5px] font-semibold uppercase tracking-wider text-muted-ink">
                Top Mood
              </span>
              {current.top_mood ? (
                <div className="flex items-center gap-1.5">
                  <MoodFaceSvg
                    mood={current.top_mood}
                    className="w-6 h-6 shrink-0"
                  />
                  <span className="font-headline text-[19px] font-semibold text-ink truncate">
                    {NEW_MOOD_META[current.top_mood].label}
                  </span>
                </div>
              ) : (
                <span className="font-headline text-[21px] font-semibold text-muted-ink">
                  —
                </span>
              )}
            </div>

            <div className="rounded-[12px] border border-[#232721]/12 dark:border-[#333931] bg-paper-bg/70 p-3.5 flex flex-col gap-1">
              <span className="text-[10.5px] font-semibold uppercase tracking-wider text-muted-ink">
                Avg Energy
              </span>
              {avgEnergyLevel && avgEnergyLabel ? (
                <div className="flex items-center gap-1.5">
                  <EnergyBatteryIcon
                    level={avgEnergyLevel}
                    className="w-4 h-5 shrink-0"
                  />
                  <span className="font-headline text-[18px] font-semibold text-ink truncate">
                    {avgEnergyLabel}
                  </span>
                </div>
              ) : (
                <span className="font-headline text-[21px] font-semibold text-muted-ink">
                  —
                </span>
              )}
            </div>

            <div className="rounded-[12px] border border-[#232721]/12 dark:border-[#333931] bg-paper-bg/70 p-3.5 flex flex-col gap-1">
              <span className="text-[10.5px] font-semibold uppercase tracking-wider text-muted-ink">
                Avg Sleep
              </span>
              <span className="font-headline text-[21px] font-semibold text-ink tabular-nums">
                {current.avg_sleep_hours !== null
                  ? `${current.avg_sleep_hours} hrs`
                  : "—"}
              </span>
            </div>
          </div>

          {/* Highlights Row */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {/* Top Emotions & Weather */}
            <div className="rounded-[12px] border border-[#232721]/12 dark:border-[#333931] bg-paper-bg/50 p-3.5 flex flex-col gap-2.5">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-muted-ink">
                Emotions &amp; Weather
              </span>

              <div className="flex flex-wrap items-center gap-2">
                {current.top_emotions.length > 0 ? (
                  current.top_emotions.map((emId) => {
                    const meta = ANALYTICS_EMOTIONS[emId];
                    const Icon = meta?.Icon ?? SolarDuotone.Heart;
                    return (
                      <span
                        key={emId}
                        className="inline-flex items-center gap-1 rounded-full bg-card-surface border border-[#232721]/15 dark:border-[#333931] px-2.5 py-1 text-[12px] font-semibold text-ink"
                      >
                        <Icon
                          className="w-3.5 h-3.5 shrink-0"
                          style={{ color: meta?.color ?? "#2D533E" }}
                        />
                        <span>{meta?.label ?? emId}</span>
                      </span>
                    );
                  })
                ) : (
                  <span className="text-[12.5px] text-muted-ink">
                    No emotions tagged yet
                  </span>
                )}
              </div>

              {current.top_weather && (
                <div className="flex items-center gap-1.5 text-[12.5px] text-muted-ink pt-1 border-t border-dashed border-paper-grid">
                  <AnalyticsWeatherIcon
                    iconKey={current.top_weather.icon_key}
                    className="w-4 h-4 shrink-0"
                  />
                  <span>
                    Most common: <strong className="text-ink">{current.top_weather.label}</strong>
                    {current.top_weather.avg_temp_c !== null
                      ? ` (${current.top_weather.avg_temp_c}°C avg)`
                      : ""}
                  </span>
                </div>
              )}
            </div>

            {/* Best Day & Media Saved */}
            <div className="rounded-[12px] border border-[#232721]/12 dark:border-[#333931] bg-paper-bg/50 p-3.5 flex flex-col justify-between gap-2.5">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-muted-ink">
                Best Day &amp; Memories
              </span>

              {current.best_day ? (
                <Link
                  href={`/journal?date=${encodeURIComponent(current.best_day.date)}`}
                  className="flex items-center justify-between gap-2 rounded-[10px] bg-card-surface border border-[#232721]/15 dark:border-[#333931] px-3 py-2 hover:bg-paper-hover transition-colors"
                >
                  <div className="flex items-center gap-2 min-w-0">
                    {current.best_day.mood && (
                      <MoodFaceSvg
                        mood={current.best_day.mood}
                        className="w-6 h-6 shrink-0"
                      />
                    )}
                    <div className="flex flex-col min-w-0">
                      <span className="text-[12.5px] font-semibold text-ink truncate">
                        {formatBestDayDate(current.best_day.date)}
                      </span>
                      <span className="text-[11px] text-muted-ink">
                        Tap to open page
                      </span>
                    </div>
                  </div>
                  <span className="rounded-full bg-[#E6F3E8] text-[#1D5231] dark:bg-[#1D3125] dark:text-[#8CD49B] px-2.5 py-0.5 text-[12px] font-bold tabular-nums shrink-0">
                    {current.best_day.day_score}/10
                  </span>
                </Link>
              ) : (
                <span className="text-[12.5px] text-muted-ink">
                  Rate a day to highlight your best day
                </span>
              )}

              <div className="flex items-center gap-3 text-[12px] font-medium text-muted-ink tabular-nums">
                <span>{current.photos_count} photos preserved</span>
                <span>•</span>
                <span>{current.voice_count} voice notes</span>
              </div>
            </div>
          </div>

          {/* Mood Mini-Bar */}
          {totalMoods > 0 && (
            <div className="flex flex-col gap-1.5 pt-1">
              <div className="flex items-center justify-between text-[11px] font-semibold uppercase tracking-wider text-muted-ink">
                <span>Mood Ribbon</span>
                <span className="tabular-nums">{totalMoods} days</span>
              </div>
              <div className="h-3 w-full rounded-full overflow-hidden bg-paper-bg border border-[#232721]/15 dark:border-[#333931] flex">
                {MOOD_KEYS.map((m) => {
                  const cnt = current.mood_counts[m] ?? 0;
                  if (cnt <= 0) return null;
                  const pct = (cnt / totalMoods) * 100;
                  return (
                    <div
                      key={m}
                      style={{
                        width: `${pct}%`,
                        backgroundColor: NEW_MOOD_META[m].color,
                      }}
                      title={`${NEW_MOOD_META[m].label}: ${cnt}`}
                    />
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </article>
    </section>
  );
}
