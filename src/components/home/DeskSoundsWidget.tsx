"use client";

import React from "react";
import { motion } from "framer-motion";
import { SolarLinear } from "@/components/icons/SolarIcons";
import {
  DESK_SOUNDS,
  DeskSoundId,
  useAmbientAudio,
} from "@/components/providers/AmbientAudioProvider";

const STATION_META: Record<
  DeskSoundId,
  { freq: string; label: string; pct: number }
> = {
  lofi: { freq: "88.5", label: "Lo-Fi", pct: 14 },
  rain: { freq: "94.2", label: "Rain", pct: 38 },
  fire: { freq: "99.8", label: "Fire", pct: 62 },
  night: { freq: "104.6", label: "Night", pct: 86 },
};

export function DeskSoundsWidget() {
  const {
    selectedSound,
    isPlaying,
    volume,
    isMuted,
    selectSound,
    togglePlay,
    setVolume,
    toggleMute,
    playSoftTap,
  } = useAmbientAudio();

  const activeStation = STATION_META[selectedSound] ?? STATION_META.lofi;

  return (
    <section
      aria-label="Desk FM pocket radio"
      className="w-full min-h-[214px] rounded-[16px] border-[1.5px] border-[#232721] dark:border-[#333931] bg-[#F7F3E8] dark:bg-[#1C1F1B] zine-shadow p-4 sm:p-5 flex flex-col justify-between gap-3"
    >
      {/* Top Strip: Perforated Speaker Grille + DESK FM + Status LED + Power Switch */}
      <div className="flex items-center justify-between gap-3">
        {/* Left: 3x6 Perforated Dot Speaker Grille */}
        <div
          aria-hidden="true"
          className={`grid grid-cols-6 gap-[3px] p-1.5 rounded-[8px] border border-[#232721]/20 dark:border-[#3A4138] bg-[#ECE6D8] dark:bg-[#141713] shrink-0 transition-opacity ${
            isPlaying ? "opacity-100" : "opacity-75"
          }`}
        >
          {Array.from({ length: 18 }).map((_, i) => (
            <span
              key={i}
              className={`w-1 h-1 rounded-full ${
                isPlaying
                  ? "bg-[#232721]/70 dark:bg-[#E2BE5C]/70"
                  : "bg-[#232721]/40 dark:bg-[#9B948C]/40"
              }`}
            />
          ))}
        </div>

        {/* Center: DESK FM + LED + Active Station Readout */}
        <div className="flex flex-col items-center min-w-0">
          <div className="flex items-center gap-1.5">
            <span
              aria-hidden="true"
              className={`w-2 h-2 rounded-full transition-all ${
                isPlaying
                  ? "bg-[#22C55E] shadow-[0_0_8px_rgba(34,197,94,0.85)]"
                  : "bg-muted-ink/35"
              }`}
            />
            <span className="text-[10px] font-bold uppercase tracking-[0.16em] text-muted-ink">
              DESK FM
            </span>
          </div>
          <span className="text-[13px] font-bold tabular-nums text-ink truncate">
            {activeStation.freq} · {activeStation.label}
          </span>
        </div>

        {/* Right: Tactile Power / Play-Pause Button */}
        <motion.button
          whileTap={{ scale: 0.92 }}
          type="button"
          onClick={() => {
            playSoftTap();
            togglePlay();
          }}
          aria-label={isPlaying ? "Pause radio" : "Play radio"}
          className={`w-9 h-9 rounded-full border-[1.5px] border-[#232721] dark:border-[#3A4138] flex items-center justify-center shrink-0 transition-colors ${
            isPlaying
              ? "bg-[#2D533E] dark:bg-[#3D7356] text-white"
              : "bg-card-surface text-ink hover:bg-marigold/40"
          }`}
        >
          {isPlaying ? (
            <SolarLinear.Pause className="w-4 h-4 fill-current" />
          ) : (
            <SolarLinear.Play className="w-4 h-4 fill-current ml-0.5" />
          )}
        </motion.button>
      </div>

      {/* Middle Strip: Backlit FM Frequency Tuning Dial */}
      <div className="relative h-11 rounded-[10px] border-[1.5px] border-[#232721] dark:border-[#3A4138] bg-[#F7EFD6] dark:bg-[#232018] px-3 flex flex-col justify-between py-1.5 overflow-hidden shadow-inner">
        {/* Frequency Labels */}
        <div className="relative z-10 flex items-center justify-between text-[9.5px] font-bold font-mono tabular-nums text-[#4E4637] dark:text-[#D5C9A8]">
          {DESK_SOUNDS.map((s) => {
            const meta = STATION_META[s.id];
            const active = selectedSound === s.id;
            return (
              <button
                key={s.id}
                type="button"
                onClick={() => {
                  playSoftTap();
                  selectSound(s.id);
                }}
                className={`px-1 rounded transition-colors ${
                  active
                    ? "text-[#232721] dark:text-[#F4CE65] font-extrabold"
                    : "opacity-65 hover:opacity-100"
                }`}
              >
                {meta.freq}
              </button>
            );
          })}
        </div>

        {/* Scale Tick Marks */}
        <div
          aria-hidden="true"
          className="relative z-10 flex items-end justify-between px-1.5 h-2.5"
        >
          {Array.from({ length: 21 }).map((_, idx) => (
            <span
              key={idx}
              className={`w-[1px] bg-[#232721]/40 dark:bg-[#D5C9A8]/35 ${
                idx % 5 === 0 ? "h-2.5" : "h-1.5"
              }`}
            />
          ))}
        </div>

        {/* Animated Tuning Needle */}
        <motion.div
          aria-hidden="true"
          animate={{ left: `${activeStation.pct}%` }}
          transition={{ type: "spring", stiffness: 320, damping: 26 }}
          className="pointer-events-none absolute top-0 bottom-0 -translate-x-1/2 z-20 flex flex-col items-center"
        >
          <span className="w-[2.5px] h-full bg-[#DC2626] dark:bg-[#F59E0B] shadow-[0_0_6px_rgba(220,38,38,0.55)]" />
        </motion.div>
      </div>

      {/* Bottom Strip: 4 Station Preset Keys + Slim Volume Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
        <div className="grid grid-cols-4 gap-1.5 flex-1">
          {DESK_SOUNDS.map((s) => {
            const meta = STATION_META[s.id];
            const active = selectedSound === s.id;
            return (
              <motion.button
                key={s.id}
                whileTap={{ scale: 0.94 }}
                type="button"
                onClick={() => {
                  playSoftTap();
                  selectSound(s.id);
                }}
                className={`rounded-[8px] border-[1.25px] border-[#232721] dark:border-[#3A4138] py-1.5 px-1 text-[11px] font-bold transition-all truncate ${
                  active
                    ? "bg-[#F4CE65] dark:bg-[#E2BE5C] text-[#232721] translate-y-[0.5px]"
                    : "bg-card-surface text-ink hover:bg-paper-bg"
                }`}
              >
                {meta.label}
              </motion.button>
            );
          })}
        </div>

        <div className="flex items-center gap-1.5 sm:w-[108px] shrink-0">
          <button
            type="button"
            onClick={toggleMute}
            aria-label={isMuted ? "Unmute radio" : "Mute radio"}
            className="text-muted-ink hover:text-ink transition-colors shrink-0"
          >
            {isMuted || volume === 0 ? (
              <SolarLinear.VolumeOff className="w-4 h-4" />
            ) : (
              <SolarLinear.VolumeOn className="w-4 h-4" />
            )}
          </button>
          <input
            type="range"
            min={0}
            max={1}
            step={0.02}
            value={isMuted ? 0 : volume}
            onChange={(e) => setVolume(Number(e.target.value))}
            aria-label="Radio volume"
            className="w-full accent-[#2D533E] dark:accent-[#E2BE5C] h-1.5 cursor-pointer"
          />
        </div>
      </div>
    </section>
  );
}
