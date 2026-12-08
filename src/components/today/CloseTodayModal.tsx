"use client";

import React, { useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { SolarDuotone, SolarLinear } from "@/components/icons/SolarIcons";

interface TaskSummaryItem {
  id: string;
  title: string;
  isCompleted: number;
}

interface CloseTodayModalProps {
  isOpen: boolean;
  displayDate: string;
  tasks: TaskSummaryItem[];
  onClose: () => void;
  onConfirmClose: () => Promise<boolean>;
}

export function CloseTodayModal({
  isOpen,
  displayDate,
  tasks,
  onClose,
  onConfirmClose,
}: CloseTodayModalProps) {
  const [phase, setPhase] = useState<"review" | "sealing" | "stamped">(
    "review"
  );
  const [error, setError] = useState<string | null>(null);

  const completedTasks = tasks.filter((t) => t.isCompleted === 1);
  const unfinishedTasks = tasks.filter((t) => t.isCompleted === 0);

  const handleSeal = async () => {
    setError(null);
    setPhase("sealing");
    const ok = await onConfirmClose();
    if (!ok) {
      setPhase("review");
      setError("Could not close today's page. Please try again.");
      return;
    }
    setPhase("stamped");
    setTimeout(() => {
      onClose();
      setTimeout(() => setPhase("review"), 250);
    }, 1800);
  };

  const handleBackdropClose = () => {
    if (phase === "sealing" || phase === "stamped") return;
    setError(null);
    onClose();
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/45 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-labelledby="close-today-title"
          onClick={handleBackdropClose}
        >
          <motion.div
            initial={{ opacity: 0, y: 14, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 10, scale: 0.97 }}
            transition={{ duration: 0.24, ease: [0.2, 0, 0, 1] }}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-[20px] border-[1.25px] border-[var(--sl-border)] bg-[var(--sl-card)] p-6 sm:p-7 text-[var(--sl-ink)]"
          >
            {phase === "stamped" ? (
              <motion.div
                initial={{ opacity: 0, scale: 0.9 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ duration: 0.35, ease: [0.2, 0, 0, 1] }}
                className="py-8 flex flex-col items-center text-center gap-4"
              >
                <motion.div
                  initial={{ scale: 1.4, rotate: -8, opacity: 0 }}
                  animate={{ scale: 1, rotate: 0, opacity: 1 }}
                  transition={{
                    type: "spring",
                    stiffness: 260,
                    damping: 20,
                  }}
                  className="w-14 h-14 rounded-full border-[1.5px] border-[var(--sl-border)] bg-[#C5E3D3] text-[#1F1D1B] flex items-center justify-center"
                >
                  <SolarLinear.BookCheck className="w-6 h-6" />
                </motion.div>
                <div className="flex flex-col gap-1.5">
                  <span className="text-[11px] font-semibold uppercase tracking-widest text-[var(--sl-muted)]">
                    Page Sealed
                  </span>
                  <h2
                    id="close-today-title"
                    className="font-display text-[28px] leading-[34px]"
                  >
                    {displayDate} — Closed. Rest well.
                  </h2>
                </div>
              </motion.div>
            ) : (
              <div className="flex flex-col gap-5">
                <div className="flex items-start justify-between gap-4">
                  <div className="flex flex-col gap-1">
                    <span className="text-[11px] font-semibold uppercase tracking-wider text-[var(--sl-muted)] flex items-center gap-1.5">
                      <SolarDuotone.Moon className="w-3.5 h-3.5" />
                      Evening Shutdown
                    </span>
                    <h2
                      id="close-today-title"
                      className="font-display text-[28px] leading-[34px]"
                    >
                      Close {displayDate}
                    </h2>
                  </div>
                  <button
                    type="button"
                    onClick={handleBackdropClose}
                    aria-label="Cancel"
                    className="w-9 h-9 rounded-full border-[1.25px] border-[var(--sl-border)] bg-[var(--sl-sheet)] flex items-center justify-center hover:opacity-80"
                  >
                    <SolarLinear.Close className="w-4 h-4" />
                  </button>
                </div>

                {/* Task Completion Summary */}
                <div className="rounded-[16px] border-[1.25px] border-[var(--sl-border)] bg-[var(--sl-sheet)] p-4 flex flex-col gap-3">
                  <div className="flex items-center justify-between">
                    <span className="text-[13px] font-semibold flex items-center gap-2">
                      <span className="w-5 h-5 rounded-full bg-[#C5E3D3] border border-[#1F1D1B] text-[#1F1D1B] flex items-center justify-center">
                        <SolarLinear.Check className="w-3 h-3" strokeWidth={2.5} />
                      </span>
                      {completedTasks.length}{" "}
                      {completedTasks.length === 1 ? "task" : "tasks"} completed
                      today
                    </span>
                  </div>

                  {unfinishedTasks.length > 0 ? (
                    <div className="pt-2.5 border-t border-[var(--sl-border-subtle)] flex flex-col gap-2">
                      <p className="text-[12px] text-[var(--sl-muted)]">
                        {unfinishedTasks.length} unfinished{" "}
                        {unfinishedTasks.length === 1 ? "task" : "tasks"} will
                        move quietly to tomorrow:
                      </p>
                      <ul className="flex flex-col gap-1.5">
                        {unfinishedTasks.map((t) => (
                          <li
                            key={t.id}
                            className="text-[13px] flex items-center gap-2 text-[var(--sl-ink)]"
                          >
                            <SolarLinear.ArrowRight className="w-3.5 h-3.5 text-[var(--sl-muted)] shrink-0" />
                            <span className="truncate">{t.title}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  ) : (
                    <p className="text-[12px] text-[var(--sl-muted)] pt-1">
                      Your list is clear for tomorrow.
                    </p>
                  )}
                </div>

                {error && (
                  <p className="text-[12px] font-medium text-[#E88D67]">
                    {error}
                  </p>
                )}

                <div className="flex items-center justify-end gap-2.5">
                  <button
                    type="button"
                    onClick={handleBackdropClose}
                    className="rounded-full border-[1.25px] border-[var(--sl-border)] bg-[var(--sl-sheet)] px-4 py-2.5 text-[13px] font-semibold hover:opacity-85"
                  >
                    Keep Writing
                  </button>
                  <button
                    type="button"
                    onClick={handleSeal}
                    disabled={phase === "sealing"}
                    className="rounded-full border-[1.25px] border-[var(--sl-border)] bg-[var(--sl-cta)] text-[var(--sl-cta-text)] px-5 py-2.5 text-[13px] font-semibold hover:opacity-90 disabled:opacity-60"
                  >
                    {phase === "sealing" ? "Sealing..." : "Seal Today's Page"}
                  </button>
                </div>
              </div>
            )}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
