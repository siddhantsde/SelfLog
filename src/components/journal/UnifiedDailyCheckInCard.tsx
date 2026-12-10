"use client";

import React, { useEffect, useRef, useState } from "react";
import { motion } from "framer-motion";
import { SolarDuotone, SolarLinear } from "@/components/icons/SolarIcons";
import { SILKY_EASE } from "@/components/shell/PageTransition";

/* ------------------------------------------------------------------ */
/* 1. Bespoke Colorful Vector SVG Face Icons for Daily Mood           */
/* ------------------------------------------------------------------ */

type MoodId = "great" | "good" | "okay" | "low" | "tough";

function normalizeMood(val: string | null): MoodId | null {
  if (!val) return null;
  if (val === "radiant") return "great";
  if (val === "calm") return "good";
  if (val === "heavy") return "low";
  if (val === "stressed") return "tough";
  if (
    val === "great" ||
    val === "good" ||
    val === "okay" ||
    val === "low" ||
    val === "tough"
  ) {
    return val;
  }
  return null;
}

function MoodFaceSvg({ id }: { id: MoodId }) {
  switch (id) {
    case "great":
      return (
        <svg viewBox="0 0 36 36" className="w-8 h-8" aria-hidden="true">
          <circle
            cx="18"
            cy="18"
            r="15"
            fill="#F5B82E"
            stroke="#232721"
            strokeWidth="1.8"
          />
          <path
            d="M11 14c1-1.8 2.8-1.8 3.8 0M21.2 14c1-1.8 2.8-1.8 3.8 0"
            fill="none"
            stroke="#232721"
            strokeWidth="2"
            strokeLinecap="round"
          />
          <path
            d="M11.5 20.5c1.6 3.5 11.4 3.5 13 0"
            fill="none"
            stroke="#232721"
            strokeWidth="2"
            strokeLinecap="round"
          />
        </svg>
      );
    case "good":
      return (
        <svg viewBox="0 0 36 36" className="w-8 h-8" aria-hidden="true">
          <circle
            cx="18"
            cy="18"
            r="15"
            fill="#43A06F"
            stroke="#232721"
            strokeWidth="1.8"
          />
          <path
            d="M11.5 15c1 1.3 2.5 1.3 3.5 0M21 15c1 1.3 2.5 1.3 3.5 0"
            fill="none"
            stroke="#232721"
            strokeWidth="2"
            strokeLinecap="round"
          />
          <path
            d="M13 21.5c1.8 2.2 8.2 2.2 10 0"
            fill="none"
            stroke="#232721"
            strokeWidth="2"
            strokeLinecap="round"
          />
        </svg>
      );
    case "okay":
      return (
        <svg viewBox="0 0 36 36" className="w-8 h-8" aria-hidden="true">
          <circle
            cx="18"
            cy="18"
            r="15"
            fill="#5496D8"
            stroke="#232721"
            strokeWidth="1.8"
          />
          <circle cx="13" cy="15" r="1.7" fill="#232721" />
          <circle cx="23" cy="15" r="1.7" fill="#232721" />
          <line
            x1="13"
            y1="22"
            x2="23"
            y2="22"
            stroke="#232721"
            strokeWidth="2"
            strokeLinecap="round"
          />
        </svg>
      );
    case "low":
      return (
        <svg viewBox="0 0 36 36" className="w-8 h-8" aria-hidden="true">
          <circle
            cx="18"
            cy="18"
            r="15"
            fill="#8E7CC3"
            stroke="#232721"
            strokeWidth="1.8"
          />
          <circle cx="13" cy="15.5" r="1.6" fill="#232721" />
          <circle cx="23" cy="15.5" r="1.6" fill="#232721" />
          <path
            d="M13 23.5c1.8-2.2 8.2-2.2 10 0"
            fill="none"
            stroke="#232721"
            strokeWidth="2"
            strokeLinecap="round"
          />
        </svg>
      );
    case "tough":
      return (
        <svg viewBox="0 0 36 36" className="w-8 h-8" aria-hidden="true">
          <circle
            cx="18"
            cy="18"
            r="15"
            fill="#E0635A"
            stroke="#232721"
            strokeWidth="1.8"
          />
          <path
            d="M11 12.8l3.5 1.8M25 12.8l-3.5 1.8"
            stroke="#232721"
            strokeWidth="1.8"
            strokeLinecap="round"
          />
          <circle cx="13" cy="16.5" r="1.5" fill="#232721" />
          <circle cx="23" cy="16.5" r="1.5" fill="#232721" />
          <path
            d="M12.5 23.5c1.8-2.4 9.2-2.4 11 0"
            fill="none"
            stroke="#232721"
            strokeWidth="2"
            strokeLinecap="round"
          />
        </svg>
      );
  }
}

