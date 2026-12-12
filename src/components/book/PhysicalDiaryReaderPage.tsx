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
import { formatDurationSec } from "@/lib/audio-recorder";
import { parseDateKeyUTC } from "@/lib/date-utils";
import { useAmbientAudio } from "@/components/providers/AmbientAudioProvider";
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
  const { pauseAudio } = useAmbientAudio();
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
      pauseAudio();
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
  const scoreSpec =
    entry?.day_score && BOOK_SCORE_SPECTRUM[entry.day_score]
      ? BOOK_SCORE_SPECTRUM[entry.day_score]
      : null;

  const fontStyle = entry?.diary_sections?.font_style ?? "handwriting";
  const fontClass = FONT_CLASS_MAP[fontStyle] ?? FONT_CLASS_MAP.handwriting;

  const diaryBody = (entry?.cleaned_content || entry?.raw_content || "").trim();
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
                {/* 1. Diary Page Header & Hand-Graded Stamp Corner */}
                <header className="flex flex-wrap items-start justify-between gap-3 pb-3 border-b border-[rgba(96,130,168,0.22)] dark:border-[rgba(235,226,208,0.14)]">
              <div className="flex flex-col gap-1.5 min-w-0 flex-1">
                <div className="flex items-center gap-2">
                  <span className="w-7 h-7 rounded-[8px] zine-border bg-rail-butter flex items-center justify-center shrink-0">
                    <SolarDuotone.Sun className="w-3.5 h-3.5 text-[#D99B16]" />
                  </span>
                  <span className="text-[11.5px] font-bold uppercase tracking-wider text-muted-ink">
                    {fullDate}
                  </span>
                </div>

                <h2 className="font-headline text-[22px] sm:text-[26px] leading-tight font-bold text-ink">
                  {entry.chapter_title || "A Page from Today"}
                </h2>

                <svg
                  width="170"
                  height="8"
                  viewBox="0 0 200 8"
                  fill="none"
                  aria-hidden="true"
                >
                  <path
                    d="M1 4.5C5.5 1 10 1 14.5 4.5C19 8 23.5 8 28 4.5C32.5 1 37 1 41.5 4.5C46 8 50.5 8 55 4.5C59.5 1 64 1 68.5 4.5C73 8 77.5 8 82 4.5C86.5 1 91 1 95.5 4.5C100 8 104.5 8 109 4.5C113.5 1 118 1 122.5 4.5C127 8 131.5 8 136 4.5C140.5 1 145 1 149.5 4.5C154 8 158.5 8 163 4.5C167.5 1 172 1 176.5 4.5C181 8 185.5 8 190 4.5C194 1.5 197 1.5 199 4"
                    stroke="#A8C98E"
                    strokeWidth="2.2"
                    strokeLinecap="round"
                  />
                </svg>
              </div>

              {/* Hand-Graded Stamp Corner */}
              <div className="flex items-center gap-3 shrink-0">
                {entry.day_score && scoreSpec && (
                  <div
                    className="-rotate-[4deg] relative w-13 h-13 flex items-center justify-center"
                    title={`Day Score: ${entry.day_score}/10`}
                  >
                    <svg
                      viewBox="0 0 60 60"
                      className="absolute inset-0 w-full h-full"
                      aria-hidden="true"
                    >
                      <path
                        d="M30 5C45 4 56 15 55 30C54 46 43 56 29 55C14 54 4 44 5 29C6 15 17 6 30 5Z"
                        fill={scoreSpec.tint}
                        fillOpacity="0.65"
                        stroke={scoreSpec.solid}
                        strokeWidth="2.4"
                        strokeLinecap="round"
                      />
                    </svg>
                    <span
                      style={{ color: scoreSpec.text }}
                      className="relative font-handwriting text-[16px] font-bold leading-none tabular-nums"
                    >
                      {entry.day_score}/10
                    </span>
                  </div>
                )}

                {moodMeta && canonMood && (
                  <div className="flex flex-col items-center gap-0.5">
                    <MoodFaceSvg mood={canonMood} className="w-8 h-8" />
                    <span className="font-handwriting text-[13px] font-semibold text-ink leading-none">
                      Felt {moodMeta.label}
                    </span>
                  </div>
                )}

                <div className="flex flex-col items-end gap-1">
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
                    className="inline-flex items-center gap-0.5 text-[11px] font-bold text-[#2D533E] dark:text-[#A8C98E] hover:underline"
                  >
                    <span>Edit</span>
                    <SolarLinear.ArrowRight className="w-3 h-3" />
                  </Link>
                </div>
              </div>
            </header>

            {/* 2. Handwritten Vitals, Emotions & Habits Strip (On the Paper) */}
            {(entry.sleep_hours !== null ||
              entry.screen_time_min !== null ||
              (entry.emotions && entry.emotions.length > 0) ||
              (entry.habits_completed && entry.habits_completed.length > 0)) && (
              <div className="pb-3 border-b border-dashed border-[rgba(96,130,168,0.28)] dark:border-[rgba(235,226,208,0.16)] flex flex-col gap-2">
                {(entry.sleep_hours !== null ||
                  entry.screen_time_min !== null) && (
                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1 font-handwriting text-[16px] text-ink">
                    {entry.sleep_hours !== null && (
                      <span className="inline-flex items-center gap-1.5">
                        <SolarDuotone.Moon className="w-3.5 h-3.5 text-[#4A6CF7]" />
                        <span>Slept {entry.sleep_hours} hrs</span>
                      </span>
                    )}
                    {entry.screen_time_min !== null && (
                      <span className="inline-flex items-center gap-1.5">
                        <SolarDuotone.Smartphone className="w-3.5 h-3.5 text-[#8E54D1]" />
                        <span>{formatScreenMin(entry.screen_time_min)} screen</span>
                      </span>
                    )}

                  </div>
                )}

                {entry.emotions && entry.emotions.length > 0 && (
                  <div className="flex flex-wrap items-center gap-1.5">
                    {entry.emotions.map((em) => {
                      const meta = EMOTION_LABELS[em];
                      return (
                        <span
                          key={em}
                          style={{ backgroundColor: meta?.tint ?? "#FAF0D2" }}
                          className="rounded-[5px] px-2 py-0.5 font-handwriting text-[15px] font-semibold text-[#232721]"
                        >
                          {meta?.label ?? em}
                        </span>
                      );
                    })}
                  </div>
                )}

                {entry.habits_completed && entry.habits_completed.length > 0 && (
                  <div className="flex flex-wrap items-center gap-x-3.5 gap-y-1 text-[12px] font-bold text-[#2D533E] dark:text-[#A8C98E]">
                    {entry.habits_completed.map((h, i) => (
                      <span
                        key={`${h.name}-${i}`}
                        className="inline-flex items-center gap-1"
                      >
                        <SolarLinear.Check className="w-3.5 h-3.5" strokeWidth={2.6} />
                        <span>{h.name}</span>
                      </span>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* 3. Scrapbook Polaroid Clippings & Slim Voice Tape Clip */}
            {(scrapbookPhotos.length > 0 || entry.audio_url) && (
              <div className="flex flex-col gap-3">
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

            {/* 4. Ruled-Line Written Diary & Offline Sections (Exact 32px Grid) */}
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
