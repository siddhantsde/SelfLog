"use client";

import React from "react";
import { AnimatePresence, motion } from "framer-motion";
import { SolarLinear } from "@/components/icons/SolarIcons";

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
            className="w-full max-w-2xl rounded-[14px] zine-border zine-shadow bg-card-surface p-4 flex flex-col gap-3 text-ink"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="font-handwritten text-[18px] font-semibold text-handwritten-ink">
                {caption}
              </span>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close photo"
                className="w-8 h-8 rounded-full zine-border zine-shadow-sm bg-paper-bg flex items-center justify-center hover:opacity-80"
              >
                <SolarLinear.Close className="w-4 h-4" />
              </button>
            </div>

            <div className="rounded-[10px] zine-border overflow-hidden bg-paper-bg max-h-[65vh] flex items-center justify-center">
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
                  className="inline-flex items-center gap-1.5 rounded-full zine-border zine-shadow-sm bg-paper-bg px-3.5 py-1.5 text-[12px] font-bold hover:opacity-85"
                >
                  <SolarLinear.Refresh className="w-3.5 h-3.5" />
                  Replace
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onDelete();
                  }}
                  className="inline-flex items-center gap-1.5 rounded-full zine-border zine-shadow-sm bg-rail-blush text-ink px-3.5 py-1.5 text-[12px] font-bold hover:opacity-90"
                >
                  <SolarLinear.Trash className="w-3.5 h-3.5" />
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