const MOOD_LIST: Array<{ id: MoodId; label: string; color: string }> = [
  { id: "great", label: "Great", color: "#F5B82E" },
  { id: "good", label: "Good", color: "#43A06F" },
  { id: "okay", label: "Okay", color: "#5496D8" },
  { id: "low", label: "Low", color: "#8E7CC3" },
  { id: "tough", label: "Tough", color: "#E0635A" },
];

/* ------------------------------------------------------------------ */
/* 2. Day Score 1-10 Semantic Color Spectrum                          */
/* ------------------------------------------------------------------ */

const SCORE_SPECTRUM: Record<
  number,
  {
    solid: string;
    tint: string;
    text: string;
    darkTint: string;
    darkText: string;
  }
> = {
  1: { solid: "#E54D4D", tint: "#FEE2E2", text: "#B91C1C", darkTint: "rgba(229,77,77,0.22)", darkText: "#FCA5A5" },
  2: { solid: "#EC6B4A", tint: "#FFE6DF", text: "#C2410C", darkTint: "rgba(236,107,74,0.22)", darkText: "#FDBA74" },
  3: { solid: "#F28B3C", tint: "#FFEDD5", text: "#C2410C", darkTint: "rgba(242,139,60,0.22)", darkText: "#FDBA74" },
  4: { solid: "#F5A938", tint: "#FEF3C7", text: "#B45309", darkTint: "rgba(245,169,56,0.22)", darkText: "#FCD34D" },
  5: { solid: "#E5B822", tint: "#FEF9C3", text: "#9A6B06", darkTint: "rgba(229,184,34,0.22)", darkText: "#FDE047" },
  6: { solid: "#C4B12A", tint: "#F7F4C8", text: "#6D6510", darkTint: "rgba(196,177,42,0.22)", darkText: "#EAE07A" },
  7: { solid: "#8AB840", tint: "#ECF7D4", text: "#4D7C0F", darkTint: "rgba(138,184,64,0.22)", darkText: "#BEF264" },
  8: { solid: "#4EB064", tint: "#DCF5E0", text: "#15803D", darkTint: "rgba(78,176,100,0.22)", darkText: "#86EFAC" },
  9: { solid: "#2E9E6E", tint: "#CCF2E1", text: "#047857", darkTint: "rgba(46,158,110,0.22)", darkText: "#6EE7B7" },
  10: { solid: "#1B8C62", tint: "#B5E8CE", text: "#147347", darkTint: "rgba(27,140,98,0.26)", darkText: "#5EEAD4" },
};

function getScoreText(score: number): string {
  if (score <= 3) return "Tough day";
  if (score <= 5) return "Mixed day";
  if (score <= 7) return "Steady day";
  if (score <= 9) return "Good day";
  return "Amazing day";
}

/* ------------------------------------------------------------------ */
/* 3. Energy Level Icons & Options                                    */
/* ------------------------------------------------------------------ */

export type EnergyId = "drained" | "low" | "steady" | "high" | "charged";

