"use client";

import React from "react";

export type CanonicalMoodId = "great" | "good" | "okay" | "low" | "tough";

export function normalizeBookMood(
  val: string | null | undefined
): CanonicalMoodId | null {
  if (!val) return null;
  const v = val.toLowerCase();
  if (v === "great" || v === "amazing" || v === "radiant") return "great";
  if (v === "good" || v === "calm") return "good";
  if (v === "okay") return "okay";
  if (v === "low" || v === "bad" || v === "heavy") return "low";
  if (v === "tough" || v === "rough" || v === "stressed") return "tough";
  return null;
}

export const QUICK_MOOD_OPTIONS: Array<{
  value: "rough" | "bad" | "okay" | "good" | "amazing";
  canonical: CanonicalMoodId;
  label: string;
  fill: string;
  bg: string;
  darkBg: string;
}> = [
  {
    value: "rough",
    canonical: "tough",
    label: "Rough",
    fill: "#C94A3E",
    bg: "#FCE2DF",
    darkBg: "rgba(201, 74, 62, 0.22)",
  },
  {
    value: "bad",
    canonical: "low",
    label: "Bad",
    fill: "#EE6352",
    bg: "#FFE6E2",
    darkBg: "rgba(238, 99, 82, 0.22)",
  },
  {
    value: "okay",
    canonical: "okay",
    label: "Okay",
    fill: "#F7A859",
    bg: "#FFF0DD",
    darkBg: "rgba(247, 168, 89, 0.22)",
  },
  {
    value: "good",
    canonical: "good",
    label: "Good",
    fill: "#94CDC4",
    bg: "#E1F5F1",
    darkBg: "rgba(148, 205, 196, 0.22)",
  },
  {
    value: "amazing",
    canonical: "great",
    label: "Amazing",
    fill: "#98D142",
    bg: "#EAF7D5",
    darkBg: "rgba(152, 209, 66, 0.22)",
  },
];

export const BOOK_MOOD_META: Record<
  CanonicalMoodId,
  { label: string; color: string; bg: string; darkBg: string }
