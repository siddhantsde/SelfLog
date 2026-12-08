"use client";

import React, { useEffect, useState } from "react";
import { motion } from "framer-motion";
import { SolarDuotone } from "@/components/icons/SolarIcons";

function getLivingDayScene(hour: number) {
  if (hour >= 5 && hour < 12) {
    return {
      label: "Good Morning",
      iconColor: "text-[#D99B16]",
      glowBg: "rgba(244, 206, 101, 0.35)",
      Icon: SolarDuotone.Sunrise,
    };
  }
  if (hour >= 12 && hour < 17) {
    return {
      label: "Afternoon",
      iconColor: "text-[#EA8C2D]",
      glowBg: "rgba(234, 140, 45, 0.28)",
      Icon: SolarDuotone.Sun,
    };
  }
  if (hour >= 17 && hour < 21) {
    return {
      label: "Evening",
      iconColor: "text-[#D96B52]",
      glowBg: "rgba(217, 107, 82, 0.28)",
      Icon: SolarDuotone.Sunset,
    };
  }
  return {
    label: "Late Night",
    iconColor: "text-[#5B7CFA] dark:text-[#93B4FF]",
    glowBg: "rgba(91, 124, 250, 0.28)",
    Icon: SolarDuotone.Moon,
  };
}

function FlipTile({
  value,
  variant = "dark",
}: {
  value: string;
  variant?: "dark" | "yellow";
}) {
  const toneClass =
    variant === "yellow"
      ? "bg-[#F4CE65] dark:bg-[#E2BE5C] text-[#232721]"
      : "bg-[#232721] dark:bg-[#141713] text-[#FFFDF9] dark:text-[#F1EFE9]";
  return (
    <div
      className={`relative w-[46px] h-[50px] sm:w-[50px] sm:h-[54px] rounded-[10px] border-[1.5px] border-[#232721] dark:border-[#3A4138] shadow-[1px_2px_0px_rgba(35,39,33,0.35)] flex items-center justify-center overflow-hidden select-none ${toneClass}`}
    >
      {/* Subtle center fold hairline */}
      <span
        aria-hidden="true"
        className={`pointer-events-none absolute inset-x-0 top-1/2 h-[1px] z-10 ${
          variant === "yellow"
            ? "bg-[#232721]/20"
            : "bg-black/45 dark:bg-black/65"
        }`}
      />
      <span className="font-headline text-[26px] sm:text-[28px] leading-none font-bold tabular-nums tracking-tight">
        {value}
      </span>
    </div>
  );
}

export function ZineDeskClockWidget() {
  const [now, setNow] = useState<Date | null>(null);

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

  const h12 = hours % 12 === 0 ? 12 : hours % 12;
  const hStr = String(h12).padStart(2, "0");
  const mStr = String(minutes).padStart(2, "0");
  const sStr = String(seconds).padStart(2, "0");
  const ampm = hours >= 12 ? "PM" : "AM";

  const shortDate = now.toLocaleDateString("en-US", {
    weekday: "short",
    month: "short",
    day: "numeric",
  });

  const elapsedMinutes = hours * 60 + minutes;
  const remainingMinutes = Math.max(0, 1440 - elapsedMinutes);
  const remH = Math.floor(remainingMinutes / 60);
  const remM = remainingMinutes % 60;
  const remainingLabel =
    remH > 0 ? `${remH}h ${remM}m left today` : `${remM}m left today`;
  const elapsedPct = Math.min(
    100,
    Math.max(2, (elapsedMinutes / 1440) * 100)
  );

  const scene = getLivingDayScene(hours);
  const SceneIcon = scene.Icon;

  return (
    <section
      aria-label="Living day progress"
      className="w-full min-h-[214px] rounded-[14px] bg-card-surface zine-border zine-shadow p-4 sm:p-5 flex flex-col justify-between gap-3.5"
    >
      {/* Top Row: Time-of-day icon + greeting on left, Flip-style HH:MM + side SS/AMPM on right */}
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 min-w-0">
          <motion.div
            animate={{ y: [0, -2.5, 0] }}
            transition={{ duration: 4, repeat: Infinity, ease: "easeInOut" }}
            className="relative flex items-center justify-center shrink-0"
          >
            <span
              aria-hidden="true"
              className="absolute inset-0 rounded-full blur-md pointer-events-none"
              style={{ backgroundColor: scene.glowBg }}
            />
            <SceneIcon className={`relative w-7 h-7 sm:w-8 sm:h-8 ${scene.iconColor}`} />
          </motion.div>

          <div className="flex flex-col min-w-0">
            <span className="font-headline text-[17px] sm:text-[18px] leading-tight font-semibold tracking-[-0.02em] text-ink truncate">
              {scene.label}
            </span>
            <span className="text-[11px] font-semibold text-muted-ink tabular-nums">
              {shortDate}
            </span>
          </div>
        </div>

        {/* Retro Flip-Style Hours & Minutes + Small Side Seconds/AMPM */}
        <div className="flex items-center gap-1.5 shrink-0">
          <FlipTile value={hStr} variant="dark" />
          <span className="font-headline text-[22px] font-bold text-ink leading-none select-none">
            :
          </span>
          <FlipTile value={mStr} variant="yellow" />
          <div className="flex flex-col items-start justify-center pl-1 leading-tight">
            <span className="text-[11px] font-bold font-mono tabular-nums text-ink">
              {sStr}
            </span>
            <span className="text-[10px] font-bold uppercase tracking-wider text-muted-ink">
              {ampm}
            </span>
          </div>
        </div>
      </div>

      {/* Bottom Section: Today's Progress */}
      <div className="flex flex-col gap-2 pt-2 border-t border-paper-grid">
        <div className="flex items-center justify-between gap-2 text-[12px]">
          <span className="font-semibold text-muted-ink">
            Today&apos;s progress
          </span>
          <span className="font-bold text-ink tabular-nums">
            {remainingLabel}
          </span>
        </div>

        {/* Wide Tactile Progress Bar */}
        <div className="relative w-full h-3 rounded-full border-[1.5px] border-[#232721] dark:border-[#333931] bg-[#E6E2D6] dark:bg-[#2A2E28] overflow-visible">
          <div
            className="h-full rounded-full transition-[width] duration-700 ease-out bg-gradient-to-r from-[#A8C98E] to-[#F4CE65] dark:from-[#7BA870] dark:to-[#E2BE5C]"
            style={{ width: `${elapsedPct}%` }}
          />
          <span
            aria-hidden="true"
            style={{ left: `calc(${elapsedPct}% - 6px)` }}
            className="absolute top-1/2 -translate-y-1/2 w-3 h-3 rounded-full bg-[#FFFDF9] dark:bg-[#F4CE65] border-[1.5px] border-[#232721] dark:border-[#121411] shadow-[0_0_8px_rgba(244,206,101,0.85)] transition-[left] duration-700 ease-out"
          />
        </div>

        {/* Evenly spaced time markers */}
        <div className="flex items-center justify-between text-[10px] font-semibold text-muted-ink tabular-nums">
          <span>12 AM</span>
          <span>6 AM</span>
          <span>12 PM</span>
          <span>6 PM</span>
          <span>12 AM</span>
        </div>
      </div>
    </section>
  );
}
