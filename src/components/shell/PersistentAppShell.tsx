"use client";

import React, {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { motion } from "framer-motion";
import { SolarDuotone, SolarLinear } from "@/components/icons/SolarIcons";
import { MascotAvatar } from "@/components/profile/MascotAvatars";
import { useAppContext } from "@/components/providers/AppProviders";
import {
  DESK_SOUNDS,
  useAmbientAudio,
} from "@/components/providers/AmbientAudioProvider";
import { useSession } from "@/lib/auth-client";
import { getLocalMonthKey, getLocalTodayKey } from "@/lib/date-utils";
import { prefetchJSON } from "@/lib/client-cache";
import { SILKY_EASE } from "@/components/shell/PageTransition";

export type AppTabId = "home" | "journal" | "calendar" | "analytics";

export interface HeaderSlotState {
  title: string;
  bandVariant: AppTabId;
  headerLeftExtra?: React.ReactNode;
  headerCenter?: React.ReactNode;
  headerRight?: React.ReactNode;
  mobileHeaderExtra?: React.ReactNode;
}

interface AppHeaderContextValue {
  setSlots: (slots: HeaderSlotState) => void;
}

const AppHeaderContext = createContext<AppHeaderContextValue | null>(null);

export function useAppHeaderSlots() {
  return useContext(AppHeaderContext);
}

const NAV_ITEMS = [
  {
    id: "home" as const,
    label: "Home",
    href: "/home",
    LinearIcon: SolarLinear.Home,
    ActiveIcon: SolarDuotone.Home,
  },
  {
    id: "journal" as const,
    label: "Journal",
    href: "/journal",
    LinearIcon: SolarLinear.Journal,
    ActiveIcon: SolarDuotone.Journal,
  },
  {
    id: "calendar" as const,
    label: "Memories",
    href: "/calendar",
    LinearIcon: SolarLinear.Memories,
    ActiveIcon: SolarDuotone.Memories,
  },
  {
    id: "analytics" as const,
    label: "Analytics",
    href: "/analytics",
    LinearIcon: SolarLinear.Analytics,
    ActiveIcon: SolarDuotone.Analytics,
  },
];

function getTabFromPath(pathname: string): AppTabId {
  if (pathname.startsWith("/journal")) return "journal";
  if (pathname.startsWith("/calendar")) return "calendar";
  if (pathname.startsWith("/analytics")) return "analytics";
  return "home";
}

export function PersistentAppShell({
  children,
}: {
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const activeTab = getTabFromPath(pathname);

  const handlePrefetchTab = (tabId: AppTabId, href: string) => {
    router.prefetch(href);
    const today = getLocalTodayKey();
    if (tabId === "home") {
      prefetchJSON(
        `home:overview:${today}`,
        `/api/home/overview?date=${encodeURIComponent(today)}`
      );
    } else if (tabId === "journal") {
      prefetchJSON(
        `journal:day:${today}`,
        `/api/journal?date=${encodeURIComponent(today)}`
      );
    } else if (tabId === "calendar") {
      const m = getLocalMonthKey();
      prefetchJSON(
        `calendar:month:${m}`,
        `/api/book/calendar?month=${encodeURIComponent(m)}`
      );
    } else if (tabId === "analytics") {
      prefetchJSON(
        `analytics:month:${today}`,
        `/api/analytics/dashboard?range=month&today=${encodeURIComponent(today)}`
      );
    }
  };

  const [, setSlots] = useState<HeaderSlotState>({
    title: "",
    bandVariant: activeTab,
  });

  const {
    themeMode,
    cycleThemeMode,
    cloudSettings,
    openSettings,
    openProfile,
  } = useAppContext();
  const { data: session } = useSession();
  const { isPlaying, selectedSound, togglePlay } = useAmbientAudio();
  const activeSoundMeta =
    DESK_SOUNDS.find((s) => s.id === selectedSound) ?? DESK_SOUNDS[0];

  const [streakInfo, setStreakInfo] = useState<{
    streak: number;
    freezes: number;
  }>({ streak: 0, freezes: 1 });
  const [isCollapsed, setIsCollapsed] = useState(false);

  useEffect(() => {
    try {
      if (window.localStorage.getItem("selflog_sidebar_collapsed") === "1") {
        setIsCollapsed(true);
      }
    } catch {
      // ignore storage errors
    }
  }, []);

  const toggleSidebar = () => {
    setIsCollapsed((prev) => {
      const next = !prev;
      try {
        window.localStorage.setItem(
          "selflog_sidebar_collapsed",
          next ? "1" : "0"
        );
      } catch {
        // ignore storage errors
      }
      return next;
    });
  };

  useEffect(() => {
    if (!session?.user) return;
    let cancelled = false;
    const today = new Date().toISOString().slice(0, 10);
    fetch(`/api/home/overview?date=${today}`)
      .then((res) =>
        res.ok
          ? (res.json() as Promise<{
              current_streak?: number;
              streak_freezes_available?: number;
            }>)
          : null
      )
      .then((data) => {
        if (!cancelled && data && typeof data.current_streak === "number") {
          setStreakInfo({
            streak: data.current_streak,
            freezes: data.streak_freezes_available ?? 1,
          });
        }
      })
      .catch(() => {});

    const onStreakEvent = (e: Event) => {
      const detail = (e as CustomEvent<{ streak?: number; freezes?: number }>)
        .detail;
      if (detail && typeof detail.streak === "number") {
        setStreakInfo((prev) => ({
          streak: detail.streak ?? prev.streak,
          freezes: detail.freezes ?? prev.freezes,
        }));
      }
    };
    window.addEventListener("selflog:streak-updated", onStreakEvent);
    return () => {
      cancelled = true;
      window.removeEventListener("selflog:streak-updated", onStreakEvent);
    };
  }, [session?.user]);

  const themeLabel = themeMode === "day" ? "Light" : "Dark";

  const firstName =
    session?.user?.name?.trim().split(/\s+/)[0] ||
    session?.user?.email?.split("@")[0] ||
    "Guest";

  const headerCtxValue = useMemo<AppHeaderContextValue>(
    () => ({ setSlots }),
    []
  );

  return (
    <AppHeaderContext.Provider value={headerCtxValue}>
      <div className="min-h-[100dvh] w-full flex bg-paper-bg text-ink transition-colors duration-200">
        {/* Persistent Desktop Left Sidebar (224px expanded / 68px collapsed) */}
        <aside
          className={`relative hidden md:flex shrink-0 h-[100dvh] sticky top-0 z-30 sidebar-paper border-r-[1.5px] border-outline flex-col justify-between transition-[width] duration-200 ease-out ${
            isCollapsed
              ? "w-[68px] min-w-[68px] max-w-[68px] px-2 py-4"
              : "w-[224px] min-w-[224px] max-w-[224px] p-4"
          }`}
        >
          {/* Stable Edge-Docked Collapse / Expand Toggle */}
          <button
            type="button"
            onClick={toggleSidebar}
            aria-label={isCollapsed ? "Expand sidebar" : "Collapse sidebar"}
            title={isCollapsed ? "Expand sidebar" : "Collapse sidebar"}
            className="absolute -right-3.5 top-5 z-30 w-7 h-7 rounded-full bg-card-surface text-ink zine-border zine-shadow-sm flex items-center justify-center hover:bg-marigold hover:text-on-marigold transition-colors"
          >
            <SolarLinear.ChevronLeft
              className={`w-3.5 h-3.5 transition-transform duration-200 ${
                isCollapsed ? "rotate-180" : "rotate-0"
              }`}
            />
          </button>

          <div className="flex flex-col gap-5">
            {/* 1. Top: Brand Mark (-> /home) */}
            <div
              className={`flex items-center h-8 ${
                isCollapsed ? "justify-center" : "px-1"
              }`}
            >
              <Link
                href="/home"
                className="relative flex items-center gap-2.5 group"
              >
                <span
                  className="w-7 h-7 rounded-full bg-marigold zine-border flex items-center justify-center zine-shadow-sm shrink-0 transition-transform group-hover:-rotate-6"
                  aria-hidden="true"
                >
                  <span className="w-2.5 h-2.5 rounded-full bg-ink" />
                </span>
                {!isCollapsed && (
                  <span className="font-headline text-[22px] leading-[28px] font-semibold text-ink tracking-[-0.025em] whitespace-nowrap">
                    Selflog
                  </span>
                )}
                {isCollapsed && (
                  <span className="pointer-events-none opacity-0 group-hover:opacity-100 translate-x-1 group-hover:translate-x-0 transition-[opacity,transform] duration-150 absolute left-[calc(100%+12px)] top-1/2 -translate-y-1/2 z-50 whitespace-nowrap rounded-full bg-card-surface text-ink zine-border zine-shadow-sm px-3 py-1 text-[11px] font-bold">
                    Selflog
                  </span>
                )}
              </Link>
            </div>

            <nav
              aria-label="Workspace navigation"
              className="flex flex-col gap-1.5"
            >
              {NAV_ITEMS.map((item) => {
                const Icon = activeTab === item.id ? item.ActiveIcon : item.LinearIcon;
                const isActive = activeTab === item.id;
                return (
                  <Link
                    key={item.id}
                    href={item.href}
                    prefetch={true}
                    onMouseEnter={() => handlePrefetchTab(item.id, item.href)}
                    onFocus={() => handlePrefetchTab(item.id, item.href)}
                    aria-current={isActive ? "page" : undefined}
                    aria-label={item.label}
                    className={`group relative h-[42px] flex items-center rounded-full text-[13px] font-bold tracking-[0.01em] transition-colors ${
                      isCollapsed ? "justify-center px-0" : "gap-3 px-3.5"
                    } ${
                      isActive
                        ? "text-on-marigold"
                        : "text-ink hover:bg-card-surface"
                    }`}
                  >
                    {isActive && (
                      <motion.span
                        layoutId="activeNavPillDesktop"
                        className="absolute inset-0 rounded-full bg-marigold zine-border zine-shadow-sm"
                        transition={{ duration: 0.24, ease: SILKY_EASE }}
                      />
                    )}
                    <Icon
                      className="relative z-10 w-[19px] h-[19px] shrink-0"
                    />
                    {!isCollapsed && (
                      <span className="relative z-10 whitespace-nowrap">
                        {item.label}
                      </span>
                    )}
                    {isCollapsed && (
                      <span className="pointer-events-none opacity-0 group-hover:opacity-100 translate-x-1 group-hover:translate-x-0 transition-[opacity,transform] duration-150 absolute left-[calc(100%+12px)] top-1/2 -translate-y-1/2 z-50 whitespace-nowrap rounded-full bg-card-surface text-ink zine-border zine-shadow-sm px-3 py-1 text-[11px] font-bold">
                        {item.label}
                      </span>
                    )}
                  </Link>
                );
              })}
            </nav>
          </div>

          <div className="flex flex-col gap-3">
            {/* Persistent Mini Audio Indicator (visible only when Desk Sounds are playing) */}
            {isPlaying && (
              <button
                type="button"
                onClick={togglePlay}
                aria-label={`Pause ${activeSoundMeta.label} desk sound`}
                className={`group relative rounded-[12px] bg-rail-blush text-ink zine-border zine-shadow-sm flex items-center transition-colors hover:bg-marigold ${
                  isCollapsed
                    ? "w-10 h-10 mx-auto justify-center p-0"
                    : "px-3 py-2 justify-between gap-2"
                }`}
              >
                <div className="flex items-center gap-2 min-w-0">
                  <div
                    className="flex items-end gap-0.5 h-3.5 shrink-0"
                    aria-hidden="true"
                  >
                    <span className="w-0.5 h-2 bg-forest rounded-full animate-pulse" />
                    <span
                      className="w-0.5 h-3.5 bg-forest rounded-full animate-pulse"
                      style={{ animationDelay: "120ms" }}
                    />
                    <span
                      className="w-0.5 h-2.5 bg-forest rounded-full animate-pulse"
                      style={{ animationDelay: "240ms" }}
                    />
                  </div>
                  {!isCollapsed && (
                    <span className="text-[11px] font-bold truncate">
                      {activeSoundMeta.emoji} {activeSoundMeta.label}
                    </span>
                  )}
                </div>

                {!isCollapsed && (
                  <span className="w-6 h-6 rounded-full bg-card-surface zine-border flex items-center justify-center shrink-0">
                    {isPlaying ? (
                      <SolarLinear.Pause className="w-3 h-3" />
                    ) : (
                      <SolarLinear.Play className="w-3 h-3 ml-0.5" />
                    )}
                  </span>
                )}

                {isCollapsed && (
                  <span className="pointer-events-none opacity-0 group-hover:opacity-100 translate-x-1 group-hover:translate-x-0 transition-[opacity,transform] duration-150 absolute left-[calc(100%+12px)] top-1/2 -translate-y-1/2 z-50 whitespace-nowrap rounded-full bg-card-surface text-ink zine-border zine-shadow-sm px-3 py-1 text-[11px] font-bold">
                    {activeSoundMeta.label} · Tap to Pause
                  </span>
                )}
              </button>
            )}

            <div
              className={`group relative rounded-[14px] bg-sage text-on-sage zine-border zine-shadow-sm flex items-center ${
                isCollapsed
                  ? "w-10 h-10 mx-auto justify-center p-0"
                  : "px-3 py-2.5 gap-2.5"
              }`}
            >
              <div className="w-7 h-7 rounded-full bg-card-surface zine-border flex items-center justify-center shrink-0">
                <SolarDuotone.Fire className="w-4 h-4 text-[#D97706]" />
              </div>
              {!isCollapsed && (
                <span className="text-[11.5px] font-bold tracking-[0.01em] text-on-sage tabular-nums whitespace-nowrap">
                  {streakInfo.streak}d streak · {streakInfo.freezes} freeze
                </span>
              )}
              {isCollapsed && (
                <span className="pointer-events-none opacity-0 group-hover:opacity-100 translate-x-1 group-hover:translate-x-0 transition-all duration-150 absolute left-[calc(100%+12px)] top-1/2 -translate-y-1/2 z-50 whitespace-nowrap rounded-full bg-card-surface text-ink zine-border zine-shadow-sm px-3 py-1 text-[11px] font-bold tabular-nums">
                  {streakInfo.streak}-day streak
                </span>
              )}
            </div>

            <div
              className={`flex items-center pt-2 border-t border-paper-grid ${
                isCollapsed ? "flex-col gap-2" : "justify-between"
              }`}
            >
              {/* Avatar Circle -> Profile Popup Modal */}
              <button
                type="button"
                onClick={openProfile}
                aria-label="Open profile"
                className="group relative w-8 h-8 rounded-full zine-border zine-shadow-sm overflow-hidden flex items-center justify-center shrink-0 hover:scale-105 transition-transform bg-card-surface"
              >
                {cloudSettings.avatar_url ? (
                  <img
                    src={cloudSettings.avatar_url}
                    alt={firstName}
                    className="w-full h-full object-cover"
                  />
                ) : cloudSettings.avatar_mascot ? (
                  <MascotAvatar
                    mascotId={cloudSettings.avatar_mascot}
                    size={28}
                  />
                ) : (
                  <span
                    style={{
                      backgroundColor: cloudSettings.avatar_color || "#2D533E",
                    }}
                    className="w-full h-full flex items-center justify-center text-[12px] font-bold text-white"
                  >
                    {firstName.charAt(0).toUpperCase()}
                  </span>
                )}
                {isCollapsed && (
                  <span className="pointer-events-none opacity-0 group-hover:opacity-100 translate-x-1 group-hover:translate-x-0 transition-[opacity,transform] duration-150 absolute left-[calc(100%+12px)] top-1/2 -translate-y-1/2 z-50 whitespace-nowrap rounded-full bg-card-surface text-ink zine-border zine-shadow-sm px-3 py-1 text-[11px] font-bold">
                    Profile
                  </span>
                )}
              </button>

              <div
                className={`flex items-center ${
                  isCollapsed ? "flex-col gap-1.5" : "gap-1.5"
                }`}
              >
                <button
                  type="button"
                  onClick={cycleThemeMode}
                  aria-label={`Theme mode: ${themeLabel}. Switch mode`}
                  className="group relative inline-flex items-center justify-center w-8 h-8 rounded-full bg-card-surface text-ink zine-border zine-shadow-sm active:translate-x-[1px] active:translate-y-[1px] active:shadow-none transition-transform"
                >
                  {themeMode === "day" ? (
                    <SolarLinear.Sun className="w-4 h-4" />
                  ) : (
                    <SolarDuotone.Moon className="w-4 h-4 text-marigold" />
                  )}
                  {isCollapsed && (
                    <span className="pointer-events-none opacity-0 group-hover:opacity-100 translate-x-1 group-hover:translate-x-0 transition-[opacity,transform] duration-150 absolute left-[calc(100%+12px)] top-1/2 -translate-y-1/2 z-50 whitespace-nowrap rounded-full bg-card-surface text-ink zine-border zine-shadow-sm px-3 py-1 text-[11px] font-bold">
                      Theme: {themeLabel}
                    </span>
                  )}
                </button>
                <button
                  type="button"
                  onClick={openSettings}
                  aria-label="Settings"
                  className="group relative inline-flex items-center justify-center w-8 h-8 rounded-full bg-card-surface text-ink zine-border zine-shadow-sm active:translate-x-[1px] active:translate-y-[1px] active:shadow-none transition-transform"
                >
                  <SolarLinear.Settings className="w-4 h-4" />
                  {isCollapsed && (
                    <span className="pointer-events-none opacity-0 group-hover:opacity-100 translate-x-1 group-hover:translate-x-0 transition-[opacity,transform] duration-150 absolute left-[calc(100%+12px)] top-1/2 -translate-y-1/2 z-50 whitespace-nowrap rounded-full bg-card-surface text-ink zine-border zine-shadow-sm px-3 py-1 text-[11px] font-bold">
                      Settings
                    </span>
                  )}
                </button>
              </div>
            </div>
          </div>
        </aside>

        {/* Main Graph-Paper Workspace */}
        <main className="flex-1 graph-paper-bg min-h-screen min-w-0 px-4 sm:px-6 md:px-10 pt-4 sm:pt-6 md:pt-8 pb-24 md:pb-12 transition-colors duration-200">
          <div className="max-w-[1080px] mx-auto w-full">
            {/* Persistent Mobile Top Header Bar (< md) — Available on Every Page */}
            <header className="md:hidden flex items-center justify-between mb-4">
              <Link href="/home" className="flex items-center gap-2">
                <span
                  className="w-6 h-6 rounded-full bg-marigold zine-border flex items-center justify-center zine-shadow-sm"
                  aria-hidden="true"
                >
                  <span className="w-2 h-2 rounded-full bg-ink" />
                </span>
                <span className="font-headline text-[21px] leading-[26px] font-semibold text-ink tracking-[-0.025em]">
                  Selflog
                </span>
              </Link>

              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={cycleThemeMode}
                  aria-label="Toggle light or dark mode"
                  className="inline-flex items-center justify-center w-9 h-9 rounded-full bg-card-surface text-ink zine-border zine-shadow-sm active:translate-x-[1px] active:translate-y-[1px] active:shadow-none transition-transform"
                >
                  {themeMode === "day" ? (
                    <SolarLinear.Sun className="w-4 h-4" />
                  ) : (
                    <SolarDuotone.Moon className="w-4 h-4 text-marigold" />
                  )}
                </button>
                <button
                  type="button"
                  onClick={openSettings}
                  aria-label="Settings"
                  className="inline-flex items-center justify-center w-9 h-9 rounded-full bg-card-surface text-ink zine-border zine-shadow-sm active:translate-x-[1px] active:translate-y-[1px] active:shadow-none transition-transform"
                >
                  <SolarLinear.Settings className="w-4 h-4" />
                </button>
                {session?.user && (
                  <button
                    type="button"
                    onClick={openProfile}
                    aria-label="Open profile"
                    className="w-9 h-9 rounded-full zine-border zine-shadow-sm bg-card-surface overflow-hidden flex items-center justify-center shrink-0 active:translate-x-[1px] active:translate-y-[1px] active:shadow-none transition-transform"
                  >
                    {cloudSettings.avatar_url ? (
                      <img
                        src={cloudSettings.avatar_url}
                        alt={firstName}
                        className="w-full h-full object-cover"
                      />
                    ) : cloudSettings.avatar_mascot ? (
                      <MascotAvatar
                        mascotId={cloudSettings.avatar_mascot}
                        size={30}
                      />
                    ) : (
                      <span
                        style={{
                          backgroundColor:
                            cloudSettings.avatar_color || "#2D533E",
                        }}
                        className="w-full h-full flex items-center justify-center text-[13px] font-bold text-white"
                      >
                        {firstName.charAt(0).toUpperCase()}
                      </span>
                    )}
                  </button>
                )}
              </div>
            </header>

            {children}
          </div>
        </main>

        {/* Mobile Persistent Bottom Navigation Bar (< md) */}
        <nav
          aria-label="Primary navigation"
          className="md:hidden fixed bottom-0 left-0 right-0 z-30 bg-card-surface border-t-[1.5px] border-outline px-3 py-2 grid grid-cols-4 gap-1 items-center transition-colors duration-200"
        >
          {NAV_ITEMS.map((item) => {
            const Icon = activeTab === item.id ? item.ActiveIcon : item.LinearIcon;
            const isActive = activeTab === item.id;
            return (
              <Link
                key={item.id}
                href={item.href}
                prefetch={true}
                aria-current={isActive ? "page" : undefined}
                className={`relative flex flex-col items-center justify-center gap-0.5 py-1.5 px-2 rounded-[10px] transition-colors ${
                  isActive
                    ? "text-on-marigold"
                    : "text-ink hover:bg-paper-bg"
                }`}
              >
                {isActive && (
                  <motion.span
                    layoutId="activeNavPillMobile"
                    className="absolute inset-0 rounded-[10px] bg-marigold zine-border zine-shadow-sm"
                    transition={{ duration: 0.24, ease: SILKY_EASE }}
                  />
                )}
                <Icon
                  className="relative z-10 w-[18px] h-[18px]"
                />
                <span className="relative z-10 text-[11px] font-bold leading-none tracking-[0.02em]">
                  {item.label}
                </span>
              </Link>
            );
          })}
        </nav>
      </div>
    </AppHeaderContext.Provider>
  );
}
