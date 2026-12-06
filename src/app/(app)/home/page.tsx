"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import {
  Flame,
  Mic,
  ArrowRight,
  Plus,
  Check,
  Lock,
  Sun,
  Moon,
  Sparkles,
  Settings,
  BadgeCheck,
  Camera,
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
    cleaned_content?: string | null;
    raw_content?: string | null;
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

interface MiniScorePoint {
  date: string;
  day_score: number | null;
}

const MOOD_LABELS: Record<string, string> = {
  radiant: "Radiant",
  calm: "Calm",
  okay: "Okay",
  heavy: "Heavy",
  stressed: "Stressed",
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

function WavySquiggle({ width = 148 }: { width?: number }) {
  return (
    <svg
      width={width}
      height="8"
      viewBox="0 0 160 8"
      fill="none"
      aria-hidden="true"
      className="mt-0.5"
    >
      <path
        d="M1 4.5C5.5 1 10 1 14.5 4.5C19 8 23.5 8 28 4.5C32.5 1 37 1 41.5 4.5C46 8 50.5 8 55 4.5C59.5 1 64 1 68.5 4.5C73 8 77.5 8 82 4.5C86.5 1 91 1 95.5 4.5C100 8 104.5 8 109 4.5C113.5 1 118 1 122.5 4.5C127 8 131.5 8 136 4.5C140.5 1 145 1 149.5 4.5C153 7 156.5 7 159 4"
        stroke="#A8C98E"
        strokeWidth="2.2"
        strokeLinecap="round"
      />
    </svg>
  );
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

  const [todayKey, setTodayKey] = useState("2026-12-06");
  const [greeting, setGreeting] = useState("Good evening");
  const [isDateInit, setIsDateInit] = useState(false);

  const [data, setData] = useState<HomeOverviewPayload | null>(null);
  const [weekScores, setWeekScores] = useState<MiniScorePoint[]>([]);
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
      const [overviewRes, analyticsRes] = await Promise.all([
        fetch(`/api/home/overview?date=${encodeURIComponent(dateKey)}`),
        fetch(`/api/analytics/dashboard?range=7`),
      ]);
      if (overviewRes.ok) {
        const json = (await overviewRes.json()) as HomeOverviewPayload;
        setData(json);
        window.dispatchEvent(
          new CustomEvent("selflog:streak-updated", {
            detail: {
              streak: json.current_streak,
              freezes: json.streak_freezes_available,
            },
          })
        );
      }
      if (analyticsRes.ok) {
        const aJson = (await analyticsRes.json()) as {
          score_series?: MiniScorePoint[];
        };
        if (Array.isArray(aJson.score_series)) {
          setWeekScores(aJson.score_series.slice(-7));
        }
      }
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
  const shortDateStamp = useMemo(() => {
    const [y, m, d] = todayKey.split("-").map(Number);
    const dt = new Date(y, (m || 1) - 1, d || 1);
    return dt
      .toLocaleDateString("en-US", {
        weekday: "short",
        month: "short",
        day: "2-digit",
      })
      .toUpperCase();
  }, [todayKey]);

  const enabledModules = useMemo(
    () => parseJournalModules(data?.journal_modules_json),
    [data?.journal_modules_json]
  );

  const habitsDone = data?.habits.filter((h) => h.is_completed === 1).length ?? 0;
  const habitsTotal = data?.habits.length ?? 0;
  const firstName = session?.user?.name?.trim().split(/\s+/)[0] || "";

  // Build 7-day momentum sparkline points
  const sparkPoints = useMemo(() => {
    const values =
      weekScores.length >= 2
        ? weekScores.map((p) => p.day_score ?? 6)
        : [6.5, 7, 7.2, 7.8, 7.5, 8, data?.entry?.day_score ?? 8];
    const xs = values.map((_, i) =>
      Math.round(16 + (i * (504 - 16)) / Math.max(1, values.length - 1))
    );
    const ys = values.map((v) =>
      Math.round(92 - ((Math.max(1, Math.min(10, v)) - 1) / 9) * 72)
    );
    return xs.map((x, i) => ({ x, y: ys[i], v: values[i] }));
  }, [weekScores, data?.entry?.day_score]);

  const sparkLinePath = useMemo(() => {
    if (sparkPoints.length === 0) return "";
    return sparkPoints
      .map((pt, i) => `${i === 0 ? "M" : "L"}${pt.x},${pt.y}`)
      .join(" ");
  }, [sparkPoints]);

  const sparkAreaPath = useMemo(() => {
    if (sparkPoints.length === 0) return "";
    const first = sparkPoints[0];
    const last = sparkPoints[sparkPoints.length - 1];
    return `${sparkLinePath} L${last.x},98 L${first.x},98 Z`;
  }, [sparkLinePath, sparkPoints]);

  const avgScore = useMemo(() => {
    const scored = weekScores.filter((s) => s.day_score !== null);
    if (scored.length === 0) {
      return data?.entry?.day_score ? `${data.entry.day_score.toFixed(1)} today` : "steady rhythm";
    }
    const avg =
      scored.reduce((acc, s) => acc + (s.day_score ?? 0), 0) / scored.length;
    return `${avg.toFixed(1)} avg this week`;
  }, [weekScores, data?.entry?.day_score]);

  const storyExcerpt = useMemo(() => {
    const raw = (
      data?.entry?.cleaned_content ||
      data?.entry?.raw_content ||
      ""
    ).trim();
    if (!raw) {
      return "Speak naturally about your sleep, mood, habits & day—Selflog fills everything automatically.";
    }
    return raw.length > 155 ? `${raw.slice(0, 152)}...` : raw;
  }, [data?.entry?.cleaned_content, data?.entry?.raw_content]);

  return (
    <AppShell activeTab="home" title="HOME" bandVariant="home">
      {/* Mobile Top Header Bar (< md) */}
      <header className="md:hidden flex items-center justify-between mb-4">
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

      <AchievementToast
        badges={unlockedToast}
        onDismiss={() => setUnlockedToast([])}
      />

      {!sessionPending && !session?.user ? (
        <section className="rounded-[14px] zine-border zine-shadow bg-card-surface p-8 md:p-12 text-center flex flex-col items-center gap-4 max-w-lg mx-auto my-6">
          <div className="w-12 h-12 rounded-full zine-border bg-marigold text-on-marigold flex items-center justify-center">
            <Lock className="w-5 h-5" />
          </div>
          <h2 className="font-headline text-[26px] leading-[32px] font-bold">
            Welcome to Selflog
          </h2>
          <p className="text-[14px] leading-[21px] text-muted-ink">
            Sign in to track your daily discipline, streaks, habits, and private
            field notebook.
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
        <div className="flex flex-col gap-5 animate-pulse">
          <div className="h-28 rounded-[14px] zine-border bg-card-surface" />
          <div className="grid grid-cols-1 lg:grid-cols-[58fr_42fr] gap-6">
            <div className="h-56 rounded-[14px] zine-border bg-card-surface" />
            <div className="h-56 rounded-[14px] zine-border bg-card-surface" />
          </div>
        </div>
      ) : (
        <motion.div
          variants={staggerContainerVariants}
          initial="hidden"
          animate="visible"
          className="flex flex-col gap-5 md:gap-7"
        >
          {/* Mobile Full-Width Sage Streak Banner */}
          <motion.section
            variants={staggerItemVariants}
            className="md:hidden w-full rounded-[14px] bg-sage text-on-sage zine-border zine-shadow-sm px-3.5 py-2.5 flex items-center justify-between"
          >
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-full bg-card-surface zine-border flex items-center justify-center shrink-0">
                <Flame className="w-[18px] h-[18px] text-ink fill-marigold" />
              </div>
              <div className="flex flex-col">
                <span className="text-[14px] font-bold leading-tight text-on-sage tabular-nums">
                  {data?.current_streak ?? 0} Day Streak · Keep Going
                </span>
                <span className="text-[11px] font-medium text-on-sage/85 tabular-nums">
                  {data?.streak_freezes_available ?? 1} Freeze Available
                </span>
              </div>
            </div>
          </motion.section>

          {/* Hero Section (Mobile 2-col with Polaroid, Desktop Editorial Spread) */}
          <motion.header
            variants={staggerItemVariants}
            className="grid grid-cols-[1fr_118px] md:flex md:items-start md:justify-between gap-4 md:gap-6 items-center"
          >
            <div className="flex flex-col gap-2 min-w-0">
              <span className="inline-flex w-fit items-center rounded-full bg-card-surface zine-dashed px-2.5 py-0.5 text-[11px] font-bold text-muted-ink tabular-nums">
                {shortDateStamp}
              </span>
              <h1 className="font-headline text-[28px] md:text-[34px] leading-[34px] md:leading-[40px] font-bold tracking-[-0.02em] text-ink">
                {greeting}
                {firstName ? (
                  <>
                    , <span className="highlighter-swipe">{firstName}</span>
                  </>
                ) : (
                  ""
                )}
              </h1>
              <p className="font-handwritten text-[18px] md:text-[20px] leading-[22px] font-semibold text-handwritten-ink">
                {data?.current_streak
                  ? `${data.current_streak} days of showing up quietly`
                  : "close today peacefully, one honest page"}
              </p>

              {/* Compact Vital Pills */}
              <div className="flex flex-wrap gap-1.5 pt-1">
                {enabledModules.includes("day_score") && (
                  <Link
                    href="/journal"
                    className="rounded-full bg-card-surface zine-border px-2.5 py-1 text-[11px] font-bold text-ink tabular-nums hover:bg-rail-butter transition-colors"
                  >
                    {data?.entry?.day_score
                      ? `${data.entry.day_score} / 10 Score`
                      : "Score —"}
                  </Link>
                )}
                {enabledModules.includes("sleep") && (
                  <Link
                    href="/journal"
                    className="rounded-full bg-card-surface zine-border px-2.5 py-1 text-[11px] font-bold text-ink tabular-nums hover:bg-rail-sky transition-colors"
                  >
                    {data?.entry?.sleep_hours !== null &&
                    data?.entry?.sleep_hours !== undefined
                      ? `${data.entry.sleep_hours}h Sleep`
                      : "Sleep —"}
                  </Link>
                )}
                {enabledModules.includes("screen_time") && (
                  <Link
                    href="/journal"
                    className="rounded-full bg-card-surface zine-border px-2.5 py-1 text-[11px] font-bold text-ink tabular-nums hover:bg-paper-bg transition-colors"
                  >
                    {formatScreenTime(data?.entry?.screen_time_min)} Screen
                  </Link>
                )}
                {enabledModules.includes("mood") && data?.entry?.mood && (
                  <Link
                    href="/journal"
                    className="rounded-full bg-sage text-on-sage zine-border px-2.5 py-1 text-[11px] font-bold"
                  >
                    {MOOD_LABELS[data.entry.mood] || data.entry.mood}
                  </Link>
                )}
              </div>
            </div>

            {/* Right Hero: Desktop Speak CTA + Washi-Taped Selfie Polaroid */}
            <div className="flex items-center gap-5 shrink-0">
              <Link
                href="/journal?speak=1"
                className="hidden md:inline-flex items-center justify-center gap-2 rounded-full bg-forest text-on-forest zine-border px-5 py-2.5 zine-shadow-sm text-[13px] font-bold active:translate-x-[1px] active:translate-y-[1px] active:shadow-none transition-transform"
              >
                <Mic className="w-[18px] h-[18px]" />
                <span>Speak Your Day (30s)</span>
              </Link>

              <Link href="/journal" className="relative pt-2 block group">
                <div
                  className="absolute inset-0 top-3 left-1 bg-sage zine-border rounded-[6px] rotate-[3deg]"
                  aria-hidden="true"
                />
                <figure className="relative bg-card-surface zine-border p-1.5 pb-2 rounded-[6px] -rotate-[2deg] zine-shadow-sm w-[112px] md:w-[116px] transition-transform group-hover:rotate-0">
                  <div
                    className="washi-tape w-9 h-3 mx-auto -mt-3 mb-1 rotate-[2deg]"
                    aria-hidden="true"
                  />
                  {data?.entry?.selfie_url ? (
                    <img
                      src={data.entry.selfie_url}
                      alt="Today's daily selfie"
                      className="w-full aspect-square object-cover zine-border rounded-[4px]"
                    />
                  ) : (
                    <div className="w-full aspect-square bg-paper-bg zine-dashed rounded-[4px] flex flex-col items-center justify-center gap-1 text-muted-ink">
                      <Camera className="w-5 h-5" />
                      <span className="text-[10px] font-bold">Add Selfie</span>
                    </div>
                  )}
                  <figcaption className="font-handwritten text-[15px] leading-[18px] font-semibold text-handwritten-ink text-center mt-0.5">
                    {todayLabel.split(",")[0]}
                  </figcaption>
                </figure>
              </Link>
            </div>
          </motion.header>

          {/* Mobile Section Header + Speak Day */}
          <div className="md:hidden flex items-center justify-between pt-1">
            <div className="flex flex-col">
              <h2 className="font-headline text-[21px] leading-[26px] font-bold text-ink">
                Today&apos;s Rhythm
              </h2>
              <WavySquiggle width={142} />
            </div>

            <Link
              href="/journal?speak=1"
              className="inline-flex items-center justify-center gap-1.5 rounded-full bg-forest text-on-forest zine-border px-3.5 py-1.5 zine-shadow-sm text-[12px] font-bold active:translate-x-[1px] active:translate-y-[1px] active:shadow-none transition-transform"
            >
              <Mic className="w-[15px] h-[15px]" />
              <span>Speak Day</span>
            </Link>
          </div>

          {/* Main 2-Column Zine Spread (58% Left / 42% Right) */}
          <div className="grid grid-cols-1 lg:grid-cols-[58fr_42fr] gap-5 md:gap-7 items-start">
            {/* LEFT COLUMN (58%) */}
            <div className="flex flex-col gap-5">
              {/* Split-Rail Today's Story / Voice Card (Blush Left Rail) */}
              <motion.article
                variants={staggerItemVariants}
                className="w-full rounded-[14px] bg-card-surface zine-border zine-shadow overflow-hidden grid grid-cols-[68px_1fr] md:grid-cols-[76px_1fr]"
              >
                <Link
                  href="/journal?speak=1"
                  aria-label="Speak your day"
                  className="bg-rail-blush border-r-[1.5px] border-outline flex flex-col items-center justify-center gap-1 py-4 px-2 hover:opacity-90 transition-opacity"
                >
                  <span className="w-9 h-9 rounded-full bg-card-surface zine-border flex items-center justify-center">
                    <Mic className="w-[18px] h-[18px] text-ink" />
                  </span>
                  <span className="text-[11px] font-bold text-ink">Voice</span>
                </Link>

                <div className="p-4 md:p-5 flex flex-col gap-2">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-muted-ink">
                    Today&apos;s Story
                  </span>
                  <h2 className="font-headline text-[20px] md:text-[22px] leading-[26px] md:leading-[28px] font-bold text-ink">
                    {data?.entry?.chapter_title ||
                      "Speak Your Day (30s Auto-Fill)"}
                  </h2>
                  <p className="text-[13px] md:text-[14px] leading-[21px] text-muted-ink">
                    {storyExcerpt}
                  </p>
                  <div className="flex items-center justify-between pt-1">
                    <span className="font-handwritten text-[16px] font-semibold text-handwritten-ink">
                      {data?.entry?.chapter_title
                        ? "saved to your field book"
                        : "fills habits, vitals & diary"}
                    </span>
                    <Link
                      href="/journal"
                      className="inline-flex items-center gap-1 text-[13px] font-bold text-forest hover:underline"
                    >
                      <span>Open Journal</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </Link>
                  </div>
                </div>
              </motion.article>

              {/* 7-Day Momentum Graph Card */}
              <motion.article
                variants={staggerItemVariants}
                className="w-full rounded-[14px] bg-card-surface zine-border zine-shadow p-5 flex flex-col gap-3"
              >
                <div className="flex items-center justify-between">
                  <div className="flex flex-col">
                    <h2 className="font-headline text-[20px] leading-[26px] font-bold text-ink">
                      7-Day Momentum
                    </h2>
                    <WavySquiggle width={146} />
                  </div>
                  <span className="font-handwritten text-[18px] leading-[22px] font-semibold text-handwritten-ink">
                    {avgScore}
                  </span>
                </div>

                <svg
                  viewBox="0 0 520 112"
                  className="w-full h-28 overflow-visible"
                  aria-label="7 day momentum chart"
                >
                  <defs>
                    <linearGradient
                      id="pcMomentumArea"
                      x1="0"
                      y1="0"
                      x2="0"
                      y2="1"
                    >
                      <stop offset="0%" stopColor="#A8C98E" stopOpacity="0.5" />
                      <stop
                        offset="100%"
                        stopColor="#F4CE65"
                        stopOpacity="0.1"
                      />
                    </linearGradient>
                  </defs>
                  <line
                    x1="0"
                    y1="22"
                    x2="520"
                    y2="22"
                    stroke="var(--zine-paper-grid)"
                    strokeWidth="1"
                    strokeDasharray="4 4"
                  />
                  <line
                    x1="0"
                    y1="60"
                    x2="520"
                    y2="60"
                    stroke="var(--zine-paper-grid)"
                    strokeWidth="1"
                    strokeDasharray="4 4"
                  />
                  <line
                    x1="0"
                    y1="98"
                    x2="520"
                    y2="98"
                    stroke="var(--zine-paper-grid)"
                    strokeWidth="1"
                  />
                  {sparkAreaPath && (
                    <path d={sparkAreaPath} fill="url(#pcMomentumArea)" />
                  )}
                  {sparkLinePath && (
                    <path
                      d={sparkLinePath}
                      fill="none"
                      stroke="var(--zine-ink)"
                      strokeWidth="2.2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  )}
                  {sparkPoints.map((pt, idx) => (
                    <circle
                      key={idx}
                      cx={pt.x}
                      cy={pt.y}
                      r={idx === sparkPoints.length - 1 ? 4 : 3.5}
                      fill={
                        idx === sparkPoints.length - 1
                          ? "var(--zine-marigold)"
                          : "var(--zine-card-surface)"
                      }
                      stroke="var(--zine-ink)"
                      strokeWidth="1.5"
                    />
                  ))}
                </svg>

                <div className="grid grid-cols-7 text-center text-[11px] font-bold text-muted-ink">
                  <span>Mon</span>
                  <span>Tue</span>
                  <span>Wed</span>
                  <span>Thu</span>
                  <span>Fri</span>
                  <span>Sat</span>
                  <span className="text-ink">Sun</span>
                </div>
              </motion.article>
            </div>

            {/* RIGHT COLUMN (42%) */}
            <div className="flex flex-col gap-4">
              {/* Header: Today's Habits (done/total) + Add */}
              <div className="flex items-center justify-between">
                <div className="flex flex-col">
                  <h2 className="font-headline text-[20px] leading-[26px] font-bold text-ink tabular-nums">
                    Today&apos;s Habits ({habitsDone}/{habitsTotal})
                  </h2>
                  <WavySquiggle width={160} />
                </div>
                <motion.button
                  whileTap={{ scale: 0.96 }}
                  type="button"
                  onClick={() => setIsAddHabitOpen(true)}
                  className="inline-flex items-center justify-center gap-1 rounded-full bg-forest text-on-forest zine-border px-3.5 py-1.5 zine-shadow-sm text-[12px] font-bold active:translate-x-[1px] active:translate-y-[1px] active:shadow-none transition-transform"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Add</span>
                </motion.button>
              </div>

              {/* Stacked Crisp Zine Habit Rows */}
              {habitsTotal === 0 ? (
                <div className="rounded-[14px] bg-card-surface zine-dashed p-5 text-center flex flex-col items-center gap-2">
                  <p className="text-[13px] text-muted-ink">
                    No habits scheduled yet. Add your first daily discipline
                    habit.
                  </p>
                </div>
              ) : (
                <div className="flex flex-col gap-2.5">
                  {data?.habits.map((habit) => {
                    const done = habit.is_completed === 1;
                    return (
                      <motion.button
                        key={habit.id}
                        whileTap={{ scale: 0.985 }}
                        type="button"
                        onClick={() => handleToggleHabit(habit.id)}
                        aria-pressed={done}
                        className="w-full rounded-[14px] bg-card-surface zine-border zine-shadow-sm px-4 py-3 flex items-center justify-between gap-3 text-left"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <span className="w-9 h-9 rounded-full bg-rail-mint zine-border flex items-center justify-center shrink-0 text-[16px]">
                            {habit.emoji}
                          </span>
                          <div className="flex flex-col min-w-0">
                            <span
                              className={`text-[14px] font-semibold truncate ${
                                done ? "text-ink" : "text-muted-ink"
                              }`}
                            >
                              {habit.name}
                            </span>
                            <span className="font-handwritten text-[15px] leading-[18px] font-semibold text-handwritten-ink">
                              {done ? "completed today" : "tap to check off"}
                            </span>
                          </div>
                        </div>

                        <motion.span
                          animate={
                            done ? { scale: [1, 1.15, 1] } : { scale: 1 }
                          }
                          transition={{ duration: 0.2, ease: SILKY_EASE }}
                          className={`w-6 h-6 rounded-[6px] zine-border flex items-center justify-center shrink-0 transition-colors ${
                            done
                              ? "bg-sage text-on-sage"
                              : "bg-card-surface text-transparent"
                          }`}
                        >
                          <Check className="w-4 h-4" strokeWidth={2.5} />
                        </motion.span>
                      </motion.button>
                    );
                  })}
                </div>
              )}

              {/* Quiet Dashed-Border Next Milestone Stamp Card */}
              {data?.next_milestone && (
                <motion.div
                  variants={staggerItemVariants}
                  className="rounded-[14px] bg-card-surface zine-dashed px-4 py-3.5 flex items-center justify-between gap-3"
                >
                  <div className="flex flex-col gap-0.5 min-w-0">
                    <span className="text-[11px] font-bold uppercase tracking-wider text-muted-ink">
                      Next Milestone
                    </span>
                    <span className="font-headline text-[18px] leading-[24px] font-bold text-ink tabular-nums truncate">
                      {data.next_milestone.emoji} {data.next_milestone.title} ·{" "}
                      {data.next_milestone.current}/{data.next_milestone.target}
                    </span>
                  </div>
                  <BadgeCheck className="w-5 h-5 text-handwritten-ink shrink-0" />
                </motion.div>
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
