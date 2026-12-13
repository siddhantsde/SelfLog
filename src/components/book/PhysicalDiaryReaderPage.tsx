"use client";

import React, { useEffect, useId, useRef, useState } from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import { SolarDuotone, SolarLinear } from "@/components/icons/SolarIcons";
import { BookEntryItem } from "./types";
import {
  BOOK_MOOD_META,
  BOOK_SCORE_SPECTRUM,
  EMOTION_LABELS,
  MoodFaceSvg,
  normalizeBookMood,
} from "./MoodFaceSvg";
import {
  ENERGY_OPTIONS,
  EnergyBatteryIcon,
  normalizeEnergyLevel,
} from "@/components/journal/EnergyBatteryIcon";
import { formatDurationSec } from "@/lib/audio-recorder";
import { parseDateKeyUTC } from "@/lib/date-utils";
import { SILKY_EASE } from "@/components/shell/PageTransition";

interface PhysicalDiaryReaderPageProps {
  selectedDate: string;
  entry: BookEntryItem | null;
  onToggleFavorite: (dateKey: string) => void;
  onOpenPhoto: (url: string, caption: string) => void;
}

function formatFullDiaryDate(dateKey: string): string {
  const dt = parseDateKeyUTC(dateKey);
  return dt.toLocaleDateString("en-US", {
    weekday: "long",
    month: "long",
    day: "numeric",
    year: "numeric",
    timeZone: "UTC",
  });
}

function formatScreenMin(min: number): string {
  const h = Math.floor(min / 60);
  const m = min % 60;
  return h > 0 ? `${h}h ${m}m` : `${m}m`;
}

function sanitizeRenderHtml(raw: string): string {
  return raw
    .replace(/<script[\s\S]*?>[\s\S]*?<\/script>/gi, "")
    .replace(/<style[\s\S]*?>[\s\S]*?<\/style>/gi, "")
    .replace(/on\w+="[^"]*"/gi, "");
}

function isHtmlLike(str: string): boolean {
  return /<[a-z][\s\S]*>/i.test(str);
}

function buildAutoDiarySummary(entry: BookEntryItem): string | null {
  const sentences: string[] = [];
  const canonMood = normalizeBookMood(entry.mood);
  const moodLabel = canonMood ? BOOK_MOOD_META[canonMood]?.label : null;
  const energyLvl = normalizeEnergyLevel(entry.energy_level);
  const energyLabel = energyLvl
    ? ENERGY_OPTIONS.find((o) => o.value === energyLvl)?.label ?? null
    : null;

  const openerParts: string[] = [];
  if (moodLabel) openerParts.push(`felt ${moodLabel.toLowerCase()}`);
  if (entry.day_score !== null && entry.day_score !== undefined) {
    openerParts.push(`rated the day ${entry.day_score}/10`);
  }
  if (openerParts.length > 0) {
    sentences.push(`Today I ${openerParts.join(" and ")}.`);
  }

  const bodyParts: string[] = [];
  if (energyLabel) bodyParts.push(`energy felt ${energyLabel.toLowerCase()}`);
  if (entry.sleep_hours !== null && entry.sleep_hours !== undefined) {
    bodyParts.push(`slept ${entry.sleep_hours} hours`);
  }
  if (bodyParts.length > 0) {
    const first = bodyParts[0].charAt(0).toUpperCase() + bodyParts[0].slice(1);
    sentences.push(
      bodyParts.length > 1 ? `${first} and ${bodyParts[1]}.` : `${first}.`
    );
  }

  if (entry.emotions && entry.emotions.length > 0) {
    const labels = entry.emotions
      .slice(0, 4)
      .map((em) => (EMOTION_LABELS[em]?.label ?? em).toLowerCase());
    if (labels.length === 1) {
      sentences.push(`Key feeling was ${labels[0]}.`);
    } else if (labels.length === 2) {
      sentences.push(`Key feelings were ${labels[0]} and ${labels[1]}.`);
    } else {
      sentences.push(
        `Key feelings were ${labels.slice(0, -1).join(", ")}, and ${
          labels[labels.length - 1]
        }.`
      );
    }
  }

  const lw = entry.diary_sections?.location_weather;
  if (lw && (lw.location || lw.weather_condition || lw.weather_temp_c !== null)) {
    const weatherBits = [
      lw.weather_temp_c !== null && lw.weather_temp_c !== undefined
        ? `${Math.round(lw.weather_temp_c)}°C`
        : null,
      lw.weather_condition ?? null,
    ].filter(Boolean);
    const where = lw.location ? `in ${lw.location}` : "";
    const weatherStr =
      weatherBits.length > 0 ? `(${weatherBits.join(", ")})` : "";
    const combined = [where, weatherStr].filter(Boolean).join(" ");
    if (combined) {
      sentences.push(`Logged ${combined}.`);
    }
  }

  const mediaBits: string[] = [];
  if (entry.selfie_url) mediaBits.push("a daily selfie");
  if ((entry.photos?.length ?? 0) > 0) {
    mediaBits.push(
      entry.photos.length === 1 ? "1 photo" : `${entry.photos.length} photos`
    );
  }
  if (entry.has_audio) mediaBits.push("a voice note");
  if (mediaBits.length > 0) {
    sentences.push(`Captured ${mediaBits.join(", ")}.`);
  }

  return sentences.length > 0 ? sentences.join(" ") : null;
}

