"use client";

import React, { useEffect, useMemo, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Play, Pause, X } from "lucide-react";
import { MOOD_STYLES, SelfieVaultItem } from "@/components/book/types";
import { formatDisplayDate } from "@/lib/date-utils";
import { SILKY_EASE } from "@/components/shell/PageTransition";

interface SelfieTimelapseModalProps {
  isOpen: boolean;
  selfies: SelfieVaultItem[];
  onClose: () => void;
}

export function SelfieTimelapseModal({
  isOpen,
  selfies,
  onClose,
}: SelfieTimelapseModalProps) {
  const chronological = useMemo(
    () => [...selfies].sort((a, b) => a.entry_date.localeCompare(b.entry_date)),
    [selfies]
  );

  const [index, setIndex] = useState(0);
  const [isPlaying, setIsPlaying] = useState(true);
  const [speed, setSpeed] = useState<1 | 2>(1);

  useEffect(() => {
    if (isOpen) {
      setIndex(0);
      setIsPlaying(true);
    }
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen || !isPlaying || chronological.length <= 1) return;
    const intervalMs = speed === 2 ? 300 : 600;
    const timer = setInterval(() => {
      setIndex((prev) => (prev + 1) % chronological.length);
    }, intervalMs);
    return () => clearInterval(timer);
  }, [isOpen, isPlaying, speed, chronological.length]);

  const current = chronological[index] ?? null;
  const moodInfo = current?.mood ? MOOD_STYLES[current.mood] : null;

  return (
    <AnimatePresence>
      {isOpen && current && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.22, ease: SILKY_EASE }}
          onClick={onClose}
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-md"
          role="dialog"
          aria-modal="true"
          aria-label="Daily Selfie Timelapse"
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.96 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.96 }}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-[14px] zine-border zine-shadow bg-card-surface p-5 text-ink flex flex-col gap-4"
          >
            <div className="flex items-center justify-between">
              <div>
                <span className="text-[11px] font-bold uppercase tracking-wider text-muted-ink">
                  Selfie Timelapse
                </span>
                <h2 className="font-headline text-[20px] leading-[26px] font-bold">
                  {formatDisplayDate(current.entry_date)}
                </h2>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close timelapse"
                className="w-8 h-8 rounded-full zine-border zine-shadow-sm bg-paper-bg flex items-center justify-center"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="relative aspect-[4/5] w-full rounded-[10px] zine-border overflow-hidden bg-paper-bg">
              <img
                src={current.selfie_url}
                alt={current.entry_date}
                className="w-full h-full object-cover"
              />
              <div className="absolute bottom-3 left-3 right-3 flex items-center justify-between gap-2">
                {moodInfo && (
                  <span className="rounded-full zine-border bg-sage text-on-sage px-2.5 py-0.5 text-[11px] font-bold">
                    {moodInfo.emoji} {moodInfo.label}
                  </span>
                )}
                {current.day_score !== null && current.day_score !== undefined && (
                  <span className="rounded-full zine-border bg-card-surface text-ink px-2.5 py-0.5 text-[11px] font-bold tabular-nums ml-auto">
                    {current.day_score}/10
                  </span>
                )}
              </div>
            </div>

            <div className="flex flex-col gap-2">
              <input
                type="range"
                min={0}
                max={Math.max(0, chronological.length - 1)}
                value={index}
                onChange={(e) => {
                  setIsPlaying(false);
                  setIndex(Number(e.target.value));
                }}
                aria-label="Scrub timelapse"
                className="w-full accent-[#2D533E]"
              />
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setIsPlaying((p) => !p)}
                    className="inline-flex items-center gap-1.5 rounded-full zine-border zine-shadow-sm bg-forest text-on-forest px-4 py-1.5 text-[12px] font-bold"
                  >
                    {isPlaying ? (
                      <>
                        <Pause className="w-3.5 h-3.5" />
                        Pause
                      </>
                    ) : (
                      <>
                        <Play className="w-3.5 h-3.5" />
                        Play
                      </>
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => setSpeed((s) => (s === 1 ? 2 : 1))}
                    className="rounded-full zine-border bg-paper-bg px-3 py-1.5 text-[12px] font-bold tabular-nums"
                  >
                    {speed}x
                  </button>
                </div>
                <span className="text-[12px] font-bold text-muted-ink tabular-nums">
                  {index + 1} / {chronological.length}
                </span>
              </div>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
