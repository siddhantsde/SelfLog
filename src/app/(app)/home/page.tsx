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
  return h > 0 ? `${h}h ${m}m` : `${m}m`;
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
      title="HOME"
      bandVariant="home"
      headerLeftExtra={
        <span className="text-[12px] font-medium text-[var(--sl-ink)] opacity-75">
          {todayLabel}
        </span>
      }
      headerRight={
        session?.user ? (
          <Link
            href="/journal"
            className="inline-flex items-center gap-2 rounded-full border-[1.25px] border-[#1F1D1B] bg-[#1F1D1B] text-[#FFFFFF] px-5 py-2 text-[13px] font-semibold hover:opacity-90"
          >
            <span>Open Journal</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        ) : null
      }
    >
      <AchievementToast
        badges={unlockedToast}
        onDismiss={() => setUnlockedToast([])}
      />

      {!sessionPending && !session?.user ? (
        <section className="rounded-[20px] border-[1.25px] border-[var(--sl-border)] bg-[var(--sl-card)] p-8 md:p-12 text-center flex flex-col items-center gap-4 max-w-lg mx-auto my-6">
          <div className="w-12 h-12 rounded-full border-[1.25px] border-[var(--sl-border)] bg-[#F7C59F] text-[#1F1D1B] flex items-center justify-center">
            <Lock className="w-5 h-5" />
          </div>
          <h2 className="font-display text-[28px] leading-[34px]">
            Welcome to Selflog
          </h2>
          <p className="text-[14px] leading-[21px] text-[var(--sl-muted)]">
            Sign in to track your daily discipline, streaks, habits, and private
            night journal.
          </p>
          <button
            type="button"
            onClick={() => openAuthModal()}
            className="mt-1 rounded-full border-[1.25px] border-[var(--sl-border)] bg-[var(--sl-cta)] text-[var(--sl-cta-text)] px-6 py-2.5 text-[13px] font-semibold hover:opacity-90"
          >
            Sign In to Continue
          </button>
        </section>
      ) : isLoading ? (
        <div className="flex flex-col gap-6 animate-pulse">
          <div className="h-36 rounded-[20px] border-[1.25px] border-[var(--sl-border-subtle)] bg-[var(--sl-card)]" />
          <div className="grid grid-cols-1 lg:grid-cols-[1.35fr_1fr] gap-6">
            <div className="h-56 rounded-[20px] border-[1.25px] border-[var(--sl-border-subtle)] bg-[var(--sl-card)]" />
            <div className="h-56 rounded-[20px] border-[1.25px] border-[var(--sl-border-subtle)] bg-[var(--sl-card)]" />
          </div>
        </div>
      ) : (
        <motion.div
          variants={staggerContainerVariants}
          initial="hidden"
          animate="visible"
          className="flex flex-col gap-6"
        >
          {/* 1. Top Welcome + Streak Pill + Freeze Shield */}
          <motion.section
            variants={staggerItemVariants}
            className="rounded-[20px] border-[1.25px] border-[var(--sl-border)] bg-[var(--sl-card)] p-5 md:p-7 flex flex-col md:flex-row md:items-center justify-between gap-4"
          >
            <div className="flex flex-col gap-1">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-[var(--sl-muted)]">
                {todayLabel}
              </span>
              <h2 className="font-display text-[32px] md:text-[38px] leading-[38px] md:leading-[44px]">
                {greeting}
                {firstName ? `, ${firstName}` : ""}.
              </h2>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <div className="rounded-full border-[1.25px] border-[#1F1D1B] bg-[#FBE29D] text-[#1F1D1B] px-4 py-2 flex items-center gap-2">
                <Flame className="w-4 h-4 text-[#E88D67]" />
                <span className="text-[13px] font-bold tabular-nums">
                  {data?.current_streak ?? 0} day streak
                </span>
              </div>

              <div className="rounded-full border-[1.25px] border-[#1F1D1B] bg-[#C5E3D3] text-[#1F1D1B] px-3.5 py-2 flex items-center gap-1.5">
                <Shield className="w-3.5 h-3.5" />
                <span className="text-[12px] font-semibold tabular-nums">
                  ❄️ {data?.streak_freezes_available ?? 1} freeze left
                </span>
              </div>
            </div>
          </motion.section>

          {/* 2. Hero Action Banner Card */}
          <motion.section
            variants={staggerItemVariants}
            className="rounded-[20px] border-[1.25px] border-[var(--sl-border)] bg-[var(--sl-card)] p-5 md:p-7 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
          >
            <div className="flex flex-col gap-1">
              <h3 className="font-display text-[24px] leading-[30px]">
                Ready to log today in 30 seconds?
              </h3>
              <p className="text-[13px] text-[var(--sl-muted)]">
                Speak naturally about your sleep, mood, habits &amp; day—Selflog
                fills everything automatically.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3 shrink-0">
              <Link
                href="/journal?record=1"
                className="inline-flex items-center gap-2 rounded-full border-[1.25px] border-[var(--sl-border)] bg-[var(--sl-cta)] text-[var(--sl-cta-text)] px-5 py-2.5 text-[13px] font-semibold hover:opacity-90 transition-opacity"
              >
                <Mic className="w-4 h-4" />
                <span>Speak Your Day (30s Auto-Fill)</span>
              </Link>
              <Link
                href="/journal"
                className="inline-flex items-center gap-1 text-[13px] font-semibold text-[var(--sl-muted)] hover:text-[var(--sl-ink)]"
              >
                <span>Write Manually</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>
          </motion.section>

          {/* Main 2-Column Pulse */}
          <div className="grid grid-cols-1 lg:grid-cols-[1.25fr_1fr] gap-6 items-start">
            {/* 3. Today's Habits Quick Card (0ms Optimistic Check-Off) */}
            <motion.section
              variants={staggerItemVariants}
              className="rounded-[20px] border-[1.25px] border-[var(--sl-border)] bg-[var(--sl-card)] p-5 md:p-6 flex flex-col gap-4"
            >
              <div className="flex items-center justify-between gap-2">
                <div>
                  <h3 className="text-[15px] font-semibold">
                    Today&apos;s Habits
                  </h3>
                  <span className="text-[12px] text-[var(--sl-muted)] tabular-nums">
                    {habitsDone} / {habitsTotal} done
                  </span>
                </div>
                <motion.button
                  whileTap={{ scale: 0.96 }}
                  type="button"
                  onClick={() => setIsAddHabitOpen(true)}
                  className="inline-flex items-center gap-1 rounded-full border-[1.25px] border-[var(--sl-border)] bg-[var(--sl-sheet)] px-3.5 py-1.5 text-[12px] font-semibold hover:opacity-85"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Add Habit</span>
                </motion.button>
              </div>

              {habitsTotal > 0 && (
                <div className="w-full h-3 rounded-full border-[1.25px] border-[var(--sl-border)] bg-[var(--sl-sheet)] p-0.5">
                  <div
                    style={{
                      width: `${Math.max(habitsPercent, habitsDone > 0 ? 8 : 0)}%`,
                    }}
                    className="h-full rounded-full bg-[#C5E3D3] border border-[#1F1D1B] transition-all duration-300"
                  />
                </div>
              )}

              {habitsTotal === 0 ? (
                <div className="rounded-[14px] border border-[var(--sl-border-subtle)] bg-[var(--sl-sheet)] p-4 text-center flex flex-col items-center gap-2">
                  <p className="text-[13px] text-[var(--sl-muted)]">
                    No habits scheduled yet. Add your first daily discipline
                    habit.
                  </p>
                </div>
              ) : (
                <ul className="flex flex-col gap-2">
                  {data?.habits.map((habit) => {
                    const done = habit.is_completed === 1;
                    return (
                      <li key={habit.id}>
                        <motion.button
                          whileTap={{ scale: 0.98 }}
                          type="button"
                          onClick={() => handleToggleHabit(habit.id)}
                          aria-pressed={done}
                          className="w-full rounded-[14px] border-[1.25px] border-[var(--sl-border)] bg-[var(--sl-sheet)] px-3.5 py-2.5 flex items-center justify-between gap-3 text-left transition-opacity"
                        >
                          <div className="flex items-center gap-3 min-w-0">
                            <motion.span
                              animate={done ? { scale: [1, 1.15, 1] } : { scale: 1 }}
                              transition={{ duration: 0.2, ease: SILKY_EASE }}
                              className={`w-5 h-5 rounded-full border-[1.25px] flex items-center justify-center shrink-0 transition-colors ${
                                done
                                  ? resolvedTheme === "night"
                                    ? "bg-[#E89976] border-[#E89976] text-[#141312]"
                                    : "bg-[#1F1D1B] border-[#1F1D1B] text-[#FFFFFF]"
                                  : "bg-[var(--sl-card)] border-[var(--sl-border)] text-transparent"
                              }`}
                            >
                              <Check className="w-3 h-3" strokeWidth={2.5} />
                            </motion.span>
                            <span className="text-[16px] leading-none">
                              {habit.emoji}
                            </span>
                            <span
                              className={`text-[13px] font-medium truncate ${
                                done
                                  ? "line-through text-[var(--sl-muted)]"
                                  : "text-[var(--sl-ink)]"
                              }`}
                            >
                              {habit.name}
                            </span>
                          </div>
                          <span
                            style={{ backgroundColor: habit.color_tint }}
                            className="w-2.5 h-2.5 rounded-full border border-[#1F1D1B] shrink-0"
                          />
                        </motion.button>
                      </li>
                    );
                  })}
                </ul>
              )}
            </motion.section>

            {/* 4. Vitals Snapshot + 5. Next Milestone */}
            <div className="flex flex-col gap-5">
              <motion.section
                variants={staggerItemVariants}
                className="rounded-[20px] border-[1.25px] border-[var(--sl-border)] bg-[var(--sl-card)] p-5 md:p-6 flex flex-col gap-4"
              >
                <div className="flex items-center justify-between">
                  <h3 className="text-[15px] font-semibold">
                    Today&apos;s Vitals Pulse
                  </h3>
                  <Link
                    href="/journal"
                    className="text-[12px] font-semibold text-[var(--sl-muted)] hover:text-[var(--sl-ink)]"
                  >
                    Edit →
                  </Link>
                </div>

                <div className="grid grid-cols-2 gap-2.5">
                  {enabledModules.includes("mood") && (
                    <Link
                      href="/journal"
                      className="rounded-[14px] border-[1.25px] border-[var(--sl-border)] bg-[var(--sl-sheet)] p-3 flex flex-col gap-1 hover:opacity-85"
                    >
                      <span className="text-[10px] font-semibold uppercase tracking-wider text-[var(--sl-muted)]">
                        Mood
                      </span>
                      <span className="text-[14px] font-semibold">
                        {data?.entry?.mood
                          ? MOOD_EMOJI[data.entry.mood] || data.entry.mood
                          : "—"}
                      </span>
                    </Link>
                  )}

                  {enabledModules.includes("day_score") && (
                    <Link
                      href="/journal"
                      className="rounded-[14px] border-[1.25px] border-[var(--sl-border)] bg-[var(--sl-sheet)] p-3 flex flex-col gap-1 hover:opacity-85"
                    >
                      <span className="text-[10px] font-semibold uppercase tracking-wider text-[var(--sl-muted)]">
                        Day Score
                      </span>
                      <span className="text-[14px] font-semibold tabular-nums">
                        {data?.entry?.day_score
                          ? `${data.entry.day_score} / 10`
                          : "—"}
                      </span>
                    </Link>
                  )}

                  {enabledModules.includes("sleep") && (
                    <Link
                      href="/journal"
                      className="rounded-[14px] border-[1.25px] border-[var(--sl-border)] bg-[var(--sl-sheet)] p-3 flex flex-col gap-1 hover:opacity-85"
                    >
                      <span className="text-[10px] font-semibold uppercase tracking-wider text-[var(--sl-muted)]">
                        Sleep
                      </span>
                      <span className="text-[14px] font-semibold tabular-nums">
                        {data?.entry?.sleep_hours !== null &&
                        data?.entry?.sleep_hours !== undefined
                          ? `${data.entry.sleep_hours}h`
                          : "—"}
                      </span>
                    </Link>
                  )}

                  {enabledModules.includes("screen_time") && (
                    <Link
                      href="/journal"
                      className="rounded-[14px] border-[1.25px] border-[var(--sl-border)] bg-[var(--sl-sheet)] p-3 flex flex-col gap-1 hover:opacity-85"
                    >
                      <span className="text-[10px] font-semibold uppercase tracking-wider text-[var(--sl-muted)]">
                        Screen Time
                      </span>
                      <span className="text-[14px] font-semibold tabular-nums">
                        {formatScreenTime(data?.entry?.screen_time_min)}
                      </span>
                    </Link>
                  )}
                </div>

                {enabledModules.includes("selfie") && data?.entry?.selfie_url && (
                  <Link
                    href="/journal"
                    className="rounded-[14px] border-[1.25px] border-[var(--sl-border)] bg-[var(--sl-sheet)] p-2.5 flex items-center gap-3 hover:opacity-85"
                  >
                    <img
                      src={data.entry.selfie_url}
                      alt="Today's selfie"
                      className="w-11 h-11 rounded-[10px] border border-[var(--sl-border)] object-cover shrink-0"
                    />
                    <div className="flex flex-col">
                      <span className="text-[12px] font-semibold">
                        Daily Selfie Snapped
                      </span>
                      <span className="text-[11px] text-[var(--sl-muted)]">
                        Saved privately to R2
                      </span>
                    </div>
                  </Link>
                )}
              </motion.section>

              {/* 5. Next Achievement Milestone Pill */}
              {data?.next_milestone && (
                <motion.section
                  variants={staggerItemVariants}
                  className={`rounded-[20px] border-[1.25px] p-5 flex flex-col gap-2.5 ${
                    resolvedTheme === "night"
                      ? "bg-[#25212C] border-[#34302C] text-[#F3EFE9]"
                      : "bg-[#DDD4EE] border-[#1F1D1B] text-[#1F1D1B]"
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-semibold uppercase tracking-wider opacity-80 flex items-center gap-1.5">
                      <Trophy className="w-3.5 h-3.5" />
                      Next Milestone
                    </span>
                    <span className="text-[12px] font-bold tabular-nums">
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
