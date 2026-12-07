"use client";

import React from "react";

export type CanonicalMoodId = "great" | "good" | "okay" | "low" | "tough";

export function normalizeBookMood(
  val: string | null | undefined
): CanonicalMoodId | null {
  if (!val) return null;
  const v = val.toLowerCase();
  if (v === "great" || v === "radiant") return "great";
  if (v === "good" || v === "calm") return "good";
  if (v === "okay") return "okay";
  if (v === "low" || v === "heavy") return "low";
  if (v === "tough" || v === "stressed") return "tough";
  return null;
}

export const BOOK_MOOD_META: Record<
  CanonicalMoodId,
  { label: string; color: string; bg: string; darkBg: string }
> = {
  great: {
    label: "Great",
    color: "#F5B82E",
    bg: "#FEF3C7",
    darkBg: "rgba(245,184,46,0.22)",
  },
  good: {
    label: "Good",
    color: "#43A06F",
    bg: "#DCF5E0",
    darkBg: "rgba(67,160,111,0.22)",
  },
  okay: {
    label: "Okay",
    color: "#5496D8",
    bg: "#E0EEFC",
    darkBg: "rgba(84,150,216,0.22)",
  },
  low: {
    label: "Low",
    color: "#8E7CC3",
    bg: "#ECE5FC",
    darkBg: "rgba(142,124,195,0.22)",
  },
  tough: {
    label: "Tough",
    color: "#E0635A",
    bg: "#FCE2E2",
    darkBg: "rgba(224,99,90,0.22)",
  },
};

export function MoodFaceSvg({
  mood,
  className = "w-7 h-7",
}: {
  mood: string | null | undefined;
  className?: string;
}) {
  const id = normalizeBookMood(mood) ?? "okay";
  switch (id) {
    case "great":
      return (
        <svg viewBox="0 0 36 36" className={className} aria-hidden="true">
          <circle
            cx="18"
            cy="18"
            r="15"
            fill="#F5B82E"
            stroke="#232721"
            strokeWidth="1.8"
          />
          <circle cx="13" cy="14.5" r="1.7" fill="#232721" />
          <circle cx="23" cy="14.5" r="1.7" fill="#232721" />
          <path
            d="M11.5 20.5c1.5 4 11.5 4 13 0"
            fill="none"
            stroke="#232721"
            strokeWidth="2"
            strokeLinecap="round"
          />
          <circle cx="9.5" cy="18.5" r="1.8" fill="#F28B3C" opacity="0.55" />
          <circle cx="26.5" cy="18.5" r="1.8" fill="#F28B3C" opacity="0.55" />
        </svg>
      );
    case "good":
      return (
        <svg viewBox="0 0 36 36" className={className} aria-hidden="true">
          <circle
            cx="18"
            cy="18"
            r="15"
            fill="#7EC89B"
            stroke="#232721"
            strokeWidth="1.8"
          />
          <circle cx="13" cy="14.5" r="1.6" fill="#232721" />
          <circle cx="23" cy="14.5" r="1.6" fill="#232721" />
          <path
            d="M12.5 20.5c1.8 3 9.2 3 11 0"
            fill="none"
            stroke="#232721"
            strokeWidth="2"
            strokeLinecap="round"
          />
        </svg>
      );
    case "okay":
      return (
        <svg viewBox="0 0 36 36" className={className} aria-hidden="true">
          <circle
            cx="18"
            cy="18"
            r="15"
            fill="#9ECAEF"
            stroke="#232721"
            strokeWidth="1.8"
          />
          <circle cx="13" cy="15" r="1.6" fill="#232721" />
          <circle cx="23" cy="15" r="1.6" fill="#232721" />
          <line
            x1="12.5"
            y1="22"
            x2="23.5"
            y2="22"
            stroke="#232721"
            strokeWidth="2"
            strokeLinecap="round"
          />
        </svg>
      );
    case "low":
      return (
        <svg viewBox="0 0 36 36" className={className} aria-hidden="true">
          <circle
            cx="18"
            cy="18"
            r="15"
            fill="#C7B8EA"
            stroke="#232721"
            strokeWidth="1.8"
          />
          <circle cx="13" cy="15" r="1.5" fill="#232721" />
          <circle cx="23" cy="15" r="1.5" fill="#232721" />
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
        <svg viewBox="0 0 36 36" className={className} aria-hidden="true">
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

export const BOOK_SCORE_SPECTRUM: Record<
  number,
  { solid: string; tint: string; text: string; darkTint: string; darkText: string }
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

export const ENERGY_LABELS: Record<string, { label: string; tint: string }> = {
  drained: { label: "Drained", tint: "#FDE2E2" },
  low: { label: "Low", tint: "#FFEAD5" },
  steady: { label: "Steady", tint: "#E0F0FA" },
  high: { label: "High", tint: "#DFF5E8" },
  charged: { label: "Full Charge", tint: "#FEF5CC" },
};

export const EMOTION_LABELS: Record<string, { label: string; tint: string }> = {
  happy: { label: "Happy", tint: "#FEF5CC" },
  calm: { label: "Calm", tint: "#DFF5E8" },
  grateful: { label: "Grateful", tint: "#FCE4EC" },
  excited: { label: "Excited", tint: "#FFE8DE" },
  focused: { label: "Focused", tint: "#DDF4F4" },
  proud: { label: "Proud", tint: "#FDF1D0" },
  tired: { label: "Tired", tint: "#E5EAFC" },
  anxious: { label: "Anxious", tint: "#FEF0D8" },
  stressed: { label: "Stressed", tint: "#FFE5DA" },
  annoyed: { label: "Annoyed", tint: "#FCE2E2" },
  sad: { label: "Sad", tint: "#E1EEFE" },
  lonely: { label: "Lonely", tint: "#ECE5FC" },
};
