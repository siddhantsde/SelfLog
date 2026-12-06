"use client";

import React, {
  createContext,
  useContext,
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

function getDefaultTitle(tab: AppTabId): string {
  switch (tab) {
    case "journal":
      return "JOURNAL";
    case "calendar":
      return "CALENDAR";
    case "analytics":
      return "ANALYTICS";
    default:
      return "HOME";
  }
}

export function PersistentAppShell({
  children,
}: {
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const activeTab = getTabFromPath(pathname);

  const [slots, setSlots] = useState<HeaderSlotState>({
    title: getDefaultTitle(activeTab),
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

  const bandVariant = slots.bandVariant || activeTab;
  const title = slots.title || getDefaultTitle(activeTab);

  const bandBgClass =
    bandVariant === "home" || bandVariant === "journal"
      ? "bg-[var(--sl-band-today)]"
      : bandVariant === "calendar"
      ? "bg-[var(--sl-band-book)]"
      : "bg-[var(--sl-band-insights)]";

  const dotBgClass =
    bandVariant === "home" || bandVariant === "journal"
      ? "bg-[#F7C59F]"
      : bandVariant === "calendar"
      ? "bg-[#C5E3D3]"
      : "bg-[#FBE29D]";

  const themeLabel =
    themeMode === "auto" ? "Auto" : themeMode === "day" ? "Day" : "Night";

  const userInitial =
    session?.user?.name?.charAt(0).toUpperCase() ||
    session?.user?.email?.charAt(0).toUpperCase() ||
    "S";

  const headerCtxValue = useMemo<AppHeaderContextValue>(
    () => ({ setSlots }),
    []
  );

  return (
    <AppHeaderContext.Provider value={headerCtxValue}>
      <div className="min-h-screen w-full flex bg-[var(--sl-sheet)] text-[var(--sl-ink)] transition-colors duration-300">
        {/* Desktop Fixed 220px Left Sidebar (never unmounts or shifts) */}
        <aside className="hidden md:flex w-[220px] min-w-[220px] max-w-[220px] shrink-0 h-screen sticky top-0 bg-[var(--sl-sidebar)] border-r-[1.25px] border-[var(--sl-border)] px-4 py-6 flex-col justify-between transition-colors duration-300">
          <div className="flex flex-col gap-6">
            <Link
              href="/"
              className="px-2 flex items-center justify-between group"
            >
              <span className="font-display text-[36px] leading-[42px] tracking-[-0.5px] text-[var(--sl-ink)]">
                Selflog
              </span>
              <span
                className={`w-2.5 h-2.5 rounded-full border border-[#1F1D1B] transition-colors duration-300 ${
                  resolvedTheme === "night" ? "bg-[#E89976]" : dotBgClass
                }`}
                aria-hidden="true"
              />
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
                    className={`relative h-[42px] flex items-center gap-3 rounded-full px-4 text-[13px] font-semibold transition-colors ${
                      isActive
                        ? resolvedTheme === "night"
                          ? "text-[#141312]"
                          : "text-[#1F1D1B]"
                        : "text-[var(--sl-ink)] opacity-75 hover:opacity-100"
                    }`}
                  >
                    {isActive && (
                      <motion.span
                        layoutId="activeNavPillDesktop"
                        className={`absolute inset-0 rounded-full border-[1.25px] ${
                          resolvedTheme === "night"
                            ? "bg-[#E89976] border-[#E89976]"
                            : "bg-[#FBE29D] border-[#1F1D1B]"
                        }`}
                        transition={{ duration: 0.24, ease: SILKY_EASE }}
                      />
                    )}
                    <Icon
                      className="relative z-10 w-[18px] h-[18px] shrink-0"
                      strokeWidth={isActive ? 2.2 : 1.8}
                    />
                    <span className="relative z-10">{item.label}</span>
                  </Link>
                );
              })}
            </nav>
          </div>

          <div className="flex flex-col gap-3">
            <div className="flex items-center justify-between gap-2 px-0.5">
              <motion.button
                whileTap={{ scale: 0.97 }}
                type="button"
                onClick={cycleThemeMode}
                aria-label={`Theme mode: ${themeLabel}. Click to switch.`}
                className="inline-flex items-center gap-1.5 rounded-full bg-[var(--sl-card)] border-[1.25px] border-[var(--sl-border)] px-3 py-1.5 text-[12px] font-medium text-[var(--sl-ink)] hover:opacity-85 transition-opacity"
              >
                {themeMode === "auto" ? (
                  <Sparkles className="w-3.5 h-3.5" />
                ) : resolvedTheme === "day" ? (
                  <Sun className="w-3.5 h-3.5" />
                ) : (
                  <Moon className="w-3.5 h-3.5 text-[#E89976]" />
                )}
                <span>{themeLabel}</span>
              </motion.button>

              <div className="flex items-center gap-1.5">
                <motion.button
                  whileTap={{ scale: 0.95 }}
                  type="button"
                  onClick={toggleBlur}
                  aria-label="Instant blur lock"
                  title="Instant blur lock (Shift + L)"
                  className="w-9 h-9 rounded-full bg-[var(--sl-card)] border-[1.25px] border-[var(--sl-border)] flex items-center justify-center text-[var(--sl-ink)] hover:opacity-85 transition-opacity"
                >
                  <Lock className="w-4 h-4" />
                </motion.button>
                <motion.button
                  whileTap={{ scale: 0.95 }}
                  type="button"
                  onClick={openSettings}
                  aria-label="Settings"
                  title="Settings"
                  className="w-9 h-9 rounded-full bg-[var(--sl-card)] border-[1.25px] border-[var(--sl-border)] flex items-center justify-center text-[var(--sl-ink)] hover:opacity-85 transition-opacity"
                >
                  <Settings className="w-4 h-4" />
                </motion.button>
              </div>
            </div>

            <motion.button
              whileTap={{ scale: 0.98 }}
              type="button"
              onClick={() => (session?.user ? openSettings() : openAuthModal())}
              className="w-full flex items-center gap-2.5 rounded-full bg-[var(--sl-card)] border-[1.25px] border-[var(--sl-border)] px-3 py-2 text-left hover:opacity-90 transition-opacity"
            >
              <span
                className={`w-7 h-7 rounded-full border border-[var(--sl-border)] flex items-center justify-center text-[12px] font-semibold shrink-0 ${
                  resolvedTheme === "night"
                    ? "bg-[#E89976] text-[#141312]"
                    : "bg-[#F7C59F] text-[#1F1D1B]"
                }`}
              >
                {userInitial}
              </span>
              <div className="flex flex-col min-w-0">
                <span className="text-[12px] font-semibold truncate">
                  {session?.user?.name || "Guest Sandbox"}
                </span>
                <span className="text-[11px] font-medium text-[var(--sl-muted)] truncate">
                  {session?.user ? "Private Book" : "Sign in to sync"}
                </span>
              </div>
            </motion.button>
          </div>
        </aside>

        {/* Main Workspace */}
        <div
          className={`flex-1 flex flex-col min-w-0 ${bandBgClass} transition-colors duration-300`}
        >
          {/* Mobile Top Header Band (< md) */}
          <header className="md:hidden px-5 pt-4 pb-4 flex flex-col gap-3.5">
            <div className="relative flex items-center justify-between h-9">
              <motion.button
                whileTap={{ scale: 0.95 }}
                type="button"
                onClick={toggleBlur}
                aria-label="Instant blur lock"
                title="Instant blur lock"
                className="w-8 h-8 rounded-full bg-[var(--sl-card)] text-[var(--sl-ink)] border-[1.25px] border-[var(--sl-border)] flex items-center justify-center"
              >
                <Lock className="w-3.5 h-3.5" />
              </motion.button>

              <h1 className="text-[16px] font-bold uppercase tracking-widest text-[var(--sl-ink)]">
                {title}
              </h1>

              <div className="flex items-center gap-1.5">
                <motion.button
                  whileTap={{ scale: 0.95 }}
                  type="button"
                  onClick={cycleThemeMode}
                  aria-label={`Theme mode: ${themeLabel}. Switch day and night mode`}
                  className="w-8 h-8 rounded-full bg-[var(--sl-card)] text-[var(--sl-ink)] border-[1.25px] border-[var(--sl-border)] flex items-center justify-center"
                >
                  {resolvedTheme === "day" ? (
                    <Sun className="w-3.5 h-3.5" />
                  ) : (
                    <Moon className="w-3.5 h-3.5 text-[#E89976]" />
                  )}
                </motion.button>
                <motion.button
                  whileTap={{ scale: 0.95 }}
                  type="button"
                  onClick={openSettings}
                  aria-label="Settings"
                  className="w-8 h-8 rounded-full bg-[var(--sl-card)] text-[var(--sl-ink)] border-[1.25px] border-[var(--sl-border)] flex items-center justify-center"
                >
                  <Settings className="w-3.5 h-3.5" />
                </motion.button>
              </div>
            </div>
            {slots.mobileHeaderExtra}
          </header>

          {/* Desktop Top Header Band (>= md) */}
          <header className="hidden md:flex px-10 py-5 min-h-[78px] items-center justify-between gap-6">
            <div className="flex items-center gap-3">
              <h1 className="text-[16px] font-bold uppercase tracking-widest text-[var(--sl-ink)]">
                {title}
              </h1>
              {slots.headerLeftExtra}
            </div>

            {slots.headerCenter && <div>{slots.headerCenter}</div>}
            {slots.headerRight && <div>{slots.headerRight}</div>}
          </header>

          {/* Lifted Paper Sheet */}
          <main className="flex-1 bg-[var(--sl-sheet)] rounded-t-[28px] border-t-[1.25px] border-[var(--sl-border)] px-5 md:px-12 pt-5 md:pt-10 pb-28 md:pb-12 transition-colors duration-300">
            <div className="max-w-[1040px] mx-auto w-full">{children}</div>
          </main>
        </div>

        {/* Mobile Fixed Floating Bottom Pill Nav (locked dimensions, never unmounts) */}
        <nav
          aria-label="Primary navigation"
          className={`md:hidden fixed bottom-4 left-1/2 -translate-x-1/2 w-[min(358px,calc(100vw-32px))] h-[62px] z-30 rounded-full border-[1.25px] px-2 py-1.5 grid grid-cols-4 items-center transition-colors duration-300 ${
            resolvedTheme === "night"
              ? "bg-[#1E1C1A] border-[#34302C] text-[#F3EFE9]"
              : "bg-[#FFFFFF] border-[#1F1D1B] text-[#1F1D1B]"
          }`}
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
                className={`relative h-[48px] rounded-full flex flex-col items-center justify-center gap-0.5 transition-colors ${
                  isActive
                    ? resolvedTheme === "night"
                      ? "text-[#141312]"
                      : "text-[#1F1D1B]"
                    : "opacity-70 hover:opacity-100"
                }`}
              >
                {isActive && (
                  <motion.span
                    layoutId="activeNavPillMobile"
                    className={`absolute inset-0 rounded-full border-[1.25px] ${
                      resolvedTheme === "night"
                        ? "bg-[#E89976] border-[#E89976]"
                        : "bg-[#FBE29D] border-[#1F1D1B]"
                    }`}
                    transition={{ duration: 0.24, ease: SILKY_EASE }}
                  />
                )}
                <Icon
                  className="relative z-10 w-[18px] h-[18px]"
                  strokeWidth={isActive ? 2.2 : 1.8}
                />
                <span className="relative z-10 text-[10px] font-semibold leading-none">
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
