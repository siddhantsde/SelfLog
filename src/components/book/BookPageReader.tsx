"use client";

import React, { useEffect, useRef, useState } from "react";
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
import { formatDisplayDate } from "@/lib/date-utils";
import { formatDurationSec } from "@/lib/audio-recorder";
import { HabitIcon } from "@/lib/habit-icons";
import { useAmbientAudio } from "@/components/providers/AmbientAudioProvider";
import { SILKY_EASE } from "@/components/shell/PageTransition";

interface BookPageReaderProps {
  selectedDate: string;
  entry: BookEntryItem | null;
  onToggleFavorite: (dateKey: string) => void;
  onOpenPhoto: (url: string, caption: string) => void;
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

export function BookPageReader({
  selectedDate,
  entry,
  onToggleFavorite,
  onOpenPhoto,
}: BookPageReaderProps) {
  const { pauseAudio } = useAmbientAudio();
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);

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

  const displayDate = formatDisplayDate(selectedDate);
  const isFav = entry?.is_favorite === 1;

  if (!entry) {
    return (
      <div className="relative rounded-[16px] bg-card-surface zine-border zine-shadow p-6 sm:p-7 flex flex-col items-center text-center gap-4">
        {/* Washi Tape */}
        <div
          aria-hidden="true"
          className="absolute -top-2.5 left-1/2 -translate-x-1/2 w-24 h-5 rounded-[3px] bg-washi-bg border border-[#232721]/20 -rotate-1 pointer-events-none"
        />

        <span className="text-[11px] font-bold uppercase tracking-wider text-muted-ink pt-1">
          {displayDate}
        </span>

        <div className="w-12 h-12 rounded-full bg-rail-mint zine-border flex items-center justify-center">
          <SolarLinear.Pen className="w-5 h-5 text-[#2D533E] dark:text-[#A8C98E]" />
        </div>

        <div className="flex flex-col gap-1">
          <h3 className="font-headline text-[20px] font-bold text-ink">
            Nothing saved for this day yet
          </h3>
          <p className="text-[13px] text-muted-ink max-w-xs">
            Want to capture a thought, mood, or photo from {displayDate}?
          </p>
        </div>

        <Link
          href={`/journal?date=${encodeURIComponent(selectedDate)}`}
          className="inline-flex items-center gap-2 rounded-full bg-forest text-on-forest zine-border zine-shadow-sm px-5 py-2.5 text-[13px] font-bold hover:opacity-95"
        >
          <span>Write for This Day</span>
          <SolarLinear.ArrowRight className="w-4 h-4" />
        </Link>
      </div>
    );
  }

  const canonMood = normalizeBookMood(entry.mood);
  const moodMeta = canonMood ? BOOK_MOOD_META[canonMood] : null;
  const scoreSpec =
    entry.day_score && BOOK_SCORE_SPECTRUM[entry.day_score]
      ? BOOK_SCORE_SPECTRUM[entry.day_score]
      : null;

  const diaryBody = (entry.cleaned_content || entry.raw_content || "").trim();
  const gratefulItems = (entry.diary_sections?.grateful ?? []).filter(
    (g) => g && g.trim().length > 0
  );
  const winText = entry.diary_sections?.win?.trim() || "";
  const memoriesText = entry.diary_sections?.memories_today?.trim() || "";

  const allPhotos: Array<{ url: string; caption: string }> = [];
  if (entry.selfie_url) {
    allPhotos.push({ url: entry.selfie_url, caption: `Selfie · ${displayDate}` });
  }
  for (const p of entry.photos ?? []) {
    allPhotos.push({ url: p.url, caption: p.caption || displayDate });
  }

