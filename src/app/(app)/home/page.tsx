"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import { SolarDuotone } from "@/components/icons/SolarIcons";
import { AppShell } from "@/components/shell/AppShell";
import { useAppContext } from "@/components/providers/AppProviders";
import { useSession } from "@/lib/auth-client";
import { getLocalTodayKey } from "@/lib/date-utils";
import { fetchSWR } from "@/lib/client-cache";
import { SILKY_EASE } from "@/components/shell/PageTransition";
import { ZineDeskClockWidget } from "@/components/home/ZineDeskClockWidget";
import {
  ContributionPoint,
  LifeActivityCalendarCard,
  OverallStatsPayload,
} from "@/components/home/LifeActivityCalendarCard";

interface HomeOverviewPayload {
  current_streak: number;
  best_streak: number;
  streak_freezes_available: number;
  total_pages_written: number;
  overall_stats?: OverallStatsPayload;
  contributions?: ContributionPoint[];
  today_has_entry?: boolean;
}

function getGreeting(): string {
  const hour = new Date().getHours();
  if (hour < 12) return "Good morning";
  if (hour < 17) return "Good afternoon";
  return "Good evening";
}

export default function HomePage() {
  const { openAuthModal } = useAppContext();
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

  return (
    <AppShell activeTab="home" title="HOME" bandVariant="home">
      <div className="max-w-[1060px] mx-auto w-full">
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
          <div className="flex flex-col gap-6 md:gap-7">
            {/* 1. TOP WELCOME HERO */}
            <header className="flex flex-col gap-2 pt-1 min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center rounded-full bg-card-surface zine-dashed px-3 py-1 text-[11px] font-bold text-muted-ink tabular-nums">
                  {friendlyDateLabel}
                </span>
                <Link
                  href="/analytics?tab=trophies"
                  className="inline-flex items-center gap-1.5 rounded-full bg-[#FDEBC8] text-[#9A3412] border-[1.5px] border-[#232721] dark:bg-[#382516] dark:text-[#FDBA74] dark:border-[#7C4D27] px-3 py-1 text-[11px] font-bold tabular-nums cursor-pointer hover:opacity-90 transition-opacity"
                >
                  <SolarDuotone.Fire className="w-3.5 h-3.5 text-[#EA580C] dark:text-[#FB923C]" />
                  <span>{data?.current_streak ?? 0}-day streak</span>
                </Link>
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

              <p className="text-[14px] md:text-[15px] font-medium text-muted-ink">
                {data?.today_has_entry
                  ? "You've already written today ✓"
                  : "Ready to clear your head?"}
              </p>
            </header>

            {/* 2. MATCHED-HEIGHT TOP ROW: HIGHLIGHTING VOICE CARD (7) + LIVING DAY CLOCK (5) */}
            <section
              aria-label="Voice journal and living day"
              className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch"
            >
              {/* Left: Compact Deep Forest Voice Card */}
              <div className="lg:col-span-7 rounded-[16px] bg-[#2D533E] dark:bg-[#213B2D] text-[#FFFDF9] dark:text-[#F1EFE9] border-[1.5px] border-[#232721] dark:border-[#3A5947] shadow-[2px_3px_0px_#232721] dark:shadow-[2px_3px_0px_#080907] p-4 sm:p-5 flex flex-col justify-between gap-3.5">
                <div className="flex items-center gap-4">
                  <Link
                    href="/journal?record=1"
                    aria-label="Talk About Your Day"
                    className="shrink-0 w-[62px] h-[62px] rounded-full bg-[#F4CE65] dark:bg-[#E2BE5C] text-[#232721] border-[1.5px] border-[#232721] shadow-[1.5px_2px_0px_#232721] flex items-center justify-center hover:ring-4 hover:ring-[#F4CE65]/35 active:scale-95 transition-transform"
                  >
                    <SolarDuotone.Mic className="w-[32px] h-[32px]" />
                  </Link>

                  <div className="min-w-0 flex flex-col gap-1">
                    <span className="self-start inline-flex items-center rounded-full bg-[#F4CE65]/20 text-[#F4CE65] dark:text-[#E2BE5C] border border-[#F4CE65]/40 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider">
                      Voice Journal
                    </span>
                    <h2 className="font-headline text-lg sm:text-xl font-semibold leading-tight">
                      Talk About Your Day
                    </h2>
                    <p className="text-[12.5px] sm:text-[13px] opacity-90 leading-snug">
                      Speak freely — we write your diary &amp; log your mood,
                      sleep, and rating.
                    </p>
                  </div>
                </div>

                <div className="flex items-center justify-between pt-3 border-t border-white/15 text-xs">
                  <span className="opacity-75">Tap mic to start</span>
                  <Link
                    href="/journal"
                    className="inline-flex items-center gap-1 rounded-full bg-white/12 hover:bg-white/20 px-3 py-1 font-bold transition-colors"
                  >
                    <span>Write manually →</span>
                  </Link>
                </div>
              </div>

              {/* Right: Living Day Clock Card */}
              <div className="lg:col-span-5 flex flex-col">
                <ZineDeskClockWidget />
              </div>
            </section>

            {/* 3. FULL-WIDTH GITHUB CONTRIBUTION GRAPH + OVERALL STATS */}
            <LifeActivityCalendarCard
              overallStats={
                data?.overall_stats ?? {
                  total_days_logged: data?.total_pages_written ?? 0,
                  total_words: 0,
                  avg_day_score: null,
                  avg_sleep_hours: null,
                  best_streak: data?.best_streak ?? 0,
                }
              }
              contributions={data?.contributions ?? []}
            />
          </div>
        )}
      </div>
    </AppShell>
  );
}
