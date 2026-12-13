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
    fill: "#EA5B35",
    bg: "#FCE4DD",
    darkBg: "rgba(234, 91, 53, 0.22)",
  },
  {
    value: "bad",
    canonical: "low",
    label: "Bad",
    fill: "#F59B38",
    bg: "#FDECD6",
    darkBg: "rgba(245, 155, 56, 0.22)",
  },
  {
    value: "okay",
    canonical: "okay",
    label: "Okay",
    fill: "#F7CA24",
    bg: "#FEF6D4",
    darkBg: "rgba(247, 202, 36, 0.22)",
  },
  {
    value: "good",
    canonical: "good",
    label: "Good",
    fill: "#B8C832",
    bg: "#F2F5D4",
    darkBg: "rgba(184, 200, 50, 0.22)",
  },
  {
    value: "amazing",
    canonical: "great",
    label: "Amazing",
    fill: "#5DBB46",
    bg: "#E3F5DE",
    darkBg: "rgba(93, 187, 70, 0.22)",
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

  switch (id) {
    case "tough":
      return (
        <svg viewBox="0 0 40 40" className={className} aria-hidden="true">
          <circle cx="20" cy="20" r="17" fill="#EA5B35" stroke="#232721" strokeWidth="1.8" />
          <path
            d="M11.5 14.5l3.5 3.5m0-3.5l-3.5 3.5M25 14.5l3.5 3.5m0-3.5L25 18"
            fill="none"
            stroke="#232721"
            strokeWidth="1.8"
            strokeLinecap="round"
          />
          <circle
            cx="20"
            cy="26"
            r="2.6"
            fill="none"
            stroke="#232721"
            strokeWidth="1.8"
          />
        </svg>
      );
    case "low":
      return (
        <svg viewBox="0 0 40 40" className={className} aria-hidden="true">
          <circle cx="20" cy="20" r="17" fill="#F59B38" stroke="#232721" strokeWidth="1.8" />
          <circle cx="14" cy="16.5" r="1.7" fill="#232721" />
          <circle cx="26" cy="16.5" r="1.7" fill="#232721" />
          <path
            d="M14.5 26.5c1.8-2.4 9.2-2.4 11 0"
            fill="none"
            stroke="#232721"
            strokeWidth="1.8"
            strokeLinecap="round"
          />
        </svg>
      );
    case "okay":
      return (
        <svg viewBox="0 0 40 40" className={className} aria-hidden="true">
          <circle cx="20" cy="20" r="17" fill="#F7CA24" stroke="#232721" strokeWidth="1.8" />
          <circle cx="14" cy="16.5" r="1.7" fill="#232721" />
          <circle cx="26" cy="16.5" r="1.7" fill="#232721" />
          <line
            x1="14.5"
            y1="25"
            x2="25.5"
            y2="25"
            stroke="#232721"
            strokeWidth="1.8"
            strokeLinecap="round"
          />
        </svg>
      );
    case "good":
      return (
        <svg viewBox="0 0 40 40" className={className} aria-hidden="true">
          <circle cx="20" cy="20" r="17" fill="#B8C832" stroke="#232721" strokeWidth="1.8" />
          <circle cx="14" cy="16.5" r="1.7" fill="#232721" />
          <circle cx="26" cy="16.5" r="1.7" fill="#232721" />
          <path
            d="M14.5 24c1.8 2.4 9.2 2.4 11 0"
            fill="none"
            stroke="#232721"
            strokeWidth="1.8"
            strokeLinecap="round"
          />
        </svg>
      );
    case "great":
      return (
        <svg viewBox="0 0 40 40" className={className} aria-hidden="true">
          <circle cx="20" cy="20" r="17" fill="#5DBB46" stroke="#232721" strokeWidth="1.8" />
          <path
            d="M11.5 17c1.2-2.2 3.8-2.2 5 0M23.5 17c1.2-2.2 3.8-2.2 5 0"
            fill="none"
            stroke="#232721"
            strokeWidth="1.8"
            strokeLinecap="round"
          />
          <path
            d="M13 23.2c2.2 3.6 11.8 3.6 14 0"
            fill="none"
            stroke="#232721"
            strokeWidth="1.8"
            strokeLinecap="round"
          />
        </svg>
      );
  }
}

export const BOOK_SCORE_SPECTRUM: Record<
  number,
  {
    solid: string;
    tint: string;
    text: string;
    border: string;
    darkTint: string;
    darkText: string;
    darkBorder: string;
  }
> = {
  1: { solid: "#E07A5F", tint: "#FDECE8", text: "#B93829", border: "rgba(224,122,95,0.5)", darkTint: "#351F1D", darkText: "#FF8A7A", darkBorder: "#9E473D" },
  2: { solid: "#E07A5F", tint: "#FDECE8", text: "#B93829", border: "rgba(224,122,95,0.5)", darkTint: "#351F1D", darkText: "#FF8A7A", darkBorder: "#9E473D" },
  3: { solid: "#E8A252", tint: "#FEF2E2", text: "#B86314", border: "rgba(232,162,82,0.5)", darkTint: "#342619", darkText: "#FFB266", darkBorder: "#966530" },
  4: { solid: "#E8A252", tint: "#FEF2E2", text: "#B86314", border: "rgba(232,162,82,0.5)", darkTint: "#342619", darkText: "#FFB266", darkBorder: "#966530" },
  5: { solid: "#DFC052", tint: "#FCF6DD", text: "#947210", border: "rgba(223,192,82,0.55)", darkTint: "#302B19", darkText: "#F2D16B", darkBorder: "#8A7732" },
  6: { solid: "#DFC052", tint: "#FCF6DD", text: "#947210", border: "rgba(223,192,82,0.55)", darkTint: "#302B19", darkText: "#F2D16B", darkBorder: "#8A7732" },
  7: { solid: "#7DB88B", tint: "#E6F3E8", text: "#28633E", border: "rgba(125,184,139,0.55)", darkTint: "#1D3125", darkText: "#8CD49B", darkBorder: "#3F7350" },
  8: { solid: "#7DB88B", tint: "#E6F3E8", text: "#28633E", border: "rgba(125,184,139,0.55)", darkTint: "#1D3125", darkText: "#8CD49B", darkBorder: "#3F7350" },
  9: { solid: "#4A965E", tint: "#D6EED8", text: "#1D5231", border: "rgba(74,150,94,0.65)", darkTint: "#1B3A26", darkText: "#6EE28B", darkBorder: "#4EA366" },
  10: { solid: "#4A965E", tint: "#D6EED8", text: "#1D5231", border: "rgba(74,150,94,0.65)", darkTint: "#1B3A26", darkText: "#6EE28B", darkBorder: "#4EA366" },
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
