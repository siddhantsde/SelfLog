"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import { usePathname } from "next/navigation";
import { AnimatePresence, MotionConfig } from "framer-motion";
import { AuthModal } from "@/components/modals/AuthModal";
import { SettingsDrawer } from "@/components/modals/SettingsDrawer";
import { PinLockShield } from "@/components/modals/PinLockShield";
import { AmbientAudioProvider } from "@/components/providers/AmbientAudioProvider";
import { useSession } from "@/lib/auth-client";

export type ThemeMode = "auto" | "day" | "night";
export type ResolvedTheme = "day" | "night";

export interface CloudSettings {
  plan_tier: "free" | "pro";
  theme_mode: ThemeMode;
  night_start_hour: number;
  global_silent_paper: number;
  timezone: string;
  has_pin: boolean;
  journal_setup_done: number;
  journal_modules_json: string;
  streak_freezes_available: number;
}

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

interface AppContextValue {
  themeMode: ThemeMode;
  resolvedTheme: ResolvedTheme;
  setThemeMode: (mode: ThemeMode) => void;
  cycleThemeMode: () => void;
  cloudSettings: CloudSettings;
  updateCloudSettings: (
    patch: Partial<{
      theme_mode: ThemeMode;
      night_start_hour: number;
      global_silent_paper: number;
      timezone: string;
      journal_setup_done: number;
      journal_modules_json: string;
    }>
  ) => Promise<void>;
  settingsLoaded: boolean;
  refreshCloudSettings: () => Promise<void>;
  isAuthModalOpen: boolean;
  openAuthModal: (onSuccess?: () => void) => void;
  closeAuthModal: () => void;
  isSettingsOpen: boolean;
  openSettings: () => void;
  closeSettings: () => void;
  isBlurred: boolean;
  toggleBlur: () => void;
  setIsBlurred: (blurred: boolean) => void;
  canInstallPwa: boolean;
  promptInstallPwa: () => Promise<void>;
}

const DEFAULT_SETTINGS: CloudSettings = {
  plan_tier: "free",
  theme_mode: "auto",
  night_start_hour: 19,
  global_silent_paper: 0,
  timezone: "UTC",
  has_pin: false,
  journal_setup_done: 0,
  journal_modules_json:
    '["mood","day_score","sleep","screen_time","energy","emotions","selfie","photos","voice","story","habits"]',
  streak_freezes_available: 1,
};

const AppContext = createContext<AppContextValue | null>(null);

function resolveAutoTheme(nightStartHour: number): ResolvedTheme {
  const hour = new Date().getHours();
  return hour >= nightStartHour || hour < 6 ? "night" : "day";
}

const PROTECTED_APP_PATHS = new Set([
  "/home",
  "/journal",
  "/calendar",
  "/analytics",
  "/today",
  "/book",
  "/insights",
]);

