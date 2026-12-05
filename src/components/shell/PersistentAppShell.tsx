"use client";

import React, {
  createContext,
  useContext,
  useMemo,
  useState,
} from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Home,
  PenLine,
  CalendarDays,
  BarChart3,
  Settings,
  Sun,
  Moon,
  Lock,
} from "lucide-react";
import { useAppContext } from "@/components/providers/AppProviders";
import { useSession } from "@/lib/auth-client";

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
    label: "HOME",
    href: "/home",
    icon: Home,
    tintClass: "bg-[var(--sl-ochre)]",
  },
  {
    id: "journal" as const,
    label: "JOURNAL",
    href: "/journal",
    icon: PenLine,
    tintClass: "bg-[var(--sl-slate)]",
  },
  {
    id: "calendar" as const,
    label: "CALENDAR",
    href: "/calendar",
    icon: CalendarDays,
    tintClass: "bg-[var(--sl-rose)]",
  },
  {
    id: "analytics" as const,
    label: "ANALYTICS",
    href: "/analytics",
    icon: BarChart3,
    tintClass: "bg-[var(--sl-sage)]",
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
      return "SELFLOG";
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
    setThemeMode,
    openSettings,
    openAuthModal,
    toggleBlur,
  } = useAppContext();
  const { data: session } = useSession();

  const bandVariant = slots.bandVariant || activeTab;
  const title = slots.title || getDefaultTitle(activeTab);

  const mobileBandClass =
    bandVariant === "home"
      ? "bg-[var(--sl-band-home)]"
      : bandVariant === "journal"
      ? "bg-[var(--sl-band-journal)]"
      : bandVariant === "calendar"
      ? "bg-[var(--sl-band-calendar)]"
      : "bg-[var(--sl-band-analytics)]";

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

  const hasDesktopHeaderSlots = Boolean(
    slots.headerLeftExtra || slots.headerCenter || slots.headerRight
  );

  return (
    <AppHeaderContext.Provider value={headerCtxValue}>
      <div className="min-h-screen w-full flex bg-[var(--sl-sheet)] text-[var(--sl-ink)] transition-colors duration-300">
        {/* Desktop Fixed 220px Left Sidebar (never unmounts or shifts) */}
        <aside className="hidden md:flex w-[220px] min-w-[220px] max-w-[220px] shrink-0 h-screen sticky top-0 bg-[var(--sl-sidebar)] border-r-[1.5px] border-[var(--sl-border)] px-4 py-6 flex-col justify-between transition-colors duration-300">
          <div className="flex flex-col gap-7">
            <Link
              href="/"
              className="inline-flex items-center justify-between bg-[var(--sl-ochre)] ink-border ink-shadow px-3.5 py-2 w-fit ink-press"
            >
              <span className="font-mono text-[15px] font-semibold tracking-[0.14em] uppercase text-[var(--sl-ink)]">
                SELFLOG
              </span>
            </Link>

            <nav
              aria-label="Workspace navigation"
              className="flex flex-col gap-2.5"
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
                    className={`h-[42px] ink-border flex items-center justify-between transition-colors ink-press ${
                      isActive
                        ? `${item.tintClass} ink-shadow font-semibold`
                        : "bg-[var(--sl-card)] hover:bg-[var(--sl-sheet)]"
                    }`}
                  >
                    <span className="px-3 font-mono text-[11px] font-semibold tracking-[0.1em] uppercase text-[var(--sl-ink)]">
                      {item.label}
                    </span>
                    <span
                      className={`w-10 h-full border-l-[1.5px] border-[var(--sl-border)] flex items-center justify-center shrink-0 ${item.tintClass}`}
                    >
                      <Icon
                        className="w-4 h-4 text-[var(--sl-ink)]"
                        strokeWidth={isActive ? 2.2 : 1.75}
                      />
                    </span>
                  </Link>
                );
              })}
            </nav>
          </div>

          <div className="flex flex-col gap-2.5">
            {/* Day / Night Split Toggle */}
            <div className="grid grid-cols-2 ink-border ink-shadow-sm bg-[var(--sl-card)] h-[36px]">
              <button
                type="button"
                onClick={() => setThemeMode("day")}
                aria-label="Switch to Day mode"
                className={`flex items-center justify-center gap-1.5 border-r-[1.5px] border-[var(--sl-border)] font-mono text-[10px] font-semibold tracking-wider uppercase transition-colors ${
                  resolvedTheme === "day"
                    ? "bg-[var(--sl-ochre)] text-[var(--sl-ink)]"
                    : "text-[var(--sl-muted)] hover:text-[var(--sl-ink)]"
                }`}
              >
                <Sun className="w-3.5 h-3.5" />
                <span>DAY</span>
              </button>
              <button
                type="button"
                onClick={() => setThemeMode("night")}
                aria-label="Switch to Night mode"
                className={`flex items-center justify-center gap-1.5 font-mono text-[10px] font-semibold tracking-wider uppercase transition-colors ${
                  resolvedTheme === "night"
                    ? "bg-[#E89976] text-[#141312]"
                    : "text-[var(--sl-muted)] hover:text-[var(--sl-ink)]"
                }`}
              >
                <Moon className="w-3.5 h-3.5" />
                <span>NIGHT</span>
              </button>
            </div>

            {/* PIN Lock Split Button */}
            <button
              type="button"
              onClick={toggleBlur}
              aria-label="Instant blur lock"
              title="Instant blur lock (Shift + L)"
              className="w-full h-[38px] bg-[var(--sl-card)] ink-border ink-shadow-sm flex items-center justify-between ink-press"
            >
              <span className="px-3 font-mono text-[10px] font-semibold tracking-[0.1em] uppercase text-[var(--sl-ink)]">
                PIN LOCK
              </span>
              <span className="w-9 h-full border-l-[1.5px] border-[var(--sl-border)] flex items-center justify-center shrink-0">
                <Lock className="w-3.5 h-3.5 text-[var(--sl-ink)]" />
              </span>
            </button>

            {/* Account & Settings Split Button */}
            <button
              type="button"
              onClick={() => (session?.user ? openSettings() : openAuthModal())}
              className="w-full h-[42px] bg-[var(--sl-card)] ink-border ink-shadow-sm flex items-center justify-between text-left ink-press"
            >
              <div className="flex items-center gap-2 px-2.5 min-w-0">
                <span className="w-6 h-6 ink-border bg-[var(--sl-ochre)] flex items-center justify-center font-mono text-[11px] font-semibold shrink-0 text-[var(--sl-ink)]">
                  {userInitial}
                </span>
                <div className="flex flex-col min-w-0">
                  <span className="text-[11px] font-semibold truncate leading-tight">
                    {session?.user?.name || "Guest"}
                  </span>
                  <span className="font-mono text-[9px] uppercase tracking-wider text-[var(--sl-muted)] truncate leading-tight">
                    {session?.user ? "Synced" : "Sign in"}
                  </span>
                </div>
              </div>
              <span
                onClick={(e) => {
                  e.stopPropagation();
                  openSettings();
                }}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.stopPropagation();
                    openSettings();
                  }
                }}
                aria-label="Settings"
                className="w-9 h-full border-l-[1.5px] border-[var(--sl-border)] flex items-center justify-center shrink-0 hover:bg-[var(--sl-sheet)]"
              >
                <Settings className="w-3.5 h-3.5 text-[var(--sl-ink)]" />
              </span>
            </button>
          </div>
        </aside>

        {/* Main Workspace */}
        <div className="flex-1 flex flex-col min-w-0 bg-[var(--sl-sheet)] transition-colors duration-300">
          {/* Mobile Top Colored Frame (< md) */}
          <header
            className={`md:hidden ${mobileBandClass} border-b-[1.5px] border-[var(--sl-border)] px-4 pt-4 pb-4 flex flex-col gap-3 transition-colors duration-300`}
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="bg-[var(--sl-card)] ink-border ink-shadow-sm px-3 py-1.5 font-mono text-[12px] font-semibold tracking-[0.12em] uppercase text-[var(--sl-ink)]">
                  {title}
                </span>
                {slots.headerLeftExtra}
              </div>

              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={toggleBlur}
                  aria-label="Instant blur lock"
                  title="Instant blur lock"
                  className="w-8 h-8 bg-[var(--sl-card)] text-[var(--sl-ink)] ink-border ink-shadow-sm flex items-center justify-center ink-press"
                >
                  <Lock className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={cycleThemeMode}
                  aria-label={`Theme mode: ${themeLabel}. Switch day and night mode`}
                  className="w-8 h-8 bg-[var(--sl-card)] text-[var(--sl-ink)] ink-border ink-shadow-sm flex items-center justify-center ink-press"
                >
                  {resolvedTheme === "day" ? (
                    <Sun className="w-3.5 h-3.5" />
                  ) : (
                    <Moon className="w-3.5 h-3.5 text-[#E89976]" />
                  )}
                </button>
                <button
                  type="button"
                  onClick={openSettings}
                  aria-label="Settings"
                  className="w-8 h-8 bg-[var(--sl-card)] text-[var(--sl-ink)] ink-border ink-shadow-sm flex items-center justify-center ink-press"
                >
                  <Settings className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
            {slots.mobileHeaderExtra}
          </header>

          {/* Desktop Optional Header Slots (>= md) */}
          {hasDesktopHeaderSlots && (
            <header className="hidden md:block px-10 pt-6 pb-0">
              <div className="max-w-[1060px] mx-auto w-full flex items-center justify-between gap-4 border-b-[1.5px] border-[var(--sl-border-subtle)] pb-4">
                <div className="flex items-center gap-3">
                  <span className="bg-[var(--sl-card)] ink-border ink-shadow-sm px-3 py-1 font-mono text-[11px] font-semibold tracking-[0.12em] uppercase text-[var(--sl-ink)]">
                    {title}
                  </span>
                  {slots.headerLeftExtra}
                </div>

                {slots.headerCenter && <div>{slots.headerCenter}</div>}
                {slots.headerRight && <div>{slots.headerRight}</div>}
              </div>
            </header>
          )}

          {/* Archival Stone Workspace */}
          <main className="flex-1 bg-[var(--sl-sheet)] px-4 md:px-10 pt-5 md:pt-8 pb-24 md:pb-12 transition-colors duration-300">
            <div className="max-w-[1060px] mx-auto w-full">{children}</div>
          </main>
        </div>

        {/* Mobile Fixed 4-Column Rectangular Bottom Nav */}
        <nav
          aria-label="Primary navigation"
          className="md:hidden fixed bottom-0 left-0 right-0 h-[62px] z-30 bg-[var(--sl-card)] border-t-[1.5px] border-[var(--sl-border)] grid grid-cols-4"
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
                className={`h-full border-r-[1.5px] border-[var(--sl-border)] last:border-r-0 flex flex-col items-center justify-center gap-1 transition-colors ${
                  isActive
                    ? `${item.tintClass} text-[var(--sl-ink)]`
                    : "text-[var(--sl-muted)] hover:text-[var(--sl-ink)]"
                }`}
              >
                <Icon
                  className="w-[18px] h-[18px]"
                  strokeWidth={isActive ? 2.2 : 1.75}
                />
                <span className="font-mono text-[9px] font-semibold tracking-[0.08em] uppercase leading-none">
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
