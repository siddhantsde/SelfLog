"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import {
  Mic,
  PenLine,
  ArrowRight,
  Lock,
  Sun,
  Moon,
  Sparkles,
  Settings,
  Flame,
} from "lucide-react";
import { AppShell } from "@/components/shell/AppShell";
import { useAppContext } from "@/components/providers/AppProviders";
import { useSession } from "@/lib/auth-client";
import { getLocalTodayKey } from "@/lib/date-utils";
import {
  SILKY_EASE,
  staggerContainerVariants,
  staggerItemVariants,
} from "@/components/shell/PageTransition";
import { ZineDeskClockWidget } from "@/components/home/ZineDeskClockWidget";
import { DeskSoundsWidget } from "@/components/home/DeskSoundsWidget";
import {
  LifetimeStats,
  UsageDayPoint,
  WritingActivityChart,
} from "@/components/home/WritingActivityChart";
import { TodaysQuestionDeck } from "@/components/home/TodaysQuestionDeck";

interface HomeOverviewPayload {
  current_streak: number;
  best_streak: number;
  streak_freezes_available: number;
  total_pages_written: number;
  usage_series_30d?: UsageDayPoint[];
  lifetime_stats?: LifetimeStats;
  today_has_entry?: boolean;
}

function getGreeting(): string {
  const hour = new Date().getHours();
  if (hour < 12) return "Good morning";
  if (hour < 17) return "Good afternoon";
  return "Good evening";
}

