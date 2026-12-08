"use client";

import React, { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { SolarLinear } from "@/components/icons/SolarIcons";
import { formatDurationSec } from "@/lib/audio-recorder";
import { useAmbientAudio } from "@/components/providers/AmbientAudioProvider";
import { SILKY_EASE } from "@/components/shell/PageTransition";

interface InlineAudioPlayerProps {
  audioUrl: string;
  durationSec: number | null;
  isClosed: boolean;
  onDelete: () => void;
}

export function InlineAudioPlayer({
  audioUrl,
  durationSec,
  isClosed,
  onDelete,
}: InlineAudioPlayerProps) {
  const { pauseAudio } = useAmbientAudio();
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [totalDuration, setTotalDuration] = useState(durationSec || 0);
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);

  useEffect(() => {
    setIsPlaying(false);
    setCurrentTime(0);
    setTotalDuration(durationSec || 0);
  }, [audioUrl, durationSec]);

  const togglePlay = async () => {
    const audio = audioRef.current;
    if (!audio) return;
    if (isPlaying) {
      audio.pause();
      setIsPlaying(false);
    } else {
      pauseAudio();
      try {
        await audio.play();
        setIsPlaying(true);
      } catch {
        setIsPlaying(false);
      }
    }
  };

  const handleSeek = (e: React.ChangeEvent<HTMLInputElement>) => {
    const audio = audioRef.current;
    const next = Number(e.target.value);
    setCurrentTime(next);
    if (audio && Number.isFinite(next)) {
      audio.currentTime = next;
    }
  };

  const displayDuration = totalDuration > 0 ? totalDuration : durationSec || 0;
  const progressPct =
    displayDuration > 0 ? Math.min(100, (currentTime / displayDuration) * 100) : 0;

  return (
    <div className="rounded-full border-[1.5px] border-[#232721] dark:border-[#3B4239] bg-[#F4EFE6] dark:bg-[#252823] px-3.5 py-2 flex items-center gap-3">
      <audio
        ref={audioRef}
        src={audioUrl}
        preload="metadata"
        onLoadedMetadata={(e) => {
          const d = e.currentTarget.duration;
          if (Number.isFinite(d) && d > 0) {
            setTotalDuration(Math.round(d));
          }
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

      <div className="flex-1 flex flex-col gap-1 min-w-0">
        <div className="relative w-full h-2 rounded-full bg-[#D8D1C5] dark:bg-[#3F453D]">
          <div
            className="h-full rounded-full bg-[#2D533E] dark:bg-[#E2BE5C] transition-[width] duration-75"
            style={{ width: `${progressPct}%` }}
          />
          <span
            aria-hidden="true"
            style={{ left: `calc(${progressPct}% - 7px)` }}
            className="pointer-events-none absolute top-1/2 -translate-y-1/2 w-[14px] h-[14px] rounded-full bg-[#FFFDF9] border-2 border-[#232721] dark:bg-[#E2BE5C] dark:border-[#121411] shadow-xs"
          />
          <input
            type="range"
            min={0}
            max={Math.max(1, displayDuration)}
            step={0.1}
            value={currentTime}
            onChange={handleSeek}
            aria-label="Seek voice note"
            className="absolute -inset-y-1.5 inset-x-0 w-full h-5 opacity-0 cursor-pointer"
          />
        </div>
      </div>

      <span className="text-[12px] font-bold tabular-nums text-[#232721] dark:text-[#F1EFE9] shrink-0">
        {formatDurationSec(currentTime)} / {formatDurationSec(displayDuration)}
      </span>

      {!isClosed && (
        <button
          type="button"
          onClick={() => setConfirmDeleteOpen(true)}
          aria-label="Delete voice note"
          title="Delete voice note"
          className="w-7 h-7 rounded-full flex items-center justify-center text-muted-ink hover:text-[#D94A4A] shrink-0 transition-colors"
        >
          <SolarLinear.Trash className="w-3.5 h-3.5" />
        </button>
      )}

      <AnimatePresence>
        {confirmDeleteOpen && (
          <motion.div
            key="delete-voice-backdrop"
            role="dialog"
            aria-modal="true"
            aria-labelledby="delete-voice-title"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.18, ease: SILKY_EASE }}
            className="fixed inset-0 z-50 bg-black/45 backdrop-blur-[2px] flex items-center justify-center p-4"
            onClick={() => setConfirmDeleteOpen(false)}
          >
            <motion.div
              key="delete-voice-dialog"
              initial={{ opacity: 0, scale: 0.94, y: 10 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 8 }}
              transition={{ duration: 0.2, ease: SILKY_EASE }}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-sm rounded-[16px] bg-card-surface zine-border zine-shadow p-5 flex flex-col gap-3.5"
            >
              <div className="flex flex-col gap-1">
                <h3
                  id="delete-voice-title"
                  className="font-headline text-[18px] font-bold text-ink"
                >
                  Delete voice recording?
                </h3>
                <p className="text-[13px] leading-snug text-muted-ink">
                  Are you sure you want to remove this voice note? This cannot
                  be undone.
                </p>
              </div>

              <div className="flex items-center justify-end gap-2.5 pt-1">
                <motion.button
                  whileTap={{ scale: 0.96 }}
                  type="button"
                  onClick={() => setConfirmDeleteOpen(false)}
                  className="rounded-full bg-paper-bg zine-border px-4 py-1.5 text-[12px] font-bold text-ink hover:bg-rail-butter/60 transition-colors"
                >
                  Keep Recording
                </motion.button>
                <motion.button
                  whileTap={{ scale: 0.96 }}
                  type="button"
                  onClick={() => {
                    setConfirmDeleteOpen(false);
                    onDelete();
                  }}
                  className="rounded-full bg-[#D94A4A] text-white border-[1.5px] border-[#232721] zine-shadow-sm px-4 py-1.5 text-[12px] font-bold hover:opacity-90 transition-opacity"
                >
                  Delete
                </motion.button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
