"use client";

import React, { useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Check } from "lucide-react";
import { SolarDuotone, SolarLinear } from "@/components/icons/SolarIcons";
import {
  ALL_MODULE_KEYS,
  JOURNAL_MODULES,
  JournalModuleKey,
} from "@/lib/journal-modules";
import { HABIT_ICON_OPTIONS, HabitIcon } from "@/lib/habit-icons";
import { useAppContext } from "@/components/providers/AppProviders";
import {
  SILKY_EASE,
  staggerContainerVariants,
  staggerItemVariants,
} from "@/components/shell/PageTransition";

const MODULE_STYLE: Record<
  JournalModuleKey,
  {
    Icon: React.ComponentType<{ className?: string; style?: React.CSSProperties }>;
    badgeBg: string;
    iconColor: string;
  }
> = {
  selfie: { Icon: SolarDuotone.Camera, badgeBg: "#FCE4EC", iconColor: "#E05A7A" },
  photos: { Icon: SolarDuotone.Gallery, badgeBg: "#FFF0E0", iconColor: "#EA7C30" },
  mood: { Icon: SolarDuotone.Smile, badgeBg: "#FEF7D6", iconColor: "#D99B16" },
  day_score: { Icon: SolarDuotone.Star, badgeBg: "#E2F5EE", iconColor: "#1E9B71" },
  sleep: { Icon: SolarDuotone.Moon, badgeBg: "#E6ECFE", iconColor: "#4A6CF7" },
  screen_time: { Icon: SolarDuotone.Smartphone, badgeBg: "#F1E8FC", iconColor: "#8E54D1" },
  energy: { Icon: SolarDuotone.Bolt, badgeBg: "#FEF3D6", iconColor: "#D97706" },
  emotions: { Icon: SolarDuotone.Heart, badgeBg: "#FCE8EE", iconColor: "#D94D7A" },
  voice: { Icon: SolarDuotone.Mic, badgeBg: "#E3F2E8", iconColor: "#2D533E" },
  story: { Icon: SolarDuotone.Journal, badgeBg: "#F5ECE3", iconColor: "#8C5E3C" },
  habits: { Icon: SolarDuotone.CheckSquare, badgeBg: "#E4F6EC", iconColor: "#2B9A66" },
};

interface StarterHabitItem {
  name: string;
  emoji: string;
  color_tint: string;
}

const STARTER_HABITS: StarterHabitItem[] = [
  { name: "Morning Walk", emoji: "footprints", color_tint: "#C5E3D3" },
  { name: "Drink Water", emoji: "droplets", color_tint: "#E4EDF4" },
  { name: "Read 20 Pages", emoji: "book-open", color_tint: "#FBE29D" },
  { name: "Workout", emoji: "dumbbell", color_tint: "#F7C59F" },
  { name: "Meditate", emoji: "brain", color_tint: "#DDD4EE" },
  { name: "Screen-Free Before Bed", emoji: "smartphone", color_tint: "#F5C6C2" },
];

interface JournalModuleCustomizerProps {
  initialSelected: JournalModuleKey[];
  onSaved: () => void;
  onCancel?: () => void;
}

