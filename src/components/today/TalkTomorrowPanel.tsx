"use client";

import React, { useState } from "react";
import { SolarDuotone, SolarLinear } from "@/components/icons/SolarIcons";
import { VoiceRecorderWidget } from "@/components/today/VoiceRecorderWidget";

interface TalkTomorrowPanelProps {
  targetDate: string;
  isOpen: boolean;
  onClose: () => void;
  onTasksCreated: (overloadWarning: string | null) => void;
  onError: (msg: string) => void;
}

export function TalkTomorrowPanel({
  targetDate,
  isOpen,
  onClose,
  onTasksCreated,
  onError,
}: TalkTomorrowPanelProps) {
  const [inputMode, setInputMode] = useState<"voice" | "text">("voice");
  const [planText, setPlanText] = useState("");
  const [isProcessing, setIsProcessing] = useState(false);

  if (!isOpen) return null;

  const handleAudioCaptured = async (
    blob: Blob,
    _durationSec: number,
    mimeType: string
  ) => {
    setIsProcessing(true);
    try {
      const ext = mimeType.includes("mp4") ? "m4a" : "webm";
      const file = new File([blob], `tomorrow.${ext}`, { type: mimeType });
      const formData = new FormData();
      formData.append("file", file);
      formData.append("target_date", targetDate);

      const res = await fetch("/api/ai/talk-tomorrow", {
        method: "POST",
        body: formData,
      });
      const data = (await res.json()) as {
        overloadWarning?: string | null;
        error?: string;
      };
      if (!res.ok) {
        onError(data.error || "Could not organize tomorrow's plan.");
        return;
      }
      onTasksCreated(data.overloadWarning ?? null);
      onClose();
    } catch {
      onError("Could not reach the server. Please try again.");
    } finally {
      setIsProcessing(false);
    }
  };

  const handleTextSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = planText.trim();
    if (!trimmed || isProcessing) return;

    setIsProcessing(true);
    try {
      const res = await fetch("/api/ai/talk-tomorrow", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text: trimmed, target_date: targetDate }),
      });
      const data = (await res.json()) as {
        overloadWarning?: string | null;
        error?: string;
      };
      if (!res.ok) {
        onError(data.error || "Could not organize tomorrow's plan.");
        return;
      }
      setPlanText("");
      onTasksCreated(data.overloadWarning ?? null);
      onClose();
    } catch {
      onError("Could not reach the server. Please try again.");
    } finally {
      setIsProcessing(false);
    }
  };

  return (
    <div className="rounded-[16px] border-[1.25px] border-[var(--sl-border)] bg-[var(--sl-sheet)] p-3.5 flex flex-col gap-3">
      <div className="flex items-center justify-between gap-2">
        <span className="text-[12px] font-semibold">
          Talk Your Tomorrow
        </span>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() =>
              setInputMode((m) => (m === "voice" ? "text" : "voice"))
            }
            aria-label={
              inputMode === "voice"
                ? "Type messy plan instead"
                : "Use voice instead"
            }
            title={
              inputMode === "voice"
                ? "Or type messy plan..."
                : "Use voice instead"
            }
            className="inline-flex items-center gap-1 rounded-full border border-[var(--sl-border-subtle)] bg-[var(--sl-card)] px-2.5 py-1 text-[11px] font-medium text-[var(--sl-muted)] hover:text-[var(--sl-ink)]"
          >
            {inputMode === "voice" ? (
              <>
                <SolarLinear.Keyboard className="w-3 h-3" />
                <span>Type</span>
              </>
            ) : (
              <>
                <SolarDuotone.Mic className="w-3 h-3" />
                <span>Voice</span>
              </>
            )}
          </button>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Talk Tomorrow"
            className="w-6 h-6 rounded-full flex items-center justify-center text-[var(--sl-muted)] hover:text-[var(--sl-ink)]"
          >
            <SolarLinear.Close className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {inputMode === "voice" ? (
        <div className="flex flex-col gap-2">
          <p className="text-[12px] text-[var(--sl-muted)]">
            Speak 10–30s naturally: &ldquo;Tomorrow morning gym at 7, study math
            in the afternoon, buy groceries.&rdquo;
          </p>
          <div>
            <VoiceRecorderWidget
              maxSeconds={45}
              isProcessing={isProcessing}
              label="Record Tomorrow's Plan"
              onAudioCaptured={handleAudioCaptured}
              onError={onError}
            />
          </div>
        </div>
      ) : (
        <form onSubmit={handleTextSubmit} className="flex flex-col gap-2">
          <textarea
            value={planText}
            onChange={(e) => setPlanText(e.target.value)}
            rows={2}
            placeholder="Tomorrow morning gym at 7, study math in the afternoon, buy groceries..."
            className="w-full rounded-[12px] border-[1.25px] border-[var(--sl-border)] bg-[var(--sl-card)] p-2.5 text-[12px] text-[var(--sl-ink)] placeholder:text-[var(--sl-muted)] focus:outline-none resize-none"
          />
          <div className="flex justify-end">
            <button
              type="submit"
              disabled={isProcessing || !planText.trim()}
              className="inline-flex items-center gap-1.5 rounded-full border-[1.25px] border-[var(--sl-border)] bg-[var(--sl-cta)] text-[var(--sl-cta-text)] px-3.5 py-1.5 text-[12px] font-semibold disabled:opacity-50"
            >
              {isProcessing ? (
                <>
                  <SolarLinear.Spinner className="w-3.5 h-3.5 animate-spin" />
                  <span>Organizing...</span>
                </>
              ) : (
                <>
                  <span>Organize Plan</span>
                  <SolarLinear.ArrowRight className="w-3.5 h-3.5" />
                </>
              )}
            </button>
          </div>
        </form>
      )}
    </div>
  );
}
