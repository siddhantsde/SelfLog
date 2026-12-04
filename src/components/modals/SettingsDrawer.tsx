"use client";

import React from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  X,
  Sun,
  Moon,
  Sparkles,
  Lock,
  EyeOff,
  Download,
  CreditCard,
  LogOut,
  LogIn,
} from "lucide-react";
import { useAppContext, ThemeMode } from "@/components/providers/AppProviders";
import { authClient, useSession } from "@/lib/auth-client";
import { useRouter } from "next/navigation";

interface SettingsDrawerProps {
  isOpen: boolean;
  onClose: () => void;
}

export function SettingsDrawer({ isOpen, onClose }: SettingsDrawerProps) {
  const router = useRouter();
  const {
    themeMode,
    setThemeMode,
    toggleBlur,
    openAuthModal,
  } = useAppContext();
  const { data: session } = useSession();

  const handleSignOut = async () => {
    await authClient.signOut();
    onClose();
    router.push("/");
    router.refresh();
  };

  const themeOptions: { value: ThemeMode; label: string; icon: React.ReactNode }[] = [
    { value: "auto", label: "Auto", icon: <Sparkles className="w-3.5 h-3.5" /> },
    { value: "day", label: "Day", icon: <Sun className="w-3.5 h-3.5" /> },
    { value: "night", label: "Night", icon: <Moon className="w-3.5 h-3.5" /> },
  ];

  return (
    <AnimatePresence>
      {isOpen && (
        <div
          className="fixed inset-0 z-50 flex justify-end bg-black/35 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-labelledby="settings-drawer-title"
        >
          <div className="flex-1" onClick={onClose} />
          <motion.aside
            initial={{ x: "100%" }}
            animate={{ x: 0 }}
            exit={{ x: "100%" }}
            transition={{ duration: 0.24, ease: [0.2, 0, 0, 1] }}
            className="w-full max-w-sm h-full bg-[var(--sl-sheet)] border-l-[1.25px] border-[var(--sl-border)] p-6 flex flex-col justify-between overflow-y-auto text-[var(--sl-ink)]"
          >
            <div className="flex flex-col gap-6">
              <div className="flex items-center justify-between">
                <div>
                  <span className="text-[11px] font-semibold uppercase tracking-wider text-[var(--sl-muted)]">
                    Preferences
                  </span>
                  <h2
                    id="settings-drawer-title"
                    className="font-display text-[28px] leading-[34px]"
                  >
                    Settings & Privacy
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={onClose}
                  aria-label="Close settings"
                  className="w-9 h-9 rounded-full border-[1.25px] border-[var(--sl-border)] bg-[var(--sl-card)] flex items-center justify-center hover:opacity-80 transition-opacity"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {/* Theme Switcher */}
              <section className="rounded-[20px] border-[1.25px] border-[var(--sl-border)] bg-[var(--sl-card)] p-4 flex flex-col gap-3">
                <div className="flex items-center justify-between">
                  <span className="text-[14px] font-semibold">Appearance</span>
                  <span className="text-[12px] text-[var(--sl-muted)]">
                    Night starts 7 PM
                  </span>
                </div>
                <div className="grid grid-cols-3 gap-1.5 rounded-full border-[1.25px] border-[var(--sl-border)] bg-[var(--sl-sheet)] p-1">
                  {themeOptions.map((opt) => {
                    const active = themeMode === opt.value;
                    return (
                      <button
                        key={opt.value}
                        type="button"
                        onClick={() => setThemeMode(opt.value)}
                        className={`rounded-full py-1.5 px-2 text-[12px] font-semibold flex items-center justify-center gap-1.5 transition-colors ${
                          active
                            ? "bg-[var(--sl-cta)] text-[var(--sl-cta-text)] border-[1.25px] border-[var(--sl-border)]"
                            : "text-[var(--sl-muted)] hover:text-[var(--sl-ink)]"
                        }`}
                      >
                        {opt.icon}
                        <span>{opt.label}</span>
                      </button>
                    );
                  })}
                </div>
              </section>

              {/* Privacy & Veil */}
              <section className="rounded-[20px] border-[1.25px] border-[var(--sl-border)] bg-[var(--sl-card)] p-4 flex flex-col gap-3">
                <span className="text-[14px] font-semibold">Privacy</span>

                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    toggleBlur();
                  }}
                  className="w-full rounded-[14px] border-[1.25px] border-[var(--sl-border)] bg-[var(--sl-sheet)] px-3.5 py-2.5 flex items-center justify-between text-left hover:opacity-85 transition-opacity"
                >
                  <span className="flex items-center gap-2.5 text-[13px] font-medium">
                    <EyeOff className="w-4 h-4 text-[var(--sl-muted)]" />
                    Instant Blur Screen
                  </span>
                  <span className="text-[11px] font-semibold uppercase tracking-wider text-[var(--sl-muted)]">
                    1-Tap
                  </span>
                </button>

                <div className="rounded-[14px] border border-[var(--sl-border-subtle)] bg-[var(--sl-sheet)] px-3.5 py-2.5 flex items-center justify-between opacity-75">
                  <span className="flex items-center gap-2.5 text-[13px] font-medium">
                    <Lock className="w-4 h-4 text-[var(--sl-muted)]" />
                    4-Digit PIN Lock
                  </span>
                  <span className="text-[11px] font-semibold text-[var(--sl-muted)]">
                    Stage 2
                  </span>
                </div>
              </section>

              {/* Export & Billing */}
              <section className="rounded-[20px] border-[1.25px] border-[var(--sl-border)] bg-[var(--sl-card)] p-4 flex flex-col gap-3">
                <span className="text-[14px] font-semibold">
                  Your Book & Plan
                </span>

                <div className="rounded-[14px] border border-[var(--sl-border-subtle)] bg-[var(--sl-sheet)] px-3.5 py-2.5 flex items-center justify-between opacity-75">
                  <span className="flex items-center gap-2.5 text-[13px] font-medium">
                    <Download className="w-4 h-4 text-[var(--sl-muted)]" />
                    Export (PDF, Markdown, JSON)
                  </span>
                  <span className="text-[11px] font-semibold text-[var(--sl-muted)]">
                    Ready soon
                  </span>
                </div>

                <div className="rounded-[14px] border border-[var(--sl-border-subtle)] bg-[var(--sl-sheet)] px-3.5 py-2.5 flex items-center justify-between opacity-75">
                  <span className="flex items-center gap-2.5 text-[13px] font-medium">
                    <CreditCard className="w-4 h-4 text-[var(--sl-muted)]" />
                    Manage Subscription
                  </span>
                  <span className="text-[11px] font-semibold text-[var(--sl-muted)]">
                    Free Forever
                  </span>
                </div>
              </section>
            </div>

            {/* Account Footer */}
            <div className="pt-6 mt-6 border-t border-[var(--sl-border-subtle)]">
              {session?.user ? (
                <div className="flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-[13px] font-semibold truncate">
                      {session.user.name || "Selflog Writer"}
                    </p>
                    <p className="text-[12px] text-[var(--sl-muted)] truncate">
                      {session.user.email}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={handleSignOut}
                    className="rounded-full border-[1.25px] border-[var(--sl-border)] bg-[var(--sl-card)] px-3.5 py-2 text-[12px] font-semibold flex items-center gap-1.5 hover:opacity-80 transition-opacity shrink-0"
                  >
                    <LogOut className="w-3.5 h-3.5" />
                    Sign Out
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    openAuthModal();
                  }}
                  className="w-full rounded-full border-[1.25px] border-[var(--sl-border)] bg-[var(--sl-cta)] text-[var(--sl-cta-text)] px-4 py-2.5 text-[13px] font-semibold flex items-center justify-center gap-2 hover:opacity-90 transition-opacity"
                >
                  <LogIn className="w-4 h-4" />
                  Sign In to Save to Cloud
                </button>
              )}
            </div>
          </motion.aside>
        </div>
      )}
    </AnimatePresence>
  );
}
