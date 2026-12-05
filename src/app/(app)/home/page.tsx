"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import {
  Flame,
  Shield,
  Mic,
  ArrowRight,
  Plus,
  Check,
  Lock,
  Trophy,
} from "lucide-react";
import { AppShell } from "@/components/shell/AppShell";
import { useAppContext } from "@/components/providers/AppProviders";
import { useSession } from "@/lib/auth-client";
import { formatDisplayDate, getLocalTodayKey } from "@/lib/date-utils";
import {
  SILKY_EASE,
  staggerContainerVariants,
  staggerItemVariants,
} from "@/components/shell/PageTransition";
import { parseJournalModules } from "@/lib/journal-modules";
import { AddHabitModal } from "@/components/habits/AddHabitModal";
import {
  AchievementToast,
  UnlockedBadgeBanner,
} from "@/components/ui/AchievementToast";

interface HomeHabitItem {
  id: string;
  name: string;
  emoji: string;
  color_tint: string;
  is_completed: number;
}

interface HomeOverviewPayload {
  entry: {
    mood: string | null;
    day_score: number | null;
    sleep_hours: number | null;
    screen_time_min: number | null;
    selfie_url: string | null;
    chapter_title: string | null;
  } | null;
  habits: HomeHabitItem[];
  journal_modules_json: string;
  current_streak: number;
  best_streak: number;
  streak_freezes_available: number;
  total_pages_written: number;
  unlocked_badges: Array<{
    key: string;
    title: string;
    emoji: string;
  }>;
  next_milestone: {
    title: string;
    emoji: string;
    current: number;
    target: number;
  };
}

const MOOD_EMOJI: Record<string, string> = {
  radiant: "😄 Radiant",
  calm: "😌 Calm",
  okay: "🙂 Okay",
  heavy: "😔 Heavy",
  stressed: "😣 Stressed",
};

function formatScreenTime(min: number | null | undefined): string {
  if (min === null || min === undefined) return "—";
  const h = Math.floor(min / 60);
  const m = min % 60;
  return h > 0 ? `${h}H ${m}M` : `${m}M`;
}

function getGreeting(): string {
  const hour = new Date().getHours();
  if (hour < 12) return "Good morning";
  if (hour < 17) return "Good afternoon";
  return "Good evening";
}

