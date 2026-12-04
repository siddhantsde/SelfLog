"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import { AuthModal } from "@/components/modals/AuthModal";
import { SettingsDrawer } from "@/components/modals/SettingsDrawer";
import { EyeOff } from "lucide-react";

export type ThemeMode = "auto" | "day" | "night";
export type ResolvedTheme = "day" | "night";

interface AppContextValue {
  themeMode: ThemeMode;
  resolvedTheme: ResolvedTheme;
  setThemeMode: (mode: ThemeMode) => void;
  cycleThemeMode: () => void;
  isAuthModalOpen: boolean;
  openAuthModal: (onSuccess?: () => void) => void;
  closeAuthModal: () => void;
  isSettingsOpen: boolean;
  openSettings: () => void;
  closeSettings: () => void;
  isBlurred: boolean;
  toggleBlur: () => void;
  setIsBlurred: (blurred: boolean) => void;
}

const AppContext = createContext<AppContextValue | null>(null);

function resolveAutoTheme(): ResolvedTheme {
  const hour = new Date().getHours();
  return hour >= 19 || hour < 6 ? "night" : "day";
}

export function AppProviders({ children }: { children: React.ReactNode }) {
  const [themeMode, setThemeModeState] = useState<ThemeMode>("auto");
  const [resolvedTheme, setResolvedTheme] = useState<ResolvedTheme>("day");
  const [isAuthModalOpen, setIsAuthModalOpen] = useState(false);
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [isBlurred, setIsBlurred] = useState(false);
  const [authCallback, setAuthCallback] = useState<(() => void) | null>(null);

  useEffect(() => {
    const saved = window.localStorage.getItem("selflog-theme-mode");
    if (saved === "auto" || saved === "day" || saved === "night") {
      setThemeModeState(saved);
    }
  }, []);

  useEffect(() => {
    const nextResolved: ResolvedTheme =
      themeMode === "auto" ? resolveAutoTheme() : themeMode;
    setResolvedTheme(nextResolved);

    const root = document.documentElement;
    if (nextResolved === "night") {
      root.classList.add("dark");
    } else {
      root.classList.remove("dark");
    }
  }, [themeMode]);

  const setThemeMode = useCallback((mode: ThemeMode) => {
    setThemeModeState(mode);
    window.localStorage.setItem("selflog-theme-mode", mode);
  }, []);

  const cycleThemeMode = useCallback(() => {
    const order: ThemeMode[] = ["auto", "day", "night"];
    const next = order[(order.indexOf(themeMode) + 1) % order.length];
    setThemeMode(next);
  }, [themeMode, setThemeMode]);

  const openAuthModal = useCallback((onSuccess?: () => void) => {
    setAuthCallback(() => onSuccess ?? null);
    setIsAuthModalOpen(true);
  }, []);

  const closeAuthModal = useCallback(() => {
    setIsAuthModalOpen(false);
    setAuthCallback(null);
  }, []);

  const openSettings = useCallback(() => setIsSettingsOpen(true), []);
  const closeSettings = useCallback(() => setIsSettingsOpen(false), []);
  const toggleBlur = useCallback(() => setIsBlurred((prev) => !prev), []);

  const value = useMemo<AppContextValue>(
    () => ({
      themeMode,
      resolvedTheme,
      setThemeMode,
      cycleThemeMode,
      isAuthModalOpen,
      openAuthModal,
      closeAuthModal,
      isSettingsOpen,
      openSettings,
      closeSettings,
      isBlurred,
      toggleBlur,
      setIsBlurred,
    }),
    [
      themeMode,
      resolvedTheme,
      setThemeMode,
      cycleThemeMode,
      isAuthModalOpen,
      openAuthModal,
      closeAuthModal,
      isSettingsOpen,
      openSettings,
      closeSettings,
      isBlurred,
      toggleBlur,
    ]
  );

  return (
    <AppContext.Provider value={value}>
      <div
        className={
          isBlurred
            ? "blur-lg select-none pointer-events-none transition-all duration-200"
            : "transition-all duration-200"
        }
      >
        {children}
      </div>

      {isBlurred && (
        <div className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-black/25 backdrop-blur-md p-6">
          <div className="rounded-[20px] border-[1.25px] border-[var(--sl-border)] bg-[var(--sl-card)] px-8 py-7 text-center max-w-xs w-full flex flex-col items-center gap-4">
            <div className="w-11 h-11 rounded-full border-[1.25px] border-[var(--sl-border)] bg-[#FBE29D] text-[#1F1D1B] flex items-center justify-center">
              <EyeOff className="w-5 h-5" />
            </div>
            <div className="flex flex-col gap-1">
              <h2 className="font-display text-[26px] leading-[32px] text-[var(--sl-ink)]">
                Selflog is veiled
              </h2>
              <p className="text-[13px] text-[var(--sl-muted)]">
                Your private pages are hidden from view.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setIsBlurred(false)}
              className="w-full rounded-full border-[1.25px] border-[var(--sl-border)] bg-[var(--sl-cta)] text-[var(--sl-cta-text)] px-5 py-2.5 text-[13px] font-semibold transition-opacity hover:opacity-90"
            >
              Reveal Pages
            </button>
          </div>
        </div>
      )}

      <AuthModal
        isOpen={isAuthModalOpen}
        onClose={closeAuthModal}
        onSuccess={authCallback}
      />
      <SettingsDrawer isOpen={isSettingsOpen} onClose={closeSettings} />
    </AppContext.Provider>
  );
}

export function useAppContext() {
  const ctx = useContext(AppContext);
  if (!ctx) {
    throw new Error("useAppContext must be used inside AppProviders");
  }
  return ctx;
}