function EnergySvg({ id }: { id: EnergyId }) {
  const fillMap: Record<EnergyId, { color: string; bars: number }> = {
    drained: { color: "#E05A5A", bars: 0 },
    low: { color: "#F08C3A", bars: 1 },
    steady: { color: "#4B9CD3", bars: 2 },
    high: { color: "#3CA370", bars: 3 },
    charged: { color: "#EAB308", bars: 4 },
  };
  const cfg = fillMap[id];
  if (id === "charged") {
    return (
      <svg viewBox="0 0 24 24" className="w-5 h-5" aria-hidden="true">
        <path
          d="M13 2L4 14h7l-1 8 9-12h-7l1-8z"
          fill={cfg.color}
          stroke="#232721"
          strokeWidth="1.6"
          strokeLinejoin="round"
        />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 26 18" className="w-6 h-4" aria-hidden="true">
      <rect
        x="1.5"
        y="2.5"
        width="20"
        height="13"
        rx="3"
        fill="#FFFDF9"
        stroke="#232721"
        strokeWidth="1.6"
      />
      <rect x="22" y="6.5" width="2.5" height="5" rx="1" fill="#232721" />
      {cfg.bars === 0 ? (
        <line
          x1="6"
          y1="12"
          x2="17"
          y2="6"
          stroke={cfg.color}
          strokeWidth="2"
          strokeLinecap="round"
        />
      ) : (
        Array.from({ length: cfg.bars }).map((_, i) => (
          <rect
            key={i}
            x={4 + i * 5}
            y="5"
            width="3.6"
            height="8"
            rx="1"
            fill={cfg.color}
          />
        ))
      )}
    </svg>
  );
}

const ENERGY_OPTIONS: Array<{ id: EnergyId; label: string; tint: string }> = [
  { id: "drained", label: "Drained", tint: "#FDE2E2" },
  { id: "low", label: "Low", tint: "#FFEAD5" },
  { id: "steady", label: "Steady", tint: "#E0F0FA" },
  { id: "high", label: "High", tint: "#DFF5E8" },
  { id: "charged", label: "Full Charge", tint: "#FEF5CC" },
];

/* ------------------------------------------------------------------ */
/* 4. Emotions (12 everyday feelings, custom colorful icons)          */
/* ------------------------------------------------------------------ */

const EMOTION_OPTIONS: Array<{
  id: string;
  label: string;
  color: string;
  tint: string;
  Icon: React.ComponentType<{ className?: string; style?: React.CSSProperties }>;
}> = [
  { id: "happy", label: "Happy", color: "#D99B16", tint: "#FEF5CC", Icon: SolarDuotone.Sun },
  { id: "calm", label: "Calm", color: "#2D8A5B", tint: "#DFF5E8", Icon: SolarDuotone.CheckSquare },
  { id: "grateful", label: "Grateful", color: "#D94D7A", tint: "#FCE4EC", Icon: SolarDuotone.Heart },
  { id: "excited", label: "Excited", color: "#EA6B3D", tint: "#FFE8DE", Icon: SolarDuotone.Sparkles },
  { id: "focused", label: "Focused", color: "#1A8A8A", tint: "#DDF4F4", Icon: SolarDuotone.Compass },
  { id: "proud", label: "Proud", color: "#C48A10", tint: "#FDF1D0", Icon: SolarDuotone.Star },
  { id: "tired", label: "Tired", color: "#5269C9", tint: "#E5EAFC", Icon: SolarDuotone.Moon },
  { id: "anxious", label: "Anxious", color: "#C97D16", tint: "#FEF0D8", Icon: SolarLinear.Clock },
  { id: "stressed", label: "Stressed", color: "#D95F2B", tint: "#FFE5DA", Icon: SolarDuotone.Fire },
  { id: "annoyed", label: "Annoyed", color: "#D94A4A", tint: "#FCE2E2", Icon: SolarDuotone.Bolt },
  { id: "sad", label: "Sad", color: "#3A7BD5", tint: "#E1EEFE", Icon: SolarDuotone.Bookmark },
  { id: "lonely", label: "Lonely", color: "#7B5EC4", tint: "#ECE5FC", Icon: SolarDuotone.Brain },
];

/* ------------------------------------------------------------------ */
/* Main Unified Component                                             */
/* ------------------------------------------------------------------ */

interface UnifiedDailyCheckInCardProps {
  showMood: boolean;
  showDayScore: boolean;
  showSleep: boolean;
  showScreenTime: boolean;
  showEnergy: boolean;
  showEmotions: boolean;
  mood: string | null;
  dayScore: number | null;
  sleepHours: number | null;
  screenTimeMin: number | null;
  energyLevel: string | null;
  emotions: string[];
  highlightedFields: Set<string>;
  onChangeMood: (next: string | null) => void;
  onChangeDayScore: (next: number | null) => void;
  onCommitSleep: (next: number) => void;
  onCommitScreenTime: (next: number) => void;
  onChangeEnergy: (next: string | null) => void;
  onToggleEmotion: (emotionId: string) => void;
}

function formatScreenTime(min: number): string {
  const h = Math.floor(min / 60);
  const m = min % 60;
  return h > 0 ? `${h}h ${m}m` : `${m}m`;
}

export function UnifiedDailyCheckInCard({
  showMood,
  showDayScore,
  showSleep,
  showScreenTime,
  showEnergy,
  showEmotions,
  mood,
  dayScore,
  sleepHours,
  screenTimeMin,
  energyLevel,
  emotions,
  highlightedFields,
  onChangeMood,
  onChangeDayScore,
  onCommitSleep,
  onCommitScreenTime,
  onChangeEnergy,
  onToggleEmotion,
}: UnifiedDailyCheckInCardProps) {
  const [draftSleep, setDraftSleep] = useState<number>(sleepHours ?? 7.5);
  const [draftScreen, setDraftScreen] = useState<number>(screenTimeMin ?? 180);
  const [scrubScore, setScrubScore] = useState<number | null>(null);
  const [isScrubbing, setIsScrubbing] = useState(false);
  const meterRef = useRef<HTMLDivElement | null>(null);

  const sleepDebounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const screenDebounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    setDraftSleep(sleepHours ?? 7.5);
  }, [sleepHours]);

  useEffect(() => {
    setDraftScreen(screenTimeMin ?? 180);
  }, [screenTimeMin]);

  const anyVisible =
    showMood ||
    showDayScore ||
    showSleep ||
    showScreenTime ||
    showEnergy ||
    showEmotions;

  if (!anyVisible) return null;

  const normalizedMood = normalizeMood(mood);
  const activeMoodObj = MOOD_LIST.find((m) => m.id === normalizedMood) ?? null;

  const commitSleepDebounced = (val: number) => {
    if (sleepDebounceRef.current) clearTimeout(sleepDebounceRef.current);
    sleepDebounceRef.current = setTimeout(() => {
      onCommitSleep(val);
    }, 350);
  };

  const commitScreenDebounced = (val: number) => {
    if (screenDebounceRef.current) clearTimeout(screenDebounceRef.current);
    screenDebounceRef.current = setTimeout(() => {
      onCommitScreenTime(val);
    }, 350);
  };

  const sleepPct = Math.min(100, Math.max(0, (draftSleep / 12) * 100));
  const sleepFillColor =
    draftSleep >= 7 && draftSleep <= 9.5 ? "#43A06F" : "#5B7CFA";

  const screenPct = Math.min(100, Math.max(0, (draftScreen / 720) * 100));
  const screenFillColor =
    draftScreen <= 180
      ? "#3CA370"
      : draftScreen <= 360
      ? "#F59E0B"
      : "#E0635A";

  const ringClass = (key: string) =>
    highlightedFields.has(key)
      ? "ring-2 ring-marigold rounded-[10px] px-2 -mx-2"
      : "";

  return (
    <section
      aria-label="Daily check-in"
      className="w-full rounded-[14px] bg-card-surface zine-border zine-shadow p-5 md:p-7 flex flex-col divide-y divide-[#E4E1D5] dark:divide-[#2F2B26]"
    >
      {/* 1. DAILY MOOD */}
      {showMood && (
        <div className={`py-5 first:pt-0 last:pb-0 flex flex-col gap-3.5 ${ringClass("mood")}`}>
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <SolarDuotone.Smile className="w-6 h-6 text-[#D99B16] shrink-0" />
              <h2 className="text-[14px] font-bold text-ink">Daily Mood</h2>
            </div>

            <span className="rounded-full bg-paper-bg zine-border px-2.5 py-0.5 text-[11px] font-bold text-ink">
              {activeMoodObj ? activeMoodObj.label : "Tap one"}
            </span>
          </div>

          <div className="grid grid-cols-5 gap-2">
            {MOOD_LIST.map((m) => {
              const active = normalizedMood === m.id;
              return (
                <motion.button
                  key={m.id}
                  whileHover={{ y: -2, rotate: -3 }}
                  whileTap={{ scale: 0.94 }}
                  animate={active ? { scale: [1, 1.05, 1] } : { scale: 1 }}
                  transition={{ duration: 0.2, ease: SILKY_EASE }}
                  type="button"
                  onClick={() => onChangeMood(active ? null : m.id)}
                  aria-pressed={active}
                  style={
                    active
                      ? { backgroundColor: `${m.color}30` }
                      : undefined
                  }
                  className={`rounded-[12px] zine-border py-2.5 px-1.5 flex flex-col items-center justify-center gap-1.5 transition-colors ${
                    active
                      ? "zine-shadow-sm"
                      : "bg-paper-bg/75 hover:bg-paper-bg opacity-85 hover:opacity-100"
                  }`}
                >
                  <MoodFaceSvg id={m.id} />
                  <span className="text-[11px] font-bold text-ink">
                    {m.label}
                  </span>
                </motion.button>
              );
            })}
          </div>
        </div>
      )}

      {/* 2. DAY RATING (Tactile Color-Spectrum Rating Slider) */}
      {showDayScore && (() => {
        const displayScore = isScrubbing ? scrubScore : dayScore;
        const getRatingTier = (s: number | null) => {
          if (!s) return { label: "Slide to rate", color: "#6B675E" };
          if (s <= 2) return { label: "Tough day", color: "#E05A5A" };
          if (s <= 4) return { label: "Rough day", color: "#F08C3A" };
          if (s <= 6) return { label: "Steady day", color: "#EAB308" };
          if (s <= 8) return { label: "Great day", color: "#559E2F" };
          return { label: "Amazing day", color: "#1E8752" };
        };
        const tier = getRatingTier(displayScore);
        const calcScoreFromX = (clientX: number) => {
          const el = meterRef.current;
          if (!el) return 1;
          const rect = el.getBoundingClientRect();
          const ratio = Math.min(1, Math.max(0, (clientX - rect.left) / Math.max(1, rect.width)));
          return Math.min(10, Math.max(1, Math.round(ratio * 9) + 1));
        };
        const fillPct = displayScore ? ((displayScore - 1) / 9) * 100 : 0;

        return (
          <div className={`py-5 first:pt-0 last:pb-0 flex flex-col gap-3 ${ringClass("day_score")}`}>
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <SolarDuotone.Star className="w-[22px] h-[22px] text-[#1E9B71] shrink-0" />
                <h2 className="text-[14px] font-bold text-ink">Day Rating</h2>
              </div>

              <span
                style={{
                  color: displayScore ? tier.color : undefined,
                }}
                className="rounded-full bg-paper-bg zine-border px-2.5 py-0.5 text-[11px] font-bold tabular-nums transition-colors"
              >
                {displayScore
                  ? `${displayScore}/10 · ${tier.label}`
                  : "Slide to rate"}
              </span>
            </div>

            <div className="px-3.5 pt-2 pb-1">
              <div
                ref={meterRef}
                role="slider"
                aria-label="Day rating from 1 to 10"
                aria-valuemin={1}
                aria-valuemax={10}
                aria-valuenow={displayScore ?? 0}
                onPointerDown={(e) => {
                  e.currentTarget.setPointerCapture(e.pointerId);
                  const next = calcScoreFromX(e.clientX);
                  setIsScrubbing(true);
                  setScrubScore(next);
                }}
                onPointerMove={(e) => {
                  if (!isScrubbing) return;
                  setScrubScore(calcScoreFromX(e.clientX));
                }}
                onPointerUp={() => {
                  if (!isScrubbing) return;
                  setIsScrubbing(false);
                  if (scrubScore !== null) {
                    onChangeDayScore(scrubScore);
                  }
                }}
                onPointerCancel={() => {
                  setIsScrubbing(false);
                  setScrubScore(null);
                }}
                className="relative w-full h-3 rounded-full bg-[#EAE6DC] dark:bg-[#272B25] cursor-pointer touch-none select-none flex items-center"
              >
                {/* Active Filled Track */}
                {displayScore !== null && (
                  <div
                    className="absolute left-0 top-0 bottom-0 rounded-full transition-[width,background-color] duration-100"
                    style={{
                      width: `${fillPct}%`,
                      backgroundColor: tier.color,
                    }}
                  />
                )}

                {/* 10 Subtle Magnetic Snap Dots */}
                <div className="relative z-10 w-full flex items-center justify-between pointer-events-none">
                  {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((num) => {
                    const passed = displayScore !== null && num <= displayScore;
                    return (
                      <span
                        key={num}
                        className={`w-1.5 h-1.5 rounded-full transition-colors ${
                          passed
                            ? "bg-white/75"
                            : "bg-[#232721]/25 dark:bg-white/25"
                        }`}
                      />
                    );
                  })}
                </div>

                {/* Live Numbered Tactile Thumb */}
                {displayScore !== null && (
                  <div
                    style={{
                      left: `${fillPct}%`,
                      backgroundColor: tier.color,
                    }}
                    className="pointer-events-none absolute top-1/2 -translate-y-1/2 -translate-x-1/2 z-20 w-7 h-7 rounded-full border-2 border-[#232721] dark:border-[#121411] shadow-sm flex items-center justify-center transition-[left,background-color] duration-100"
                  >
                    <span className="text-[12px] font-bold text-white tabular-nums leading-none">
                      {displayScore}
                    </span>
                  </div>
                )}
              </div>
            </div>

            <div className="flex justify-between text-[11px] font-medium opacity-60 mt-1 tabular-nums">
              <span>1 · Tough</span>
              <span>5 · Steady</span>
              <span>10 · Amazing</span>
            </div>
          </div>
        );
      })()}

      {/* 3. SLEEP HOURS (Full-width stacked) */}
      {showSleep && (
        <div
          className={`py-5 first:pt-0 last:pb-0 flex flex-col gap-3 ${ringClass("sleep")}`}
        >
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5 min-w-0">
              <SolarDuotone.Moon className="w-6 h-6 text-[#5B7CFA] shrink-0" />
              <h2 className="text-[14px] font-bold text-ink whitespace-nowrap">
                Sleep
              </h2>
            </div>
            <span className="font-headline text-[20px] font-bold text-ink tabular-nums whitespace-nowrap shrink-0">
              {draftSleep} hrs
            </span>
          </div>

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              aria-label="Decrease sleep"
              onClick={() => {
                const next = Math.max(0, draftSleep - 0.5);
                setDraftSleep(next);
                onCommitSleep(next);
              }}
              className="w-7 h-7 rounded-full zine-border bg-paper-bg flex items-center justify-center shrink-0 hover:bg-rail-sky"
            >
              <SolarLinear.Minus className="w-4 h-4" />
            </button>

            <div className="relative flex-1 flex items-center h-7">
              <div className="absolute inset-x-0 h-3 rounded-full zine-border bg-paper-bg overflow-hidden pointer-events-none">
                <div
                  style={{
                    width: `${sleepPct}%`,
                    backgroundColor: sleepFillColor,
                  }}
                  className="h-full transition-colors duration-150"
                />
              </div>
              <input
                type="range"
                min={0}
                max={12}
                step={0.5}
                value={Math.min(12, draftSleep)}
                onChange={(e) => {
                  const val = Number(e.target.value);
                  setDraftSleep(val);
                  commitSleepDebounced(val);
                }}
                onPointerUp={() => onCommitSleep(draftSleep)}
                onTouchEnd={() => onCommitSleep(draftSleep)}
                onBlur={() => onCommitSleep(draftSleep)}
                aria-label="Sleep hours"
                className="zine-slider relative z-10 w-full h-7"
              />
            </div>

            <button
              type="button"
              aria-label="Increase sleep"
              onClick={() => {
                const next = Math.min(12, draftSleep + 0.5);
                setDraftSleep(next);
                onCommitSleep(next);
              }}
              className="w-7 h-7 rounded-full zine-border bg-paper-bg flex items-center justify-center shrink-0 hover:bg-rail-sky"
            >
              <SolarLinear.Plus className="w-4 h-4" />
            </button>
          </div>

          <div className="flex justify-between w-full px-[38px] text-[11px] font-bold text-muted-ink tabular-nums">
            <span>0h</span>
            <span>4h</span>
            <span>8h</span>
            <span>12h</span>
          </div>
        </div>
      )}

      {/* 4. SCREEN TIME (Full-width stacked) */}
      {showScreenTime && (
        <div
          className={`py-5 first:pt-0 last:pb-0 flex flex-col gap-3 ${ringClass("screen_time")}`}
        >
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5 min-w-0">
              <SolarDuotone.Smartphone className="w-6 h-6 text-[#9B67D8] shrink-0" />
              <h2 className="text-[14px] font-bold text-ink whitespace-nowrap">
                Screen Time
              </h2>
            </div>
            <span className="font-headline text-[20px] font-bold text-ink tabular-nums whitespace-nowrap shrink-0">
              {formatScreenTime(draftScreen)}
            </span>
          </div>

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              aria-label="Decrease screen time by 15 minutes"
              onClick={() => {
                const next = Math.max(0, draftScreen - 15);
                setDraftScreen(next);
                onCommitScreenTime(next);
              }}
              className="w-7 h-7 rounded-full zine-border bg-paper-bg flex items-center justify-center shrink-0 hover:bg-rail-butter"
            >
              <SolarLinear.Minus className="w-4 h-4" />
            </button>

            <div className="relative flex-1 flex items-center h-7">
              <div className="absolute inset-x-0 h-3 rounded-full zine-border bg-paper-bg overflow-hidden pointer-events-none">
                <div
                  style={{
                    width: `${screenPct}%`,
                    backgroundColor: screenFillColor,
                  }}
                  className="h-full transition-colors duration-150"
                />
              </div>
              <input
                type="range"
                min={0}
                max={720}
                step={15}
                value={Math.min(720, draftScreen)}
                onChange={(e) => {
                  const val = Number(e.target.value);
                  setDraftScreen(val);
                  commitScreenDebounced(val);
                }}
                onPointerUp={() => onCommitScreenTime(draftScreen)}
                onTouchEnd={() => onCommitScreenTime(draftScreen)}
                onBlur={() => onCommitScreenTime(draftScreen)}
                aria-label="Screen time minutes"
                className="zine-slider relative z-10 w-full h-7"
              />
            </div>

            <button
              type="button"
              aria-label="Increase screen time by 15 minutes"
              onClick={() => {
                const next = Math.min(720, draftScreen + 15);
                setDraftScreen(next);
                onCommitScreenTime(next);
              }}
              className="w-7 h-7 rounded-full zine-border bg-paper-bg flex items-center justify-center shrink-0 hover:bg-rail-butter"
            >
              <SolarLinear.Plus className="w-4 h-4" />
            </button>
          </div>

          <div className="flex justify-between w-full px-[38px] text-[11px] font-bold text-muted-ink tabular-nums">
            <span>0h</span>
            <span>4h</span>
            <span>8h</span>
            <span>12h</span>
          </div>
        </div>
      )}

      {/* 5. EMOTIONS (Multi-Select) */}
      {showEmotions && (
        <div className={`py-5 first:pt-0 last:pb-0 flex flex-col gap-3.5 ${ringClass("emotions")}`}>
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5 min-w-0">
              <SolarDuotone.Heart className="w-6 h-6 text-[#E86F88] shrink-0" />
              <div className="flex flex-wrap items-baseline gap-x-2">
                <h2 className="text-[14px] font-bold text-ink">Emotions</h2>
                <span className="text-[12px] text-muted-ink">
                  Pick as many as you felt
                </span>
              </div>
            </div>

            {emotions.length > 0 && (
              <span className="rounded-full bg-sage text-on-sage zine-border px-2.5 py-0.5 text-[11px] font-bold tabular-nums shrink-0">
                {emotions.length} picked
              </span>
            )}
          </div>

          <div className="flex flex-wrap gap-2">
            {EMOTION_OPTIONS.map((em) => {
              const Icon = em.Icon;
              const active = emotions.includes(em.id);
              return (
                <motion.button
                  key={em.id}
                  whileTap={{ scale: 0.94 }}
                  animate={active ? { scale: [1, 1.06, 1] } : { scale: 1 }}
                  transition={{ duration: 0.18, ease: SILKY_EASE }}
                  type="button"
                  onClick={() => onToggleEmotion(em.id)}
                  aria-pressed={active}
                  style={
                    active
                      ? { backgroundColor: em.tint, color: "#232721" }
                      : undefined
                  }
                  className={`rounded-full zine-border px-3 py-1.5 flex items-center gap-1.5 text-[12px] font-bold transition-colors ${
                    active
                      ? "zine-shadow-sm"
                      : "bg-paper-bg/80 text-ink hover:bg-paper-bg"
                  }`}
                >
                  <Icon
                    className="w-[18px] h-[18px] shrink-0"
                    style={{ color: em.color }}
                  />
                  <span>{em.label}</span>
                </motion.button>
              );
            })}
          </div>
        </div>
      )}
    </section>
  );
}
