"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ActivityCalendar } from "react-activity-calendar";
import { SolarLinear } from "@/components/icons/SolarIcons";
import { MoodFaceSvg } from "@/components/book/MoodFaceSvg";
import { ENERGY_OPTIONS } from "@/components/journal/EnergyBatteryIcon";
import { parseDateKeyUTC } from "@/lib/date-utils";
import { NEW_MOOD_META } from "./AnalyticsIcons";
import type { ActivityGraphDay } from "./types";

type GraphLens = "activity" | "rating" | "mood" | "energy";

const LENS_OPTIONS: Array<{ id: GraphLens; label: string }> = [
  { id: "activity", label: "Activity" },
  { id: "rating", label: "Rating" },
  { id: "mood", label: "Mood" },
  { id: "energy", label: "Energy" },
];

const LIGHT_THEME = ["#EAE6DA", "#C7DFBA", "#94C483", "#529460", "#2D533E"];
const DARK_THEME = ["#262B24", "#243D2D", "#335B40", "#4A805B", "#7BC28A"];

function formatInspectorDate(dateKey: string): string {
  return parseDateKeyUTC(dateKey).toLocaleDateString("en-US", {
    weekday: "short",
    month: "short",
    day: "numeric",
    year: "numeric",
    timeZone: "UTC",
  });
}

