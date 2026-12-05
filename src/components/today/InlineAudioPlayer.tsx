"use client";

import React, { useEffect, useRef, useState } from "react";
import { Play, Pause, Trash2 } from "lucide-react";
import { formatDurationSec } from "@/lib/audio-recorder";
import { useAppContext } from "@/components/providers/AppProviders";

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
  const { resolvedTheme } = useAppContext();
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [totalDuration, setTotalDuration] = useState(durationSec || 0);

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
    <div className="rounded-full border-[1.25px] border-[var(--sl-border)] bg-[var(--sl-sheet)] px-3.5 py-2 flex items-center gap-3">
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
        className={`w-8 h-8 rounded-full flex items-center justify-center shrink-0 transition-opacity hover:opacity-90 ${
          resolvedTheme === "night"
            ? "bg-[#E89976] text-[#141312]"
            : "bg-[#1F1D1B] text-[#FFFFFF]"
        }`}
      >
        {isPlaying ? (
          <Pause className="w-3.5 h-3.5 fill-current" />
        ) : (
          <Play className="w-3.5 h-3.5 fill-current ml-0.5" />
        )}
      </button>

      <div className="flex-1 flex flex-col gap-1 min-w-0">
        <div className="relative w-full h-2 rounded-full bg-[var(--sl-border-subtle)]/50 overflow-hidden">
          <div
            className={`h-full rounded-full transition-all ${
              resolvedTheme === "night" ? "bg-[#E89976]" : "bg-[#E88D67]"
            }`}
            style={{ width: `${progressPct}%` }}
          />
          <input
            type="range"
            min={0}
            max={Math.max(1, displayDuration)}
            step={0.1}
            value={currentTime}
            onChange={handleSeek}
            aria-label="Seek voice note"
            className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
          />
        </div>
      </div>

      <span className="text-[12px] font-semibold tabular-nums text-[var(--sl-muted)] shrink-0">
        {isPlaying
          ? formatDurationSec(currentTime)
          : formatDurationSec(displayDuration)}
      </span>

      {!isClosed && (
        <button
          type="button"
          onClick={onDelete}
          aria-label="Delete voice note"
          title="Delete voice note"
          className="w-7 h-7 rounded-full flex items-center justify-center text-[var(--sl-muted)] hover:text-[var(--sl-ink)] shrink-0"
        >
          <Trash2 className="w-3.5 h-3.5" />
        </button>
      )}
    </div>
  );
}
