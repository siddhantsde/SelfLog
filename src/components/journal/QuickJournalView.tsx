"use client";

import React, { useEffect, useRef, useState } from "react";
import { SolarDuotone, SolarLinear } from "@/components/icons/SolarIcons";
import {
  MoodFaceSvg,
  QUICK_MOOD_OPTIONS,
  normalizeBookMood,
} from "@/components/book/MoodFaceSvg";
import {
  ENERGY_OPTIONS,
  EnergyBatteryIcon,
  normalizeEnergyLevel,
} from "@/components/journal/EnergyBatteryIcon";

const QUICK_EMOTIONS: Array<{ id: string; label: string }> = [
  { id: "loved", label: "Loved" },
  { id: "calm", label: "Calm" },
  { id: "excited", label: "Excited" },
  { id: "grateful", label: "Grateful" },
  { id: "confident", label: "Confident" },
  { id: "tired", label: "Tired" },
  { id: "anxious", label: "Anxious" },
  { id: "frustrated", label: "Frustrated" },
  { id: "lonely", label: "Lonely" },
  { id: "sad", label: "Sad" },
  { id: "overwhelmed", label: "Overwhelmed" },
  { id: "confused", label: "Confused" },
];

function getScoreTier(score: number): { color: string; label: string } {
  if (score <= 2) return { color: "#C94A3E", label: "Rough" };
  if (score <= 4) return { color: "#EE6352", label: "Low" };
  if (score <= 6) return { color: "#F7A859", label: "Steady" };
  if (score <= 8) return { color: "#7EB89E", label: "Great" };
  return { color: "#52A847", label: "Amazing" };
}

interface QuickJournalViewProps {
  displayDate: string;
  mood: string | null;
  emotions: string[];
  dayScore: number | null;
  energyLevel: string | null;
  sleepHours: number | null;
  selfieUrl: string | null;
  isUploadingSelfie: boolean;
  onChangeMood: (next: string | null) => void;
  onToggleEmotion: (emotionId: string) => void;
  onChangeDayScore: (next: number) => void;
  onChangeEnergy: (next: string | null) => void;
  onCommitSleep: (next: number) => void;
  onUploadSelfie: (file: File) => Promise<void>;
  onDeleteSelfie: () => Promise<void>;
}

