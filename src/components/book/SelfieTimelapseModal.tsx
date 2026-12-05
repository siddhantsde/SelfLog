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
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75"
          role="dialog"
          aria-modal="true"
          aria-label="Daily Selfie Timelapse"
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.96 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.96 }}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md ink-border ink-shadow bg-[var(--sl-card)] p-5 text-[var(--sl-ink)] flex flex-col gap-4"
          >
            <div className="flex items-center justify-between">
              <div>
                <span className="font-mono text-[10px] font-semibold uppercase tracking-wider text-[var(--sl-muted)]">
                  SELFIE TIMELAPSE
                </span>
                <h2 className="font-serif text-[22px] leading-[28px]">
                  {formatDisplayDate(current.entry_date)}
                </h2>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close timelapse"
                className="w-8 h-8 ink-border bg-[var(--sl-sheet)] flex items-center justify-center"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="relative aspect-[4/5] w-full ink-border overflow-hidden bg-[var(--sl-sheet)]">
              <img
                src={current.selfie_url}
                alt={current.entry_date}
                className="w-full h-full object-cover"
              />
              <div className="absolute bottom-3 left-3 right-3 flex items-center justify-between gap-2">
                {moodInfo && (
                  <span
                    style={{ backgroundColor: moodInfo.bg, color: "#121212" }}
                    className="ink-border px-2.5 py-0.5 font-mono text-[10px] font-semibold uppercase"
                  >
                    {moodInfo.emoji} {moodInfo.label}
                  </span>
                )}
                {current.day_score !== null && current.day_score !== undefined && (
                  <span className="bg-[#121212] text-[#FFFFFF] px-2.5 py-0.5 font-mono text-[10px] font-semibold tabular-nums ml-auto">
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
                className="w-full accent-[#121212]"
              />
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setIsPlaying((p) => !p)}
                    className="inline-flex items-center gap-1.5 ink-border ink-shadow-sm bg-[var(--sl-cta)] text-[var(--sl-cta-text)] px-4 py-1.5 font-mono text-[11px] font-semibold uppercase ink-press"
                  >
                    {isPlaying ? (
                      <>
                        <Pause className="w-3.5 h-3.5" />
                        PAUSE
                      </>
                    ) : (
                      <>
                        <Play className="w-3.5 h-3.5" />
                        PLAY
                      </>
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => setSpeed((s) => (s === 1 ? 2 : 1))}
                    className="ink-border ink-shadow-sm bg-[var(--sl-sheet)] px-3 py-1.5 font-mono text-[11px] font-semibold tabular-nums"
                  >
                    {speed}x
                  </button>
                </div>
                <span className="font-mono text-[11px] font-semibold text-[var(--sl-muted)] tabular-nums">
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
