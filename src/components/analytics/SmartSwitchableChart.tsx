"use client";

import React, { useEffect, useId, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { SolarDuotone } from "@/components/icons/SolarIcons";
import { BOOK_MOOD_META, MoodFaceSvg } from "@/components/book/MoodFaceSvg";
import { formatDisplayDate } from "@/lib/date-utils";
import type { DailySeriesPoint } from "./types";

type ChartMode = "rating" | "sleep_screen" | "habits" | "writing";

interface SmartSwitchableChartProps {
  dailySeries: DailySeriesPoint[];
  showSleepScreen: boolean;
  showHabits: boolean;
  isDark: boolean;
}

interface ChartRow extends DailySeriesPoint {
  shortLabel: string;
  screenHrs: number | null;
  habitPct: number | null;
}

function ZineChartTooltip({
  active,
  payload,
  mode,
}: {
  active?: boolean;
  payload?: Array<{ payload: ChartRow }>;
  mode: ChartMode;
}) {
  if (!active || !payload || payload.length === 0) return null;
  const p = payload[0].payload;

  return (
    <div className="rounded-[12px] bg-card-surface zine-border zine-shadow-sm px-3 py-2 flex flex-col gap-1 text-[12px] min-w-[155px] max-w-[220px]">
      <div className="flex items-center justify-between gap-2">
        <span className="text-[11px] font-bold text-muted-ink tabular-nums">
          {formatDisplayDate(p.date)}
        </span>
        {mode === "rating" && p.mood && (
          <MoodFaceSvg mood={p.mood} className="w-5 h-5" />
        )}
      </div>

      {mode === "rating" && (
        <>
          {p.day_score !== null ? (
            <span className="font-bold text-ink tabular-nums">
              {p.day_score}/10{" "}
              {p.mood ? `· ${BOOK_MOOD_META[p.mood]?.label}` : ""}
            </span>
          ) : (
            <span className="text-muted-ink">No rating</span>
          )}
          {p.chapter_title && (
            <span className="text-[11.5px] font-semibold text-ink truncate">
              {p.chapter_title}
            </span>
          )}
        </>
      )}

      {mode === "sleep_screen" && (
        <div className="flex flex-col gap-0.5 tabular-nums font-bold">
          {p.sleep_hours !== null && (
            <span className="text-[#4A7C63] dark:text-[#7BA870]">
              Sleep: {p.sleep_hours.toFixed(1)}h
            </span>
          )}
          {p.screenHrs !== null && (
            <span className="text-[#D46F48] dark:text-[#E89976]">
              Screen: {p.screenHrs.toFixed(1)}h
            </span>
          )}
        </div>
      )}

      {mode === "habits" && (
        <span className="font-bold text-ink tabular-nums">
          {p.habits_total > 0
            ? `${p.habits_done} / ${p.habits_total} habits (${p.habitPct ?? 0}%)`
            : "No scheduled habits"}
        </span>
      )}

      {mode === "writing" && (
        <span className="font-bold text-ink tabular-nums">
          {p.word_count.toLocaleString()} words
        </span>
      )}
    </div>
  );
}

export function SmartSwitchableChart({
  dailySeries,
  showSleepScreen,
  showHabits,
  isDark,
}: SmartSwitchableChartProps) {
  const router = useRouter();
  const gradId = useId();
  const [mounted, setMounted] = useState(false);

  const availableModes = useMemo(() => {
    const list: Array<{ id: ChartMode; label: string; title: string }> = [
      { id: "rating", label: "Day Rating", title: "Day Rating Over Time" },
    ];
    if (showSleepScreen) {
      list.push({
        id: "sleep_screen",
        label: "Sleep vs. Screen",
        title: "Sleep vs. Screen Time",
      });
    }
    if (showHabits) {
      list.push({
        id: "habits",
        label: "Habits",
        title: "Daily Habit Completion",
      });
    }
    list.push({
      id: "writing",
      label: "Writing",
      title: "Words Written Each Day",
    });
    return list;
  }, [showSleepScreen, showHabits]);

  const [mode, setMode] = useState<ChartMode>("rating");

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    if (!availableModes.some((m) => m.id === mode)) {
      setMode("rating");
    }
  }, [availableModes, mode]);

  const data = useMemo<ChartRow[]>(
    () =>
      dailySeries.map((d) => ({
        ...d,
        shortLabel: d.date.slice(5),
        screenHrs:
          d.screen_time_min !== null
            ? Math.round((d.screen_time_min / 60) * 10) / 10
            : null,
        habitPct:
          d.habits_total > 0
            ? Math.round((d.habits_done / d.habits_total) * 100)
            : null,
      })),
    [dailySeries]
  );

  const activeTitle =
    availableModes.find((m) => m.id === mode)?.title ?? "Day Rating Over Time";
  const strokeColor = isDark ? "#7BA870" : "#2D533E";
  const goldColor = isDark ? "#E2BE5C" : "#D99B16";
  const gridColor = isDark ? "rgba(255,255,255,0.08)" : "rgba(35,39,33,0.1)";
  const tickColor = isDark ? "#9B948C" : "#6B675E";

  const hasModeData = useMemo(() => {
    if (mode === "rating") return data.some((d) => d.day_score !== null);
    if (mode === "sleep_screen")
      return data.some((d) => d.sleep_hours !== null || d.screenHrs !== null);
    if (mode === "habits") return data.some((d) => d.habitPct !== null);
    return data.some((d) => d.word_count > 0);
  }, [data, mode]);

  return (
    <article className="rounded-[18px] bg-card-surface zine-border zine-shadow p-5 flex flex-col gap-4">
      {/* Header + 4-Pill Mode Switcher */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <SolarDuotone.Analytics className="w-6 h-6 text-[#2D533E] dark:text-[#7BA870] shrink-0" />
          <h2 className="font-headline text-[18px] font-semibold tracking-[-0.02em] text-ink">
            {activeTitle}
          </h2>
        </div>

        <div className="inline-flex flex-wrap items-center rounded-full zine-border bg-paper-bg p-0.5 gap-0.5">
          {availableModes.map((m) => {
            const active = mode === m.id;
            return (
              <button
                key={m.id}
                type="button"
                onClick={() => setMode(m.id)}
                className={`rounded-full px-3 py-1 text-[11.5px] font-bold transition-colors whitespace-nowrap ${
                  active
                    ? "bg-[#F4CE65] dark:bg-[#E2BE5C] text-[#232721] zine-border"
                    : "text-muted-ink hover:text-ink"
                }`}
              >
                {m.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Fixed-Height Recharts Container */}
      <div className="h-[245px] w-full">
        {!hasModeData ? (
          <div className="w-full h-full rounded-[12px] zine-dashed bg-paper-bg/60 flex items-center justify-center p-4 text-center">
            <p className="text-[13px] font-medium text-muted-ink">
              Nothing logged for this view yet — check in from Journal to see
              your trend grow.
            </p>
          </div>
        ) : !mounted ? (
          <div className="w-full h-full rounded-[12px] bg-paper-bg animate-pulse" />
        ) : mode === "rating" ? (
          <ResponsiveContainer width="100%" height={245}>
            <AreaChart
              data={data}
              margin={{ top: 10, right: 10, left: -24, bottom: 0 }}
              onClick={(state) => {
                const payload = (
                  state as {
                    activePayload?: Array<{ payload?: ChartRow }>;
                  } | null
                )?.activePayload;
                const d = payload?.[0]?.payload?.date;
                if (d) router.push(`/journal?date=${d}`);
              }}
            >
              <defs>
                <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor={strokeColor} stopOpacity={0.35} />
                  <stop offset="95%" stopColor={strokeColor} stopOpacity={0.0} />
                </linearGradient>
              </defs>
              <CartesianGrid
                strokeDasharray="3 4"
                stroke={gridColor}
                vertical={false}
              />
              <XAxis
                dataKey="shortLabel"
                tick={{ fontSize: 11, fill: tickColor }}
                axisLine={false}
                tickLine={false}
                minTickGap={22}
              />
              <YAxis
                domain={[1, 10]}
                ticks={[1, 4, 7, 10]}
                tick={{ fontSize: 11, fill: tickColor }}
                axisLine={false}
                tickLine={false}
              />
              <Tooltip
                content={<ZineChartTooltip mode="rating" />}
                cursor={{ stroke: strokeColor, strokeDasharray: "3 3" }}
              />
              <Area
                type="monotone"
                dataKey="day_score"
                stroke={strokeColor}
                strokeWidth={2.5}
                fillOpacity={1}
                fill={`url(#${gradId})`}
                connectNulls
                activeDot={{
                  r: 6,
                  fill: isDark ? "#E2BE5C" : "#F4CE65",
                  stroke: "#232721",
                  strokeWidth: 2,
                }}
              />
            </AreaChart>
          </ResponsiveContainer>
        ) : mode === "sleep_screen" ? (
          <ResponsiveContainer width="100%" height={245}>
            <BarChart
              data={data}
              margin={{ top: 10, right: 10, left: -24, bottom: 0 }}
            >
              <CartesianGrid
                strokeDasharray="3 4"
                stroke={gridColor}
                vertical={false}
              />
              <XAxis
                dataKey="shortLabel"
                tick={{ fontSize: 11, fill: tickColor }}
                axisLine={false}
                tickLine={false}
                minTickGap={22}
              />
              <YAxis
                domain={[0, 12]}
                ticks={[0, 4, 8, 12]}
                tick={{ fontSize: 11, fill: tickColor }}
                axisLine={false}
                tickLine={false}
              />
              <Tooltip
                content={<ZineChartTooltip mode="sleep_screen" />}
                cursor={{
                  fill: isDark
                    ? "rgba(255,255,255,0.04)"
                    : "rgba(35,39,33,0.04)",
                }}
              />
              <ReferenceLine
                y={7.5}
                stroke={strokeColor}
                strokeDasharray="4 4"
                strokeOpacity={0.55}
              />
              <Bar
                dataKey="sleep_hours"
                fill={isDark ? "#6EA88A" : "#7EB0EA"}
                radius={[7, 7, 2, 2]}
                maxBarSize={18}
              />
              <Bar
                dataKey="screenHrs"
                fill="#E08A67"
                radius={[7, 7, 2, 2]}
                maxBarSize={18}
              />
            </BarChart>
          </ResponsiveContainer>
        ) : mode === "habits" ? (
          <ResponsiveContainer width="100%" height={245}>
            <BarChart
              data={data}
              margin={{ top: 10, right: 10, left: -24, bottom: 0 }}
            >
              <CartesianGrid
                strokeDasharray="3 4"
                stroke={gridColor}
                vertical={false}
              />
              <XAxis
                dataKey="shortLabel"
                tick={{ fontSize: 11, fill: tickColor }}
                axisLine={false}
                tickLine={false}
                minTickGap={22}
              />
              <YAxis
                domain={[0, 100]}
                ticks={[0, 50, 100]}
                tick={{ fontSize: 11, fill: tickColor }}
                axisLine={false}
                tickLine={false}
              />
              <Tooltip
                content={<ZineChartTooltip mode="habits" />}
                cursor={{
                  fill: isDark
                    ? "rgba(255,255,255,0.04)"
                    : "rgba(35,39,33,0.04)",
                }}
              />
              <Bar
                dataKey="habitPct"
                fill={isDark ? "#7BA870" : "#A8C98E"}
                radius={[7, 7, 2, 2]}
                maxBarSize={20}
              />
            </BarChart>
          </ResponsiveContainer>
        ) : (
          <ResponsiveContainer width="100%" height={245}>
            <AreaChart
              data={data}
              margin={{ top: 10, right: 10, left: -16, bottom: 0 }}
            >
              <defs>
                <linearGradient id={`${gradId}-w`} x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor={goldColor} stopOpacity={0.35} />
                  <stop offset="95%" stopColor={goldColor} stopOpacity={0.0} />
                </linearGradient>
              </defs>
              <CartesianGrid
                strokeDasharray="3 4"
                stroke={gridColor}
                vertical={false}
              />
              <XAxis
                dataKey="shortLabel"
                tick={{ fontSize: 11, fill: tickColor }}
                axisLine={false}
                tickLine={false}
                minTickGap={22}
              />
              <YAxis
                tick={{ fontSize: 11, fill: tickColor }}
                axisLine={false}
                tickLine={false}
              />
              <Tooltip
                content={<ZineChartTooltip mode="writing" />}
                cursor={{ stroke: goldColor, strokeDasharray: "3 3" }}
              />
              <Area
                type="monotone"
                dataKey="word_count"
                stroke={goldColor}
                strokeWidth={2.5}
                fillOpacity={1}
                fill={`url(#${gradId}-w)`}
              />
            </AreaChart>
          </ResponsiveContainer>
        )}
      </div>
    </article>
  );
}
