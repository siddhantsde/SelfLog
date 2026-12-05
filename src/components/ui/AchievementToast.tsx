"use client";

import React from "react";
import { AnimatePresence, motion } from "framer-motion";
import { SILKY_EASE } from "@/components/shell/PageTransition";

export interface UnlockedBadgeBanner {
  key: string;
  title: string;
  emoji: string;
}

export function AchievementToast({
  badges,
  onDismiss,
}: {
  badges: UnlockedBadgeBanner[];
  onDismiss: () => void;
}) {
  return (
    <AnimatePresence>
      {badges.length > 0 && (
        <motion.div
          initial={{ opacity: 0, y: -12, scale: 0.97 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: -8, scale: 0.97 }}
          transition={{ duration: 0.24, ease: SILKY_EASE }}
          className="mb-5 ink-border ink-shadow-sm bg-[var(--sl-ochre)] text-[var(--sl-ink)] px-4 py-3 flex items-center justify-between gap-3"
        >
          <span className="font-mono text-[11px] font-semibold uppercase tracking-wider flex items-center gap-2">
            <span>🏅</span>
            <span>
              UNLOCKED //{" "}
              {badges.map((b) => `${b.emoji} ${b.title}`).join(" • ")}
            </span>
          </span>
          <button
            type="button"
            onClick={onDismiss}
            className="font-mono text-[10px] font-semibold uppercase tracking-wider underline shrink-0"
          >
            DISMISS
          </button>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