export function JournalModuleCustomizer({
  initialSelected,
  onSaved,
  onCancel,
}: JournalModuleCustomizerProps) {
  const { updateCloudSettings } = useAppContext();
  const [selected, setSelected] = useState<JournalModuleKey[]>(
    initialSelected.length > 0 ? initialSelected : [...ALL_MODULE_KEYS]
  );
  const [isSaving, setIsSaving] = useState(false);

  // Habits setup state (shown smoothly when "habits" is selected)
  const [existingHabitNames, setExistingHabitNames] = useState<Set<string>>(
    new Set()
  );
  const [pickedHabits, setPickedHabits] = useState<StarterHabitItem[]>([
    STARTER_HABITS[0],
    STARTER_HABITS[1],
  ]);
  const [showCustomHabitForm, setShowCustomHabitForm] = useState(false);
  const [customHabitName, setCustomHabitName] = useState("");
  const [customHabitIcon, setCustomHabitIcon] = useState("footprints");

  useEffect(() => {
    let active = true;
    fetch("/api/habits")
      .then((res) =>
        res.ok
          ? (res.json() as Promise<{ habits?: Array<{ name: string }> }>)
          : null
      )
      .then((data) => {
        if (!active || !data?.habits) return;
        const names = new Set(
          data.habits.map((h) => h.name.trim().toLowerCase())
        );
        setExistingHabitNames(names);
        if (names.size > 0) {
          // User already has habits — don't pre-check duplicate starters
          setPickedHabits([]);
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  const toggleModule = (key: JournalModuleKey) => {
    setSelected((prev) =>
      prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key]
    );
  };

  const toggleStarterHabit = (item: StarterHabitItem) => {
    setPickedHabits((prev) => {
      const exists = prev.some(
        (h) => h.name.toLowerCase() === item.name.toLowerCase()
      );
      if (exists) {
        return prev.filter(
          (h) => h.name.toLowerCase() !== item.name.toLowerCase()
        );
      }
      return [...prev, item];
    });
  };

  const handleAddCustomHabitToPicker = () => {
    const trimmed = customHabitName.trim();
    if (!trimmed) return;
    if (
      !pickedHabits.some((h) => h.name.toLowerCase() === trimmed.toLowerCase())
    ) {
      setPickedHabits((prev) => [
        ...prev,
        {
          name: trimmed,
          emoji: customHabitIcon,
          color_tint: "#C5E3D3",
        },
      ]);
    }
    setCustomHabitName("");
    setShowCustomHabitForm(false);
  };

  const handleSave = async () => {
    if (selected.length === 0 || isSaving) return;
    setIsSaving(true);
    try {
      if (selected.includes("habits") && pickedHabits.length > 0) {
        const toCreate = pickedHabits.filter(
          (h) => !existingHabitNames.has(h.name.trim().toLowerCase())
        );
        await Promise.all(
          toCreate.map((h) =>
            fetch("/api/habits", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                name: h.name,
                emoji: h.emoji,
                color_tint: h.color_tint,
                frequency_type: "daily",
                custom_days_json: "[1,2,3,4,5,6,7]",
              }),
            }).catch(() => null)
          )
        );
      }

      await updateCloudSettings({
        journal_modules_json: JSON.stringify(selected),
        journal_setup_done: 1,
      });
      onSaved();
    } finally {
      setIsSaving(false);
    }
  };

  const habitsEnabled = selected.includes("habits");

  // Merge starter habits + any custom ones added in this session
  const allDisplayedHabits: StarterHabitItem[] = [
    ...STARTER_HABITS,
    ...pickedHabits.filter(
      (p) =>
        !STARTER_HABITS.some(
          (s) => s.name.toLowerCase() === p.name.toLowerCase()
        )
    ),
  ];

  return (
    <motion.section
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.24, ease: SILKY_EASE }}
      className="max-w-2xl mx-auto rounded-[14px] zine-border zine-shadow bg-card-surface p-6 md:p-8 flex flex-col gap-6"
    >
      <header className="flex flex-col gap-1.5 text-center sm:text-left">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-[11px] font-bold uppercase tracking-widest text-muted-ink">
            Your Journal Setup
          </span>
          <span className="rounded-full bg-paper-bg zine-dashed px-3 py-0.5 text-[11px] font-bold text-ink tabular-nums">
            {selected.length} / {JOURNAL_MODULES.length} selected
          </span>
        </div>
        <h2 className="font-headline text-[26px] md:text-[32px] leading-[32px] md:leading-[38px] font-bold tracking-[-0.02em]">
          What do you want to journal?
        </h2>
        <p className="text-[14px] leading-[21px] text-muted-ink">
          Choose only what you like. You can change this anytime.
        </p>
      </header>

      {/* 2-Column Tactile Colorful Checkbox Cards */}
      <motion.div
        variants={staggerContainerVariants}
        initial="hidden"
        animate="visible"
        className="grid grid-cols-1 sm:grid-cols-2 gap-3"
      >
        {JOURNAL_MODULES.map((mod) => {
          const style = MODULE_STYLE[mod.key];
          const Icon = style.Icon;
          const isChecked = selected.includes(mod.key);

          return (
            <motion.button
              key={mod.key}
              variants={staggerItemVariants}
              whileTap={{ scale: 0.97 }}
              type="button"
              onClick={() => toggleModule(mod.key)}
              aria-pressed={isChecked}
              className={`rounded-[12px] zine-border p-3.5 flex items-center justify-between gap-3 text-left transition-all duration-150 ${
                isChecked
                  ? "bg-rail-mint zine-shadow-sm"
                  : "bg-paper-bg/70 opacity-75 hover:opacity-100"
              }`}
            >
              <div className="flex items-center gap-3 min-w-0">
                <span
                  style={{ backgroundColor: style.badgeBg }}
                  className="w-10 h-10 rounded-[12px] zine-border flex items-center justify-center shrink-0"
                >
                  <Icon
                    className="w-[18px] h-[18px]"
                    style={{ color: style.iconColor }}
                  />
                </span>
                <div className="flex flex-col min-w-0">
                  <span className="text-[13px] font-bold text-ink truncate">
                    {mod.label}
                  </span>
                  <span className="text-[11px] text-muted-ink truncate">
                    {mod.description}
                  </span>
                </div>
              </div>

              <motion.span
                animate={isChecked ? { scale: [1, 1.18, 1] } : { scale: 1 }}
                transition={{ duration: 0.2, ease: SILKY_EASE }}
                className={`w-5 h-5 rounded-[6px] zine-border flex items-center justify-center shrink-0 transition-colors ${
                  isChecked
                    ? "bg-sage text-on-sage"
                    : "bg-card-surface text-transparent"
                }`}
              >
                <Check className="w-3.5 h-3.5" strokeWidth={2.6} />
              </motion.span>
            </motion.button>
          );
        })}
      </motion.div>

      {/* Inline Daily Habits Picker (Revealed smoothly when "Daily Habits" is checked) */}
      <AnimatePresence initial={false}>
        {habitsEnabled && (
          <motion.div
            key="inline-habits-picker"
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={{ opacity: 0, height: 0 }}
            transition={{ duration: 0.24, ease: SILKY_EASE }}
            className="overflow-hidden"
          >
            <div className="rounded-[12px] bg-paper-bg zine-border p-4 flex flex-col gap-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="text-[13px] font-bold text-ink">
                    Which daily habits do you want to track?
                  </h3>
                  <p className="text-[11.5px] text-muted-ink">
                    Pick a few to start with, or add your own.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setShowCustomHabitForm((v) => !v)}
                  className="inline-flex items-center gap-1 rounded-full bg-marigold text-on-marigold zine-border px-3 py-1 text-[11px] font-bold hover:opacity-90"
                >
                  <SolarLinear.Plus className="w-3.5 h-3.5" />
                  <span>Add New Habit</span>
                </button>
              </div>

              <div className="flex flex-wrap gap-2">
                {allDisplayedHabits.map((h) => {
                  const alreadyExists = existingHabitNames.has(
                    h.name.trim().toLowerCase()
                  );
                  const isPicked =
                    alreadyExists ||
                    pickedHabits.some(
                      (p) => p.name.toLowerCase() === h.name.toLowerCase()
                    );
                  return (
                    <motion.button
                      key={h.name}
                      whileTap={{ scale: 0.96 }}
                      type="button"
                      disabled={alreadyExists}
                      onClick={() => toggleStarterHabit(h)}
                      aria-pressed={isPicked}
                      className={`inline-flex items-center gap-2 rounded-full zine-border px-3 py-1.5 text-[12px] font-bold transition-colors ${
                        isPicked
                          ? "bg-rail-mint text-ink zine-shadow-sm"
                          : "bg-card-surface text-muted-ink hover:text-ink"
                      } ${alreadyExists ? "opacity-70 cursor-default" : ""}`}
                    >
                      <HabitIcon value={h.emoji} className="w-3.5 h-3.5" />
                      <span>{h.name}</span>
                      {isPicked && (
                        <Check className="w-3 h-3 text-[#2D533E] dark:text-[#A8C98E]" />
                      )}
                    </motion.button>
                  );
                })}
              </div>

              <AnimatePresence initial={false}>
                {showCustomHabitForm && (
                  <motion.div
                    initial={{ opacity: 0, height: 0 }}
                    animate={{ opacity: 1, height: "auto" }}
                    exit={{ opacity: 0, height: 0 }}
                    transition={{ duration: 0.2, ease: SILKY_EASE }}
                    className="overflow-hidden"
                  >
                    <div className="pt-2 border-t border-paper-grid flex flex-col gap-2.5">
                      <div className="flex items-center gap-2">
                        <input
                          type="text"
                          value={customHabitName}
                          onChange={(e) => setCustomHabitName(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === "Enter") {
                              e.preventDefault();
                              handleAddCustomHabitToPicker();
                            }
                          }}
                          placeholder="e.g., Stretch 10 mins, Cold Shower"
                          className="flex-1 rounded-[10px] zine-border bg-card-surface px-3 py-1.5 text-[13px] text-ink focus:outline-none"
                        />
                        <button
                          type="button"
                          onClick={handleAddCustomHabitToPicker}
                          disabled={!customHabitName.trim()}
                          className="rounded-full bg-forest text-on-forest zine-border px-3.5 py-1.5 text-[12px] font-bold disabled:opacity-50"
                        >
                          Add
                        </button>
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        {HABIT_ICON_OPTIONS.map((item) => {
                          const Icon = item.Icon;
                          const active = customHabitIcon === item.id;
                          return (
                            <button
                              key={item.id}
                              type="button"
                              title={item.label}
                              onClick={() => setCustomHabitIcon(item.id)}
                              className={`w-8 h-8 rounded-[8px] zine-border flex items-center justify-center transition-colors ${
                                active
                                  ? "bg-marigold zine-shadow-sm"
                                  : "bg-card-surface opacity-80 hover:opacity-100"
                              }`}
                            >
                              <Icon
                                className="w-3.5 h-3.5"
                                style={{ color: item.color }}
                              />
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {selected.length === 0 && (
        <p className="text-[12px] font-bold text-[#B85038]">
          Please pick at least 1 option to continue.
        </p>
      )}

      <div className="flex items-center justify-end gap-3 pt-2">
        {onCancel && (
          <button
            type="button"
            onClick={onCancel}
            className="rounded-full zine-border bg-paper-bg px-4 py-2.5 text-[13px] font-bold hover:opacity-85"
          >
            Cancel
          </button>
        )}
        <motion.button
          whileTap={{ scale: 0.97 }}
          type="button"
          disabled={selected.length === 0 || isSaving}
          onClick={handleSave}
          className="inline-flex items-center gap-2 rounded-full zine-border zine-shadow-sm bg-forest text-on-forest px-6 py-2.5 text-[13px] font-bold hover:opacity-95 disabled:opacity-50"
        >
          <span>{isSaving ? "Saving..." : "Save My Journal"}</span>
          <SolarLinear.ArrowRight className="w-4 h-4" />
        </motion.button>
      </div>
    </motion.section>
  );
}
