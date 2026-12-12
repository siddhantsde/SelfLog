"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import { motion } from "framer-motion";
import { SolarDuotone, SolarLinear } from "@/components/icons/SolarIcons";
import { InlineAudioPlayer } from "@/components/today/InlineAudioPlayer";
import {
  formatDurationSec,
  pickSupportedAudioMimeType,
} from "@/lib/audio-recorder";

interface VoiceDayHeroCardProps {
  audioUrl: string | null;
  audioDurationSec: number | null;
  isUploadingAudio: boolean;
  recordPromptActive: boolean;
  onVoiceCaptured: (
    blob: Blob,
    durationSec: number,
    mimeType: string
  ) => Promise<void>;
  onVoiceError: (msg: string) => void;
  onDeleteAudio: () => Promise<void>;
}

export function VoiceDayHeroCard({
  audioUrl,
  audioDurationSec,
  isUploadingAudio,
  recordPromptActive,
  onVoiceCaptured,
  onVoiceError,
  onDeleteAudio,
}: VoiceDayHeroCardProps) {
  const [recState, setRecState] = useState<"idle" | "recording">("idle");
  const [elapsedSec, setElapsedSec] = useState(0);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const startTimeRef = useRef<number>(0);

  const stopTracks = useCallback(() => {
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
  }, []);

  useEffect(() => {
    return () => stopTracks();
  }, [stopTracks]);

  const startRecording = async () => {
    if (isUploadingAudio || recState === "recording") return;
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;
      const mimeType = pickSupportedAudioMimeType();
      const recorder = mimeType
        ? new MediaRecorder(stream, { mimeType, audioBitsPerSecond: 32000 })
        : new MediaRecorder(stream, { audioBitsPerSecond: 32000 });
      mediaRecorderRef.current = recorder;
      chunksRef.current = [];
      startTimeRef.current = Date.now();
      setElapsedSec(0);

      recorder.ondataavailable = (ev) => {
        if (ev.data && ev.data.size > 0) chunksRef.current.push(ev.data);
      };

      recorder.onstop = async () => {
        const finalType = recorder.mimeType || mimeType || "audio/webm";
        const blob = new Blob(chunksRef.current, { type: finalType });
        const dur = Math.max(
          1,
          Math.round((Date.now() - startTimeRef.current) / 1000)
        );
        stopTracks();
        setRecState("idle");
        if (blob.size < 1000) {
          onVoiceError("No sound heard — please try speaking again");
          return;
        }
        await onVoiceCaptured(blob, dur, finalType);
      };

      recorder.start(250);
      setRecState("recording");

      timerRef.current = setInterval(() => {
        const sec = Math.floor((Date.now() - startTimeRef.current) / 1000);
        setElapsedSec(sec);
        if (sec >= 60 && mediaRecorderRef.current?.state === "recording") {
          mediaRecorderRef.current.stop();
        }
      }, 250);
    } catch {
      stopTracks();
      setRecState("idle");
      onVoiceError(
        "Microphone permission is blocked. Please allow mic access in your browser."
      );
    }
  };

  const stopRecording = () => {
    if (mediaRecorderRef.current?.state === "recording") {
      mediaRecorderRef.current.stop();
    }
  };

  return (
    <section
      aria-label="Talk about your day"
      className={`w-full rounded-[16px] bg-rail-blush zine-border zine-shadow p-4 sm:p-5 flex flex-col gap-3.5 transition-shadow ${
        recordPromptActive ? "ring-3 ring-[#F4CE65]" : ""
      }`}
    >
      <div className="flex items-center gap-4">
        {/* Highlighted, Live-Pulsing Circular Mic Button */}
        <div className="relative shrink-0">
          {/* Continuous live pulse halo */}
          {!isUploadingAudio && (
            <motion.span
              aria-hidden="true"
              animate={
                recState === "recording"
                  ? { scale: [1, 1.42, 1], opacity: [0.7, 0.1, 0.7] }
                  : { scale: [1, 1.24, 1], opacity: [0.65, 0.15, 0.65] }
              }
              transition={{
                duration: recState === "recording" ? 1.1 : 2.1,
                repeat: Infinity,
                ease: "easeInOut",
              }}
              className={`absolute -inset-1 rounded-full ${
                recState === "recording" ? "bg-[#D94A4A]" : "bg-[#F4CE65]"
              }`}
            />
          )}

          <motion.button
            type="button"
            whileHover={{ scale: 1.05 }}
            whileTap={{ scale: 0.94 }}
            disabled={isUploadingAudio}
            onClick={recState === "recording" ? stopRecording : startRecording}
            aria-label={
              recState === "recording"
                ? "Stop recording"
                : "Talk about your day"
            }
            className={`relative w-14 h-14 rounded-full zine-border zine-shadow-sm flex items-center justify-center transition-colors disabled:opacity-60 ${
              recState === "recording"
                ? "bg-[#D94A4A] text-white"
                : "bg-[#2D533E] text-white ring-2 ring-[#F4CE65]"
            }`}
          >
            {isUploadingAudio ? (
              <SolarLinear.Spinner className="w-6 h-6 animate-spin" />
            ) : recState === "recording" ? (
              <SolarLinear.Stop className="w-5 h-5 fill-current" />
            ) : (
              <SolarDuotone.Mic className="w-6 h-6" />
            )}
          </motion.button>
        </div>

        {/* Clear Self-Explanatory Copy */}
        <div className="flex flex-col gap-1 min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-marigold text-on-marigold border border-[#232721] px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider">
              <span
                className={`w-1.5 h-1.5 rounded-full ${
                  recState === "recording"
                    ? "bg-[#D94A4A] animate-ping"
                    : "bg-[#2D533E] animate-pulse"
                }`}
              />
              {recState === "recording"
                ? `Recording · ${formatDurationSec(elapsedSec)} / 1:00`
                : "Voice Auto-Fill · 60s"}
            </span>
          </div>

          <h2 className="font-headline text-[17px] sm:text-[18px] font-bold text-ink leading-tight">
            {isUploadingAudio
              ? "Listening & filling your journal..."
              : recState === "recording"
              ? "Listening — tap the red button when done"
              : "Talk About Your Day"}
          </h2>

          <p className="text-[12px] sm:text-[12.5px] leading-snug text-muted-ink flex items-start gap-1">
            <SolarDuotone.Sparkles className="w-3.5 h-3.5 text-[#D99B16] shrink-0 mt-0.5" />
            <span>
              Speak naturally — automatically fills your mood, sleep, day
              rating, diary, grateful list, wins &amp; memories.
            </span>
          </p>
        </div>
      </div>

      {audioUrl && (
        <InlineAudioPlayer
          audioUrl={audioUrl}
          durationSec={audioDurationSec}
          isClosed={false}
          onDelete={onDeleteAudio}
        />
      )}
    </section>
  );
}
