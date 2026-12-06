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
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/35 backdrop-blur-xs"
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
            className="w-full max-w-md rounded-[20px] border-[1.25px] border-[var(--sl-border)] bg-[var(--sl-card)] p-6 text-[var(--sl-ink)] flex flex-col gap-5"
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <span className="text-[11px] font-semibold uppercase tracking-wider text-[var(--sl-muted)]">
                  Daily Discipline
                </span>
                <h2
                  id="add-habit-title"
                  className="font-display text-[26px] leading-[32px]"
                >
                  New Custom Habit
                </h2>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close"
                className="w-8 h-8 rounded-full border-[1.25px] border-[var(--sl-border)] bg-[var(--sl-sheet)] flex items-center justify-center hover:opacity-80"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="flex flex-col gap-4">
              <div className="flex flex-col gap-1.5">
                <label
                  htmlFor="habit-name-input"
                  className="text-[12px] font-medium text-[var(--sl-muted)]"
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
                  className="w-full rounded-[12px] border-[1.25px] border-[var(--sl-border)] bg-[var(--sl-sheet)] px-3.5 py-2.5 text-[14px] focus:outline-none"
                />
              </div>

              <div className="flex flex-col gap-1.5">
                <span className="text-[12px] font-medium text-[var(--sl-muted)]">
                  Icon
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {EMOJI_OPTIONS.map((em) => (
                    <button
                      key={em}
                      type="button"
                      onClick={() => setEmoji(em)}
                      className={`w-9 h-9 rounded-full border-[1.25px] text-[16px] flex items-center justify-center transition-transform ${
                        emoji === em
                          ? "border-[#1F1D1B] bg-[#FBE29D] scale-105"
                          : "border-[var(--sl-border-subtle)] bg-[var(--sl-sheet)]"
                      }`}
                    >
                      {em}
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex flex-col gap-1.5">
                <span className="text-[12px] font-medium text-[var(--sl-muted)]">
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
                      className={`w-7 h-7 rounded-full border-[1.25px] transition-transform ${
                        colorTint === tint
                          ? "border-[#1F1D1B] scale-110 ring-2 ring-[#1F1D1B]/30"
                          : "border-[#1F1D1B]/50"
                      }`}
                    />
                  ))}
                </div>
              </div>

              <div className="flex flex-col gap-2">
                <span className="text-[12px] font-medium text-[var(--sl-muted)]">
                  Schedule
                </span>
                <div className="grid grid-cols-3 gap-1.5 rounded-full border-[1.25px] border-[var(--sl-border)] bg-[var(--sl-sheet)] p-1">
                  {(["daily", "weekdays", "custom"] as const).map((freq) => (
                    <button
                      key={freq}
                      type="button"
                      onClick={() => setFrequencyType(freq)}
                      className={`rounded-full py-1.5 text-[12px] font-semibold capitalize transition-colors ${
                        frequencyType === freq
                          ? "bg-[var(--sl-cta)] text-[var(--sl-cta-text)] border border-[#1F1D1B]"
                          : "text-[var(--sl-muted)]"
                      }`}
                    >
                      {freq}
                    </button>
                  ))}
                </div>

                {frequencyType === "custom" && (
                  <div className="flex items-center justify-between gap-1 pt-1">
                    {DAY_PILLS.map((d) => {
                      const active = customDays.includes(d.num);
                      return (
                        <button
                          key={d.num}
                          type="button"
                          onClick={() => toggleDay(d.num)}
                          className={`w-8 h-8 rounded-full border-[1.25px] text-[11px] font-semibold transition-colors ${
                            active
                              ? "bg-[#C5E3D3] text-[#1F1D1B] border-[#1F1D1B]"
                              : "bg-[var(--sl-sheet)] text-[var(--sl-muted)] border-[var(--sl-border-subtle)]"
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
                <p className="text-[12px] font-medium text-[#E88D67]">
                  {error}
                </p>
              )}

              <motion.button
                whileTap={{ scale: 0.97 }}
                type="submit"
                disabled={isSaving || !name.trim()}
                className="w-full rounded-full border-[1.25px] border-[var(--sl-border)] bg-[var(--sl-cta)] text-[var(--sl-cta-text)] px-5 py-2.5 text-[13px] font-semibold flex items-center justify-center gap-2 hover:opacity-90 disabled:opacity-50"
              >
                <Plus className="w-4 h-4" />
                <span>{isSaving ? "Creating..." : "Create Habit"}</span>
              </motion.button>
            </form>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
