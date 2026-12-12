"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { AnimatePresence, motion } from "framer-motion";
import { SolarDuotone, SolarLinear } from "@/components/icons/SolarIcons";
import { MascotAvatar } from "@/components/profile/MascotAvatars";
import { AppShell } from "@/components/shell/AppShell";
import { useAppContext } from "@/components/providers/AppProviders";
import { useSession } from "@/lib/auth-client";
import { getLocalTodayKey } from "@/lib/date-utils";
import { fetchSWR } from "@/lib/client-cache";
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
    cycleThemeMode,
    cloudSettings,
    openAuthModal,
    openSettings,
    openProfile,
  } = useAppContext();
  const { data: session, isPending: sessionPending } = useSession();

  const [todayKey, setTodayKey] = useState("2026-12-07");
  const [greeting, setGreeting] = useState("Good morning");
  const [isDateInit, setIsDateInit] = useState(false);

  const [data, setData] = useState<HomeOverviewPayload | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  const MASCOT_LINES = [
    "Ready to write?",
    "One page at a time!",
    "How's today feeling?",
    "Take a deep breath",
    "You've got this!",
  ];
  const [mascotBounceKey, setMascotBounceKey] = useState(0);
  const [mascotLineIdx, setMascotLineIdx] = useState(0);
  const [showMascotBubble, setShowMascotBubble] = useState(false);
  const mascotTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const handleMascotTap = () => {
    setMascotBounceKey((k) => k + 1);
    setMascotLineIdx((i) => (i + 1) % MASCOT_LINES.length);
    setShowMascotBubble(true);
    if (mascotTimerRef.current) clearTimeout(mascotTimerRef.current);
    mascotTimerRef.current = setTimeout(() => {
      setShowMascotBubble(false);
    }, 2400);
  };

  useEffect(() => {
    return () => {
      if (mascotTimerRef.current) clearTimeout(mascotTimerRef.current);
    };
  }, []);

  useEffect(() => {
    setTodayKey(getLocalTodayKey());
    setGreeting(getGreeting());
    setIsDateInit(true);
  }, []);

  const loadOverview = useCallback(async (dateKey: string) => {
    try {
      await fetchSWR<HomeOverviewPayload>(
        `home:overview:${dateKey}`,
        async () => {
          const res = await fetch(
            `/api/home/overview?date=${encodeURIComponent(dateKey)}`
          );
          if (!res.ok) throw new Error("Failed");
          return (await res.json()) as HomeOverviewPayload;
        },
        {
          staleMs: 15_000,
          onData: (json) => {
            setData(json);
            setIsLoading(false);
            window.dispatchEvent(
              new CustomEvent("selflog:streak-updated", {
                detail: {
                  streak: json.current_streak,
                  freezes: json.streak_freezes_available,
                },
              })
            );
          },
        }
      );
    } catch {
      // ignore offline or temporary errors
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!isDateInit || sessionPending) return;
    if (!session?.user?.id) {
      setIsLoading(false);
      return;
    }
    loadOverview(todayKey);
  }, [isDateInit, sessionPending, session?.user?.id, todayKey, loadOverview]);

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
                    alt={firstName || "Profile"}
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
                      backgroundColor: cloudSettings.avatar_color || "#2D533E",
                    }}
                    className="w-full h-full flex items-center justify-center text-[13px] font-bold text-white"
                  >
                    {(firstName || "S").charAt(0).toUpperCase()}
                  </span>
                )}
              </button>
            )}
          </div>
        </header>

        {!sessionPending && !session?.user ? (
          <section className="rounded-[14px] zine-border zine-shadow bg-card-surface p-8 md:p-12 text-center flex flex-col items-center gap-4 max-w-lg mx-auto my-6">
            <div className="w-12 h-12 rounded-full zine-border bg-marigold text-on-marigold flex items-center justify-center">
              <SolarDuotone.User className="w-5 h-5" />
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
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-[#FDEBC8] text-[#9A3412] border-[1.5px] border-[#232721] dark:bg-[#382516] dark:text-[#FDBA74] dark:border-[#7C4D27] px-3 py-1 text-[11px] font-bold tabular-nums">
                    <SolarDuotone.Fire className="w-3.5 h-3.5 text-[#EA580C] dark:text-[#FB923C]" />
                    <span>{lifetimeStats.current_streak}-day streak</span>
                  </span>
                </div>

                <div className="flex items-center gap-3">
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
                            className="absolute inset-x-0 bottom-0.5 h-[44%] bg-[#F4CE65] dark:bg-[#E2BE5C]/22 -z-0 rounded-[2px]"
                            aria-hidden="true"
                          />
                          <span className="relative z-10">{firstName}</span>
                        </span>
                      </>
                    ) : (
                      ""
                    )}
                  </h1>

                  {cloudSettings.avatar_mascot ? (
                    <div className="relative shrink-0">
                      <AnimatePresence>
                        {showMascotBubble && (
                          <motion.div
                            key={`bubble-${mascotBounceKey}`}
                            initial={{ opacity: 0, y: 6, scale: 0.9 }}
                            animate={{ opacity: 1, y: 0, scale: 1 }}
                            exit={{ opacity: 0, y: -4, scale: 0.92 }}
                            transition={{ duration: 0.2, ease: SILKY_EASE }}
                            className="pointer-events-none absolute -top-9 left-1/2 -translate-x-1/2 z-20 whitespace-nowrap rounded-full bg-card-surface text-ink zine-border zine-shadow-sm px-2.5 py-1 text-[11px] font-bold"
                          >
                            {MASCOT_LINES[mascotLineIdx]}
                          </motion.div>
                        )}
                      </AnimatePresence>
                      <motion.button
                        key={`mascot-tap-${mascotBounceKey}`}
                        type="button"
                        onClick={handleMascotTap}
                        aria-label="Tap mascot"
                        initial={
                          mascotBounceKey > 0
                            ? { scale: 0.86, rotate: -6 }
                            : false
                        }
                        animate={{ scale: 1, rotate: 0 }}
                        transition={{
                          type: "spring",
                          stiffness: 420,
                          damping: 16,
                        }}
                        className="cursor-pointer focus:outline-none select-none flex items-center justify-center"
                      >
                        <span className="sm:hidden">
                          <MascotAvatar
                            mascotId={cloudSettings.avatar_mascot}
                            size={76}
                            peel
                          />
                        </span>
                        <span className="hidden sm:inline-flex">
                          <MascotAvatar
                            mascotId={cloudSettings.avatar_mascot}
                            size={92}
                            peel
                          />
                        </span>
                      </motion.button>
                    </div>
                  ) : cloudSettings.avatar_url ? (
                    <div className="relative w-14 h-14 sm:w-16 sm:h-16 rounded-[12px] zine-border zine-shadow-sm bg-card-surface p-1 rotate-2 hover:-rotate-1 transition-transform shrink-0">
                      <span
                        aria-hidden="true"
                        className="washi-tape w-8 h-2.5 -top-1.5 left-1/2 -translate-x-1/2 -rotate-2 pointer-events-none"
                      />
                      <img
                        src={cloudSettings.avatar_url}
                        alt={firstName || "Profile"}
                        className="w-full h-full object-cover rounded-[8px]"
                      />
                    </div>
                  ) : null}
                </div>

                <p className="text-[14px] md:text-[15px] font-medium text-muted-ink">
                  {data?.today_has_entry
                    ? "You've already written today ✓"
                    : "Ready to clear your head?"}
                </p>
              </div>

              {/* Right Unified Dual-Action Container */}
              <div className="w-full lg:w-auto flex flex-col sm:flex-row items-stretch rounded-[16px] border-[1.5px] border-[#232721] dark:border-[#333931] shadow-[2px_3px_0px_#232721] dark:shadow-[2px_3px_0px_#080907] overflow-hidden shrink-0">
                <Link
                  href="/journal?record=1"
                  className="group w-full sm:w-auto bg-[#2D533E] dark:bg-[#3D7356] text-white px-4 py-3 flex items-center justify-start gap-3 hover:brightness-105 transition-all"
                >
                  <span className="relative flex items-center justify-center w-8 h-8 rounded-full bg-marigold text-on-marigold zine-border shrink-0">
                    <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-marigold opacity-40" />
                    <SolarDuotone.Mic className="relative w-4 h-4" />
                  </span>
                  <div className="flex-1 min-w-0 flex flex-col text-left">
                    <span className="text-[13px] font-bold leading-tight">
                      Talk About Your Day
                    </span>
                    <span className="text-[11px] opacity-90 leading-snug">
                      Speak for 30s — we&apos;ll write & log your day for you.
                    </span>
                  </div>
                </Link>

                <Link
                  href="/journal"
                  className="bg-[#FFFDF9] dark:bg-[#1C1F1B] text-ink border-t-[1.5px] sm:border-t-0 sm:border-l-[1.5px] border-[#232721] dark:border-[#333931] px-4 py-3 flex items-center justify-center gap-2 text-[13px] font-bold hover:bg-rail-butter/70 dark:hover:bg-[#262A24] transition-colors whitespace-nowrap"
                >
                  {data?.today_has_entry ? (
                    <>
                      <span>Open Today&apos;s Page</span>
                      <SolarLinear.ArrowRight className="w-3.5 h-3.5" />
                    </>
                  ) : (
                    <>
                      <SolarLinear.Pen className="w-3.5 h-3.5" />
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
