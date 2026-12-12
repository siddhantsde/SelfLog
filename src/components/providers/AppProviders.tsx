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
import dynamic from "next/dynamic";
import { AnimatePresence, MotionConfig } from "framer-motion";
import { AuthModal } from "@/components/modals/AuthModal";
import { PinLockShield } from "@/components/modals/PinLockShield";
import { AmbientAudioProvider } from "@/components/providers/AmbientAudioProvider";
import { SmoothScrollProvider } from "@/components/SmoothScrollProvider";
import { useSession } from "@/lib/auth-client";

const SettingsDrawer = dynamic(
  () =>
    import("@/components/modals/SettingsDrawer").then((m) => m.SettingsDrawer),
  { ssr: false }
);
const ProfileModal = dynamic(
  () => import("@/components/modals/ProfileModal").then((m) => m.ProfileModal),
  { ssr: false }
);

export type ThemeMode = "day" | "night";
export type ResolvedTheme = "day" | "night";

export interface CloudSettings {
  plan_tier: "free" | "pro";
  theme_mode: ThemeMode;
  night_start_hour: number;
  timezone: string;
  has_pin: boolean;
  lock_auto_minutes?: number;
  has_recovery?: boolean;
  journal_setup_done: number;
  journal_modules_json: string;
  streak_freezes_available: number;
  avatar_url?: string | null;
  avatar_mascot?: string | null;
  avatar_color?: string;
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
  isProfileOpen: boolean;
  openProfile: () => void;
  closeProfile: () => void;
  lockWithPin: () => void;
  canInstallPwa: boolean;
  promptInstallPwa: () => Promise<void>;
}

const DEFAULT_SETTINGS: CloudSettings = {
  plan_tier: "free",
  theme_mode: "day",
  night_start_hour: 19,
  timezone: "UTC",
  has_pin: false,
  lock_auto_minutes: 0,
  has_recovery: false,
  journal_setup_done: 0,
  journal_modules_json:
    '["mood","day_score","sleep","screen_time","energy","emotions","selfie","photos","voice","story","habits"]',
  streak_freezes_available: 1,
  avatar_url: null,
  avatar_mascot: null,
  avatar_color: "#2D533E",
};

const AppContext = createContext<AppContextValue | null>(null);

const PROTECTED_APP_PATHS = new Set([
  "/home",
  "/journal",
  "/calendar",
  "/analytics",
  "/today",
  "/book",
  "/insights",
]);

function syncDocumentTheme(mode: ThemeMode) {
  if (typeof document === "undefined") return;
  const isDark = mode === "night";
  const root = document.documentElement;
  if (isDark) {
    root.classList.add("dark");
    root.style.colorScheme = "dark";
  } else {
    root.classList.remove("dark");
    root.style.colorScheme = "light only";
  }
  const csMeta = document.querySelector<HTMLMetaElement>(
    'meta[name="color-scheme"]'
  );
  if (csMeta) csMeta.content = isDark ? "dark" : "light only";
  const tcMeta = document.querySelector<HTMLMetaElement>(
    'meta[name="theme-color"]'
  );
  if (tcMeta) tcMeta.content = isDark ? "#121411" : "#F7F6EE";
}

