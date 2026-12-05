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
      transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
      className="max-w-2xl mx-auto ink-border ink-shadow bg-[var(--sl-card)] p-6 md:p-8 flex flex-col gap-6"
    >
      <header className="flex flex-col gap-2 text-center sm:text-left">
        <span className="font-mono text-[10px] font-semibold uppercase tracking-[0.12em] text-[var(--sl-muted)]">
          PERSONALIZE YOUR PAGE
        </span>
        <h2 className="font-serif text-[32px] md:text-[38px] leading-[38px] md:leading-[44px] tracking-[-0.4px]">
          What do you want to journal?
        </h2>
        <p className="text-[14px] leading-[21px] text-[var(--sl-muted)]">
          Pick only what matters to you. You can change this anytime.
        </p>
      </header>

      {/* Quick 1-tap starter presets */}
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => setSelected([...SIMPLE_MODULE_KEYS])}
          className="ink-border ink-shadow-sm bg-[var(--sl-sage)] text-[var(--sl-ink)] px-3.5 py-1.5 font-mono text-[11px] font-semibold uppercase tracking-wider ink-press"
        >
          KEEP IT SIMPLE
        </button>
        <button
          type="button"
          onClick={() => setSelected([...ALL_MODULE_KEYS])}
          className="ink-border ink-shadow-sm bg-[var(--sl-ochre)] text-[var(--sl-ink)] px-3.5 py-1.5 font-mono text-[11px] font-semibold uppercase tracking-wider ink-press"
        >
          FULL DISCIPLINE
        </button>
        <span className="font-mono text-[11px] text-[var(--sl-muted)] ml-auto tabular-nums uppercase">
          {selected.length} / {JOURNAL_MODULES.length} SELECTED
        </span>
      </div>

      {/* 2-Column Tactile Checkbox Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        {JOURNAL_MODULES.map((mod) => {
          const Icon = MODULE_ICONS[mod.key];
          const isChecked = selected.includes(mod.key);
          return (
            <button
              key={mod.key}
              type="button"
              onClick={() => toggleModule(mod.key)}
              aria-pressed={isChecked}
              className={`ink-border p-3.5 flex items-center justify-between gap-3 text-left transition-colors ink-press ${
                isChecked
                  ? "bg-[var(--sl-sheet)] ink-shadow-sm"
                  : "bg-[var(--sl-card)] opacity-65 hover:opacity-100"
              }`}
            >
              <div className="flex items-center gap-3 min-w-0">
                <span
                  className={`w-9 h-9 ink-border flex items-center justify-center shrink-0 transition-colors ${
                    isChecked
                      ? "bg-[var(--sl-slate)] text-[var(--sl-ink)]"
                      : "bg-[var(--sl-card)] text-[var(--sl-muted)]"
                  }`}
                >
                  <Icon className="w-4 h-4" />
                </span>
                <div className="flex flex-col min-w-0">
                  <span className="font-mono text-[11px] font-semibold uppercase tracking-wider truncate">
                    {mod.label}
                  </span>
                  <span className="text-[11px] text-[var(--sl-muted)] truncate">
                    {mod.description}
                  </span>
                </div>
              </div>

              <span
                className={`w-5 h-5 ink-border flex items-center justify-center shrink-0 transition-colors ${
                  isChecked
                    ? "bg-[var(--sl-sage)] text-[var(--sl-ink)]"
                    : "bg-[var(--sl-card)] text-transparent"
                }`}
              >
                <Check className="w-3 h-3" strokeWidth={2.5} />
              </span>
            </button>
          );
        })}
      </div>

      {selected.length === 0 && (
        <p className="font-mono text-[11px] font-semibold text-[#C84B31]">
          Please select at least 1 journal component to continue.
        </p>
      )}

      <div className="flex items-center justify-end gap-3 pt-2">
        {onCancel && (
          <button
            type="button"
            onClick={onCancel}
            className="ink-border ink-shadow-sm bg-[var(--sl-sheet)] px-4 py-2.5 font-mono text-[11px] font-semibold uppercase tracking-wider ink-press"
          >
            CANCEL
          </button>
        )}
        <button
          type="button"
          disabled={selected.length === 0 || isSaving}
          onClick={handleSave}
          className="inline-flex items-center gap-2 ink-border ink-shadow-sm bg-[var(--sl-cta)] text-[var(--sl-cta-text)] px-6 py-2.5 font-mono text-[11px] font-semibold uppercase tracking-wider ink-press disabled:opacity-50"
        >
          <span>{isSaving ? "SAVING..." : "SAVE JOURNAL SETUP"}</span>
          <ArrowRight className="w-4 h-4" />
        </button>
      </div>
    </motion.section>
  );
}
