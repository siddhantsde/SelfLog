"use client";

import React, { useState } from "react";
import { motion } from "framer-motion";
import {
  Smile,
  Gauge,
  Moon,
  Smartphone,
  Camera,
  Mic,
  PenLine,
  Images,
  CheckSquare,
  Check,
  ArrowRight,
} from "lucide-react";
import {
  ALL_MODULE_KEYS,
  JOURNAL_MODULES,
  JournalModuleKey,
  SIMPLE_MODULE_KEYS,
} from "@/lib/journal-modules";
import { useAppContext } from "@/components/providers/AppProviders";

const MODULE_ICONS: Record<JournalModuleKey, React.ComponentType<{ className?: string }>> = {
  mood: Smile,
  day_score: Gauge,
  sleep: Moon,
  screen_time: Smartphone,
  selfie: Camera,
  voice: Mic,
  story: PenLine,
  photos: Images,
  habits: CheckSquare,
};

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
  const { resolvedTheme, updateCloudSettings } = useAppContext();
  const [selected, setSelected] = useState<JournalModuleKey[]>(
    initialSelected.length > 0 ? initialSelected : [...ALL_MODULE_KEYS]
  );
  const [isSaving, setIsSaving] = useState(false);

  const toggleModule = (key: JournalModuleKey) => {
    setSelected((prev) =>
      prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key]
    );
  };

  const handleSave = async () => {
    if (selected.length === 0 || isSaving) return;
    setIsSaving(true);
    try {
      await updateCloudSettings({
        journal_modules_json: JSON.stringify(selected),
        journal_setup_done: 1,
      });
      onSaved();
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <motion.section
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.24, ease: [0.2, 0, 0, 1] }}
      className="max-w-2xl mx-auto rounded-[14px] zine-border zine-shadow bg-card-surface p-6 md:p-8 flex flex-col gap-6"
    >
      <header className="flex flex-col gap-2 text-center sm:text-left">
        <span className="text-[11px] font-bold uppercase tracking-widest text-muted-ink">
          Personalize Your Page
        </span>
        <h2 className="font-headline text-[28px] md:text-[34px] leading-[34px] md:leading-[40px] font-bold tracking-[-0.02em]">
          What do you want to journal?
        </h2>
        <p className="text-[14px] leading-[21px] text-muted-ink">
          Pick only what matters to you. You can change this anytime.
        </p>
      </header>

      {/* Quick 1-tap starter presets */}
      <div className="flex flex-wrap items-center gap-2">
        <motion.button
          whileTap={{ scale: 0.97 }}
          type="button"
          onClick={() => setSelected([...SIMPLE_MODULE_KEYS])}
          className="rounded-full zine-border zine-shadow-sm bg-sage text-on-sage px-3.5 py-1.5 text-[12px] font-bold hover:opacity-90"
        >
          Keep It Simple
        </motion.button>
        <motion.button
          whileTap={{ scale: 0.97 }}
          type="button"
          onClick={() => setSelected([...ALL_MODULE_KEYS])}
          className="rounded-full zine-border zine-shadow-sm bg-marigold text-on-marigold px-3.5 py-1.5 text-[12px] font-bold hover:opacity-90"
        >
          Full Discipline
        </motion.button>
        <span className="text-[12px] font-bold text-muted-ink ml-auto tabular-nums">
          {selected.length} / {JOURNAL_MODULES.length} selected
        </span>
      </div>

      {/* 2-Column Tactile Checkbox Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        {JOURNAL_MODULES.map((mod) => {
          const Icon = MODULE_ICONS[mod.key];
          const isChecked = selected.includes(mod.key);
          return (
            <motion.button
              key={mod.key}
              whileTap={{ scale: 0.97 }}
              type="button"
              onClick={() => toggleModule(mod.key)}
              aria-pressed={isChecked}
              className={`rounded-[12px] zine-border p-3.5 flex items-center justify-between gap-3 text-left transition-colors ${
                isChecked
                  ? "bg-rail-mint zine-shadow-sm"
                  : "bg-paper-bg/70 opacity-75 hover:opacity-100"
              }`}
            >
              <div className="flex items-center gap-3 min-w-0">
                <span
                  className={`w-9 h-9 rounded-full zine-border flex items-center justify-center shrink-0 transition-colors ${
                    isChecked
                      ? "bg-sage text-on-sage"
                      : "bg-card-surface text-muted-ink"
                  }`}
                >
                  <Icon className="w-4 h-4" />
                </span>
                <div className="flex flex-col min-w-0">
                  <span className="text-[13px] font-bold truncate">
                    {mod.label}
                  </span>
                  <span className="text-[11px] text-muted-ink truncate">
                    {mod.description}
                  </span>
                </div>
              </div>

              <span
                className={`w-5 h-5 rounded-[6px] zine-border flex items-center justify-center shrink-0 transition-colors ${
                  isChecked
                    ? "bg-sage text-on-sage"
                    : "bg-card-surface text-transparent"
                }`}
              >
                <Check className="w-3 h-3" strokeWidth={2.5} />
              </span>
            </motion.button>
          );
        })}
      </div>

      {selected.length === 0 && (
        <p className="text-[12px] font-bold text-[#B85038]">
          Please select at least 1 journal component to continue.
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
          <span>{isSaving ? "Saving..." : "Save My Journal Setup"}</span>
          <ArrowRight className="w-4 h-4" />
        </motion.button>
      </div>
    </motion.section>
  );
}