export function AppProviders({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const { data: session } = useSession();

  const [cloudSettings, setCloudSettings] =
    useState<CloudSettings>(DEFAULT_SETTINGS);
  const [settingsLoaded, setSettingsLoaded] = useState(false);
  const [themeMode, setThemeModeState] = useState<ThemeMode>("day");
  const [isAuthModalOpen, setIsAuthModalOpen] = useState(false);
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [isProfileOpen, setIsProfileOpen] = useState(false);
  const [isPinLocked, setIsPinLocked] = useState(false);
  const [authCallback, setAuthCallback] = useState<(() => void) | null>(null);
  const [deferredPrompt, setDeferredPrompt] =
    useState<BeforeInstallPromptEvent | null>(null);

  useEffect(() => {
    const saved = window.localStorage.getItem("selflog_theme");
    if (saved === "dark") {
      setThemeModeState("night");
    } else {
      setThemeModeState("day");
    }
  }, []);

  const userId = session?.user?.id ?? null;

  const refreshCloudSettings = useCallback(async () => {
    try {
      const res = await fetch("/api/settings");
      if (!res.ok) return;
      const data = (await res.json()) as CloudSettings;
      setCloudSettings(data);
      if (data.theme_mode === "day" || data.theme_mode === "night") {
        setThemeModeState(data.theme_mode);
        window.localStorage.setItem(
          "selflog_theme",
          data.theme_mode === "night" ? "dark" : "light"
        );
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
    if (!userId) return;
    const params = new URLSearchParams(window.location.search);
    if (params.get("resetLock") === "1") {
      fetch("/api/lock/reset-after-auth", { method: "POST" })
        .then((res) => {
          if (res.ok) {
            window.sessionStorage.setItem("selflog_pin_unlocked", "1");
            setIsPinLocked(false);
            params.delete("resetLock");
            const nextSearch = params.toString();
            const nextUrl = `${window.location.pathname}${
              nextSearch ? `?${nextSearch}` : ""
            }`;
            window.history.replaceState({}, "", nextUrl);
            refreshCloudSettings();
          }
        })
        .catch(() => {});
    }
  }, [userId, refreshCloudSettings]);

  useEffect(() => {
    const autoMins = cloudSettings.lock_auto_minutes ?? 0;
    if (
      cloudSettings.has_pin &&
      PROTECTED_APP_PATHS.has(pathname) &&
      autoMins !== -1 &&
      window.sessionStorage.getItem("selflog_pin_unlocked") !== "1"
    ) {
      setIsPinLocked(true);
    }
  }, [cloudSettings.has_pin, cloudSettings.lock_auto_minutes, pathname]);

  useEffect(() => {
    const autoMins = cloudSettings.lock_auto_minutes ?? 0;
    if (
      !cloudSettings.has_pin ||
      !PROTECTED_APP_PATHS.has(pathname) ||
      isPinLocked ||
      autoMins <= 0
    ) {
      return;
    }

    const idleMs = autoMins * 60 * 1000;
    let timerId: ReturnType<typeof setTimeout> | null = null;

    const resetIdleTimer = () => {
      if (timerId) clearTimeout(timerId);
      timerId = setTimeout(() => {
        window.sessionStorage.removeItem("selflog_pin_unlocked");
        setIsPinLocked(true);
      }, idleMs);
    };

    resetIdleTimer();
    const events: Array<keyof WindowEventMap> = [
      "pointerdown",
      "keydown",
      "touchstart",
      "scroll",
    ];
    events.forEach((ev) =>
      window.addEventListener(ev, resetIdleTimer, { passive: true })
    );
    return () => {
      if (timerId) clearTimeout(timerId);
      events.forEach((ev) => window.removeEventListener(ev, resetIdleTimer));
    };
  }, [
    cloudSettings.has_pin,
    cloudSettings.lock_auto_minutes,
    pathname,
    isPinLocked,
  ]);

  useEffect(() => {
    syncDocumentTheme(themeMode);
  }, [themeMode]);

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
        timezone: string;
        journal_setup_done: number;
        journal_modules_json: string;
      }>
    ) => {
      setCloudSettings((prev) => ({ ...prev, ...patch }));
      if (patch.theme_mode) {
        setThemeModeState(patch.theme_mode);
        window.localStorage.setItem(
          "selflog_theme",
          patch.theme_mode === "night" ? "dark" : "light"
        );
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
    [userId]
  );

  const setThemeMode = useCallback(
    (mode: ThemeMode) => {
      updateCloudSettings({ theme_mode: mode });
    },
    [updateCloudSettings]
  );

  const cycleThemeMode = useCallback(() => {
    setThemeMode(themeMode === "day" ? "night" : "day");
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
  const openProfile = useCallback(() => setIsProfileOpen(true), []);
  const closeProfile = useCallback(() => setIsProfileOpen(false), []);
  const lockWithPin = useCallback(() => {
    if (cloudSettings.has_pin) {
      window.sessionStorage.removeItem("selflog_pin_unlocked");
      setIsPinLocked(true);
    } else {
      setIsSettingsOpen(true);
    }
  }, [cloudSettings.has_pin]);

  const value = useMemo<AppContextValue>(
    () => ({
      themeMode,
      resolvedTheme: themeMode,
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
      isProfileOpen,
      openProfile,
      closeProfile,
      lockWithPin,
      canInstallPwa: Boolean(deferredPrompt),
      promptInstallPwa,
    }),
    [
      themeMode,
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
      isProfileOpen,
      openProfile,
      closeProfile,
      lockWithPin,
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
        <SmoothScrollProvider />
        <AmbientAudioProvider>{children}</AmbientAudioProvider>

        <AnimatePresence>
          {isPinLocked && (
            <PinLockShield
              hasPin={cloudSettings.has_pin}
              hasRecovery={Boolean(cloudSettings.has_recovery)}
              onUnlock={() => setIsPinLocked(false)}
            />
          )}
        </AnimatePresence>

        <AuthModal
          isOpen={isAuthModalOpen}
          onClose={closeAuthModal}
          onSuccess={authCallback}
        />
        {isSettingsOpen && (
          <SettingsDrawer isOpen={isSettingsOpen} onClose={closeSettings} />
        )}
        {isProfileOpen && (
          <ProfileModal isOpen={isProfileOpen} onClose={closeProfile} />
        )}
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