export default function HomePage() {
  const { resolvedTheme, openAuthModal } = useAppContext();
  const { data: session, isPending: sessionPending } = useSession();

  const [todayKey, setTodayKey] = useState("2026-12-05");
  const [greeting, setGreeting] = useState("Good evening");
  const [isDateInit, setIsDateInit] = useState(false);

  const [data, setData] = useState<HomeOverviewPayload | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isAddHabitOpen, setIsAddHabitOpen] = useState(false);
  const [unlockedToast, setUnlockedToast] = useState<UnlockedBadgeBanner[]>([]);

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

  const handleToggleHabit = async (habitId: string) => {
    if (!data) return;
    const prevHabits = data.habits;
    const nextHabits = prevHabits.map((h) =>
      h.id === habitId
        ? { ...h, is_completed: h.is_completed === 1 ? 0 : 1 }
        : h
    );
    setData({ ...data, habits: nextHabits });

    try {
      const res = await fetch("/api/habits/toggle", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ habit_id: habitId, log_date: todayKey }),
      });
      const json = (await res.json()) as {
        newly_unlocked_badges?: UnlockedBadgeBanner[];
      };
      if (!res.ok) throw new Error("Toggle failed");
      if (json.newly_unlocked_badges && json.newly_unlocked_badges.length > 0) {
        setUnlockedToast(json.newly_unlocked_badges);
        setTimeout(() => setUnlockedToast([]), 4500);
      }
      loadOverview(todayKey);
    } catch {
      setData({ ...data, habits: prevHabits });
    }
  };

  const todayLabel = useMemo(() => formatDisplayDate(todayKey), [todayKey]);
  const enabledModules = useMemo(
    () => parseJournalModules(data?.journal_modules_json),
    [data?.journal_modules_json]
  );

  const habitsDone = data?.habits.filter((h) => h.is_completed === 1).length ?? 0;
  const habitsTotal = data?.habits.length ?? 0;
  const habitsPercent =
    habitsTotal > 0 ? Math.round((habitsDone / habitsTotal) * 100) : 0;

  const firstName = session?.user?.name?.split(" ")[0] || "";

  return (
    <AppShell
      activeTab="home"
      title="SELFLOG"
      bandVariant="home"
      mobileHeaderExtra={
        <div className="flex items-center justify-between gap-2 pt-1">
          <span className="font-mono text-[10px] font-semibold uppercase tracking-[0.1em] text-[var(--sl-ink)] opacity-80">
            {todayLabel}
          </span>
          <span className="bg-[var(--sl-sage)] ink-border px-2.5 py-1 font-mono text-[10px] font-semibold uppercase tracking-wider">
            STREAK // {data?.current_streak ?? 0} DAYS
          </span>
        </div>
      }
    >
      <AchievementToast
        badges={unlockedToast}
        onDismiss={() => setUnlockedToast([])}
      />

      {!sessionPending && !session?.user ? (
        <section className="ink-border ink-shadow bg-[var(--sl-card)] p-8 md:p-12 text-center flex flex-col items-center gap-4 max-w-lg mx-auto my-6">
          <div className="w-12 h-12 ink-border bg-[var(--sl-ochre)] text-[var(--sl-ink)] flex items-center justify-center">
            <Lock className="w-5 h-5" />
          </div>
          <h2 className="font-serif text-[28px] leading-[34px]">
            Welcome to Selflog
          </h2>
          <p className="text-[14px] leading-[21px] text-[var(--sl-muted)]">
            Sign in to track your daily discipline, streaks, habits, and private
            night journal.
          </p>
          <button
            type="button"
            onClick={() => openAuthModal()}
            className="mt-1 ink-border ink-shadow-sm bg-[var(--sl-cta)] text-[var(--sl-cta-text)] px-6 py-2.5 font-mono text-[12px] font-semibold uppercase tracking-wider ink-press"
          >
            SIGN IN TO CONTINUE
          </button>
        </section>
      ) : isLoading ? (
        <div className="flex flex-col gap-6 animate-pulse">
          <div className="h-24 ink-border bg-[var(--sl-card)]" />
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-7 h-56 ink-border bg-[var(--sl-card)]" />
            <div className="lg:col-span-5 h-56 ink-border bg-[var(--sl-card)]" />
          </div>
        </div>
      ) : (
        <motion.div
          variants={staggerContainerVariants}
          initial="hidden"
          animate="visible"
          className="flex flex-col gap-7"
        >
          {/* 1. Top Editorial Greeting + Streak & Freeze Badges */}
          <motion.section
            variants={staggerItemVariants}
            className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b-[1.5px] border-[var(--sl-border-subtle)] pb-5"
          >
            <div className="flex flex-col gap-1">
              <span className="font-mono text-[11px] font-semibold uppercase tracking-[0.12em] text-[var(--sl-muted)]">
                {todayLabel}
              </span>
              <h2 className="font-display text-[30px] md:text-[36px] font-bold tracking-tight leading-[36px] md:leading-[42px]">
                {greeting}
                {firstName ? `, ${firstName}` : ""}
              </h2>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <div className="ink-border ink-shadow-sm bg-[var(--sl-sage)] text-[var(--sl-ink)] px-3.5 py-2 flex items-center gap-2">
                <Flame className="w-4 h-4 text-[var(--sl-ink)]" />
                <span className="font-mono text-[11px] font-semibold uppercase tracking-wider tabular-nums">
                  STREAK // {data?.current_streak ?? 0} DAYS
                </span>
              </div>

              <div className="ink-border ink-shadow-sm bg-[var(--sl-card)] text-[var(--sl-ink)] px-3 py-2 flex items-center gap-1.5">
                <Shield className="w-3.5 h-3.5" />
                <span className="font-mono text-[11px] font-semibold uppercase tracking-wider tabular-nums">
                  ❄️ {data?.streak_freezes_available ?? 1} FREEZE
                </span>
              </div>
            </div>
          </motion.section>

          {/* Main 60 / 40 Workspace Grid */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-7 items-start">
            {/* Left 60% Column */}
            <div className="lg:col-span-7 flex flex-col gap-6">
              {/* Split-Cell Speak Your Day CTA */}
              <motion.div variants={staggerItemVariants} className="flex flex-col gap-2">
                <Link
                  href="/journal?record=1"
                  className="w-full h-[54px] ink-border ink-shadow bg-[var(--sl-card)] flex items-center justify-between ink-press"
                >
                  <span className="px-4 font-mono text-[12px] font-semibold uppercase tracking-[0.08em] text-[var(--sl-ink)]">
                    SPEAK YOUR DAY (30S AUTO-FILL)
                  </span>
                  <span className="w-[54px] h-full border-l-[1.5px] border-[var(--sl-border)] bg-[var(--sl-cta)] text-[var(--sl-cta-text)] flex items-center justify-center shrink-0">
                    <Mic className="w-4 h-4" />
                  </span>
                </Link>
                <div className="flex items-center justify-between px-0.5">
                  <span className="font-mono text-[10px] uppercase tracking-wider text-[var(--sl-muted)]">
                    VOICE-TO-VITALS &amp; JOURNAL ENGINE
                  </span>
                  <Link
                    href="/journal"
                    className="inline-flex items-center gap-1 font-mono text-[10px] font-semibold uppercase tracking-wider text-[var(--sl-ink)] hover:underline"
                  >
                    <span>WRITE MANUALLY</span>
                    <ArrowRight className="w-3 h-3" />
                  </Link>
                </div>
              </motion.div>

              {/* Today's Entry Card */}
              <motion.section
                variants={staggerItemVariants}
                className="ink-border ink-shadow bg-[var(--sl-card)] p-5 md:p-6 flex flex-col gap-3"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-[10px] font-semibold uppercase tracking-wider text-[var(--sl-muted)]">
                    TODAY&apos;S ENTRY //{" "}
                    {data?.entry?.chapter_title ? "LOGGED" : "DRAFT"}
                  </span>
                  {enabledModules.includes("day_score") && (
                    <span className="ink-border bg-[var(--sl-ochre)] text-[var(--sl-ink)] px-2.5 py-0.5 font-mono text-[10px] font-semibold uppercase tabular-nums">
                      SCORE {data?.entry?.day_score ?? "—"}/10
                    </span>
                  )}
                </div>

                <h3 className="font-serif text-[26px] leading-[32px] text-[var(--sl-ink)]">
                  {data?.entry?.chapter_title || "Your evening page is open."}
                </h3>

                <div className="flex items-center justify-between pt-2 border-t-[1px] border-[var(--sl-border-subtle)]">
                  <span className="font-mono text-[10px] uppercase tracking-wider text-[var(--sl-muted)]">
                    {data?.entry?.mood
                      ? `MOOD: ${MOOD_EMOJI[data.entry.mood] || data.entry.mood}`
                      : "MOOD: NOT SET"}
                  </span>
                  <Link
                    href="/journal"
                    className="inline-flex items-center gap-1.5 font-mono text-[11px] font-semibold uppercase tracking-wider text-[var(--sl-ink)] hover:underline"
                  >
                    <span>OPEN JOURNAL</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </Link>
                </div>
              </motion.section>

              {/* Daily Selfie Strip */}
              {enabledModules.includes("selfie") && data?.entry?.selfie_url && (
                <motion.div variants={staggerItemVariants}>
                  <Link
                    href="/journal"
                    className="ink-border ink-shadow-sm bg-[var(--sl-card)] p-3 flex items-center gap-3.5 ink-press"
                  >
                    <img
                      src={data.entry.selfie_url}
                      alt="Today's selfie"
                      className="w-14 h-14 ink-border object-cover shrink-0"
                    />
                    <div className="flex flex-col gap-0.5">
                      <span className="font-mono text-[11px] font-semibold uppercase tracking-wider">
                        DAILY SELFIE SNAPPED
                      </span>
                      <span className="font-mono text-[10px] text-[var(--sl-muted)] uppercase">
                        STORED PRIVATELY IN R2 // VIEW IN JOURNAL
                      </span>
                    </div>
                  </Link>
                </motion.div>
              )}
            </div>

            {/* Right 40% Column */}
            <div className="lg:col-span-5 flex flex-col gap-6">
              {/* Split-Cell Daily Habits */}
              <motion.section
                variants={staggerItemVariants}
                className="flex flex-col gap-2.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-[11px] font-semibold uppercase tracking-[0.1em] text-[var(--sl-muted)]">
                    DAILY HABITS
                  </span>
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-[11px] font-semibold tabular-nums text-[var(--sl-muted)]">
                      {habitsDone} / {habitsTotal} DONE
                    </span>
                    <button
                      type="button"
                      onClick={() => setIsAddHabitOpen(true)}
                      className="ink-border ink-shadow-sm bg-[var(--sl-card)] px-2.5 py-1 font-mono text-[10px] font-semibold uppercase tracking-wider inline-flex items-center gap-1 ink-press"
                    >
                      <Plus className="w-3 h-3" />
                      <span>ADD</span>
                    </button>
                  </div>
                </div>

                {habitsTotal === 0 ? (
                  <div className="ink-border bg-[var(--sl-card)] p-4 text-center">
                    <p className="font-mono text-[11px] uppercase tracking-wider text-[var(--sl-muted)]">
                      No habits scheduled yet. Tap + ADD above.
                    </p>
                  </div>
                ) : (
                  <ul className="flex flex-col gap-2">
                    {data?.habits.map((habit) => {
                      const done = habit.is_completed === 1;
                      return (
                        <li key={habit.id}>
                          <button
                            type="button"
                            onClick={() => handleToggleHabit(habit.id)}
                            aria-pressed={done}
                            className="w-full h-[44px] ink-border ink-shadow-sm bg-[var(--sl-card)] flex items-center justify-between text-left ink-press"
                          >
                            <div className="flex items-center gap-2.5 px-3.5 min-w-0">
                              <span className="text-[15px] leading-none shrink-0">
                                {habit.emoji}
                              </span>
                              <span
                                className={`font-mono text-[11px] font-semibold uppercase tracking-wide truncate ${
                                  done
                                    ? "line-through text-[var(--sl-muted)]"
                                    : "text-[var(--sl-ink)]"
                                }`}
                              >
                                {habit.name}
                              </span>
                            </div>
                            <span
                              className={`w-11 h-full border-l-[1.5px] border-[var(--sl-border)] flex items-center justify-center shrink-0 transition-colors ${
                                done
                                  ? "bg-[var(--sl-sage)] text-[var(--sl-ink)]"
                                  : "bg-[var(--sl-card)] text-transparent"
                              }`}
                            >
                              <Check className="w-4 h-4" strokeWidth={2.5} />
                            </span>
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </motion.section>

              {/* 3-Column Today's Vitals Box */}
              <motion.section
                variants={staggerItemVariants}
                className="flex flex-col gap-2.5"
              >
                <div className="flex items-center justify-between">
                  <span className="font-mono text-[11px] font-semibold uppercase tracking-[0.1em] text-[var(--sl-muted)]">
                    TODAY&apos;S VITALS
                  </span>
                  <Link
                    href="/journal"
                    className="font-mono text-[10px] font-semibold uppercase tracking-wider text-[var(--sl-muted)] hover:text-[var(--sl-ink)]"
                  >
                    EDIT →
                  </Link>
                </div>

                <div className="grid grid-cols-3 ink-border ink-shadow-sm bg-[var(--sl-card)]">
                  <Link
                    href="/journal"
                    className="p-3.5 border-r-[1.5px] border-[var(--sl-border)] flex flex-col gap-1 hover:bg-[var(--sl-sheet)]"
                  >
                    <span className="font-mono text-[18px] font-semibold tabular-nums leading-none">
                      {enabledModules.includes("day_score") &&
                      data?.entry?.day_score
                        ? data.entry.day_score
                        : "—"}
                    </span>
                    <span className="font-mono text-[9px] uppercase tracking-wider text-[var(--sl-muted)]">
                      / SCORE
                    </span>
                  </Link>

                  <Link
                    href="/journal"
                    className="p-3.5 border-r-[1.5px] border-[var(--sl-border)] flex flex-col gap-1 hover:bg-[var(--sl-sheet)]"
                  >
                    <span className="font-mono text-[18px] font-semibold tabular-nums leading-none">
                      {enabledModules.includes("sleep") &&
                      data?.entry?.sleep_hours !== null &&
                      data?.entry?.sleep_hours !== undefined
                        ? `${data.entry.sleep_hours}H`
                        : "—"}
                    </span>
                    <span className="font-mono text-[9px] uppercase tracking-wider text-[var(--sl-muted)]">
                      / SLEEP
                    </span>
                  </Link>

                  <Link
                    href="/journal"
                    className="p-3.5 flex flex-col gap-1 hover:bg-[var(--sl-sheet)]"
                  >
                    <span className="font-mono text-[16px] font-semibold tabular-nums leading-none">
                      {enabledModules.includes("screen_time")
                        ? formatScreenTime(data?.entry?.screen_time_min)
                        : "—"}
                    </span>
                    <span className="font-mono text-[9px] uppercase tracking-wider text-[var(--sl-muted)]">
                      / SCREEN
                    </span>
                  </Link>
                </div>
              </motion.section>

              {/* Next Achievement Milestone */}
              {data?.next_milestone && (
                <motion.section
                  variants={staggerItemVariants}
                  className="ink-border ink-shadow-sm bg-[var(--sl-slate)] text-[var(--sl-ink)] p-4 flex flex-col gap-2"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-[10px] font-semibold uppercase tracking-wider flex items-center gap-1.5">
                      <Trophy className="w-3.5 h-3.5" />
                      NEXT MILESTONE
                    </span>
                    <span className="font-mono text-[11px] font-semibold tabular-nums">
                      {data.next_milestone.current} / {data.next_milestone.target}
                    </span>
                  </div>
                  <p className="text-[14px] font-semibold">
                    {data.next_milestone.emoji} {data.next_milestone.title}
                  </p>
                </motion.section>
              )}
            </div>
          </div>
        </motion.div>
      )}

      <AddHabitModal
        isOpen={isAddHabitOpen}
        onClose={() => setIsAddHabitOpen(false)}
        onCreated={() => loadOverview(todayKey)}
      />
    </AppShell>
  );
}
