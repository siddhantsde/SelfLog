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
          className="mb-5 rounded-[16px] border-[1.25px] border-[#1F1D1B] bg-[#FBE29D] text-[#1F1D1B] px-4 py-3 flex items-center justify-between gap-3"
        >
          <span className="text-[13px] font-semibold flex items-center gap-2">
            <span>🏅</span>
            <span>
              Achievement Unlocked:{" "}
              {badges.map((b) => `${b.emoji} ${b.title}`).join(" • ")}
            </span>
          </span>
          <button
            type="button"
            onClick={onDismiss}
            className="text-[12px] font-semibold underline shrink-0"
          >
            Nice
          </button>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
