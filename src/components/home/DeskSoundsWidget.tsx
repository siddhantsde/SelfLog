"use client";

import React from "react";
import { motion } from "framer-motion";
import { Play, Pause, Volume2, VolumeX } from "lucide-react";
import {
  DESK_SOUNDS,
  useAmbientAudio,
} from "@/components/providers/AmbientAudioProvider";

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

  const cardWash =
    selectedSound === "lofi"
      ? "bg-rail-butter"
      : selectedSound === "rain"
      ? "bg-rail-sky"
      : selectedSound === "fire"
      ? "bg-rail-blush"
      : "bg-rail-mint";

  return (
    <section
      aria-label="Desk sounds player"
      className={`relative overflow-hidden w-full min-h-[214px] rounded-[14px] ${cardWash} zine-border zine-shadow p-5 flex flex-col justify-between gap-3 transition-colors duration-300`}
    >
      {/* Subtle Animated Mood Atmosphere (only gently active while playing) */}
      {isPlaying && (
        <div
          className="pointer-events-none absolute inset-0 overflow-hidden opacity-45"
          aria-hidden="true"
        >
          {selectedSound === "rain" && (
            <div className="grid grid-cols-6 gap-4 h-full px-4">
              {[0, 1, 2, 3, 4, 5].map((col) => (
                <motion.span
                  key={col}
                  animate={{ y: ["-10%", "120%"] }}
                  transition={{
                    duration: 1.5 + (col % 3) * 0.4,
                    repeat: Infinity,
                    ease: "linear",
                    delay: col * 0.2,
                  }}
                  className="w-[1.5px] h-5 bg-ink/25 rounded-full rotate-12"
                />
              ))}
            </div>
          )}
          {selectedSound === "fire" && (
            <div className="flex justify-around items-end h-full pb-2">
              {[0, 1, 2, 3, 4].map((dot) => (
                <motion.span
                  key={dot}
                  animate={{ y: [0, -85], opacity: [0.7, 0] }}
                  transition={{
                    duration: 2.2 + (dot % 3) * 0.5,
                    repeat: Infinity,
                    ease: "easeOut",
                    delay: dot * 0.35,
                  }}
                  className="w-1.5 h-1.5 rounded-full bg-[#E88D67]"
                />
              ))}
            </div>
          )}
          {selectedSound === "lofi" && (
            <motion.div
              animate={{ scale: [0.92, 1.08, 0.92], opacity: [0.25, 0.5, 0.25] }}
              transition={{ duration: 4.5, repeat: Infinity, ease: "easeInOut" }}
              className="absolute -right-8 -bottom-8 w-40 h-40 rounded-full border-2 border-ink/15"
            />
          )}
          {selectedSound === "night" && (
            <div className="flex justify-between px-8 pt-6">
              {[0, 1, 2, 3].map((star) => (
                <motion.span
                  key={star}
                  animate={{ opacity: [0.25, 0.9, 0.25] }}
                  transition={{
                    duration: 2.4 + star * 0.4,
                    repeat: Infinity,
                    ease: "easeInOut",
                  }}
                  className="text-[11px] text-ink/40"
                >
                  ✦
                </motion.span>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Top Row: Title + Spinning Mini Vinyl/Cassette Disc & Equalizer */}
      <div className="relative z-10 flex items-start justify-between gap-3">
        <div className="flex flex-col">
          <h2 className="font-headline text-[20px] leading-[24px] font-bold text-ink">
            Desk Sounds
          </h2>
          <span className="text-[11px] font-medium text-muted-ink">
            Keeps playing while you write
          </span>
        </div>

        <div className="flex items-center gap-2.5 shrink-0">
          {isPlaying && (
            <div className="flex items-end gap-0.5 h-4" aria-hidden="true">
              <span className="w-0.5 h-2 bg-forest rounded-full animate-pulse" />
              <span
                className="w-0.5 h-4 bg-forest rounded-full animate-pulse"
                style={{ animationDelay: "100ms" }}
              />
              <span
                className="w-0.5 h-2.5 bg-forest rounded-full animate-pulse"
                style={{ animationDelay: "220ms" }}
              />
              <span
                className="w-0.5 h-3.5 bg-forest rounded-full animate-pulse"
                style={{ animationDelay: "320ms" }}
              />
            </div>
          )}
          <div
            className={`w-8 h-8 rounded-full bg-card-surface zine-border flex items-center justify-center ${
              isPlaying ? "animate-spin" : ""
            }`}
            style={{ animationDuration: "3s" }}
            aria-hidden="true"
          >
            <span className="w-2.5 h-2.5 rounded-full bg-marigold zine-border" />
          </div>
        </div>
      </div>

      {/* Middle Row: 4 Tactile Sound Pills */}
      <div className="relative z-10 grid grid-cols-2 sm:grid-cols-4 gap-1.5">
        {DESK_SOUNDS.map((s) => {
          const active = selectedSound === s.id;
          return (
            <motion.button
              key={s.id}
              whileTap={{ scale: 0.96 }}
              type="button"
              onClick={() => {
                playSoftTap();
                selectSound(s.id);
              }}
              className={`rounded-full zine-border px-2.5 py-1.5 text-[11px] font-bold flex items-center justify-center gap-1 transition-colors ${
                active
                  ? "bg-marigold text-on-marigold zine-shadow-sm"
                  : "bg-card-surface text-ink hover:bg-paper-bg"
              }`}
            >
              <span>{s.emoji}</span>
              <span>{s.label}</span>
            </motion.button>
          );
        })}
      </div>

      {/* Bottom Row: Play/Pause + Volume Slider + Mute */}
      <div className="relative z-10 flex items-center gap-3 pt-1">
        <motion.button
          whileTap={{ scale: 0.93 }}
          type="button"
          onClick={togglePlay}
          aria-label={isPlaying ? "Pause desk sounds" : "Play desk sounds"}
          className="w-10 h-10 rounded-full bg-forest text-on-forest zine-border zine-shadow-sm flex items-center justify-center shrink-0"
        >
          {isPlaying ? (
            <Pause className="w-4 h-4 fill-current" />
          ) : (
            <Play className="w-4 h-4 fill-current ml-0.5" />
          )}
        </motion.button>

        <div className="flex-1 flex items-center gap-2 rounded-full bg-card-surface zine-border px-3 py-1.5">
          <button
            type="button"
            onClick={toggleMute}
            aria-label={isMuted ? "Unmute" : "Mute"}
            className="text-ink hover:opacity-75 shrink-0"
          >
            {isMuted || volume === 0 ? (
              <VolumeX className="w-3.5 h-3.5 text-muted-ink" />
            ) : (
              <Volume2 className="w-3.5 h-3.5" />
            )}
          </button>
          <input
            type="range"
            min={0}
            max={1}
            step={0.05}
            value={isMuted ? 0 : volume}
            onChange={(e) => setVolume(Number(e.target.value))}
            aria-label="Desk sounds volume"
            className="w-full h-1.5 accent-[#2D533E] cursor-pointer"
          />
        </div>
      </div>
    </section>
  );
}
