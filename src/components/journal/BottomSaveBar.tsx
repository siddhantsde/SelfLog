"use client";

import React, { useEffect, useRef, useState } from "react";
import { SolarLinear } from "@/components/icons/SolarIcons";

export type JournalSaveState = "idle" | "dirty" | "saving" | "saved";

export function SaveStatusLabel({
  saveState,
  lastSavedAt,
}: {
  saveState: JournalSaveState;
  lastSavedAt?: string | null;
}) {
  const text =
    saveState === "saving"
      ? "Saving..."
      : lastSavedAt
      ? `Saved ${lastSavedAt}`
      : null;

  if (!text) return null;

  return (
    <span className="text-[11px] opacity-60 tabular-nums whitespace-nowrap">
      {text}
    </span>
  );
}

export function CompactSaveButton({
  saveState,
  onSaveNow,
}: {
  saveState: JournalSaveState;
  onSaveNow: () => void;
}) {
  const [flashSaved, setFlashSaved] = useState(false);
  const clickedRef = useRef(false);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (clickedRef.current && saveState === "saved") {
      clickedRef.current = false;
      setFlashSaved(true);
      if (timerRef.current) clearTimeout(timerRef.current);
      timerRef.current = setTimeout(() => {
        setFlashSaved(false);
      }, 1200);
    }
  }, [saveState]);

  useEffect(() => {
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, []);

  const handleClick = () => {
    clickedRef.current = true;
    if (saveState === "saved" || saveState === "idle") {
      setFlashSaved(true);
      if (timerRef.current) clearTimeout(timerRef.current);
      timerRef.current = setTimeout(() => {
        setFlashSaved(false);
      }, 1200);
    }
    onSaveNow();
  };

  return (
    <button
      type="button"
      onClick={handleClick}
      disabled={saveState === "saving"}
      className="inline-flex items-center justify-center gap-1.5 min-w-[136px] h-10 px-6 rounded-full text-sm font-semibold border-[1.5px] bg-[#2D533E] text-[#FFFDF9] border-[#232721] dark:bg-[#3D7356] dark:border-[#333931] shadow-[2px_2px_0px_#232721] dark:shadow-[2px_2px_0px_#080907] active:scale-[0.97] transition-all duration-150 shrink-0"
    >
      {saveState === "saving" ? (
        <>
          <SolarLinear.Spinner className="w-4 h-4 animate-spin" />
          <span>Saving...</span>
        </>
      ) : flashSaved ? (
        <span>Saved ✓</span>
      ) : (
        <span>Save</span>
      )}
    </button>
  );
}

export function BottomSaveBar({
  saveState,
  lastSavedAt,
  onSaveNow,
}: {
  saveState: JournalSaveState;
  lastSavedAt?: string | null;
  onSaveNow: () => void;
}) {
  return (
    <div className="flex md:hidden flex-col items-center gap-1.5 pt-2 pb-5">
      <CompactSaveButton saveState={saveState} onSaveNow={onSaveNow} />
      <SaveStatusLabel saveState={saveState} lastSavedAt={lastSavedAt} />
    </div>
  );
}