const FONT_CLASS_MAP = {
  handwriting: "font-handwriting text-[18px] tracking-[0.01em]",
  book: "font-headline text-[16.5px]",
  clean: "font-sans text-[15.5px]",
};

export function PhysicalDiaryReaderPage({
  selectedDate,
  entry,
  onToggleFavorite,
  onOpenPhoto,
}: PhysicalDiaryReaderPageProps) {
  const uid = useId().replace(/:/g, "");
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(entry?.audio_duration_sec ?? 0);

  useEffect(() => {
    setIsPlaying(false);
    setCurrentTime(0);
    setDuration(entry?.audio_duration_sec ?? 0);
  }, [selectedDate, entry?.audio_url, entry?.audio_duration_sec]);

  const togglePlay = async () => {
    const el = audioRef.current;
    if (!el) return;
    if (isPlaying) {
      el.pause();
      setIsPlaying(false);
    } else {
      try {
        await el.play();
        setIsPlaying(true);
      } catch {
        setIsPlaying(false);
      }
    }
  };

  const fullDate = formatFullDiaryDate(selectedDate);
  const isFav = entry?.is_favorite === 1;
  const canonMood = normalizeBookMood(entry?.mood);
  const moodMeta = canonMood ? BOOK_MOOD_META[canonMood] : null;
  const energyLevel = normalizeEnergyLevel(entry?.energy_level);
  const energyOption = energyLevel
    ? ENERGY_OPTIONS.find((o) => o.value === energyLevel) ?? null
    : null;
  const scoreSpec =
    entry?.day_score && BOOK_SCORE_SPECTRUM[entry.day_score]
      ? BOOK_SCORE_SPECTRUM[entry.day_score]
      : null;

  const fontStyle = entry?.diary_sections?.font_style ?? "handwriting";
  const fontClass = FONT_CLASS_MAP[fontStyle] ?? FONT_CLASS_MAP.handwriting;

  const diaryBody = (entry?.cleaned_content || entry?.raw_content || "").trim();
  const promptAnswers = entry?.diary_sections?.prompt_answers ?? {};
  const promptEntries = Object.entries(promptAnswers).filter(
    ([, ans]) => typeof ans === "string" && ans.trim().length > 0
  );
  const locationWeather = entry?.diary_sections?.location_weather;
  const locationWeatherText = (() => {
    if (!locationWeather) return null;
    const weatherPart = [
      locationWeather.weather_temp_c !== null &&
      locationWeather.weather_temp_c !== undefined
        ? `${Math.round(locationWeather.weather_temp_c)}°C`
        : null,
      locationWeather.weather_condition || null,
    ]
      .filter(Boolean)
      .join(", ");
    const parts = [locationWeather.location || null, weatherPart || null].filter(
      Boolean
    );
    return parts.length > 0 ? parts.join(" · ") : null;
  })();

  const hasDeepText = diaryBody.length > 0 || promptEntries.length > 0;
  const autoSummary =
    entry && !hasDeepText ? buildAutoDiarySummary(entry) : null;

  const gratefulItems = (entry?.diary_sections?.grateful ?? []).filter(
    (g) => g && g.trim().length > 0
  );
  const winText = entry?.diary_sections?.win?.trim() || "";
  const memoriesText = entry?.diary_sections?.memories_today?.trim() || "";

  const scrapbookPhotos: Array<{
    url: string;
    caption: string;
    tilt: string;
  }> = [];
  if (entry?.selfie_url) {
    scrapbookPhotos.push({
      url: entry.selfie_url,
      caption: `${selectedDate.slice(5)} · Selfie`,
      tilt: "-rotate-[1.5deg]",
    });
  }
  (entry?.photos ?? []).forEach((p, idx) => {
    scrapbookPhotos.push({
      url: p.url,
      caption: p.caption || `${selectedDate.slice(5)} · Photo`,
      tilt: idx % 2 === 0 ? "rotate-[1.5deg]" : "-rotate-[1deg]",
    });
  });

  return (
    <article
      id={`diary-page-${selectedDate}`}
      className="relative w-full"
    >
      {/* Hardcover Linen Rim + Stacked Pages Frame */}
      <div className="diary-cover-linen rounded-[18px] p-2 sm:p-2.5 zine-border zine-shadow relative">
        {/* Woven Terracotta Bookmark Ribbon Tail */}
        <div
          aria-hidden="true"
          className="absolute -top-1.5 right-6 z-30 pointer-events-none"
        >
          <svg width="20" height="30" viewBox="0 0 20 30" fill="none">
            <path
              d="M1 1H19V28L10 21.5L1 28V1Z"
              fill="#C85A44"
              stroke="#232721"
              strokeWidth="1.5"
              strokeLinejoin="round"
            />
            <path
              d="M4.5 2V23.5M15.5 2V23.5"
              stroke="rgba(255,255,255,0.22)"
              strokeWidth="1"
              strokeDasharray="2 2"
            />
          </svg>
        </div>

        {/* Inner Cream Stationery Page Sheet (Constant Size for Consistent Spiral) */}
        <div className="diary-page-sheet rounded-[12px] border-[1.5px] border-[#232721] dark:border-[#3A352E] relative overflow-visible min-h-[480px] sm:min-h-[540px] flex flex-col">
          {/* Cotton Paper Grain Texture Overlay */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 z-10 rounded-[11px] overflow-hidden"
          >
            <svg className="w-full h-full opacity-[0.22] dark:opacity-[0.08] mix-blend-multiply dark:mix-blend-soft-light">
              <filter id={`grain-${uid}`}>
                <feTurbulence
                  type="fractalNoise"
                  baseFrequency="0.85"
                  numOctaves="3"
                  stitchTiles="stitch"
                />
              </filter>
              <rect width="100%" height="100%" filter={`url(#grain-${uid})`} />
            </svg>
          </div>

          {/* Faint Rose Vertical Notebook Margin Rule */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute top-0 bottom-0 left-[26px] md:left-[44px] w-[1px] bg-[rgba(214,102,102,0.28)] dark:bg-[rgba(214,102,102,0.18)] z-10"
          />

          {/* 3D Metallic Twin-Wire Spiral Binding — Desktop Left Spine */}
          <div
            aria-hidden="true"
            className="hidden md:flex flex-col justify-between py-6 absolute -left-[18px] top-0 bottom-0 w-9 z-20 pointer-events-none"
          >
            {Array.from({ length: 11 }).map((_, idx) => (
              <svg
                key={idx}
                width="36"
                height="24"
                viewBox="0 0 36 24"
                fill="none"
                className="overflow-visible"
              >
                <defs>
                  <linearGradient
                    id={`wire-r-${uid}-${idx}`}
                    x1="0"
                    y1="0"
                    x2="0"
                    y2="24"
                    gradientUnits="userSpaceOnUse"
                  >
                    <stop offset="0%" stopColor="#6D7278" />
                    <stop offset="30%" stopColor="#F4F5F6" />
                    <stop offset="62%" stopColor="#A6ACB4" />
                    <stop offset="100%" stopColor="#464A4F" />
                  </linearGradient>
                </defs>
                <ellipse
                  cx="26"
                  cy="13.5"
                  rx="4.8"
                  ry="4.2"
                  fill="rgba(35, 39, 33, 0.18)"
                />
                <circle
                  cx="26"
                  cy="12"
                  r="4.2"
                  fill="#2A2621"
                  stroke="#181613"
                  strokeWidth="1"
                />
                <path
                  d="M2 8.5C2 5.8 18 5.2 26 9.5"
                  stroke={`url(#wire-r-${uid}-${idx})`}
                  strokeWidth="2.8"
                  strokeLinecap="round"
                />
                <path
                  d="M2 15.5C2 12.8 18 12.2 26 14.5"
                  stroke={`url(#wire-r-${uid}-${idx})`}
                  strokeWidth="2.8"
                  strokeLinecap="round"
                />
                <path
                  d="M5 7.4C10 6 17 6.2 23 8.4"
                  stroke="rgba(255,255,255,0.75)"
                  strokeWidth="0.9"
                  strokeLinecap="round"
                />
              </svg>
            ))}
          </div>

          {/* 3D Metallic Twin-Wire Spiral Binding — Mobile Top Edge */}
          <div
            aria-hidden="true"
            className="flex md:hidden justify-between px-5 absolute -top-[14px] left-0 right-0 h-7 z-20 pointer-events-none"
          >
            {Array.from({ length: 9 }).map((_, idx) => (
              <svg
                key={idx}
                width="20"
                height="28"
                viewBox="0 0 20 28"
                fill="none"
                className="overflow-visible"
              >
                <defs>
                  <linearGradient
                    id={`wire-m-${uid}-${idx}`}
                    x1="0"
                    y1="0"
                    x2="20"
                    y2="0"
                    gradientUnits="userSpaceOnUse"
                  >
                    <stop offset="0%" stopColor="#6D7278" />
                    <stop offset="35%" stopColor="#F4F5F6" />
                    <stop offset="68%" stopColor="#A6ACB4" />
                    <stop offset="100%" stopColor="#464A4F" />
                  </linearGradient>
                </defs>
                <circle
                  cx="10"
                  cy="21"
                  r="3.4"
                  fill="#2A2621"
                  stroke="#181613"
                  strokeWidth="0.9"
                />
                <path
                  d="M7 2C5 7 5 16 8.5 21"
                  stroke={`url(#wire-m-${uid}-${idx})`}
                  strokeWidth="2.4"
                  strokeLinecap="round"
                />
                <path
                  d="M13 2C11 7 11 16 11.5 21"
                  stroke={`url(#wire-m-${uid}-${idx})`}
                  strokeWidth="2.4"
                  strokeLinecap="round"
                />
              </svg>
            ))}
          </div>

          {/* Inner Page Content (Always Open — Constant Height) */}
          <div className="relative z-10 flex-1 pl-[34px] md:pl-[56px] pr-4 md:pr-7 pt-6 md:pt-5 pb-6 flex flex-col gap-4">
            {!entry ? (
              <>
                <header className="flex items-center justify-between gap-3 pb-3 border-b border-[rgba(96,130,168,0.22)] dark:border-[rgba(235,226,208,0.14)]">
                  <div className="flex items-center gap-2">
                    <span className="w-7 h-7 rounded-[8px] zine-border bg-rail-butter flex items-center justify-center shrink-0">
                      <SolarDuotone.Sun className="w-3.5 h-3.5 text-[#D99B16]" />
                    </span>
                    <span className="text-[11.5px] font-bold uppercase tracking-wider text-muted-ink">
                      {fullDate}
                    </span>
                  </div>
                </header>

                <div className="diary-ruled-surface flex-1 min-h-[320px] flex flex-col items-center justify-center text-center gap-3.5 px-4">
                  <div className="w-12 h-12 rounded-full bg-rail-mint zine-border flex items-center justify-center">
                    <SolarLinear.Pen className="w-5 h-5 text-[#2D533E] dark:text-[#A8C98E]" />
                  </div>
                  <div className="flex flex-col gap-1">
                    <h2 className="font-headline text-[21px] font-bold text-ink">
                      Blank Page for {fullDate}
                    </h2>
                    <p className="font-handwriting text-[17px] text-muted-ink max-w-sm">
                      Nothing was written on this day yet — open Journal to add
                      your thoughts, mood, or photos.
                    </p>
                  </div>
                  <Link
                    href={`/journal?date=${encodeURIComponent(selectedDate)}`}
                    className="inline-flex items-center gap-1.5 rounded-full bg-forest text-on-forest zine-border zine-shadow-sm px-5 py-2 text-[12.5px] font-bold hover:opacity-95"
                  >
                    <span>Write for This Day</span>
                    <SolarLinear.ArrowRight className="w-3.5 h-3.5" />
                  </Link>
                </div>
              </>
            ) : (
              <>
                {/* 1. Heading-Free Diary Header (Date + Favorite + Edit in Journal) */}
                <header className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-[rgba(96,130,168,0.22)] dark:border-[rgba(235,226,208,0.14)]">
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="w-7 h-7 rounded-[8px] zine-border bg-rail-butter flex items-center justify-center shrink-0">
                      <SolarDuotone.Sun className="w-3.5 h-3.5 text-[#D99B16]" />
                    </span>
                    <span className="text-[12px] sm:text-[13px] font-bold uppercase tracking-wider text-ink truncate">
                      {fullDate}
                    </span>
                  </div>

                  <div className="flex items-center gap-2.5 shrink-0">
                    <motion.button
                      whileTap={{ scale: 0.85 }}
                      type="button"
                      onClick={() => onToggleFavorite(entry.entry_date)}
                      aria-label={
                        isFav ? "Remove from favorites" : "Add to favorites"
                      }
                      className={`w-8 h-8 rounded-full zine-border flex items-center justify-center transition-colors ${
                        isFav
                          ? "bg-[#F4CE65] text-[#232721]"
                          : "bg-card-surface text-muted-ink hover:text-ink"
                      }`}
                    >
                      <SolarDuotone.Star className="w-4 h-4" />
                    </motion.button>

                    <Link
                      href={`/journal?date=${encodeURIComponent(entry.entry_date)}`}
                      className="inline-flex items-center gap-1 rounded-full zine-border bg-paper-bg px-3 py-1 text-[11.5px] font-bold text-[#2D533E] dark:text-[#A8C98E] hover:bg-rail-mint/40 transition-colors whitespace-nowrap"
                    >
                      <span>Edit in Journal</span>
                      <SolarLinear.ArrowRight className="w-3 h-3" />
                    </Link>
                  </div>
                </header>

                {/* 2. Structured Daily Vitals Snapshot (Always shows every field with N/A fallback) */}
                <div className="rounded-[12px] border border-[rgba(96,130,168,0.28)] dark:border-[rgba(235,226,208,0.16)] bg-[#FBF8F1]/80 dark:bg-[#191C18]/75 p-3 sm:p-3.5 flex flex-col gap-3">
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                    {/* Mood */}
                    <div className="rounded-[9px] border border-[#232721]/10 dark:border-[#333931] bg-card-surface/80 px-2.5 py-2 flex flex-col gap-1">
                      <span className="text-[10px] font-bold uppercase tracking-wider text-muted-ink">
                        Mood
                      </span>
                      {moodMeta && canonMood ? (
                        <div className="flex items-center gap-1.5 min-w-0">
                          <MoodFaceSvg mood={canonMood} className="w-5 h-5 shrink-0" />
                          <span className="text-[12.5px] font-semibold text-ink truncate">
                            {moodMeta.label}
                          </span>
                        </div>
                      ) : (
                        <span className="text-[12.5px] font-medium text-muted-ink">
                          N/A
                        </span>
                      )}
                    </div>

                    {/* Day Rating */}
                    <div className="rounded-[9px] border border-[#232721]/10 dark:border-[#333931] bg-card-surface/80 px-2.5 py-2 flex flex-col gap-1">
                      <span className="text-[10px] font-bold uppercase tracking-wider text-muted-ink">
                        Day Rating
                      </span>
                      {entry.day_score && scoreSpec ? (
                        <div className="flex items-center gap-1.5">
                          <SolarDuotone.Star className="w-4 h-4 text-[#EAB308] shrink-0" />
                          <span
                            style={{
                              "--s-fg": scoreSpec.text,
                              "--s-dark-fg": scoreSpec.darkText,
                            } as React.CSSProperties}
                            className="text-[13px] font-bold tabular-nums text-[var(--s-fg)] dark:text-[var(--s-dark-fg)]"
                          >
                            {entry.day_score} / 10
                          </span>
                        </div>
                      ) : (
                        <span className="text-[12.5px] font-medium text-muted-ink">
                          N/A
                        </span>
                      )}
                    </div>

                    {/* Energy Level */}
                    <div className="rounded-[9px] border border-[#232721]/10 dark:border-[#333931] bg-card-surface/80 px-2.5 py-2 flex flex-col gap-1">
                      <span className="text-[10px] font-bold uppercase tracking-wider text-muted-ink">
                        Energy Level
                      </span>
                      {energyLevel && energyOption ? (
                        <div className="flex items-center gap-1.5 min-w-0">
                          <EnergyBatteryIcon
                            level={energyLevel}
                            className="w-4 h-5 shrink-0"
                          />
                          <span className="text-[12.5px] font-semibold text-ink truncate">
                            {energyOption.label}
                          </span>
                        </div>
                      ) : (
                        <span className="text-[12.5px] font-medium text-muted-ink">
                          N/A
                        </span>
                      )}
                    </div>

                    {/* Sleep */}
                    <div className="rounded-[9px] border border-[#232721]/10 dark:border-[#333931] bg-card-surface/80 px-2.5 py-2 flex flex-col gap-1">
                      <span className="text-[10px] font-bold uppercase tracking-wider text-muted-ink">
                        Sleep
                      </span>
                      {entry.sleep_hours !== null && entry.sleep_hours !== undefined ? (
                        <div className="flex items-center gap-1.5">
                          <SolarDuotone.Moon className="w-4 h-4 text-[#4A6CF7] shrink-0" />
                          <span className="text-[12.5px] font-semibold tabular-nums text-ink">
                            {entry.sleep_hours} hrs
                          </span>
                        </div>
                      ) : (
                        <span className="text-[12.5px] font-medium text-muted-ink">
                          N/A
                        </span>
                      )}
                    </div>

                    {/* Location & Weather */}
                    <div className="col-span-2 rounded-[9px] border border-[#232721]/10 dark:border-[#333931] bg-card-surface/80 px-2.5 py-2 flex flex-col gap-1">
                      <span className="text-[10px] font-bold uppercase tracking-wider text-muted-ink">
                        Location &amp; Weather
                      </span>
                      {locationWeatherText ? (
                        <div className="flex items-center gap-1.5 min-w-0">
                          <SolarDuotone.Sun className="w-4 h-4 text-[#E68A2E] shrink-0" />
                          <span className="text-[12.5px] font-semibold text-ink truncate">
                            {locationWeatherText}
                          </span>
                        </div>
                      ) : (
                        <span className="text-[12.5px] font-medium text-muted-ink">
                          N/A
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Emotions Full-Width Row */}
                  <div className="pt-2 border-t border-dashed border-[#232721]/15 dark:border-[#333931] flex flex-wrap items-center gap-1.5">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-muted-ink mr-1">
                      Emotions:
                    </span>
                    {entry.emotions && entry.emotions.length > 0 ? (
                      entry.emotions.map((em) => {
                        const meta = EMOTION_LABELS[em];
                        return (
                          <span
                            key={em}
                            style={{ backgroundColor: meta?.tint ?? "#FAF0D2" }}
                            className="rounded-full border border-[#232721]/20 px-2.5 py-0.5 text-[11.5px] font-semibold text-[#232721]"
                          >
                            {meta?.label ?? em}
                          </span>
                        );
                      })
                    ) : (
                      <span className="text-[12px] font-medium text-muted-ink">
                        N/A
                      </span>
                    )}
                  </div>
                </div>

                {/* 3. Ruled-Line Written Diary / Answered Prompts / Auto-Summary */}
                {diaryBody && (
                  <div
                    className={`diary-ruled-surface diary-read-ruled text-ink ${fontClass}`}
                    {...(isHtmlLike(diaryBody)
                      ? {
                          dangerouslySetInnerHTML: {
                            __html: sanitizeRenderHtml(diaryBody),
                          },
                        }
                      : { children: diaryBody })}
                  />
                )}

                {promptEntries.length > 0 && (
                  <div className="pt-2 border-t border-[rgba(96,130,168,0.22)] dark:border-[rgba(235,226,208,0.14)] flex flex-col gap-3">
                    {promptEntries.map(([promptText, answerText]) => (
                      <div key={promptText} className="flex flex-col gap-1">
                        <span className="text-[11px] font-bold uppercase tracking-wider text-[#2D533E] dark:text-[#A8C98E]">
                          {promptText}
                        </span>
                        <p
                          className={`diary-ruled-surface min-h-[32px] leading-[32px] text-ink ${fontClass}`}
                        >
                          {answerText}
                        </p>
                      </div>
                    ))}
                  </div>
                )}

                {!hasDeepText && autoSummary && (
                  <div className="flex flex-col gap-2">
                    <span className="self-start inline-flex items-center gap-1 rounded-full bg-rail-butter/70 dark:bg-[#2A251A] border border-[#232721]/15 dark:border-[#3B4239] px-2.5 py-0.5 text-[10.5px] font-semibold text-muted-ink">
                      <SolarLinear.Pen className="w-3 h-3 text-[#2D533E] dark:text-[#A8C98E]" />
                      <span>Auto-summary from your check-in</span>
                    </span>
                    <p
                      className={`diary-ruled-surface diary-read-ruled text-ink ${fontClass}`}
                    >
                      {autoSummary}
                    </p>
                  </div>
                )}

                {/* 4. Media Strip Below Body (Voice Player, Selfie, Day Photos) */}
                {(scrapbookPhotos.length > 0 || entry.audio_url) && (
                  <div className="pt-2 border-t border-dashed border-[rgba(96,130,168,0.28)] dark:border-[rgba(235,226,208,0.16)] flex flex-col gap-3">
                    {entry.audio_url && (() => {
                      const pct =
                        duration > 0
                          ? Math.min(100, (currentTime / duration) * 100)
                          : 0;
                      return (
                        <div className="rounded-full border-[1.5px] border-[#232721] dark:border-[#3B4239] bg-[#F4EFE6] dark:bg-[#252823] px-3.5 py-2 flex items-center gap-3 max-w-md">
                          <audio
                            ref={audioRef}
                            src={entry.audio_url}
                            preload="metadata"
                            onLoadedMetadata={(e) => {
                              const d = e.currentTarget.duration;
                              if (Number.isFinite(d) && d > 0)
                                setDuration(Math.round(d));
                            }}
                            onTimeUpdate={(e) =>
                              setCurrentTime(e.currentTarget.currentTime)
                            }
                            onEnded={() => {
                              setIsPlaying(false);
                              setCurrentTime(0);
                            }}
                          />
                          <button
                            type="button"
                            onClick={togglePlay}
                            aria-label={isPlaying ? "Pause voice note" : "Play voice note"}
                            className="w-8 h-8 rounded-full bg-[#2D533E] dark:bg-[#3D7356] text-[#FFFDF9] dark:text-[#F7F8F5] flex items-center justify-center shrink-0 transition-transform hover:scale-[1.04]"
                          >
                            {isPlaying ? (
                              <SolarLinear.Pause className="w-3.5 h-3.5 fill-current" />
                            ) : (
                              <SolarLinear.Play className="w-3.5 h-3.5 fill-current ml-0.5" />
                            )}
                          </button>
                          <div className="flex-1 relative h-2 rounded-full bg-[#D8D1C5] dark:bg-[#3F453D]">
                            <div
                              className="h-full rounded-full bg-[#2D533E] dark:bg-[#E2BE5C] transition-[width] duration-75"
                              style={{ width: `${pct}%` }}
                            />
                            <span
                              aria-hidden="true"
                              style={{ left: `calc(${pct}% - 7px)` }}
                              className="pointer-events-none absolute top-1/2 -translate-y-1/2 w-[14px] h-[14px] rounded-full bg-[#FFFDF9] border-2 border-[#232721] dark:bg-[#E2BE5C] dark:border-[#121411] shadow-xs"
                            />
                            <input
                              type="range"
                              min={0}
                              max={Math.max(1, duration)}
                              step={0.1}
                              value={currentTime}
                              onChange={(e) => {
                                const next = Number(e.target.value);
                                setCurrentTime(next);
                                if (audioRef.current)
                                  audioRef.current.currentTime = next;
                              }}
                              aria-label="Seek voice note"
                              className="absolute -inset-y-1.5 inset-x-0 w-full h-5 opacity-0 cursor-pointer"
                            />
                          </div>
                          <span className="text-[12px] font-bold tabular-nums text-[#232721] dark:text-[#F1EFE9] shrink-0">
                            {formatDurationSec(currentTime)} /{" "}
                            {formatDurationSec(duration)}
                          </span>
                        </div>
                      );
                    })()}

                    {scrapbookPhotos.length > 0 && (
                      <div className="flex flex-wrap gap-3.5 pt-1">
                        {scrapbookPhotos.map((p, idx) => (
                          <button
                            key={`${p.url}-${idx}`}
                            type="button"
                            onClick={() => onOpenPhoto(p.url, p.caption)}
                            className={`relative w-28 sm:w-32 bg-white dark:bg-[#25221E] border-[1.25px] border-[#232721] p-1.5 pb-2.5 zine-shadow-sm flex flex-col gap-1 transition-transform hover:scale-[1.03] ${p.tilt}`}
                          >
                            {/* Washi Tape */}
                            <span
                              aria-hidden="true"
                              className="absolute -top-2 left-1/2 -translate-x-1/2 w-10 h-3 bg-washi-bg border border-[#232721]/20"
                            />
                            <div className="aspect-square w-full overflow-hidden bg-paper-bg">
                              <img
                                src={p.url}
                                alt={p.caption}
                                loading="lazy"
                                decoding="async"
                                className="w-full h-full object-cover"
                              />
                            </div>
                            <span className="font-handwriting text-[13px] font-semibold text-[#232721] dark:text-[#ECECE3] text-center truncate w-full">
                              {p.caption}
                            </span>
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                )}

            {gratefulItems.length > 0 && (
              <div className="pt-2 border-t border-[rgba(96,130,168,0.22)] dark:border-[rgba(235,226,208,0.14)] flex flex-col gap-1">
                <div className="flex items-center gap-1.5">
                  <SolarDuotone.Heart className="w-3.5 h-3.5 text-[#D94D7A]" />
                  <h3 className="text-[11px] font-bold uppercase tracking-wider text-ink">
                    I&apos;m Grateful For
                  </h3>
                </div>
                <div className="flex flex-col">
                  {gratefulItems.map((g, i) => (
                    <div
                      key={i}
                      className={`diary-ruled-surface min-h-[32px] leading-[32px] flex items-baseline gap-2 text-ink ${fontClass}`}
                    >
                      <span className="text-[12px] font-bold text-muted-ink tabular-nums shrink-0">
                        {i + 1}.
                      </span>
                      <span>{g}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {(winText || memoriesText) && (
              <div className="pt-2 border-t border-[rgba(96,130,168,0.22)] dark:border-[rgba(235,226,208,0.14)] grid grid-cols-1 md:grid-cols-2 gap-5">
                {winText && (
                  <div className="flex flex-col gap-1">
                    <div className="flex items-center gap-1.5">
                      <SolarDuotone.Star className="w-3.5 h-3.5 text-[#D99B16]" />
                      <h3 className="text-[11px] font-bold uppercase tracking-wider text-ink">
                        Today&apos;s Win
                      </h3>
                    </div>
                    <p
                      className={`diary-ruled-surface min-h-[32px] leading-[32px] text-ink ${fontClass}`}
                    >
                      {winText}
                    </p>
                  </div>
                )}

                {memoriesText && (
                  <div className="flex flex-col gap-1">
                    <div className="flex items-center gap-1.5">
                      <SolarDuotone.Bookmark className="w-3.5 h-3.5 text-[#EA6B3D]" />
                      <h3 className="text-[11px] font-bold uppercase tracking-wider text-ink">
                        Memories from Today
                      </h3>
                    </div>
                    <p
                      className={`diary-ruled-surface min-h-[32px] leading-[32px] text-ink ${fontClass}`}
                    >
                      {memoriesText}
                    </p>
                  </div>
                )}
              </div>
            )}
              </>
            )}
          </div>
        </div>
      </div>
    </article>
  );
}