export default function HomePage() {
  const {
    themeMode,
    resolvedTheme,
    cycleThemeMode,
    openAuthModal,
    openSettings,
    toggleBlur,
  } = useAppContext();
  const { data: session, isPending: sessionPending } = useSession();

  const [todayKey, setTodayKey] = useState("2026-12-07");
  const [greeting, setGreeting] = useState("Good morning");
  const [isDateInit, setIsDateInit] = useState(false);

  const [data, setData] = useState<HomeOverviewPayload | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    setTodayKey(getLocalTodayKey());
    setGreeting(getGreeting());
    setIsDateInit(true);
  }, []);

  const loadOverview = useCallback(async (dateKey: string) => {
    try {
      const res = await fetch(
        `/api/home/overview?date=${encodeURIComponent(dateKey)}`
      );
      if (!res.ok) return;
      const json = (await res.json()) as HomeOverviewPayload;
      setData(json);
      window.dispatchEvent(
        new CustomEvent("selflog:streak-updated", {
          detail: {
            streak: json.current_streak,
            freezes: json.streak_freezes_available,
          },
        })
      );
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!isDateInit || sessionPending) return;
    if (!session?.user) {
      setIsLoading(false);
      return;
    }
    loadOverview(todayKey);
  }, [isDateInit, sessionPending, session?.user, todayKey, loadOverview]);

  const friendlyDateLabel = useMemo(() => {
    const [y, m, d] = todayKey.split("-").map(Number);
    const dt = new Date(y, (m || 1) - 1, d || 1);
    return dt.toLocaleDateString("en-US", {
      weekday: "long",
      month: "short",
      day: "numeric",
    });
  }, [todayKey]);

  const firstName = session?.user?.name?.trim().split(/\s+/)[0] || "";

  const lifetimeStats: LifetimeStats = data?.lifetime_stats ?? {
    total_pages: data?.total_pages_written ?? 0,
    total_words: 0,
    total_voice_clips: 0,
    current_streak: data?.current_streak ?? 0,
    best_streak: data?.best_streak ?? 0,
    streak_freezes_available: data?.streak_freezes_available ?? 1,
  };

  return (
    <AppShell activeTab="home" title="HOME" bandVariant="home">
      <div className="max-w-[1060px] mx-auto w-full">
        {/* Mobile Top Header Bar (< md) */}
        <header className="md:hidden flex items-center justify-between mb-5">
          <div className="flex items-center gap-2">
            <span
              className="w-6 h-6 rounded-full bg-marigold zine-border flex items-center justify-center zine-shadow-sm"
              aria-hidden="true"
            >
              <span className="w-2 h-2 rounded-full bg-ink" />
            </span>
            <span className="font-headline text-[21px] leading-[26px] font-bold text-ink tracking-tight">
              Selflog
            </span>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={cycleThemeMode}
              aria-label="Toggle day or night mode"
              className="inline-flex items-center justify-center w-9 h-9 rounded-full bg-card-surface text-ink zine-border zine-shadow-sm active:translate-x-[1px] active:translate-y-[1px] active:shadow-none transition-transform"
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
              className="inline-flex items-center justify-center w-9 h-9 rounded-full bg-card-surface text-ink zine-border zine-shadow-sm active:translate-x-[1px] active:translate-y-[1px] active:shadow-none transition-transform"
            >
              <Lock className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={openSettings}
              aria-label="Settings"
              className="inline-flex items-center justify-center w-9 h-9 rounded-full bg-card-surface text-ink zine-border zine-shadow-sm active:translate-x-[1px] active:translate-y-[1px] active:shadow-none transition-transform"
            >
              <Settings className="w-4 h-4" />
            </button>
          </div>
        </header>

        {!sessionPending && !session?.user ? (
          <section className="rounded-[14px] zine-border zine-shadow bg-card-surface p-8 md:p-12 text-center flex flex-col items-center gap-4 max-w-lg mx-auto my-6">
            <div className="w-12 h-12 rounded-full zine-border bg-marigold text-on-marigold flex items-center justify-center">
              <Lock className="w-5 h-5" />
            </div>
            <h2 className="font-headline text-[26px] leading-[32px] font-bold">
              Welcome to Selflog
            </h2>
            <p className="text-[14px] leading-[21px] text-muted-ink">
              Sign in to open your private writing desk, listen to cozy desk
              sounds, and keep your daily pages safe.
            </p>
            <button
              type="button"
              onClick={() => openAuthModal()}
              className="mt-1 rounded-full zine-border zine-shadow-sm bg-forest text-on-forest px-6 py-2.5 text-[13px] font-bold hover:opacity-95"
            >
              Sign In to Continue
            </button>
          </section>
        ) : isLoading ? (
          <div className="flex flex-col gap-6 animate-pulse">
            <div className="h-24 rounded-[14px] zine-border bg-card-surface" />
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
              <div className="h-[214px] rounded-[14px] zine-border bg-card-surface" />
              <div className="h-[214px] rounded-[14px] zine-border bg-card-surface" />
            </div>
            <div className="grid grid-cols-1 lg:grid-cols-[60fr_40fr] gap-6">
              <div className="h-[290px] rounded-[14px] zine-border bg-card-surface" />
              <div className="h-[260px] rounded-[14px] zine-border bg-card-surface" />
            </div>
          </div>
        ) : (
          <motion.div
            variants={staggerContainerVariants}
            initial="hidden"
            animate="visible"
            className="flex flex-col gap-6 md:gap-7"
          >
            {/* 1. TOP LIVING WELCOME HERO */}
            <motion.header
              variants={staggerItemVariants}
              className="flex flex-col lg:flex-row lg:items-center justify-between gap-5 pt-1"
            >
              <div className="flex flex-col gap-2 min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="inline-flex items-center rounded-full bg-card-surface zine-dashed px-3 py-1 text-[11px] font-bold text-muted-ink tabular-nums">
                    {friendlyDateLabel}
                  </span>
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-sage text-on-sage zine-border px-3 py-1 text-[11px] font-bold tabular-nums">
                    <Flame className="w-3.5 h-3.5 fill-marigold text-ink" />
                    <span>{lifetimeStats.current_streak}-day streak</span>
                  </span>
                </div>

                <h1 className="font-headline text-[30px] md:text-[38px] leading-[36px] md:leading-[44px] font-bold tracking-[-0.02em] text-ink">
                  {greeting}
                  {firstName ? (
                    <>
                      ,{" "}
                      <span className="relative inline-block px-1">
                        <motion.span
                          initial={{ scaleX: 0 }}
                          animate={{ scaleX: 1 }}
                          transition={{
                            duration: 0.55,
                            delay: 0.15,
                            ease: SILKY_EASE,
                          }}
                          style={{ originX: 0 }}
                          className="absolute inset-x-0 bottom-0.5 h-[44%] bg-marigold -z-0 rounded-[2px]"
                          aria-hidden="true"
                        />
                        <span className="relative z-10">{firstName}</span>
                      </span>
                    </>
                  ) : (
                    ""
                  )}
                </h1>

                <p className="text-[14px] md:text-[15px] font-medium text-muted-ink">
                  {data?.today_has_entry
                    ? "You've already written today ✓"
                    : "Ready to clear your head?"}
                </p>
              </div>

              {/* Right Action Block */}
              <div className="flex flex-wrap items-center gap-3 shrink-0">
                <Link
                  href="/journal?record=1"
                  className="group rounded-[14px] bg-forest text-on-forest zine-border zine-shadow-sm px-4 py-2.5 flex items-center gap-3 active:translate-x-[1px] active:translate-y-[1px] active:shadow-none transition-transform"
                >
                  <span className="relative flex items-center justify-center w-8 h-8 rounded-full bg-marigold text-on-marigold zine-border shrink-0">
                    <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-marigold opacity-40" />
                    <Mic className="relative w-4 h-4" />
                  </span>
                  <div className="flex flex-col text-left">
                    <span className="text-[13px] font-bold leading-tight">
                      Talk About Your Day
                    </span>
                    <span className="text-[11px] opacity-90 leading-tight">
                      Speak for 30s — we&apos;ll write &amp; log your day for you
                    </span>
                  </div>
                </Link>

                <Link
                  href="/journal"
                  className="inline-flex items-center gap-1.5 rounded-[14px] bg-card-surface text-ink zine-border zine-shadow-sm px-4 py-3 text-[13px] font-bold hover:bg-rail-butter active:translate-x-[1px] active:translate-y-[1px] active:shadow-none transition-colors"
                >
                  {data?.today_has_entry ? (
                    <>
                      <span>Open Today&apos;s Page</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </>
                  ) : (
                    <>
                      <PenLine className="w-3.5 h-3.5" />
                      <span>Write Yourself</span>
                    </>
                  )}
                </Link>
              </div>
            </motion.header>

            {/* 2. ROW 1 — EQUAL 50% / 50% LIVING DESK WIDGETS */}
            <motion.section
              variants={staggerItemVariants}
              aria-label="Desk widgets"
              className="grid grid-cols-1 lg:grid-cols-2 gap-5 items-stretch"
            >
              <ZineDeskClockWidget />
              <DeskSoundsWidget />
            </motion.section>

            {/* 3. ROW 2 — 60% WRITING ACTIVITY / 40% TODAY'S QUESTION */}
            <motion.section
              variants={staggerItemVariants}
              className="grid grid-cols-1 lg:grid-cols-[60fr_40fr] gap-6 items-start"
            >
              <WritingActivityChart
                series30d={data?.usage_series_30d ?? []}
                lifetimeStats={lifetimeStats}
                todayKey={todayKey}
              />
              <TodaysQuestionDeck />
            </motion.section>
          </motion.div>
        )}
      </div>
    </AppShell>
  );
}
