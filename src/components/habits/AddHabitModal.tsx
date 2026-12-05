"use client";

import React, { useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { X, Plus } from "lucide-react";
import { SILKY_EASE } from "@/components/shell/PageTransition";

const EMOJI_OPTIONS = ["🏃", "📚", "🧘", "💧", "💪", "🥗", "✍️", "📵", "🛏️", "✨"];
const TINT_OPTIONS = ["#C5E3D3", "#FBE29D", "#F7C59F", "#DDD4EE", "#F5C6C2"];
const DAY_PILLS = [
  { num: 1, label: "M" },
  { num: 2, label: "T" },
  { num: 3, label: "W" },
  { num: 4, label: "T" },
  { num: 5, label: "F" },
  { num: 6, label: "S" },
  { num: 7, label: "S" },
];

interface AddHabitModalProps {
  isOpen: boolean;
  onClose: () => void;
  onCreated: () => void;
}

export function AddHabitModal({
  isOpen,
  onClose,
  onCreated,
}: AddHabitModalProps) {
  const [name, setName] = useState("");
  const [emoji, setEmoji] = useState("🏃");
  const [colorTint, setColorTint] = useState("#C5E3D3");
  const [frequencyType, setFrequencyType] = useState<
    "daily" | "weekdays" | "custom"
  >("daily");
  const [customDays, setCustomDays] = useState<number[]>([1, 2, 3, 4, 5, 6, 7]);
  const [error, setError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  const toggleDay = (num: number) => {
    setCustomDays((prev) =>
      prev.includes(num) ? prev.filter((d) => d !== num) : [...prev, num]
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = name.trim();
    if (!trimmed || isSaving) return;

    setError(null);
    setIsSaving(true);
    try {
      const res = await fetch("/api/habits", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: trimmed,
          emoji,
          color_tint: colorTint,
          frequency_type: frequencyType,
          custom_days_json: JSON.stringify(
            frequencyType === "custom" ? customDays : [1, 2, 3, 4, 5, 6, 7]
          ),
        }),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        setError(data.error || "Could not create habit.");
        return;
      }
      setName("");
      setFrequencyType("daily");
      onCreated();
      onClose();
    } catch {
      setError("Could not create habit right now.");
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.2, ease: SILKY_EASE }}
          onClick={onClose}
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50"
          role="dialog"
          aria-modal="true"
          aria-labelledby="add-habit-title"
        >
          <motion.div
            initial={{ opacity: 0, y: 10, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 8, scale: 0.97 }}
            transition={{ duration: 0.22, ease: SILKY_EASE }}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md ink-border ink-shadow bg-[var(--sl-card)] p-6 text-[var(--sl-ink)] flex flex-col gap-5"
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <span className="font-mono text-[10px] font-semibold uppercase tracking-[0.12em] text-[var(--sl-muted)]">
                  DAILY DISCIPLINE
                </span>
                <h2
                  id="add-habit-title"
                  className="font-serif text-[26px] leading-[32px] mt-0.5"
                >
                  New Custom Habit
                </h2>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close"
                className="w-8 h-8 ink-border ink-shadow-sm bg-[var(--sl-sheet)] flex items-center justify-center ink-press"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="flex flex-col gap-4">
              <div className="flex flex-col gap-1.5">
                <label
                  htmlFor="habit-name-input"
                  className="font-mono text-[10px] font-semibold uppercase tracking-wider text-[var(--sl-muted)]"
                >
                  Habit name
                </label>
                <input
                  id="habit-name-input"
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g., Morning Run, Read 15 Pages, No Sugar"
                  className="w-full ink-border bg-[var(--sl-sheet)] px-3.5 py-2.5 text-[14px] focus:outline-none"
                />
              </div>

              <div className="flex flex-col gap-1.5">
                <span className="font-mono text-[10px] font-semibold uppercase tracking-wider text-[var(--sl-muted)]">
                  Icon
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {EMOJI_OPTIONS.map((em) => (
                    <button
                      key={em}
                      type="button"
                      onClick={() => setEmoji(em)}
                      className={`w-9 h-9 ink-border text-[16px] flex items-center justify-center transition-colors ${
                        emoji === em
                          ? "bg-[var(--sl-ochre)] ink-shadow-sm"
                          : "bg-[var(--sl-sheet)]"
                      }`}
                    >
                      {em}
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex flex-col gap-1.5">
                <span className="font-mono text-[10px] font-semibold uppercase tracking-wider text-[var(--sl-muted)]">
                  Soft Tint
                </span>
                <div className="flex items-center gap-2">
                  {TINT_OPTIONS.map((tint) => (
                    <button
                      key={tint}
                      type="button"
                      onClick={() => setColorTint(tint)}
                      style={{ backgroundColor: tint }}
                      aria-label={`Color ${tint}`}
                      className={`w-7 h-7 ink-border transition-transform ${
                        colorTint === tint
                          ? "ink-shadow-sm scale-105"
                          : "opacity-75"
                      }`}
                    />
                  ))}
                </div>
              </div>

              <div className="flex flex-col gap-2">
                <span className="font-mono text-[10px] font-semibold uppercase tracking-wider text-[var(--sl-muted)]">
                  Schedule
                </span>
                <div className="grid grid-cols-3 ink-border bg-[var(--sl-sheet)]">
                  {(["daily", "weekdays", "custom"] as const).map((freq) => (
                    <button
                      key={freq}
                      type="button"
                      onClick={() => setFrequencyType(freq)}
                      className={`py-2 border-r-[1.5px] border-[var(--sl-border)] last:border-r-0 font-mono text-[11px] font-semibold uppercase tracking-wider transition-colors ${
                        frequencyType === freq
                          ? "bg-[var(--sl-cta)] text-[var(--sl-cta-text)]"
                          : "text-[var(--sl-muted)]"
                      }`}
                    >
                      {freq}
                    </button>
                  ))}
                </div>

                {frequencyType === "custom" && (
                  <div className="grid grid-cols-7 ink-border bg-[var(--sl-sheet)]">
                    {DAY_PILLS.map((d) => {
                      const active = customDays.includes(d.num);
                      return (
                        <button
                          key={d.num}
                          type="button"
                          onClick={() => toggleDay(d.num)}
                          className={`h-8 border-r-[1.5px] border-[var(--sl-border)] last:border-r-0 font-mono text-[11px] font-semibold transition-colors ${
                            active
                              ? "bg-[var(--sl-sage)] text-[var(--sl-ink)]"
                              : "bg-[var(--sl-sheet)] text-[var(--sl-muted)]"
                          }`}
                        >
                          {d.label}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>

              {error && (
                <p className="font-mono text-[11px] font-semibold text-[#C84B31]">
                  {error}
                </p>
              )}

              <button
                type="submit"
                disabled={isSaving || !name.trim()}
                className="w-full ink-border ink-shadow-sm bg-[var(--sl-cta)] text-[var(--sl-cta-text)] px-5 py-2.5 font-mono text-[12px] font-semibold uppercase tracking-wider flex items-center justify-center gap-2 ink-press disabled:opacity-50"
              >
                <Plus className="w-4 h-4" />
                <span>{isSaving ? "CREATING..." : "CREATE HABIT"}</span>
              </button>
            </form>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
