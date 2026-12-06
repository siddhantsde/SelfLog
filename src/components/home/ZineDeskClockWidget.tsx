"use client";

import React, { useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Sun, Moon, Sunrise, Sunset } from "lucide-react";
import { SILKY_EASE } from "@/components/shell/PageTransition";
import { useAmbientAudio } from "@/components/providers/AmbientAudioProvider";

function getTimeScene(hour: number) {
  if (hour >= 5 && hour < 12) {
    return {
      label: "Morning",
      kind: "morning" as const,
      bg: "bg-rail-butter",
      Icon: Sunrise,
    };
  }
  if (hour >= 12 && hour < 17) {
    return {
      label: "Afternoon",
      kind: "afternoon" as const,
      bg: "bg-rail-mint",
      Icon: Sun,
    };
  }
  if (hour >= 17 && hour < 21) {
    return {
      label: "Evening",
      kind: "evening" as const,
      bg: "bg-rail-blush",
      Icon: Sunset,
    };
  }
  return {
    label: "Night",
    kind: "night" as const,
    bg: "bg-rail-sky",
    Icon: Moon,
  };
}

export function ZineDeskClockWidget() {
  const { playSoftTap } = useAmbientAudio();
  const [now, setNow] = useState<Date | null>(null);
  const [clockStyle, setClockStyle] = useState<"analog" | "flip">("analog");

  useEffect(() => {
    setNow(new Date());
    const id = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(id);
  }, []);

  if (!now) {
    return (
      <div className="w-full h-[214px] rounded-[14px] bg-card-surface zine-border zine-shadow p-5 animate-pulse" />
    );
  }

  const hours = now.getHours();
  const minutes = now.getMinutes();
  const seconds = now.getSeconds();

  const hourAngle = ((hours % 12) + minutes / 60) * 30;
  const minuteAngle = (minutes + seconds / 60) * 6;
  const secondAngle = seconds * 6;

  const h12 = hours % 12 === 0 ? 12 : hours % 12;
  const hStr = String(h12).padStart(2, "0");
  const mStr = String(minutes).padStart(2, "0");
  const ampm = hours >= 12 ? "PM" : "AM";

  const digitalTime = now.toLocaleTimeString("en-US", {
    hour: "numeric",
    minute: "2-digit",
  });
  const weekdayName = now.toLocaleDateString("en-US", { weekday: "long" });

  const elapsedMinutes = hours * 60 + minutes;
  const remainingMinutes = Math.max(0, 1440 - elapsedMinutes);
  const remainingHours = Math.floor(remainingMinutes / 60);
  const remainingPct = Math.round((remainingMinutes / 1440) * 100);
  const elapsedPct = 100 - remainingPct;

  const scene = getTimeScene(hours);
  const SceneIcon = scene.Icon;

  return (
    <section
      aria-label="Desk clock and day progress"
      className="w-full min-h-[214px] rounded-[14px] bg-card-surface zine-border zine-shadow p-5 flex items-center justify-between gap-4"
    >
      {/* Left Interior (45%): Analog Clock or Zine Flip-Clock */}
      <div className="w-[44%] flex flex-col items-center justify-center gap-2.5 shrink-0">
        <AnimatePresence mode="wait">
          {clockStyle === "analog" ? (
            <motion.div
              key="analog"
              initial={{ opacity: 0, scale: 0.94 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.94 }}
              transition={{ duration: 0.18, ease: SILKY_EASE }}
              className="w-[116px] h-[116px] flex items-center justify-center"
            >
              <svg
                viewBox="0 0 120 120"
                className="w-[116px] h-[116px]"
                aria-hidden="true"
              >
                <circle
                  cx="60"
                  cy="60"
                  r="55"
                  fill="var(--zine-paper-bg)"
                  stroke="var(--zine-ink)"
                  strokeWidth="2.2"
                />
                {Array.from({ length: 12 }).map((_, i) => {
                  const deg = i * 30;
                  const major = i % 3 === 0;
                  return (
                    <line
                      key={i}
                      x1="60"
                      y1={major ? "10" : "13"}
                      x2="60"
                      y2="18"
                      stroke="var(--zine-ink)"
                      strokeWidth={major ? "2.2" : "1.3"}
                      strokeLinecap="round"
                      transform={`rotate(${deg} 60 60)`}
                    />
                  );
                })}
                {/* Hour */}
                <line
                  x1="60"
                  y1="60"
                  x2="60"
                  y2="31"
                  stroke="var(--zine-ink)"
                  strokeWidth="3.4"
                  strokeLinecap="round"
                  transform={`rotate(${hourAngle} 60 60)`}
                />
                {/* Minute */}
                <line
                  x1="60"
                  y1="60"
                  x2="60"
                  y2="21"
                  stroke="var(--zine-ink)"
                  strokeWidth="2.3"
                  strokeLinecap="round"
                  transform={`rotate(${minuteAngle} 60 60)`}
                />
                {/* Second */}
                <line
                  x1="60"
                  y1="69"
                  x2="60"
                  y2="17"
                  stroke="#E88D67"
                  strokeWidth="1.5"
                  strokeLinecap="round"
                  transform={`rotate(${secondAngle} 60 60)`}
                />
                <circle cx="60" cy="60" r="3.4" fill="var(--zine-ink)" />
              </svg>
            </motion.div>
          ) : (
            <motion.div
              key="flip"
              initial={{ opacity: 0, scale: 0.94 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.94 }}
              transition={{ duration: 0.18, ease: SILKY_EASE }}
              className="w-full max-w-[144px] h-[116px] flex flex-col items-center justify-center gap-1.5"
            >
              <div className="flex items-center gap-1.5">
                <div className="relative rounded-[10px] bg-paper-bg zine-border zine-shadow-sm px-2.5 py-2 font-headline text-[28px] leading-none font-bold text-ink tabular-nums">
                  {hStr}
                  <span
                    className="absolute inset-x-0 top-1/2 h-[1px] bg-outline/30"
                    aria-hidden="true"
                  />
                </div>
                <span className="font-headline text-[22px] font-bold text-ink animate-pulse">
                  :
                </span>
                <div className="relative rounded-[10px] bg-marigold zine-border zine-shadow-sm px-2.5 py-2 font-headline text-[28px] leading-none font-bold text-on-marigold tabular-nums">
                  {mStr}
                  <span
                    className="absolute inset-x-0 top-1/2 h-[1px] bg-outline/30"
                    aria-hidden="true"
                  />
                </div>
              </div>
              <span className="text-[11px] font-bold uppercase tracking-wider text-muted-ink">
                {ampm}
              </span>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Sleek Analog | Flip toggle */}
        <div className="inline-grid grid-cols-2 rounded-full zine-border bg-paper-bg p-0.5 text-[10px] font-bold">
          <button
            type="button"
            onClick={() => {
              playSoftTap();
              setClockStyle("analog");
            }}
            className={`rounded-full px-2.5 py-0.5 transition-colors ${
              clockStyle === "analog"
                ? "bg-marigold text-on-marigold zine-border"
                : "text-muted-ink hover:text-ink"
            }`}
          >
            Analog
          </button>
          <button
            type="button"
            onClick={() => {
              playSoftTap();
              setClockStyle("flip");
            }}
            className={`rounded-full px-2.5 py-0.5 transition-colors ${
              clockStyle === "flip"
                ? "bg-marigold text-on-marigold zine-border"
                : "text-muted-ink hover:text-ink"
            }`}
          >
            Flip
          </button>
        </div>
      </div>

      {/* Right Interior (56%): Animated Time-of-Day Scene + Day Left Bar */}
      <div className="flex-1 flex flex-col justify-between h-full min-w-0 py-1 gap-3">
        <div className="flex flex-col gap-2">
          <div
            className={`relative overflow-hidden inline-flex w-fit items-center gap-1.5 rounded-full zine-border px-3 py-1 text-[11px] font-bold text-ink ${scene.bg}`}
          >
            <motion.span
              animate={
                scene.kind === "night"
                  ? { opacity: [0.7, 1, 0.7] }
                  : { rotate: [0, 8, -8, 0] }
              }
              transition={{ duration: 4, repeat: Infinity, ease: "easeInOut" }}
              className="inline-flex"
            >
              <SceneIcon className="w-3.5 h-3.5" />
            </motion.span>
            <span>{scene.label}</span>
            {scene.kind === "night" && (
              <span className="text-[10px] opacity-75">✦</span>
            )}
          </div>

          <div className="flex flex-col">
            <span className="font-headline text-[24px] leading-[28px] font-bold text-ink tabular-nums">
              {digitalTime}
            </span>
            <span className="text-[12px] font-semibold text-muted-ink">
              {weekdayName}
            </span>
          </div>
        </div>

        {/* Live Day Left Progress Bar */}
        <div className="flex flex-col gap-1.5">
          <div className="flex items-center justify-between text-[11px] font-bold text-muted-ink tabular-nums">
            <span className="text-ink">
              {remainingHours > 0
                ? `${remainingHours}h left today`
                : `${remainingMinutes}m left today`}
            </span>
            <span>{remainingPct}% left</span>
          </div>
          <div className="w-full h-3.5 rounded-full bg-paper-bg zine-border p-0.5 overflow-hidden">
            <div
              style={{ width: `${Math.max(6, elapsedPct)}%` }}
              className="h-full rounded-full bg-sage zine-border transition-all duration-500"
            />
          </div>
        </div>
      </div>
    </section>
  );
}
