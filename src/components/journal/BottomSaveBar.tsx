"use client";

import React, { useEffect, useRef, useState } from "react";
import { SolarLinear } from "@/components/icons/SolarIcons";

export type JournalSaveState = "idle" | "dirty" | "saving" | "saved";

export function CompactSaveButton({
  saveState,
  onSaveNow,
  className = "",
}: {
  saveState: JournalSaveState;
  onSaveNow: () => void;
  className?: string;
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
      className={`inline-flex items-center justify-center gap-1.5 h-9 px-5 rounded-full text-xs sm:text-[13px] font-semibold border-[1.5px] bg-[#2D533E] text-[#FFFDF9] border-[#232721] dark:bg-[#3D7356] dark:border-[#333931] active:scale-95 transition-all duration-150 shrink-0 ${className}`}
    >
      {saveState === "saving" ? (
        <>
          <SolarLinear.Spinner className="w-3.5 h-3.5 animate-spin" />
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
  onSaveNow,
}: {
  saveState: JournalSaveState;
  lastSavedAt?: string | null;
  onSaveNow: () => void;
}) {
  return (
    <div className="flex justify-center pt-2 pb-4 md:hidden">
      <CompactSaveButton saveState={saveState} onSaveNow={onSaveNow} />
    </div>
  );
}
