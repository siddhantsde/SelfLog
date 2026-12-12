"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import { SolarDuotone, SolarLinear } from "@/components/icons/SolarIcons";
import {
  formatDurationSec,
  pickSupportedAudioMimeType,
} from "@/lib/audio-recorder";

interface VoiceRecorderWidgetProps {
  maxSeconds?: number;
  disabled?: boolean;
  isProcessing?: boolean;
  label?: string;
  onAudioCaptured: (blob: Blob, durationSec: number, mimeType: string) => void;
  onError: (message: string) => void;
}

export function VoiceRecorderWidget({
  maxSeconds = 60,
  disabled = false,
  isProcessing = false,
  label = "60s Voice Dump",
  onAudioCaptured,
  onError,
}: VoiceRecorderWidgetProps) {
  const [isRecording, setIsRecording] = useState(false);
  const [elapsedSec, setElapsedSec] = useState(0);

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const elapsedRef = useRef(0);
  const cancelledRef = useRef(false);

  const cleanupStreams = useCallback(() => {
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    mediaRecorderRef.current = null;
  }, []);

  useEffect(() => {
    return () => {
      cancelledRef.current = true;
      if (
        mediaRecorderRef.current &&
        mediaRecorderRef.current.state !== "inactive"
      ) {
        mediaRecorderRef.current.stop();
      }
      cleanupStreams();
    };
  }, [cleanupStreams]);

  const stopRecording = useCallback((cancel = false) => {
    cancelledRef.current = cancel;
    if (
      mediaRecorderRef.current &&
      mediaRecorderRef.current.state !== "inactive"
    ) {
      mediaRecorderRef.current.stop();
    } else {
      cleanupStreams();
    }
    setIsRecording(false);
  }, [cleanupStreams]);

  const startRecording = async () => {
    if (disabled || isProcessing || isRecording) return;

    if (
      typeof navigator === "undefined" ||
      !navigator.mediaDevices?.getUserMedia ||
      typeof MediaRecorder === "undefined"
    ) {
      onError("Audio recording is not supported in this browser.");
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;

      const mimeType = pickSupportedAudioMimeType();
      const recorder = mimeType
        ? new MediaRecorder(stream, { mimeType, audioBitsPerSecond: 32000 })
        : new MediaRecorder(stream, { audioBitsPerSecond: 32000 });

      chunksRef.current = [];
      cancelledRef.current = false;
      elapsedRef.current = 0;
      setElapsedSec(0);

      recorder.ondataavailable = (e) => {
        if (e.data && e.data.size > 0) {
          chunksRef.current.push(e.data);
        }
      };

      recorder.onstop = () => {
        const finalDuration = Math.max(1, elapsedRef.current);
        const finalMime = recorder.mimeType || mimeType || "audio/webm";
        const chunks = chunksRef.current;
        cleanupStreams();

        if (cancelledRef.current || chunks.length === 0) {
          return;
        }
        const blob = new Blob(chunks, { type: finalMime });
        if (blob.size < 1000) {
          onError("No sound heard — please try speaking again");
          return;
        }
        onAudioCaptured(blob, finalDuration, finalMime);
      };

      mediaRecorderRef.current = recorder;
      recorder.start(250);
      setIsRecording(true);

      timerRef.current = setInterval(() => {
        elapsedRef.current += 1;
        setElapsedSec(elapsedRef.current);
        if (elapsedRef.current >= maxSeconds) {
          stopRecording(false);
        }
      }, 1000);
    } catch {
      cleanupStreams();
      onError(
        "Microphone access needed — check your browser address bar icon to allow mic."
      );
    }
  };

  if (isProcessing) {
    return (
      <div className="inline-flex items-center gap-2 rounded-full bg-forest text-on-forest zine-border zine-shadow-sm px-4 py-2 text-[12px] font-bold">
        <SolarLinear.Spinner className="w-3.5 h-3.5 animate-spin" />
        <span>Listening &amp; organizing your page...</span>
      </div>
    );
  }

  if (isRecording) {
    return (
      <div className="inline-flex flex-wrap items-center gap-2.5 rounded-full bg-rail-blush zine-border zine-shadow-sm px-3.5 py-1.5">
        <span className="flex items-center gap-2">
          <span className="w-2.5 h-2.5 rounded-full bg-[#B85038] animate-pulse" />
          <span className="flex items-center gap-0.5 h-4" aria-hidden="true">
            <span className="w-0.5 h-2 rounded-full bg-ink animate-pulse" />
            <span className="w-0.5 h-4 rounded-full bg-ink animate-pulse" />
            <span className="w-0.5 h-2.5 rounded-full bg-ink animate-pulse" />
            <span className="w-0.5 h-3.5 rounded-full bg-ink animate-pulse" />
          </span>
          <span className="text-[12px] font-bold tabular-nums text-ink">
            {formatDurationSec(elapsedSec)} / {formatDurationSec(maxSeconds)}
          </span>
        </span>

        <button
          type="button"
          onClick={() => stopRecording(false)}
          className="inline-flex items-center gap-1 rounded-full bg-forest text-on-forest zine-border px-3 py-1 text-[11px] font-bold hover:opacity-95"
        >
          <SolarLinear.Stop className="w-3 h-3 fill-current" />
          <span>Stop &amp; Save</span>
        </button>

        <button
          type="button"
          onClick={() => stopRecording(true)}
          aria-label="Cancel recording"
          title="Cancel recording"
          className="w-7 h-7 rounded-full zine-border bg-card-surface flex items-center justify-center hover:opacity-80"
        >
          <SolarLinear.Close className="w-3.5 h-3.5" />
        </button>
      </div>
    );
  }

  return (
    <button
      type="button"
      onClick={startRecording}
      disabled={disabled}
      className="inline-flex items-center gap-2 rounded-full bg-forest text-on-forest zine-border zine-shadow-sm px-4 py-2 text-[13px] font-bold tabular-nums active:translate-x-[1px] active:translate-y-[1px] active:shadow-none transition-transform disabled:opacity-50"
    >
      <SolarDuotone.Mic className="w-4 h-4" />
      <span>{label}</span>
    </button>
  );
}
