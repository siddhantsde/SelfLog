"use client";

import React, {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { motion } from "framer-motion";
import {
  Home,
  PenLine,
  CalendarDays,
  BarChart3,
  Settings,
  Sun,
  Moon,
  Sparkles,
  Lock,
  Mic,
  Flame,
} from "lucide-react";
import { useAppContext } from "@/components/providers/AppProviders";
import { useSession } from "@/lib/auth-client";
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
  { id: "home" as const, label: "Home", href: "/home", icon: Home },
  { id: "journal" as const, label: "Journal", href: "/journal", icon: PenLine },
  {
    id: "calendar" as const,
    label: "Calendar",
    href: "/calendar",
    icon: CalendarDays,
  },
  {
    id: "analytics" as const,
    label: "Analytics",
    href: "/analytics",
    icon: BarChart3,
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
  const activeTab = getTabFromPath(pathname);

  const [, setSlots] = useState<HeaderSlotState>({
    title: "",
    bandVariant: activeTab,
  });

  const {
    themeMode,
    resolvedTheme,
    cycleThemeMode,
    openSettings,
    openAuthModal,
    toggleBlur,
  } = useAppContext();
  const { data: session } = useSession();

  const [streakInfo, setStreakInfo] = useState<{
    streak: number;
    freezes: number;
  }>({ streak: 0, freezes: 1 });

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

  const themeLabel =
    themeMode === "auto" ? "Auto" : themeMode === "day" ? "Day" : "Night";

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
      <div className="min-h-screen w-full flex bg-paper-bg text-ink transition-colors duration-200">
        {/* Persistent Desktop Left Sidebar (244px, locked width) */}
        <aside className="hidden md:flex w-[244px] min-w-[244px] max-w-[244px] shrink-0 h-screen sticky top-0 sidebar-paper border-r-[1.5px] border-outline flex-col justify-between p-5 transition-colors duration-200">
          <div className="flex flex-col gap-6">
            <Link href="/" className="flex items-center gap-2.5 px-1 group">
              <span
                className="w-7 h-7 rounded-full bg-marigold zine-border flex items-center justify-center zine-shadow-sm transition-transform group-hover:-rotate-6"
                aria-hidden="true"
              >
                <span className="w-2.5 h-2.5 rounded-full bg-ink" />
              </span>
              <span className="font-headline text-[24px] leading-[30px] font-bold text-ink tracking-tight">
                Selflog
              </span>
            </Link>

            <Link
              href="/journal?speak=1"
              className="w-full inline-flex items-center justify-center gap-2 rounded-full bg-forest text-on-forest zine-border px-4 py-2.5 zine-shadow-sm text-[13px] font-bold tracking-[0.01em] active:translate-x-[1px] active:translate-y-[1px] active:shadow-none transition-transform"
            >
              <Mic className="w-[18px] h-[18px]" strokeWidth={2.1} />
              <span>Speak Your Day</span>
            </Link>

            <nav
              aria-label="Workspace navigation"
              className="flex flex-col gap-1.5"
            >
              {NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                const isActive = activeTab === item.id;
                return (
                  <Link
                    key={item.id}
                    href={item.href}
                    prefetch={true}
                    aria-current={isActive ? "page" : undefined}
                    className={`relative h-[42px] flex items-center gap-3 rounded-full px-3.5 text-[13px] font-bold tracking-[0.01em] transition-colors ${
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
                      strokeWidth={isActive ? 2.2 : 1.8}
                    />
                    <span className="relative z-10">{item.label}</span>
                  </Link>
                );
              })}
            </nav>
          </div>

          <div className="flex flex-col gap-4">
            <div className="rounded-[14px] bg-sage text-on-sage zine-border zine-shadow-sm px-3 py-2.5 flex items-center gap-2.5">
              <div className="w-7 h-7 rounded-full bg-card-surface zine-border flex items-center justify-center shrink-0">
                <Flame
                  className="w-4 h-4 text-ink fill-marigold"
                  strokeWidth={2}
                />
              </div>
              <span className="text-[11px] font-bold tracking-[0.02em] text-on-sage tabular-nums truncate">
                {streakInfo.streak} Day Streak · {streakInfo.freezes} Freeze
              </span>
            </div>

            <div className="flex items-center justify-between pt-2 border-t border-paper-grid">
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={cycleThemeMode}
                  aria-label={`Theme mode: ${themeLabel}. Switch mode`}
                  title={`Theme: ${themeLabel}`}
                  className="inline-flex items-center justify-center w-8 h-8 rounded-full bg-card-surface text-ink zine-border zine-shadow-sm active:translate-x-[1px] active:translate-y-[1px] active:shadow-none transition-transform"
                >
                  {themeMode === "auto" ? (
                    <Sparkles className="w-4 h-4" />
                  ) : resolvedTheme === "day" ? (
                    <Sun className="w-4 h-4" />
                  ) : (
                    <Moon className="w-4 h-4 text-marigold" />
                  )}
                </button>
                <button
                  type="button"
                  onClick={toggleBlur}
                  aria-label="Instant blur lock"
                  title="Instant blur lock (Shift + L)"
                  className="inline-flex items-center justify-center w-8 h-8 rounded-full bg-card-surface text-ink zine-border zine-shadow-sm active:translate-x-[1px] active:translate-y-[1px] active:shadow-none transition-transform"
                >
                  <Lock className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={openSettings}
                  aria-label="Settings"
                  title="Settings"
                  className="inline-flex items-center justify-center w-8 h-8 rounded-full bg-card-surface text-ink zine-border zine-shadow-sm active:translate-x-[1px] active:translate-y-[1px] active:shadow-none transition-transform"
                >
                  <Settings className="w-4 h-4" />
                </button>
              </div>

              <button
                type="button"
                onClick={() => (session?.user ? openSettings() : openAuthModal())}
                className="font-handwritten text-[20px] leading-none font-semibold text-handwritten-ink hover:underline truncate max-w-[82px]"
              >
                {firstName}
              </button>
            </div>
          </div>
        </aside>

        {/* Main Graph-Paper Workspace */}
        <main className="flex-1 graph-paper-bg min-h-screen min-w-0 px-4 sm:px-6 md:px-10 pt-4 sm:pt-6 md:pt-8 pb-24 md:pb-12 transition-colors duration-200">
          <div className="max-w-[1080px] mx-auto w-full">{children}</div>
        </main>

        {/* Mobile Persistent Bottom Navigation Bar (< md) */}
        <nav
          aria-label="Primary navigation"
          className="md:hidden fixed bottom-0 left-0 right-0 z-30 bg-card-surface border-t-[1.5px] border-outline px-3 py-2 grid grid-cols-4 gap-1 items-center transition-colors duration-200"
        >
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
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
                  strokeWidth={isActive ? 2.2 : 1.8}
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