export function AppProviders({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const { data: session } = useSession();

  const [cloudSettings, setCloudSettings] =
    useState<CloudSettings>(DEFAULT_SETTINGS);
  const [settingsLoaded, setSettingsLoaded] = useState(false);
  const [themeMode, setThemeModeState] = useState<ThemeMode>("auto");
  const [resolvedTheme, setResolvedTheme] = useState<ResolvedTheme>("day");
  const [isAuthModalOpen, setIsAuthModalOpen] = useState(false);
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [isBlurred, setIsBlurred] = useState(false);
  const [authCallback, setAuthCallback] = useState<(() => void) | null>(null);
  const [deferredPrompt, setDeferredPrompt] =
    useState<BeforeInstallPromptEvent | null>(null);

  useEffect(() => {
    const saved = window.localStorage.getItem("selflog-theme-mode");
    if (saved === "auto" || saved === "day" || saved === "night") {
      setThemeModeState(saved);
    }
  }, []);

  const userId = session?.user?.id ?? null;

  const refreshCloudSettings = useCallback(async () => {
    try {
      const res = await fetch("/api/settings");
      if (!res.ok) return;
      const data = (await res.json()) as CloudSettings;
      setCloudSettings(data);
      if (
        data.theme_mode === "auto" ||
        data.theme_mode === "day" ||
        data.theme_mode === "night"
      ) {
        setThemeModeState(data.theme_mode);
        window.localStorage.setItem("selflog-theme-mode", data.theme_mode);
      }
      setSettingsLoaded(true);
    } catch {
      // ignore offline or temporary errors silently
    }
  }, []);

  useEffect(() => {
    if (userId) {
      refreshCloudSettings();
    } else {
      setCloudSettings(DEFAULT_SETTINGS);
      setSettingsLoaded(false);
    }
  }, [userId, refreshCloudSettings]);

  useEffect(() => {
    if (
      cloudSettings.has_pin &&
      PROTECTED_APP_PATHS.has(pathname) &&
      window.sessionStorage.getItem("selflog_pin_unlocked") !== "1"
    ) {
      setIsBlurred(true);
    }
  }, [cloudSettings.has_pin, pathname]);

  useEffect(() => {
    const nextResolved: ResolvedTheme =
      themeMode === "auto"
        ? resolveAutoTheme(cloudSettings.night_start_hour)
        : themeMode;
    setResolvedTheme(nextResolved);

    const root = document.documentElement;
    if (nextResolved === "night") {
      root.classList.add("dark");
    } else {
      root.classList.remove("dark");
    }
  }, [themeMode, cloudSettings.night_start_hour]);

  // Shift + L desktop shortcut for instant blur lock
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.shiftKey && e.key.toLowerCase() === "l") {
        const tag = (e.target as HTMLElement | null)?.tagName;
        if (tag === "INPUT" || tag === "TEXTAREA") return;
        e.preventDefault();
        setIsBlurred((prev) => !prev);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  // PWA beforeinstallprompt listener
  useEffect(() => {
    const handler = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
    };
    window.addEventListener("beforeinstallprompt", handler);
    return () => window.removeEventListener("beforeinstallprompt", handler);
  }, []);

  const promptInstallPwa = useCallback(async () => {
    if (!deferredPrompt) return;
    await deferredPrompt.prompt();
    await deferredPrompt.userChoice;
    setDeferredPrompt(null);
  }, [deferredPrompt]);

  const updateCloudSettings = useCallback(
    async (
      patch: Partial<{
        theme_mode: ThemeMode;
        night_start_hour: number;
        global_silent_paper: number;
        timezone: string;
        journal_setup_done: number;
        journal_modules_json: string;
      }>
    ) => {
      setCloudSettings((prev) => ({ ...prev, ...patch }));
      if (patch.theme_mode) {
        setThemeModeState(patch.theme_mode);
        window.localStorage.setItem("selflog-theme-mode", patch.theme_mode);
      }
      if (!session?.user) return;
      try {
        const res = await fetch("/api/settings", {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(patch),
        });
        if (res.ok) {
          const updated = (await res.json()) as CloudSettings;
          setCloudSettings(updated);
        }
      } catch {
        // keep optimistic local state
      }
    },
    [session?.user]
  );

  const setThemeMode = useCallback(
    (mode: ThemeMode) => {
      updateCloudSettings({ theme_mode: mode });
    },
    [updateCloudSettings]
  );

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
      cloudSettings,
      settingsLoaded,
      updateCloudSettings,
      refreshCloudSettings,
      isAuthModalOpen,
      openAuthModal,
      closeAuthModal,
      isSettingsOpen,
      openSettings,
      closeSettings,
      isBlurred,
      toggleBlur,
      setIsBlurred,
      canInstallPwa: Boolean(deferredPrompt),
      promptInstallPwa,
    }),
    [
      themeMode,
      resolvedTheme,
      setThemeMode,
      cycleThemeMode,
      cloudSettings,
      settingsLoaded,
      updateCloudSettings,
      refreshCloudSettings,
      isAuthModalOpen,
      openAuthModal,
      closeAuthModal,
      isSettingsOpen,
      openSettings,
      closeSettings,
      isBlurred,
      toggleBlur,
      deferredPrompt,
      promptInstallPwa,
    ]
  );

  return (
    <MotionConfig
      reducedMotion="user"
      transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
    >
      <AppContext.Provider value={value}>
        <AmbientAudioProvider>
          <div
            className={
              isBlurred
                ? "blur-xl select-none pointer-events-none transition-all duration-300"
                : "transition-all duration-300"
            }
          >
            {children}
          </div>
        </AmbientAudioProvider>

        <AnimatePresence>
          {isBlurred && (
            <PinLockShield
              hasPin={cloudSettings.has_pin}
              onUnlock={() => setIsBlurred(false)}
            />
          )}
        </AnimatePresence>

        <AuthModal
          isOpen={isAuthModalOpen}
          onClose={closeAuthModal}
          onSuccess={authCallback}
        />
        <SettingsDrawer isOpen={isSettingsOpen} onClose={closeSettings} />
      </AppContext.Provider>
    </MotionConfig>
  );
}

export function useAppContext() {
  const ctx = useContext(AppContext);
  if (!ctx) {
    throw new Error("useAppContext must be used inside AppProviders");
  }
  return ctx;
}