export function YearInPixelsCard({
  days,
  isDark,
}: {
  days: ActivityGraphDay[];
  isDark: boolean;
}) {
  const router = useRouter();
  const [lens, setLens] = useState<GraphLens>("activity");
  const [mounted, setMounted] = useState(false);
  const [desktopBlockSize, setDesktopBlockSize] = useState(12);
  const [isDesktop, setIsDesktop] = useState(true);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mobileScrollRef = useRef<HTMLDivElement | null>(null);

  const dayMap = useMemo(() => {
    const m = new Map<string, ActivityGraphDay>();
    for (const d of days) m.set(d.date, d);
    return m;
  }, [days]);

  const activeDaysCount = useMemo(
    () => days.filter((d) => d.activity_level > 0).length,
    [days]
  );

  const defaultInspected = useMemo(() => {
    for (let i = days.length - 1; i >= 0; i--) {
      if (days[i].activity_level > 0) return days[i];
    }
    return days[days.length - 1] ?? null;
  }, [days]);

  const [inspectedDay, setInspectedDay] = useState<ActivityGraphDay | null>(
    defaultInspected
  );

  useEffect(() => {
    setInspectedDay(defaultInspected);
  }, [defaultInspected]);

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    const el = containerRef.current;
    if (!el || typeof ResizeObserver === "undefined") return;

    const updateSize = () => {
      const w = el.clientWidth;
      const desktop = window.innerWidth >= 768;
      setIsDesktop(desktop);
      if (desktop && w > 0) {
        const computed = Math.max(
          11,
          Math.min(16, Math.floor((w - 42) / 53) - 3)
        );
        setDesktopBlockSize(computed);
      }
    };

    updateSize();
    const ro = new ResizeObserver(updateSize);
    ro.observe(el);
    window.addEventListener("resize", updateSize);
    return () => {
      ro.disconnect();
      window.removeEventListener("resize", updateSize);
    };
  }, []);

  useEffect(() => {
    if (!mounted || isDesktop) return;
    const scroller = mobileScrollRef.current;
    if (scroller) {
      scroller.scrollLeft = scroller.scrollWidth;
    }
  }, [mounted, isDesktop, days.length, lens]);

  const calendarData = useMemo(
    () =>
      days.map((d) => {
        const level =
          lens === "rating"
            ? d.rating_level
            : lens === "mood"
            ? d.mood_level
            : lens === "energy"
            ? d.energy_level
            : d.activity_level;
        return {
          date: d.date,
          count: level,
          level,
        };
      }),
    [days, lens]
  );

  const activeEnergyLabel =
    inspectedDay?.energy_raw !== null && inspectedDay?.energy_raw !== undefined
      ? ENERGY_OPTIONS.find((o) => o.value === inspectedDay.energy_raw)?.label ??
        null
      : null;

  const activeMoodLabel = inspectedDay?.mood
    ? NEW_MOOD_META[inspectedDay.mood]?.label ?? null
    : null;

  return (
    <section className="rounded-[16px] border-[1.5px] border-[#232721] dark:border-[#333931] bg-[#FFFDF9] dark:bg-[#1C1F1B] zine-shadow p-4 sm:p-5">
      {/* Header Row */}
      <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
        <div className="flex items-baseline gap-2.5">
          <h2 className="font-headline text-[17px] sm:text-[18px] font-semibold tracking-[-0.02em] text-ink">
            Your Year in Pixels
          </h2>
          <span className="text-[12px] font-medium text-muted-ink tabular-nums">
            {activeDaysCount} active {activeDaysCount === 1 ? "day" : "days"}
          </span>
        </div>

        {/* 4-Lens Switcher */}
        <div className="inline-flex items-center rounded-full bg-paper-bg border-[1.5px] border-[#232721] dark:border-[#333931] p-0.5 gap-0.5">
          {LENS_OPTIONS.map((opt) => {
            const active = lens === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                onClick={() => setLens(opt.id)}
                className={`rounded-full px-2.5 sm:px-3 py-1 text-[11px] font-semibold transition-colors whitespace-nowrap ${
                  active
                    ? "bg-[#2D533E] text-[#FFFDF9] dark:bg-[#3D7356]"
                    : "text-muted-ink hover:text-ink"
                }`}
              >
                {opt.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Calendar Body */}
      <div ref={containerRef} className="w-full">
        {!mounted ? (
          <div className="h-[136px] w-full rounded-[10px] bg-paper-bg/60 animate-pulse" />
        ) : (
          <div
            ref={mobileScrollRef}
            className="w-full overflow-x-auto md:overflow-visible pb-1"
          >
            <div className="min-w-[660px] md:min-w-0 flex justify-start md:justify-center">
              <ActivityCalendar
                data={calendarData}
                blockSize={isDesktop ? desktopBlockSize : 12}
                blockMargin={3}
                blockRadius={3}
                fontSize={11}
                weekStart={1}
                showWeekdayLabels={["mon", "wed", "fri"]}
                theme={{
                  light: LIGHT_THEME,
                  dark: DARK_THEME,
                }}
                colorScheme={isDark ? "dark" : "light"}
                labels={{
                  legend: { less: "Less", more: "More" },
                  totalCount: "{{count}} active days in the last year",
                }}
                showTotalCount={false}
                renderBlock={(block, activity) => {
                  const info = dayMap.get(activity.date);
                  return React.cloneElement(block, {
                    onMouseEnter: () => {
                      if (info) setInspectedDay(info);
                    },
                    onClick: () => {
                      if (info) setInspectedDay(info);
                      if (
                        typeof window !== "undefined" &&
                        window.matchMedia("(hover: hover)").matches &&
                        isDesktop &&
                        info &&
                        info.activity_level > 0 &&
                        inspectedDay?.date === activity.date
                      ) {
                        router.push(
                          `/journal?date=${encodeURIComponent(activity.date)}`
                        );
                      }
                    },
                    style: {
                      ...(block.props.style || {}),
                      cursor: "pointer",
                      outline:
                        inspectedDay?.date === activity.date
                          ? `2px solid ${isDark ? "#F4CE65" : "#232721"}`
                          : undefined,
                      outlineOffset:
                        inspectedDay?.date === activity.date ? "1px" : undefined,
                    },
                  });
                }}
              />
            </div>
          </div>
        )}
      </div>

      {/* Fixed-Height Day Inspector Strip */}
      <div className="min-h-[36px] flex flex-wrap items-center justify-between gap-2 mt-3 pt-2.5 border-t border-dashed border-paper-grid">
        {inspectedDay ? (
          <>
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[12px] text-ink">
              <span className="font-semibold tabular-nums">
                {formatInspectorDate(inspectedDay.date)}
              </span>

              {inspectedDay.activity_level === 0 ? (
                <span className="text-muted-ink">No entry logged</span>
              ) : (
                <>
                  {inspectedDay.mood && activeMoodLabel && (
                    <span className="inline-flex items-center gap-1 font-medium">
                      <MoodFaceSvg
                        mood={inspectedDay.mood}
                        className="w-4 h-4 shrink-0"
                      />
                      <span>{activeMoodLabel}</span>
                    </span>
                  )}

                  {inspectedDay.day_score !== null && (
                    <span className="font-semibold tabular-nums text-[#2D533E] dark:text-[#8CD49B]">
                      {inspectedDay.day_score}/10
                    </span>
                  )}

                  {activeEnergyLabel && (
                    <span className="text-muted-ink">{activeEnergyLabel}</span>
                  )}

                  {inspectedDay.sleep_hours !== null && (
                    <span className="text-muted-ink tabular-nums">
                      {inspectedDay.sleep_hours}h sleep
                    </span>
                  )}

                  {(inspectedDay.weather_condition ||
                    inspectedDay.weather_temp_c !== null) && (
                    <span className="text-muted-ink tabular-nums">
                      {[
                        inspectedDay.weather_temp_c !== null
                          ? `${Math.round(inspectedDay.weather_temp_c)}°C`
                          : null,
                        inspectedDay.weather_condition,
                      ]
                        .filter(Boolean)
                        .join(" ")}
                    </span>
                  )}
                </>
              )}
            </div>

            <Link
              href={`/journal?date=${encodeURIComponent(inspectedDay.date)}`}
              className="inline-flex items-center gap-1 text-[12px] font-semibold text-[#2D533E] dark:text-[#A8C98E] hover:underline shrink-0 whitespace-nowrap"
            >
              <span>Open</span>
              <SolarLinear.ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </>
        ) : (
          <span className="text-[12px] text-muted-ink">
            Tap any day to inspect
          </span>
        )}
      </div>
    </section>
  );
}