export function QuickJournalView({
  displayDate,
  mood,
  emotions,
  dayScore,
  energyLevel,
  sleepHours,
  selfieUrl,
  isUploadingSelfie,
  onChangeMood,
  onToggleEmotion,
  onChangeDayScore,
  onChangeEnergy,
  onCommitSleep,
  onUploadSelfie,
  onDeleteSelfie,
}: QuickJournalViewProps) {
  const activeMood = normalizeBookMood(mood);
  const activeEnergy = normalizeEnergyLevel(energyLevel);

  // Day rating 1-10 pointer drag state
  const ratingTrackRef = useRef<HTMLDivElement | null>(null);
  const [draftScore, setDraftScore] = useState<number | null>(dayScore);
  const isDraggingScoreRef = useRef(false);

  useEffect(() => {
    setDraftScore(dayScore);
  }, [dayScore]);

  // Sleep slider draft state
  const [draftSleep, setDraftSleep] = useState<number>(sleepHours ?? 7);
  const sleepDebounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    setDraftSleep(sleepHours ?? 7);
  }, [sleepHours]);

  // Selfie input & lightbox
  const selfieInputRef = useRef<HTMLInputElement | null>(null);
  const [selfieLightboxOpen, setSelfieLightboxOpen] = useState(false);

  const scoreFromClientX = (clientX: number): number => {
    const el = ratingTrackRef.current;
    if (!el) return draftScore ?? 5;
    const rect = el.getBoundingClientRect();
    const ratio = Math.max(0, Math.min(0.9999, (clientX - rect.left) / rect.width));
    return Math.min(10, Math.max(1, Math.floor(ratio * 10) + 1));
  };

  const handleScorePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    isDraggingScoreRef.current = true;
    setDraftScore(scoreFromClientX(e.clientX));
  };

  const handleScorePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!isDraggingScoreRef.current) return;
    setDraftScore(scoreFromClientX(e.clientX));
  };

  const handleScorePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!isDraggingScoreRef.current) return;
    isDraggingScoreRef.current = false;
    const finalScore = scoreFromClientX(e.clientX);
    setDraftScore(finalScore);
    onChangeDayScore(finalScore);
  };

  const commitSleepDebounced = (val: number) => {
    if (sleepDebounceRef.current) clearTimeout(sleepDebounceRef.current);
    sleepDebounceRef.current = setTimeout(() => {
      onCommitSleep(val);
    }, 280);
  };

  const sleepPct = Math.min(100, Math.max(0, (draftSleep / 12) * 100));
  const sleepFillColor =
    draftSleep >= 7 ? "#4A90E2" : draftSleep >= 5 ? "#E5B822" : "#E0635A";

  const activeTier = draftScore ? getScoreTier(draftScore) : null;

  return (
    <div className="max-w-3xl mx-auto w-full flex flex-col gap-5 animate-[modeIn_180ms_ease-out]">
      {/* 1. MOOD (How are you feeling?) */}
      <section className="rounded-[16px] bg-card-surface zine-border zine-shadow p-4 sm:p-5 flex flex-col gap-3.5">
        <div className="flex items-center justify-between gap-2">
          <h2 className="font-headline text-[16px] sm:text-[17px] font-semibold text-ink">
            How are you feeling?
          </h2>
          {activeMood && (
            <span className="text-[12px] font-bold text-muted-ink">
              {
                QUICK_MOOD_OPTIONS.find((m) => m.canonical === activeMood)
                  ?.label
              }
            </span>
          )}
        </div>

        <div className="grid grid-cols-5 gap-2">
          {QUICK_MOOD_OPTIONS.map((opt) => {
            const selected = activeMood === opt.canonical;
            return (
              <button
                key={opt.value}
                type="button"
                aria-pressed={selected}
                onClick={() =>
                  onChangeMood(selected ? null : opt.canonical)
                }
                style={
                  selected
                    ? { backgroundColor: opt.bg }
                    : undefined
                }
                className={`group rounded-[14px] py-2.5 px-1 flex flex-col items-center justify-center gap-1.5 border-[1.5px] transition-all duration-150 ${
                  selected
                    ? "scale-[1.08] border-[#232721] dark:border-[#E2BE5C] dark:!bg-white/10 zine-shadow-sm opacity-100"
                    : "border-transparent bg-paper-bg/60 opacity-75 hover:opacity-100 hover:-translate-y-0.5"
                }`}
              >
                <MoodFaceSvg
                  mood={opt.canonical}
                  className="w-9 h-9 sm:w-10 sm:h-10"
                />
                <span
                  className={`text-[11px] sm:text-[12px] leading-none ${
                    selected
                      ? "font-bold text-[#232721] dark:text-ink"
                      : "font-semibold text-muted-ink"
                  }`}
                >
                  {opt.label}
                </span>
              </button>
            );
          })}
        </div>
      </section>

      {/* 2. EMOTIONS (What emotions stood out?) */}
      <section className="rounded-[16px] bg-card-surface zine-border zine-shadow p-4 sm:p-5 flex flex-col gap-3.5">
        <div className="flex items-center justify-between gap-2">
          <h2 className="font-headline text-[16px] sm:text-[17px] font-semibold text-ink">
            What emotions stood out?
          </h2>
          {emotions.length > 0 && (
            <span className="text-[11.5px] font-bold text-muted-ink tabular-nums">
              {emotions.length} selected
            </span>
          )}
        </div>

        <div className="flex flex-wrap gap-2">
          {QUICK_EMOTIONS.map((em) => {
            const selected = emotions.includes(em.id);
            return (
              <button
                key={em.id}
                type="button"
                aria-pressed={selected}
                onClick={() => onToggleEmotion(em.id)}
                className={`rounded-full px-3.5 py-1.5 text-[12.5px] font-bold border-[1.5px] transition-all duration-150 active:scale-95 ${
                  selected
                    ? "bg-[#A8C98E] dark:bg-[#3D7356] text-[#232721] dark:text-[#F1EFE9] border-[#232721] dark:border-[#7BA870] zine-shadow-sm"
                    : "bg-paper-bg text-muted-ink border-[#232721]/15 dark:border-[#333931] hover:text-ink hover:border-[#232721]/40"
                }`}
              >
                {em.label}
              </button>
            );
          })}
        </div>
      </section>

      {/* 3. OVERALL DAY RATING (1-10) */}
      <section className="rounded-[16px] bg-card-surface zine-border zine-shadow p-4 sm:p-5 flex flex-col gap-3.5">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <SolarDuotone.Star className="w-5 h-5 text-[#F4CE65]" />
            <h2 className="font-headline text-[16px] sm:text-[17px] font-semibold text-ink">
              Day Rating
            </h2>
          </div>

          {draftScore !== null && activeTier ? (
            <span
              style={{ color: activeTier.color }}
              className="text-[14px] font-extrabold tabular-nums"
            >
              {draftScore} / 10 · {activeTier.label}
            </span>
          ) : (
            <span className="text-[12px] font-medium text-muted-ink">
              Tap or slide 1–10
            </span>
          )}
        </div>

        <div
          ref={ratingTrackRef}
          onPointerDown={handleScorePointerDown}
          onPointerMove={handleScorePointerMove}
          onPointerUp={handleScorePointerUp}
          onPointerCancel={handleScorePointerUp}
          role="slider"
          aria-label="Day rating from 1 to 10"
          aria-valuemin={1}
          aria-valuemax={10}
          aria-valuenow={draftScore ?? undefined}
          className="grid grid-cols-10 gap-1 sm:gap-1.5 p-1.5 rounded-[14px] bg-[#EAE6DC]/75 dark:bg-[#161915] border-[1.5px] border-[#232721]/15 dark:border-[#333931] touch-none select-none cursor-pointer"
        >
          {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((num) => {
            const isFilled = draftScore !== null && num <= draftScore;
            const isCurrent = draftScore === num;
            return (
              <div
                key={num}
                style={
                  isFilled && activeTier
                    ? { backgroundColor: activeTier.color }
                    : undefined
                }
                className={`h-9 sm:h-10 rounded-[9px] flex items-center justify-center text-[13px] tabular-nums transition-all duration-100 ${
                  isCurrent
                    ? "scale-[1.06] font-extrabold text-white ring-2 ring-[#232721] dark:ring-white shadow-sm"
                    : isFilled
                    ? "font-bold text-white/95"
                    : "font-semibold text-muted-ink bg-card-surface/70"
                }`}
              >
                {num}
              </div>
            );
          })}
        </div>
      </section>

      {/* 4. ENERGY LEVELS (Vertical Segmented Battery SVGs) */}
      <section className="rounded-[16px] bg-card-surface zine-border zine-shadow p-4 sm:p-5 flex flex-col gap-3.5">
        <div className="flex items-center justify-between gap-2">
          <h2 className="font-headline text-[16px] sm:text-[17px] font-semibold text-ink">
            Energy Level
          </h2>
          {activeEnergy && (
            <span className="text-[12px] font-bold text-muted-ink">
              {ENERGY_OPTIONS.find((e) => e.value === activeEnergy)?.label}
            </span>
          )}
        </div>

        <div className="grid grid-cols-5 gap-2">
          {ENERGY_OPTIONS.map((opt) => {
            const selected = activeEnergy === opt.value;
            return (
              <button
                key={opt.value}
                type="button"
                aria-pressed={selected}
                onClick={() =>
                  onChangeEnergy(selected ? null : String(opt.value))
                }
                className={`rounded-[14px] py-2.5 px-1 flex flex-col items-center justify-center gap-1.5 border-[1.5px] transition-all duration-150 ${
                  selected
                    ? "scale-[1.06] bg-marigold/25 dark:bg-[#E2BE5C]/15 border-[#232721] dark:border-[#E2BE5C] zine-shadow-sm opacity-100"
                    : "border-transparent bg-paper-bg/60 opacity-75 hover:opacity-100 hover:-translate-y-0.5"
                }`}
              >
                <EnergyBatteryIcon
                  level={opt.value}
                  className="w-7 h-9 sm:w-8 sm:h-10"
                />
                <span
                  className={`text-[10.5px] sm:text-[11.5px] text-center leading-tight ${
                    selected
                      ? "font-bold text-ink"
                      : "font-semibold text-muted-ink"
                  }`}
                >
                  {opt.label}
                </span>
              </button>
            );
          })}
        </div>
      </section>

      {/* 5 & 6. SLEEP DURATION + DAILY SELFIE */}
      <div className="grid grid-cols-1 md:grid-cols-12 gap-5 items-start">
        {/* 5. SLEEP DURATION */}
        <section className="md:col-span-7 rounded-[16px] bg-card-surface zine-border zine-shadow p-4 sm:p-5 flex flex-col gap-3.5">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5 min-w-0">
              <SolarDuotone.Moon className="w-6 h-6 text-[#5B7CFA] shrink-0" />
              <h2 className="font-headline text-[16px] sm:text-[17px] font-semibold text-ink">
                Sleep Duration
              </h2>
            </div>
            <span className="font-headline text-[20px] font-bold text-ink tabular-nums whitespace-nowrap shrink-0">
              {draftSleep} hrs
            </span>
          </div>

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              aria-label="Decrease sleep"
              onClick={() => {
                const next = Math.max(0, draftSleep - 0.5);
                setDraftSleep(next);
                onCommitSleep(next);
              }}
              className="w-7 h-7 rounded-full zine-border bg-paper-bg flex items-center justify-center shrink-0 hover:bg-rail-sky"
            >
              <SolarLinear.Minus className="w-4 h-4" />
            </button>

            <div className="relative flex-1 flex items-center h-7">
              <div className="absolute inset-x-0 h-3 rounded-full zine-border bg-paper-bg overflow-hidden pointer-events-none">
                <div
                  style={{
                    width: `${sleepPct}%`,
                    backgroundColor: sleepFillColor,
                  }}
                  className="h-full transition-colors duration-150"
                />
              </div>
              <input
                type="range"
                min={0}
                max={12}
                step={0.5}
                value={Math.min(12, draftSleep)}
                onChange={(e) => {
                  const val = Number(e.target.value);
                  setDraftSleep(val);
                  commitSleepDebounced(val);
                }}
                onPointerUp={() => onCommitSleep(draftSleep)}
                onTouchEnd={() => onCommitSleep(draftSleep)}
                onBlur={() => onCommitSleep(draftSleep)}
                aria-label="Sleep hours"
                className="zine-slider relative z-10 w-full h-7"
              />
            </div>

            <button
              type="button"
              aria-label="Increase sleep"
              onClick={() => {
                const next = Math.min(12, draftSleep + 0.5);
                setDraftSleep(next);
                onCommitSleep(next);
              }}
              className="w-7 h-7 rounded-full zine-border bg-paper-bg flex items-center justify-center shrink-0 hover:bg-rail-sky"
            >
              <SolarLinear.Plus className="w-4 h-4" />
            </button>
          </div>

          <div className="flex justify-between w-full px-[38px] text-[11px] font-bold text-muted-ink tabular-nums">
            <span>0h</span>
            <span>4h</span>
            <span>8h</span>
            <span>12h</span>
          </div>
        </section>

        {/* 6. DAILY SELFIE */}
        <section className="md:col-span-5 rounded-[16px] bg-card-surface zine-border zine-shadow p-4 flex flex-col gap-2.5">
          <input
            ref={selfieInputRef}
            type="file"
            accept="image/*"
            capture="user"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              e.target.value = "";
              if (f) onUploadSelfie(f);
            }}
          />

          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5">
              <SolarDuotone.Camera className="w-5 h-5 text-[#E05A7A] shrink-0" />
              <h2 className="font-headline text-[15px] font-semibold text-ink">
                Daily Selfie
              </h2>
            </div>
            {selfieUrl && !isUploadingSelfie && (
              <button
                type="button"
                onClick={onDeleteSelfie}
                aria-label="Delete selfie"
                className="text-[11px] font-bold text-muted-ink hover:text-[#C94A3E] transition-colors"
              >
                Remove
              </button>
            )}
          </div>

          <div className="relative aspect-square max-w-[240px] mx-auto w-full rounded-[12px] border-[1.5px] border-[#232721]/20 dark:border-[#333931] bg-[#F5F2EA] dark:bg-[#161915] p-1.5 overflow-hidden">
            {isUploadingSelfie ? (
              <div className="w-full h-full flex flex-col items-center justify-center gap-2">
                <SolarLinear.Spinner className="w-6 h-6 animate-spin text-[#E05A7A]" />
                <span className="text-[11px] font-bold text-ink">
                  Saving selfie...
                </span>
              </div>
            ) : selfieUrl ? (
              <button
                type="button"
                onClick={() => setSelfieLightboxOpen(true)}
                className="relative w-full h-full rounded-[9px] overflow-hidden group block"
                aria-label="View daily selfie"
              >
                <img
                  src={selfieUrl}
                  alt={`Daily selfie for ${displayDate}`}
                  loading="lazy"
                  decoding="async"
                  className="w-full h-full object-cover block group-hover:scale-[1.02] transition-transform duration-200"
                />
                <span className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/65 via-black/20 to-transparent px-2.5 py-1.5 text-left">
                  <span className="font-handwriting text-[14px] font-semibold text-white">
                    {displayDate}
                  </span>
                </span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => selfieInputRef.current?.click()}
                className="w-full h-full rounded-[9px] zine-dashed bg-paper-bg flex flex-col items-center justify-center gap-2 p-3 text-center hover:bg-rail-blush/40 transition-colors cursor-pointer"
              >
                <SolarDuotone.Camera className="w-8 h-8 text-[#E05A7A]" />
                <span className="text-[12px] font-bold text-ink">
                  Tap to add today&apos;s selfie
                </span>
              </button>
            )}
          </div>
        </section>
      </div>

      {/* Selfie Lightbox */}
      {selfieLightboxOpen && selfieUrl && (
        <div
          onClick={() => setSelfieLightboxOpen(false)}
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-label="Selfie preview"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-[14px] zine-border zine-shadow bg-card-surface p-4 flex flex-col gap-3 text-ink"
          >
            <div className="flex items-center justify-between">
              <span className="text-[13px] font-bold">
                Daily Selfie · {displayDate}
              </span>
              <button
                type="button"
                onClick={() => setSelfieLightboxOpen(false)}
                aria-label="Close"
                className="w-8 h-8 rounded-full zine-border bg-paper-bg flex items-center justify-center"
              >
                <SolarLinear.Close className="w-4 h-4" />
              </button>
            </div>
            <div className="rounded-[10px] zine-border overflow-hidden bg-paper-bg max-h-[65vh] flex items-center justify-center">
              <img
                src={selfieUrl}
                alt={`Daily selfie for ${displayDate}`}
                className="max-h-[65vh] w-auto object-contain"
              />
            </div>
            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => {
                  setSelfieLightboxOpen(false);
                  selfieInputRef.current?.click();
                }}
                className="rounded-full zine-border bg-paper-bg px-4 py-2 text-[12px] font-bold hover:bg-rail-butter"
              >
                Change Photo
              </button>
              <button
                type="button"
                onClick={async () => {
                  setSelfieLightboxOpen(false);
                  await onDeleteSelfie();
                }}
                className="rounded-full zine-border bg-rail-blush text-ink px-4 py-2 text-[12px] font-bold"
              >
                Delete
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
