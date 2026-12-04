"use client";

import React from "react";
import Link from "next/link";
import {
  CalendarDays,
  BookOpen,
  BarChart3,
  Settings,
  Sun,
  Moon,
  Sparkles,
  Lock,
} from "lucide-react";
import { useAppContext } from "@/components/providers/AppProviders";
import { useSession } from "@/lib/auth-client";

interface AppShellProps {
  activeTab: "today" | "book" | "insights";
  title: string;
  bandVariant: "today" | "book" | "insights";
  headerLeftExtra?: React.ReactNode;
  headerCenter?: React.ReactNode;
  headerRight?: React.ReactNode;
  mobileHeaderExtra?: React.ReactNode;
  children: React.ReactNode;
}

export function AppShell({
  activeTab,
  title,
  bandVariant,
  headerLeftExtra,
  headerCenter,
  headerRight,
  mobileHeaderExtra,
  children,
}: AppShellProps) {
  const {
    themeMode,
    resolvedTheme,
    cycleThemeMode,
    openSettings,
    openAuthModal,
    toggleBlur,
  } = useAppContext();
  const { data: session } = useSession();

  const bandBgClass =
    bandVariant === "today"
      ? "bg-[var(--sl-band-today)]"
      : bandVariant === "book"
      ? "bg-[var(--sl-band-book)]"
      : "bg-[var(--sl-band-insights)]";

  const dotBgClass =
    bandVariant === "today"
      ? "bg-[#F7C59F]"
      : bandVariant === "book"
      ? "bg-[#C5E3D3]"
      : "bg-[#FBE29D]";

  const navItems = [
    {
      id: "today" as const,
      label: "Today",
      href: "/today",
      icon: CalendarDays,
    },
    {
      id: "book" as const,
      label: "Life Book",
      href: "/book",
      icon: BookOpen,
    },
    {
      id: "insights" as const,
      label: "Insights",
      href: "/insights",
      icon: BarChart3,
    },
  ];

  const themeLabel =
    themeMode === "auto" ? "Auto" : themeMode === "day" ? "Day" : "Night";

  const userInitial =
    session?.user?.name?.charAt(0).toUpperCase() ||
    session?.user?.email?.charAt(0).toUpperCase() ||
    "S";

  return (
    <div className="min-h-screen w-full flex bg-[var(--sl-sheet)] text-[var(--sl-ink)]">
      {/* Desktop Slim Left Sidebar (220px) */}
      <aside className="hidden md:flex w-[220px] shrink-0 min-h-screen bg-[var(--sl-sidebar)] border-r-[1.25px] border-[var(--sl-border)] px-4 py-6 flex-col justify-between sticky top-0 h-screen">
        <div className="flex flex-col gap-6">
          {/* Selflog Serif Wordmark */}
          <Link href="/" className="px-2 flex items-center justify-between group">
            <span className="font-display text-[36px] leading-[42px] tracking-[-0.5px] text-[var(--sl-ink)]">
              Selflog
            </span>
            <span
              className={`w-2.5 h-2.5 rounded-full border border-[#1F1D1B] ${
                resolvedTheme === "night" ? "bg-[#E89976]" : dotBgClass
              }`}
              aria-hidden="true"
            />
          </Link>

          {/* Primary Nav Pills */}
          <nav aria-label="Workspace navigation" className="flex flex-col gap-2">
            {navItems.map((item) => {
              const Icon = item.icon;
              const isActive = activeTab === item.id;
              return (
                <Link
                  key={item.id}
                  href={item.href}
                  aria-current={isActive ? "page" : undefined}
                  className={`flex items-center gap-3 rounded-full px-4 py-2.5 text-[13px] font-semibold transition-colors ${
                    isActive
                      ? resolvedTheme === "night"
                        ? "bg-[#E89976] text-[#141312] border-[1.25px] border-[#E89976]"
                        : "bg-[#FBE29D] text-[#1F1D1B] border-[1.25px] border-[#1F1D1B]"
                      : "text-[var(--sl-ink)] opacity-75 hover:opacity-100 hover:bg-[var(--sl-card)]"
                  }`}
                >
                  <Icon className="w-[18px] h-[18px]" strokeWidth={isActive ? 2.2 : 1.8} />
                  <span>{item.label}</span>
                </Link>
              );
            })}
          </nav>
        </div>

        {/* Bottom Sidebar Utilities */}
        <div className="flex flex-col gap-3">
          <div className="flex items-center justify-between gap-2 px-0.5">
            <button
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
            </button>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={toggleBlur}
                aria-label="Instant blur lock"
                title="Instant blur lock"
                className="w-9 h-9 rounded-full bg-[var(--sl-card)] border-[1.25px] border-[var(--sl-border)] flex items-center justify-center text-[var(--sl-ink)] hover:opacity-85 transition-opacity"
              >
                <Lock className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={openSettings}
                aria-label="Settings"
                title="Settings"
                className="w-9 h-9 rounded-full bg-[var(--sl-card)] border-[1.25px] border-[var(--sl-border)] flex items-center justify-center text-[var(--sl-ink)] hover:opacity-85 transition-opacity"
              >
                <Settings className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* User Profile Pill */}
          <button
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
          </button>
        </div>
      </aside>

      {/* Main Workspace */}
      <div className={`flex-1 flex flex-col min-w-0 ${bandBgClass} transition-colors duration-200`}>
        {/* Mobile Top Header Band (< md) */}
        <header className="md:hidden px-5 pt-4 pb-4 flex flex-col gap-3.5">
          <div className="relative flex items-center justify-center">
            <h1 className="text-[16px] font-bold uppercase tracking-widest text-[var(--sl-ink)]">
              {title}
            </h1>
            <button
              type="button"
              onClick={cycleThemeMode}
              aria-label={`Theme mode: ${themeLabel}. Switch day and night mode`}
              className="absolute right-0 inline-flex items-center gap-1.5 rounded-full bg-[var(--sl-card)] text-[var(--sl-ink)] border-[1.25px] border-[var(--sl-border)] px-2.5 py-1 text-[11px] font-semibold"
            >
              {resolvedTheme === "day" ? (
                <Sun className="w-3.5 h-3.5" />
              ) : (
                <Moon className="w-3.5 h-3.5 text-[#E89976]" />
              )}
              <span>{themeLabel}</span>
            </button>
          </div>
          {mobileHeaderExtra}
        </header>

        {/* Desktop Top Header Band (>= md) */}
        <header className="hidden md:flex px-10 py-5 items-center justify-between gap-6">
          <div className="flex items-center gap-3">
            <h1 className="text-[16px] font-bold uppercase tracking-widest text-[var(--sl-ink)]">
              {title}
            </h1>
            {headerLeftExtra}
          </div>

          {headerCenter && <div>{headerCenter}</div>}
          {headerRight && <div>{headerRight}</div>}
        </header>

        {/* Lifted Paper Sheet */}
        <main className="flex-1 bg-[var(--sl-sheet)] rounded-t-[28px] border-t-[1.25px] border-[var(--sl-border)] px-5 md:px-12 pt-5 md:pt-10 pb-28 md:pb-12 transition-colors duration-200">
          <div className="max-w-[1040px] mx-auto w-full">{children}</div>
        </main>
      </div>

      {/* Mobile Floating Bottom Pill Nav */}
      <nav
        aria-label="Primary navigation"
        className={`md:hidden fixed bottom-4 left-1/2 -translate-x-1/2 w-[calc(100%-32px)] max-w-[358px] z-30 rounded-full border-[1.25px] px-5 py-2.5 flex items-center justify-around ${
          resolvedTheme === "night"
            ? "bg-[#1E1C1A] border-[#34302C] text-[#F3EFE9]"
            : "bg-[#FBE29D] border-[#1F1D1B] text-[#1F1D1B]"
        }`}
      >
        {navItems.map((item) => {
          const Icon = item.icon;
          const isActive = activeTab === item.id;
          return (
            <Link
              key={item.id}
              href={item.href}
              aria-label={item.label}
              aria-current={isActive ? "page" : undefined}
              className={`w-10 h-10 rounded-full flex items-center justify-center transition-opacity ${
                isActive ? "opacity-100" : "opacity-65 hover:opacity-100"
              }`}
            >
              <Icon className="w-[22px] h-[22px]" strokeWidth={isActive ? 2.3 : 1.8} />
            </Link>
          );
        })}
        <button
          type="button"
          onClick={openSettings}
          aria-label="Settings"
          className="w-10 h-10 rounded-full flex items-center justify-center opacity-70 hover:opacity-100 transition-opacity"
        >
          <Settings className="w-[21px] h-[21px]" strokeWidth={1.8} />
        </button>
      </nav>
    </div>
  );
}
