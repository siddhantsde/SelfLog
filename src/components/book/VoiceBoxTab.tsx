"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import {
  Play,
  Pause,
  SkipBack,
  SkipForward,
  Mic,
  Search,
  ArrowRight,
  ChevronDown,
  ChevronUp,
} from "lucide-react";
import { VoiceBoxItem } from "./types";
import { BOOK_MOOD_META, MoodFaceSvg, normalizeBookMood } from "./MoodFaceSvg";
import { formatDisplayDate } from "@/lib/date-utils";
import { formatDurationSec } from "@/lib/audio-recorder";
import { useAmbientAudio } from "@/components/providers/AmbientAudioProvider";
import { SILKY_EASE } from "@/components/shell/PageTransition";

export function VoiceBoxTab() {
  const { pauseAudio } = useAmbientAudio();
  const [voices, setVoices] = useState<VoiceBoxItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [activeIndex, setActiveIndex] = useState<number>(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [speed, setSpeed] = useState<1 | 1.5>(1);
  const [expandedIds, setExpandedIds] = useState<Set<string>>(new Set());

  const audioRef = useRef<HTMLAudioElement | null>(null);

  useEffect(() => {
    fetch("/api/book/voices")
      .then((res) =>
        res.ok ? (res.json() as Promise<{ voices?: VoiceBoxItem[] }>) : null
      )
      .then((data) => {
        if (data?.voices) setVoices(data.voices);
      })
      .finally(() => setIsLoading(false));
  }, []);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return voices;
    return voices.filter((v) =>
      [v.chapter_title || "", v.transcript_preview || "", v.entry_date]
        .join(" ")
        .toLowerCase()
        .includes(q)
    );
  }, [voices, search]);

  const currentTrack = filtered[activeIndex] ?? filtered[0] ?? null;

  useEffect(() => {
    if (audioRef.current) {
      audioRef.current.playbackRate = speed;
    }
  }, [speed, currentTrack?.id]);

  const playTrackAt = (index: number) => {
    if (index < 0 || index >= filtered.length) return;
    pauseAudio();
    setActiveIndex(index);
    setCurrentTime(0);
    setDuration(filtered[index].audio_duration_sec || 0);
    setTimeout(() => {
      audioRef.current?.play().then(
        () => setIsPlaying(true),
        () => setIsPlaying(false)
      );
    }, 30);
  };

  const togglePlayCurrent = () => {
    const el = audioRef.current;
    if (!el || !currentTrack) return;
    if (isPlaying) {
      el.pause();
      setIsPlaying(false);
    } else {
      pauseAudio();
      el.play().then(
        () => setIsPlaying(true),
        () => setIsPlaying(false)
      );
    }
  };

  const toggleExpand = (id: string) => {
    setExpandedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  if (isLoading) {
    return (
      <div className="flex flex-col gap-4">
        <div className="h-44 rounded-[16px] zine-border bg-card-surface animate-pulse" />
        <div className="h-28 rounded-[14px] zine-border bg-card-surface animate-pulse" />
      </div>
    );
  }

  if (voices.length === 0) {
    return (
      <div className="rounded-[16px] bg-card-surface zine-border zine-shadow p-8 sm:p-10 text-center flex flex-col items-center gap-3.5">
        <div className="w-14 h-14 rounded-full bg-rail-blush zine-border flex items-center justify-center">
          <Mic className="w-6 h-6 text-[#D94D7A]" />
        </div>
        <h2 className="font-headline text-[22px] font-bold text-ink">
          Your Voice Box is waiting
        </h2>
        <p className="text-[13.5px] text-muted-ink max-w-md">
          Talk about your day in Journal to save your first audio memory and
          listen back anytime.
        </p>
        <Link
          href="/journal?record=1"
          className="inline-flex items-center gap-2 rounded-full bg-forest text-on-forest zine-border zine-shadow-sm px-5 py-2.5 text-[13px] font-bold hover:opacity-95"
        >
          <Mic className="w-4 h-4" />
          <span>Talk About Today</span>
          <ArrowRight className="w-4 h-4" />
        </Link>
      </div>
    );
  }

  const activeMood = normalizeBookMood(currentTrack?.mood);
  const activeMoodMeta = activeMood ? BOOK_MOOD_META[activeMood] : null;
  const displayDur =
    duration > 0 ? duration : currentTrack?.audio_duration_sec || 0;

  return (
    <div className="flex flex-col gap-5">
      {currentTrack && (
        <audio
          ref={audioRef}
          src={currentTrack.audio_url}
          preload="metadata"
          onLoadedMetadata={(e) => {
            const d = e.currentTarget.duration;
            if (Number.isFinite(d) && d > 0) setDuration(Math.round(d));
          }}
          onTimeUpdate={(e) => setCurrentTime(e.currentTarget.currentTime)}
          onEnded={() => {
            if (activeIndex + 1 < filtered.length) {
              playTrackAt(activeIndex + 1);
            } else {
              setIsPlaying(false);
              setCurrentTime(0);
            }
          }}
        />
      )}

      {/* Hero Mini-Cassette Player */}
      {currentTrack && (
        <section className="rounded-[18px] bg-card-surface zine-border zine-shadow overflow-hidden">
          <div className="bg-rail-blush border-b-[1.5px] border-outline px-5 py-3 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              {/* Twin Animated Cassette Reels */}
              <div className="flex items-center gap-2 bg-card-surface zine-border rounded-full px-3 py-1">
                {[0, 1].map((reel) => (
                  <motion.div
                    key={reel}
                    animate={isPlaying ? { rotate: 360 } : { rotate: 0 }}
                    transition={
                      isPlaying
                        ? { repeat: Infinity, duration: 2.2, ease: "linear" }
                        : { duration: 0.2 }
                    }
                    className="w-5 h-5 rounded-full border-[1.5px] border-[#232721] bg-paper-bg flex items-center justify-center"
                  >
                    <span className="w-1.5 h-1.5 rounded-full bg-[#232721]" />
                  </motion.div>
                ))}
              </div>

              <span className="text-[11px] font-bold uppercase tracking-wider text-ink">
                Voice Box · Cassette Deck
              </span>
            </div>

            <button
              type="button"
              onClick={() => setSpeed((s) => (s === 1 ? 1.5 : 1))}
              className="rounded-full bg-card-surface zine-border px-2.5 py-0.5 text-[11px] font-bold text-ink hover:bg-rail-butter tabular-nums"
            >
              {speed}x
            </button>
          </div>

          <div className="p-5 flex flex-col gap-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-col gap-0.5 min-w-0">
                <span className="text-[11px] font-bold uppercase tracking-wider text-muted-ink">
                  {formatDisplayDate(currentTrack.entry_date)}
                </span>
                <h2 className="font-headline text-[20px] sm:text-[22px] font-bold text-ink truncate">
                  {currentTrack.chapter_title || "Untitled Voice Note"}
                </h2>
              </div>

              {activeMoodMeta && activeMood && (
                <span
                  style={{ backgroundColor: activeMoodMeta.bg }}
                  className="inline-flex items-center gap-1.5 rounded-full border border-[#232721]/35 px-3 py-1 text-[11.5px] font-bold text-[#232721]"
                >
                  <MoodFaceSvg mood={activeMood} className="w-4 h-4" />
                  {activeMoodMeta.label}
                </span>
              )}
            </div>

            {/* Scrubber & Controls */}
            <div className="flex items-center gap-3">
              <button
                type="button"
                disabled={activeIndex <= 0}
                onClick={() => playTrackAt(activeIndex - 1)}
                aria-label="Previous recording"
                className="w-8 h-8 rounded-full zine-border bg-paper-bg flex items-center justify-center disabled:opacity-40"
              >
                <SkipBack className="w-3.5 h-3.5" />
              </button>

              <motion.button
                whileTap={{ scale: 0.92 }}
                type="button"
                onClick={togglePlayCurrent}
                aria-label={isPlaying ? "Pause" : "Play"}
                className="w-11 h-11 rounded-full zine-border zine-shadow-sm bg-forest text-on-forest flex items-center justify-center shrink-0"
              >
                {isPlaying ? (
                  <Pause className="w-4 h-4 fill-current" />
                ) : (
                  <Play className="w-4 h-4 fill-current ml-0.5" />
                )}
              </motion.button>

              <button
                type="button"
                disabled={activeIndex >= filtered.length - 1}
                onClick={() => playTrackAt(activeIndex + 1)}
                aria-label="Next recording"
                className="w-8 h-8 rounded-full zine-border bg-paper-bg flex items-center justify-center disabled:opacity-40"
              >
                <SkipForward className="w-3.5 h-3.5" />
              </button>

              <div className="flex-1 relative h-2.5 rounded-full bg-paper-grid overflow-hidden">
                <div
                  className="h-full bg-forest rounded-full transition-all"
                  style={{
                    width: `${
                      displayDur > 0
                        ? Math.min(100, (currentTime / displayDur) * 100)
                        : 0
                    }%`,
                  }}
                />
                <input
                  type="range"
                  min={0}
                  max={Math.max(1, displayDur)}
                  step={0.1}
                  value={currentTime}
                  onChange={(e) => {
                    const next = Number(e.target.value);
                    setCurrentTime(next);
                    if (audioRef.current) audioRef.current.currentTime = next;
                  }}
                  aria-label="Seek voice track"
                  className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
                />
              </div>

              <span className="text-[12px] font-bold tabular-nums text-ink shrink-0">
                {formatDurationSec(currentTime)} /{" "}
                {formatDurationSec(displayDur)}
              </span>
            </div>
          </div>
        </section>
      )}

      {/* Search Bar */}
      <div className="relative">
        <Search className="w-4 h-4 text-muted-ink absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
        <input
          type="text"
          value={search}
          onChange={(e) => {
            setSearch(e.target.value);
            setActiveIndex(0);
          }}
          placeholder="Search what you talked about..."
          className="w-full rounded-full bg-card-surface zine-border pl-10 pr-4 py-2 text-[13px] text-ink placeholder:text-muted-ink/60 focus:outline-none"
        />
      </div>

      {/* Split-Rail Voice Memories List */}
      <div className="flex flex-col gap-3">
        {filtered.map((v, idx) => {
          const isActive = currentTrack?.id === v.id;
          const isExpanded = expandedIds.has(v.id);
          const mood = normalizeBookMood(v.mood);
          const moodMeta = mood ? BOOK_MOOD_META[mood] : null;
          const fullText = (v.cleaned_content || v.raw_content || "")
            .replace(/<[^>]+>/g, " ")
            .replace(/\s+/g, " ")
            .trim();

          return (
            <motion.article
              key={v.id}
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.18, ease: SILKY_EASE }}
              className={`rounded-[14px] bg-card-surface zine-border zine-shadow overflow-hidden grid grid-cols-[76px_1fr] ${
                isActive ? "ring-2 ring-[#F4CE65]" : ""
              }`}
            >
              {/* Left Blush Rail */}
              <div className="bg-rail-blush border-r-[1.5px] border-outline flex flex-col items-center justify-center gap-1.5 py-3 px-2">
                <button
                  type="button"
                  onClick={() =>
                    isActive ? togglePlayCurrent() : playTrackAt(idx)
                  }
                  aria-label={
                    isActive && isPlaying ? "Pause clip" : "Play clip"
                  }
                  className="w-9 h-9 rounded-full bg-card-surface zine-border flex items-center justify-center text-ink hover:bg-marigold transition-colors"
                >
                  {isActive && isPlaying ? (
                    <Pause className="w-4 h-4 fill-current" />
                  ) : (
                    <Play className="w-4 h-4 fill-current ml-0.5" />
                  )}
                </button>
                <span className="text-[11px] font-bold text-ink tabular-nums">
                  {formatDurationSec(v.audio_duration_sec)}
                </span>
              </div>

              {/* Right Cream Content */}
              <div className="p-3.5 sm:p-4 flex flex-col gap-2 min-w-0">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-muted-ink">
                    {formatDisplayDate(v.entry_date)}
                  </span>
                  {moodMeta && mood && (
                    <span
                      style={{ backgroundColor: moodMeta.bg }}
                      className="inline-flex items-center gap-1 rounded-full border border-[#232721]/30 px-2 py-0.5 text-[10.5px] font-bold text-[#232721]"
                    >
                      <MoodFaceSvg mood={mood} className="w-3.5 h-3.5" />
                      {moodMeta.label}
                    </span>
                  )}
                </div>

                <h3 className="font-headline text-[17px] font-bold text-ink truncate">
                  {v.chapter_title || "Voice Reflection"}
                </h3>

                {v.transcript_preview && (
                  <p className="text-[12.5px] text-muted-ink leading-relaxed">
                    {isExpanded ? fullText : v.transcript_preview}
                  </p>
                )}

                <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                  {fullText.length > v.transcript_preview.length ? (
                    <button
                      type="button"
                      onClick={() => toggleExpand(v.id)}
                      className="inline-flex items-center gap-1 text-[11px] font-bold text-ink hover:underline"
                    >
                      <span>{isExpanded ? "Show less" : "Read full note"}</span>
                      {isExpanded ? (
                        <ChevronUp className="w-3 h-3" />
                      ) : (
                        <ChevronDown className="w-3 h-3" />
                      )}
                    </button>
                  ) : (
                    <span />
                  )}

                  <Link
                    href={`/journal?date=${encodeURIComponent(v.entry_date)}`}
                    className="inline-flex items-center gap-1 text-[11.5px] font-bold text-[#2D533E] dark:text-[#A8C98E] hover:underline"
                  >
                    <span>Open Day</span>
                    <ArrowRight className="w-3 h-3" />
                  </Link>
                </div>
              </div>
            </motion.article>
          );
        })}
      </div>
    </div>
  );
}