  return (
    <motion.article
      key={selectedDate}
      initial={{ opacity: 0.5, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.2, ease: SILKY_EASE }}
      className="relative rounded-[16px] bg-card-surface zine-border zine-shadow p-5 sm:p-6 flex flex-col gap-4"
    >
      {/* Translucent Yellow Washi Tape */}
      <div
        aria-hidden="true"
        className="absolute -top-2.5 left-1/2 -translate-x-1/2 w-24 h-5 rounded-[3px] bg-washi-bg border border-[#232721]/20 -rotate-1 pointer-events-none"
      />

      {/* Header Row: Date + Favorite Star */}
      <div className="flex items-start justify-between gap-2 pt-1">
        <div className="flex flex-col gap-1 min-w-0">
          <span className="text-[11px] font-bold uppercase tracking-wider text-muted-ink">
            {displayDate}
          </span>
          {entry.chapter_title && (
            <h2 className="font-headline text-[22px] sm:text-[24px] leading-tight font-bold text-ink">
              {entry.chapter_title}
            </h2>
          )}
        </div>

        <motion.button
          whileTap={{ scale: 0.85 }}
          animate={isFav ? { scale: [1, 1.2, 1] } : { scale: 1 }}
          transition={{ duration: 0.2, ease: SILKY_EASE }}
          type="button"
          onClick={() => onToggleFavorite(selectedDate)}
          aria-pressed={isFav}
          aria-label={isFav ? "Remove from favorites" : "Add to favorites"}
          className={`w-9 h-9 rounded-full zine-border flex items-center justify-center shrink-0 transition-colors ${
            isFav
              ? "bg-[#F4CE65] text-[#232721] zine-shadow-sm"
              : "bg-paper-bg text-muted-ink hover:text-ink"
          }`}
        >
          <SolarDuotone.Star className="w-4 h-4" />
        </motion.button>
      </div>

      {/* Vitals & Feelings Strip */}
      {(moodMeta ||
        scoreSpec ||
        entry.sleep_hours !== null ||
        entry.screen_time_min !== null ||
        (entry.emotions && entry.emotions.length > 0)) && (
        <div className="flex flex-wrap items-center gap-1.5">
          {moodMeta && canonMood && (
            <span
              style={{ backgroundColor: moodMeta.bg }}
              className="inline-flex items-center gap-1.5 rounded-full border border-[#232721]/35 px-2.5 py-1 text-[11.5px] font-bold text-[#232721]"
            >
              <MoodFaceSvg mood={canonMood} className="w-4 h-4" />
              <span>{moodMeta.label}</span>
            </span>
          )}

          {entry.day_score && scoreSpec && (
            <span
              style={{ backgroundColor: scoreSpec.tint, color: scoreSpec.text }}
              className="inline-flex items-center gap-1 rounded-full border border-[#232721]/35 px-2.5 py-1 text-[11.5px] font-bold tabular-nums"
            >
              {entry.day_score}/10
            </span>
          )}

          {entry.sleep_hours !== null && (
            <span className="inline-flex items-center gap-1 rounded-full bg-rail-sky border border-[#232721]/30 px-2.5 py-1 text-[11.5px] font-bold text-ink tabular-nums">
              <SolarDuotone.Moon className="w-3 h-3 text-[#4A6CF7]" />
              {entry.sleep_hours}h sleep
            </span>
          )}

          {entry.screen_time_min !== null && (
            <span className="inline-flex items-center gap-1 rounded-full bg-paper-bg border border-[#232721]/30 px-2.5 py-1 text-[11.5px] font-bold text-ink tabular-nums">
              <SolarDuotone.Smartphone className="w-3 h-3 text-[#8E54D1]" />
              {formatScreenMin(entry.screen_time_min)}
            </span>
          )}



          {entry.emotions?.map((em) => {
            const meta = EMOTION_LABELS[em];
            return (
              <span
                key={em}
                style={{ backgroundColor: meta?.tint ?? "#F7F6EE" }}
                className="inline-flex items-center rounded-full border border-[#232721]/25 px-2.5 py-0.5 text-[11px] font-bold text-[#232721]"
              >
                {meta?.label ?? em}
              </span>
            );
          })}
        </div>
      )}

      {/* Completed Habits Row */}
      {entry.habits_completed && entry.habits_completed.length > 0 && (
        <div className="flex flex-wrap items-center gap-1.5">
          {entry.habits_completed.map((h, i) => (
            <span
              key={`${h.name}-${i}`}
              className="inline-flex items-center gap-1.5 rounded-full bg-rail-mint border border-[#232721]/30 px-2.5 py-0.5 text-[11px] font-bold text-ink"
            >
              <SolarLinear.Check className="w-3 h-3 text-[#2D533E] dark:text-[#A8C98E]" />
              <HabitIcon value={h.emoji} className="w-3 h-3" />
              <span>{h.name}</span>
            </span>
          ))}
        </div>
      )}

      {/* Playable Inline Voice Player (Pauses Desk Sounds automatically) */}
      {entry.audio_url && (() => {
        const pct =
          duration > 0 ? Math.min(100, (currentTime / duration) * 100) : 0;
        return (
          <div className="rounded-full border-[1.5px] border-[#232721] dark:border-[#3B4239] bg-[#F4EFE6] dark:bg-[#252823] px-3.5 py-2 flex items-center gap-3">
            <audio
              ref={audioRef}
              src={entry.audio_url}
              preload="metadata"
              onLoadedMetadata={(e) => {
                const d = e.currentTarget.duration;
                if (Number.isFinite(d) && d > 0) setDuration(Math.round(d));
              }}
              onTimeUpdate={(e) => setCurrentTime(e.currentTarget.currentTime)}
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
                  if (audioRef.current) audioRef.current.currentTime = next;
                }}
                aria-label="Seek voice recording"
                className="absolute -inset-y-1.5 inset-x-0 w-full h-5 opacity-0 cursor-pointer"
              />
            </div>

            <span className="text-[12px] font-bold tabular-nums text-[#232721] dark:text-[#F1EFE9] shrink-0">
              {formatDurationSec(currentTime)} / {formatDurationSec(duration)}
            </span>
          </div>
        );
      })()}

      {/* Photos & Selfie Collage */}
      {allPhotos.length > 0 && (
        <div className="grid grid-cols-3 gap-2">
          {allPhotos.map((p, idx) => (
            <button
              key={`${p.url}-${idx}`}
              type="button"
              onClick={() => onOpenPhoto(p.url, p.caption)}
              className="aspect-square rounded-[10px] zine-border overflow-hidden bg-paper-bg group"
            >
              <img
                src={p.url}
                alt={p.caption}
                loading="lazy"
                decoding="async"
                className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-200"
              />
            </button>
          ))}
        </div>
      )}

      {/* Properly Formatted Rich-Text Diary Content */}
      {diaryBody && (
        <div className="pt-1 border-t border-paper-grid">
          {isHtmlLike(diaryBody) ? (
            <div
              className="diary-read-prose text-[13.5px] leading-[22px] text-ink"
              dangerouslySetInnerHTML={{ __html: sanitizeRenderHtml(diaryBody) }}
            />
          ) : (
            <p className="text-[13.5px] leading-[22px] text-ink whitespace-pre-wrap">
              {diaryBody}
            </p>
          )}
        </div>
      )}

      {/* Offline Diary Sections: Grateful For, Today's Win, Memories from Today */}
      {(gratefulItems.length > 0 || winText || memoriesText) && (
        <div className="flex flex-col gap-2.5 pt-2 border-t border-paper-grid">
          {gratefulItems.length > 0 && (
            <div className="rounded-[10px] bg-paper-bg/85 border border-paper-grid p-3 flex flex-col gap-1">
              <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-ink">
                <SolarDuotone.Heart className="w-3 h-3 text-[#D94D7A]" />
                I&apos;m Grateful For
              </span>
              <ol className="list-decimal pl-4 text-[12.5px] leading-[20px] text-ink space-y-0.5">
                {gratefulItems.map((g, i) => (
                  <li key={i}>{g}</li>
                ))}
              </ol>
            </div>
          )}

          {winText && (
            <div className="rounded-[10px] bg-rail-butter/45 border border-paper-grid p-3 flex flex-col gap-1">
              <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-ink">
                <SolarDuotone.Star className="w-3 h-3 text-[#D99B16]" />
                Today&apos;s Win
              </span>
              <p className="text-[12.5px] leading-[19px] text-ink">{winText}</p>
            </div>
          )}

          {memoriesText && (
            <div className="rounded-[10px] bg-rail-blush/45 border border-paper-grid p-3 flex flex-col gap-1">
              <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-ink">
                <SolarDuotone.Bookmark className="w-3 h-3 text-[#EA6B3D]" />
                Memories from Today
              </span>
              <p className="text-[12.5px] leading-[19px] text-ink">
                {memoriesText}
              </p>
            </div>
          )}
        </div>
      )}

      {/* Footer CTA */}
      <div className="pt-2 flex justify-end">
        <Link
          href={`/journal?date=${encodeURIComponent(selectedDate)}`}
          className="inline-flex items-center gap-1.5 rounded-full bg-forest text-on-forest zine-border zine-shadow-sm px-4 py-2 text-[12px] font-bold hover:opacity-95"
        >
          <span>Edit in Journal</span>
          <SolarLinear.ArrowRight className="w-3.5 h-3.5" />
        </Link>
      </div>
    </motion.article>
  );
}
