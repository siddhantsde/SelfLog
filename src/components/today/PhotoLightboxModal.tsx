"use client";

import React from "react";
import { AnimatePresence, motion } from "framer-motion";
import { X, RefreshCw, Trash2 } from "lucide-react";

interface PhotoLightboxModalProps {
  isOpen: boolean;
  photoUrl: string | null;
  caption: string;
  isClosed: boolean;
  onClose: () => void;
  onReplace: () => void;
  onDelete: () => void;
}

export function PhotoLightboxModal({
  isOpen,
  photoUrl,
  caption,
  isClosed,
  onClose,
  onReplace,
  onDelete,
}: PhotoLightboxModalProps) {
  return (
    <AnimatePresence>
      {isOpen && photoUrl && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={onClose}
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-label="Daily photo preview"
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.96 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.96 }}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-2xl rounded-[20px] border-[1.25px] border-[var(--sl-border)] bg-[var(--sl-card)] p-4 flex flex-col gap-3 text-[var(--sl-ink)]"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-[13px] font-semibold">{caption}</span>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close photo"
                className="w-8 h-8 rounded-full border-[1.25px] border-[var(--sl-border)] bg-[var(--sl-sheet)] flex items-center justify-center hover:opacity-80"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="rounded-[12px] border-[1.25px] border-[var(--sl-border)] overflow-hidden bg-[var(--sl-sheet)] max-h-[65vh] flex items-center justify-center">
              <img
                src={photoUrl}
                alt={caption}
                className="max-h-[65vh] w-auto object-contain"
              />
            </div>

            {!isClosed && (
              <div className="flex items-center justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onReplace();
                  }}
                  className="inline-flex items-center gap-1.5 rounded-full border-[1.25px] border-[var(--sl-border)] bg-[var(--sl-sheet)] px-3.5 py-1.5 text-[12px] font-semibold hover:opacity-85"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  Replace
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onDelete();
                  }}
                  className="inline-flex items-center gap-1.5 rounded-full border-[1.25px] border-[var(--sl-border)] bg-[#F5C6C2] text-[#1F1D1B] px-3.5 py-1.5 text-[12px] font-semibold hover:opacity-90"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  Delete
                </button>
              </div>
            )}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