> = {
  great: {
    label: "Amazing",
    color: "#98D142",
    bg: "#EAF7D5",
    darkBg: "rgba(152, 209, 66, 0.22)",
  },
  good: {
    label: "Good",
    color: "#94CDC4",
    bg: "#E1F5F1",
    darkBg: "rgba(148, 205, 196, 0.22)",
  },
  okay: {
    label: "Okay",
    color: "#F7A859",
    bg: "#FFF0DD",
    darkBg: "rgba(247, 168, 89, 0.22)",
  },
  low: {
    label: "Bad",
    color: "#EE6352",
    bg: "#FFE6E2",
    darkBg: "rgba(238, 99, 82, 0.22)",
  },
  tough: {
    label: "Rough",
    color: "#C94A3E",
    bg: "#FCE2DF",
    darkBg: "rgba(201, 74, 62, 0.22)",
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
  // Arched-dome character shape: flat bottom (y=32), rounded semi-circular dome top (r=14, cy=18)
  const domePath = "M4 32 V18 A14 14 0 0 1 32 18 V32 Z";

  switch (id) {
    case "tough":
      return (
        <svg viewBox="0 0 36 36" className={className} aria-hidden="true">
          <path d={domePath} fill="#C94A3E" />
          {/* White eyes cut by grumpy straight dark brow */}
          <circle cx="12.5" cy="18.5" r="3.1" fill="#FFFFFF" />
          <circle cx="23.5" cy="18.5" r="3.1" fill="#FFFFFF" />
          <circle cx="12.5" cy="19.1" r="1.4" fill="#232721" />
          <circle cx="23.5" cy="19.1" r="1.4" fill="#232721" />
          <rect x="8.5" y="14.5" width="19" height="2.4" rx="1.2" fill="#232721" />
          <path
            d="M14 26.5c1.8-2.1 6.2-2.1 8 0"
            fill="none"
            stroke="#232721"
            strokeWidth="2"
            strokeLinecap="round"
          />
        </svg>
      );
    case "low":
      return (
        <svg viewBox="0 0 36 36" className={className} aria-hidden="true">
          <path d={domePath} fill="#EE6352" />
          <circle cx="12.5" cy="18" r="3.1" fill="#FFFFFF" />
          <circle cx="23.5" cy="18" r="3.1" fill="#FFFFFF" />
          <circle cx="12.5" cy="18.4" r="1.4" fill="#232721" />
          <circle cx="23.5" cy="18.4" r="1.4" fill="#232721" />
          <path
            d="M14.5 26c1.6-1.8 5.4-1.8 7 0"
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
          <path d={domePath} fill="#F7A859" />
          <circle cx="12.5" cy="19" r="3.1" fill="#FFFFFF" />
          <circle cx="23.5" cy="19" r="3.1" fill="#FFFFFF" />
          <circle cx="12.5" cy="19" r="1.4" fill="#232721" />
          <circle cx="23.5" cy="19" r="1.4" fill="#232721" />
        </svg>
      );
    case "good":
      return (
        <svg viewBox="0 0 36 36" className={className} aria-hidden="true">
          <path d={domePath} fill="#94CDC4" />
          <circle cx="12.5" cy="18" r="3.1" fill="#FFFFFF" />
          <circle cx="23.5" cy="18" r="3.1" fill="#FFFFFF" />
          <circle cx="12.5" cy="18" r="1.4" fill="#232721" />
          <circle cx="23.5" cy="18" r="1.4" fill="#232721" />
          <path
            d="M15 24.5c1.5 1.8 4.5 1.8 6 0"
            fill="none"
            stroke="#232721"
            strokeWidth="2"
            strokeLinecap="round"
          />
        </svg>
      );
    case "great":
      return (
        <svg viewBox="0 0 36 36" className={className} aria-hidden="true">
          <path d={domePath} fill="#98D142" />
          {/* Joyful squinting arched white half-moon eyes */}
          <path
            d="M9.5 19.2c0-2.5 5.5-2.5 5.5 0z"
            fill="#FFFFFF"
          />
          <path
            d="M21 19.2c0-2.5 5.5-2.5 5.5 0z"
            fill="#FFFFFF"
          />
          <path
            d="M12.5 23.5c2 3.2 9 3.2 11 0"
            fill="none"
            stroke="#232721"
            strokeWidth="2.1"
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
  1: { solid: "#C94A3E", tint: "#FCE2DF", text: "#9E2A20", darkTint: "rgba(201,74,62,0.22)", darkText: "#FCA5A5" },
  2: { solid: "#C94A3E", tint: "#FCE2DF", text: "#9E2A20", darkTint: "rgba(201,74,62,0.22)", darkText: "#FCA5A5" },
  3: { solid: "#EE6352", tint: "#FFE6E2", text: "#C2410C", darkTint: "rgba(238,99,82,0.22)", darkText: "#FDBA74" },
  4: { solid: "#EE6352", tint: "#FFE6E2", text: "#C2410C", darkTint: "rgba(238,99,82,0.22)", darkText: "#FDBA74" },
  5: { solid: "#F7A859", tint: "#FFF0DD", text: "#9A6B06", darkTint: "rgba(247,168,89,0.22)", darkText: "#FCD34D" },
  6: { solid: "#F7A859", tint: "#FFF0DD", text: "#9A6B06", darkTint: "rgba(247,168,89,0.22)", darkText: "#FCD34D" },
  7: { solid: "#7EB89E", tint: "#E1F5F1", text: "#15803D", darkTint: "rgba(126,184,158,0.22)", darkText: "#86EFAC" },
  8: { solid: "#7EB89E", tint: "#E1F5F1", text: "#15803D", darkTint: "rgba(126,184,158,0.22)", darkText: "#86EFAC" },
  9: { solid: "#52A847", tint: "#EAF7D5", text: "#147347", darkTint: "rgba(82,168,71,0.24)", darkText: "#6EE7B7" },
  10: { solid: "#52A847", tint: "#EAF7D5", text: "#147347", darkTint: "rgba(82,168,71,0.26)", darkText: "#5EEAD4" },
};

export const ENERGY_LABELS: Record<string, { label: string; tint: string }> = {
  "1": { label: "Drained", tint: "#FCE2DF" },
  "2": { label: "Low", tint: "#FFEAD5" },
  "3": { label: "Steady", tint: "#F7F4C8" },
  "4": { label: "Energized", tint: "#DFF5E8" },
  "5": { label: "Fully Charged", tint: "#DCF5E0" },
  drained: { label: "Drained", tint: "#FCE2DF" },
  low: { label: "Low", tint: "#FFEAD5" },
  steady: { label: "Steady", tint: "#F7F4C8" },
  high: { label: "Energized", tint: "#DFF5E8" },
  charged: { label: "Fully Charged", tint: "#DCF5E0" },
};

export const EMOTION_LABELS: Record<string, { label: string; tint: string }> = {
  loved: { label: "Loved", tint: "#FCE4EC" },
  calm: { label: "Calm", tint: "#DFF5E8" },
  excited: { label: "Excited", tint: "#FFE8DE" },
  grateful: { label: "Grateful", tint: "#FEF5CC" },
  confident: { label: "Confident", tint: "#DDF4F4" },
  tired: { label: "Tired", tint: "#E5EAFC" },
  anxious: { label: "Anxious", tint: "#FEF0D8" },
  frustrated: { label: "Frustrated", tint: "#FCE2E2" },
  lonely: { label: "Lonely", tint: "#ECE5FC" },
  sad: { label: "Sad", tint: "#E1EEFE" },
  overwhelmed: { label: "Overwhelmed", tint: "#FFE5DA" },
  confused: { label: "Confused", tint: "#F3EFE6" },
  happy: { label: "Happy", tint: "#FEF5CC" },
  focused: { label: "Focused", tint: "#DDF4F4" },
  proud: { label: "Proud", tint: "#FDF1D0" },
  stressed: { label: "Stressed", tint: "#FFE5DA" },
  annoyed: { label: "Annoyed", tint: "#FCE2E2" },
};
