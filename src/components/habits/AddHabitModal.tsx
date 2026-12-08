"use client";

import React, { useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { SolarLinear } from "@/components/icons/SolarIcons";
import { SILKY_EASE } from "@/components/shell/PageTransition";
import { HABIT_ICON_OPTIONS } from "@/lib/habit-icons";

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
  const [emoji, setEmoji] = useState("footprints");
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
            className="w-full max-w-md rounded-[14px] zine-border zine-shadow bg-card-surface p-6 text-ink flex flex-col gap-5"
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <span className="text-[11px] font-bold uppercase tracking-wider text-muted-ink">
                  Daily Discipline
                </span>
                <h2
                  id="add-habit-title"
                  className="font-headline text-[24px] leading-[30px] font-bold"
                >
                  New Custom Habit
                </h2>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close"
                className="w-8 h-8 rounded-full zine-border zine-shadow-sm bg-paper-bg flex items-center justify-center hover:opacity-80"
              >
                <SolarLinear.Close className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="flex flex-col gap-4">
              <div className="flex flex-col gap-1.5">
                <label
                  htmlFor="habit-name-input"
                  className="text-[12px] font-bold text-muted-ink"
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
                  className="w-full rounded-[10px] zine-border bg-paper-bg px-3.5 py-2.5 text-[14px] focus:outline-none"
                />
              </div>

              <div className="flex flex-col gap-1.5">
                <span className="text-[12px] font-bold text-muted-ink">
                  Icon
                </span>
                <div className="grid grid-cols-6 gap-2">
                  {HABIT_ICON_OPTIONS.map((item) => {
                    const Icon = item.Icon;
                    const active = emoji === item.id;
                    return (
                      <motion.button
                        key={item.id}
                        whileHover={{ scale: 1.06 }}
                        whileTap={{ scale: 0.94 }}
                        type="button"
                        title={item.label}
                        aria-label={item.label}
                        aria-pressed={active}
                        onClick={() => setEmoji(item.id)}
                        className={`h-10 rounded-[10px] zine-border flex items-center justify-center transition-colors ${
                          active
                            ? "bg-marigold zine-shadow-sm"
                            : "bg-paper-bg opacity-85 hover:opacity-100"
                        }`}
                      >
                        <Icon
                          className="w-4 h-4"
                          style={{ color: item.color }}
                        />
                      </motion.button>
                    );
                  })}
                </div>
              </div>

              <div className="flex flex-col gap-1.5">
                <span className="text-[12px] font-bold text-muted-ink">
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
                      className={`w-7 h-7 rounded-full zine-border transition-transform ${
                        colorTint === tint
                          ? "scale-110 zine-shadow-sm"
                          : "opacity-75 hover:opacity-100"
                      }`}
                    />
                  ))}
                </div>
              </div>

              <div className="flex flex-col gap-2">
                <span className="text-[12px] font-bold text-muted-ink">
                  Schedule
                </span>
                <div className="grid grid-cols-3 gap-1.5 rounded-full zine-border bg-paper-bg p-1">
                  {(["daily", "weekdays", "custom"] as const).map((freq) => (
                    <button
                      key={freq}
                      type="button"
                      onClick={() => setFrequencyType(freq)}
                      className={`rounded-full py-1.5 text-[12px] font-bold capitalize transition-colors ${
                        frequencyType === freq
                          ? "bg-marigold text-on-marigold zine-border zine-shadow-sm"
                          : "text-muted-ink"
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
                          className={`w-8 h-8 rounded-full zine-border text-[11px] font-bold transition-colors ${
                            active
                              ? "bg-sage text-on-sage"
                              : "bg-paper-bg text-muted-ink"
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
                <p className="text-[12px] font-bold text-[#B85038]">
                  {error}
                </p>
              )}

              <motion.button
                whileTap={{ scale: 0.97 }}
                type="submit"
                disabled={isSaving || !name.trim()}
                className="w-full rounded-full zine-border zine-shadow-sm bg-forest text-on-forest px-5 py-2.5 text-[13px] font-bold flex items-center justify-center gap-2 hover:opacity-95 disabled:opacity-50"
              >
                <SolarLinear.Plus className="w-4 h-4" />
                <span>{isSaving ? "Creating..." : "Create Habit"}</span>
              </motion.button>
            </form>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
