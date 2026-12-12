"use client";

import React from "react";
import { SolarLinear } from "@/components/icons/SolarIcons";

export type JournalSaveState = "idle" | "dirty" | "saving" | "saved";

export function BottomSaveBar({
  saveState,
  lastSavedAt,
  onSaveNow,
}: {
  saveState: JournalSaveState;
  lastSavedAt: string | null;
  onSaveNow: () => void;
}) {
  const statusWhisper =
    saveState === "saving"
      ? "Saving your page..."
      : saveState === "dirty"
      ? "Unsaved changes..."
      : saveState === "saved" && lastSavedAt
      ? `Saved at ${lastSavedAt}`
      : "Auto-save active";

  return (
    <div className="w-full rounded-[16px] bg-card-surface border-[1.5px] border-[#232721] dark:border-[#333931] zine-shadow px-4 py-3 flex items-center justify-between gap-3">
      <span className="text-[12px] font-medium text-muted-ink truncate">
        {statusWhisper}
      </span>

      <button
        type="button"
        onClick={onSaveNow}
        disabled={saveState === "saving"}
        className={`min-w-[138px] inline-flex items-center justify-center gap-1.5 rounded-full px-5 py-2.5 text-sm font-semibold transition-colors duration-150 active:scale-[0.98] shrink-0 ${
          saveState === "saved"
            ? "bg-[#DDEBD8] text-[#234532] border border-[#2D533E]/25 dark:bg-[#243828] dark:text-[#A8CFA0] dark:border-[#7BA870]/30"
            : "bg-[#2D533E] text-[#FFFDF9] dark:bg-[#3D7356] dark:text-[#FFFDF9] hover:brightness-105"
        }`}
      >
        {saveState === "saving" ? (
          <>
            <SolarLinear.Spinner className="w-4 h-4 animate-spin" />
            <span>Saving...</span>
          </>
        ) : saveState === "saved" ? (
          <>
            <SolarLinear.CheckCircle className="w-4 h-4" />
            <span>All Saved</span>
          </>
        ) : (
          <span>Save Entry</span>
        )}
      </button>
    </div>
  );
}
