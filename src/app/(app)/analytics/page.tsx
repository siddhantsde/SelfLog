"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  Search,
  Sparkles,
  Loader2,
  Lock,
  AlertCircle,
  Flame,
} from "lucide-react";
import { AppShell } from "@/components/shell/AppShell";
import { useAppContext } from "@/components/providers/AppProviders";
import { useSession } from "@/lib/auth-client";
import {
  AskPastSelfCard,
  CitedEntryItem,
} from "@/components/insights/AskPastSelfCard";
import {
  SundayLetterCard,
  WeeklyLetterItem,
} from "@/components/insights/SundayLetterCard";
import { DayScoreMoodChart } from "@/components/analytics/DayScoreMoodChart";
import { SleepScreenChart } from "@/components/analytics/SleepScreenChart";
import { HabitConsistencyCard } from "@/components/analytics/HabitConsistencyCard";
import {
  AchievementBadgeItem,
  AchievementsTrophyCard,
} from "@/components/analytics/AchievementsTrophyCard";
import { parseJournalModules } from "@/lib/journal-modules";
import { SILKY_EASE } from "@/components/shell/PageTransition";

interface AnalyticsDashboardPayload {
  range: 7 | 30;
  journal_modules_json: string;
  global_silent_paper: boolean;
  summary: {
    current_streak: number;
    best_streak: number;
    total_pages: number;
    avg_day_score: number | null;
    avg_sleep_hours: number | null;
    avg_screen_time_min: number | null;
    overall_habit_rate_percent: number;
    calm_days_percent: number;
    streak_freezes_available: number;
  };
  daily_series: Array<{
    date: string;
    day_score: number | null;
    mood: string | null;
    sleep_hours: number | null;
    screen_time_min: number | null;
    habits_done: number;
    habits_total: number;
  }>;
  mood_distribution: Record<string, number>;
  habit_stats: Array<{
    id: string;
    name: string;
    emoji: string;
    color_tint: string;
    completion_rate_percent: number;
    current_streak: number;
  }>;
  achievements: AchievementBadgeItem[];
  past_letters: WeeklyLetterItem[];
}

const SUGGESTION_CHIPS = [
  "When did I feel happiest?",
  "What stressed me out recently?",
  "My best wins lately",
];

export default function AnalyticsPage() {
  const { resolvedTheme, openAuthModal } = useAppContext();
  const { data: session, isPending: sessionPending } = useSession();

  const [range, setRange] = useState<7 | 30>(30);
  const [isLoading, setIsLoading] = useState(true);
  const [dashboard, setDashboard] = useState<AnalyticsDashboardPayload | null>(
    null
  );
  const [letterIndex, setLetterIndex] = useState(0);
  const [isGeneratingLetter, setIsGeneratingLetter] = useState(false);

  const [queryInput, setQueryInput] = useState("");
  const [isAsking, setIsAsking] = useState(false);
  const [askResult, setAskResult] = useState<{
    query: string;
    answer: string;
    cited_entries: CitedEntryItem[];
    ai_paused_reason: string | null;
  } | null>(null);

  const [toastError, setToastError] = useState<string | null>(null);

  const showError = useCallback((msg: string) => {
    setToastError(msg);
    setTimeout(() => {
      setToastError((prev) => (prev === msg ? null : prev));
    }, 4500);
  }, []);

  const loadDashboard = useCallback(
    async (targetRange: 7 | 30) => {
      try {
        const res = await fetch(`/api/analytics/dashboard?range=${targetRange}`);
        if (!res.ok) return;
        const data = (await res.json()) as AnalyticsDashboardPayload;
        setDashboard(data);
        setLetterIndex(0);
      } catch {
        showError("Could not load your analytics right now.");
      } finally {
        setIsLoading(false);
      }
    },
    [showError]
  );

  useEffect(() => {
    if (sessionPending) return;
    if (!session?.user) {
      setIsLoading(false);
      return;
    }
    loadDashboard(range);
  }, [sessionPending, session?.user, range, loadDashboard]);

  const runAskQuery = async (text: string) => {
    const trimmed = text.trim();
    if (!trimmed || isAsking) return;

    setQueryInput(trimmed);
    setIsAsking(true);
    try {
      const res = await fetch("/api/insights/ask", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ query: trimmed }),
      });
      const data = (await res.json()) as {
        answer?: string;
        cited_entries?: CitedEntryItem[];
        ai_paused_reason?: string | null;
        error?: string;
      };
      if (!res.ok) {
        showError(data.error || "Could not search your past self.");
        return;
      }
      setAskResult({
        query: trimmed,
        answer: data.answer || "",
        cited_entries: data.cited_entries || [],
        ai_paused_reason: data.ai_paused_reason ?? null,
      });
    } catch {
      showError("Could not search your past self right now.");
    } finally {
      setIsAsking(false);
    }
  };

  const handleGenerateLetter = async () => {
    if (isGeneratingLetter) return;
    setIsGeneratingLetter(true);
    try {
      const res = await fetch("/api/insights/weekly-letter", {
        method: "POST",
      });
      const data = (await res.json()) as {
        empty?: boolean;
        message?: string;
        error?: string;
      };
      if (!res.ok) {
        showError(data.error || "Could not generate your Sunday Life Letter.");
        return;
      }
      if (data.empty) {
        showError(
          data.message ||
            "Write at least 1 page this week to receive your Sunday Life Letter."
        );
        return;
      }
      await loadDashboard(range);
    } catch {
      showError("Could not generate your Sunday Life Letter.");
    } finally {
      setIsGeneratingLetter(false);
    }
  };

  const enabledModules = useMemo(
    () => parseJournalModules(dashboard?.journal_modules_json),
    [dashboard?.journal_modules_json]
  );
  const hasModule = (k: string) => enabledModules.includes(k as never);

  const searchPill = session?.user ? (
    <div className="w-full md:w-[390px] flex flex-col gap-2">
      <form
        onSubmit={(e) => {
          e.preventDefault();
          runAskQuery(queryInput);
        }}
        className="rounded-full bg-[var(--sl-card)] border-[1.25px] border-[var(--sl-border)] pl-4 pr-1.5 py-1.5 flex items-center gap-2"
      >
        <Search className="w-4 h-4 text-[var(--sl-muted)] shrink-0" />
        <label htmlFor="past-self-search" className="sr-only">
          Ask your past self anything
        </label>
        <input
          id="past-self-search"
          type="search"
          value={queryInput}
          onChange={(e) => setQueryInput(e.target.value)}
          placeholder="Ask your past self anything..."
          className="w-full bg-transparent border-0 p-0 text-[13px] text-[var(--sl-ink)] placeholder:text-[var(--sl-muted)] focus:outline-none"
        />
        <button
          type="submit"
          disabled={isAsking || !queryInput.trim()}
          aria-label="Ask your past self"
          className="rounded-full border-[1.25px] border-[var(--sl-border)] bg-[var(--sl-cta)] text-[var(--sl-cta-text)] px-3 py-1 text-[11px] font-semibold flex items-center gap-1 shrink-0 disabled:opacity-50"
        >
          {isAsking ? (
            <Loader2 className="w-3 h-3 animate-spin" />
          ) : (
            <Sparkles className="w-3 h-3" />
          )}
          <span>Ask</span>
        </button>
      </form>

      {!queryInput.trim() && (
        <div className="flex flex-wrap items-center gap-1.5">
          {SUGGESTION_CHIPS.map((chip) => (
            <button
              key={chip}
              type="button"
              onClick={() => runAskQuery(chip)}
              className="rounded-full border border-[var(--sl-border)]/60 bg-[var(--sl-card)]/90 px-2.5 py-0.5 text-[11px] font-medium text-[var(--sl-ink)] hover:opacity-85 transition-opacity"
            >
              {chip}
            </button>
          ))}
        </div>
      )}
    </div>
  ) : null;

  const summary = dashboard?.summary;

  return (
    <AppShell
      activeTab="analytics"
      title="ANALYTICS"
      bandVariant="analytics"
      headerRight={searchPill}
      mobileHeaderExtra={searchPill}
    >
      <AnimatePresence>
        {toastError && (
          <motion.div
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            className="mb-5 rounded-[16px] border-[1.25px] border-[#1F1D1B] bg-[#F5C6C2] text-[#1F1D1B] px-4 py-3 flex items-center justify-between gap-3"
          >
            <span className="text-[13px] font-medium flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              {toastError}
            </span>
            <button
              type="button"
              onClick={() => setToastError(null)}
              className="text-[12px] font-semibold underline"
            >
              Dismiss
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      {!sessionPending && !session?.user ? (
        <section className="rounded-[20px] border-[1.25px] border-[var(--sl-border)] bg-[var(--sl-card)] p-8 md:p-12 text-center flex flex-col items-center gap-4 max-w-lg mx-auto my-6">
          <div className="w-12 h-12 rounded-full border-[1.25px] border-[var(--sl-border)] bg-[#FBE29D] text-[#1F1D1B] flex items-center justify-center">
            <Lock className="w-5 h-5" />
          </div>
          <h2 className="font-display text-[28px] leading-[34px]">
            Quiet patterns &amp; Sunday Letters
          </h2>
          <p className="text-[14px] leading-[21px] text-[var(--sl-muted)]">
            Sign in to explore your discipline charts, sleep &amp; screen time
            correlations, milestones, and weekly keepsake letters.
          </p>
          <button
            type="button"
            onClick={() => openAuthModal()}
            className="mt-1 rounded-full border-[1.25px] border-[var(--sl-border)] bg-[var(--sl-cta)] text-[var(--sl-cta-text)] px-6 py-2.5 text-[13px] font-semibold hover:opacity-90"
          >
            Sign In to Open Analytics
          </button>
        </section>
      ) : isLoading ? (
        <div className="flex flex-col gap-6 animate-pulse">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            {Array.from({ length: 4 }).map((_, i) => (
              <div
                key={i}
                className="h-20 rounded-[16px] border-[1.25px] border-[var(--sl-border-subtle)] bg-[var(--sl-card)]"
              />
            ))}
          </div>
          <div className="h-64 rounded-[20px] border-[1.25px] border-[var(--sl-border-subtle)] bg-[var(--sl-card)]" />
        </div>
      ) : (
        <div className="flex flex-col gap-6">
          {askResult && (
            <AskPastSelfCard
              query={askResult.query}
              answer={askResult.answer}
              citedEntries={askResult.cited_entries}
              aiPausedReason={askResult.ai_paused_reason}
              onClear={() => {
                setAskResult(null);
                setQueryInput("");
              }}
            />
          )}

          {/* Range Toggle */}
          <div className="flex items-center justify-between gap-3">
            <span className="text-[12px] font-semibold uppercase tracking-wider text-[var(--sl-muted)]">
              Overview
            </span>
            <div className="inline-grid grid-cols-2 rounded-full border-[1.25px] border-[var(--sl-border)] bg-[var(--sl-card)] p-0.5 gap-0.5">
              {([7, 30] as const).map((r) => {
                const active = range === r;
                return (
                  <button
                    key={r}
                    type="button"
                    onClick={() => setRange(r)}
                    className={`relative rounded-full px-3.5 py-1 text-[11px] font-semibold transition-colors ${
                      active
                        ? resolvedTheme === "night"
                          ? "text-[#141312]"
                          : "text-[#FFFFFF]"
                        : "text-[var(--sl-muted)]"
                    }`}
                  >
                    {active && (
                      <motion.span
                        layoutId="analyticsRangePill"
                        className={`absolute inset-0 rounded-full ${
                          resolvedTheme === "night"
                            ? "bg-[#E89976]"
                            : "bg-[#1F1D1B]"
                        }`}
                        transition={{ duration: 0.22, ease: SILKY_EASE }}
                      />
                    )}
                    <span className="relative z-10">{r} Days</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* 1. Top 4 Compact KPI Summary Pills */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            <div className="rounded-[16px] border-[1.25px] border-[var(--sl-border)] bg-[var(--sl-card)] p-4 flex flex-col gap-1">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-[var(--sl-muted)]">
                Current Streak
              </span>
              <span className="text-[20px] font-bold tabular-nums flex items-center gap-1.5">
                <Flame className="w-4 h-4 text-[#E88D67]" />
                {summary?.current_streak ?? 0}d
              </span>
              <span className="text-[11px] text-[var(--sl-muted)] tabular-nums">
                Best: {summary?.best_streak ?? 0}d • ❄️{" "}
                {summary?.streak_freezes_available ?? 1}
              </span>
            </div>

            {hasModule("day_score") ? (
              <div className="rounded-[16px] border-[1.25px] border-[var(--sl-border)] bg-[var(--sl-card)] p-4 flex flex-col gap-1">
                <span className="text-[11px] font-semibold uppercase tracking-wider text-[var(--sl-muted)]">
                  Avg Day Score
                </span>
                <span className="text-[20px] font-bold tabular-nums">
                  {summary?.avg_day_score !== null &&
                  summary?.avg_day_score !== undefined
                    ? `${summary.avg_day_score} / 10`
                    : "—"}
                </span>
                <span className="text-[11px] text-[var(--sl-muted)] tabular-nums">
                  {summary?.total_pages ?? 0} total pages
                </span>
              </div>
            ) : (
              <div className="rounded-[16px] border-[1.25px] border-[var(--sl-border)] bg-[var(--sl-card)] p-4 flex flex-col gap-1">
                <span className="text-[11px] font-semibold uppercase tracking-wider text-[var(--sl-muted)]">
                  Life Book
                </span>
                <span className="text-[20px] font-bold tabular-nums">
                  {summary?.total_pages ?? 0} pages
                </span>
                <span className="text-[11px] text-[var(--sl-muted)]">
                  Written privately
                </span>
              </div>
            )}

            {hasModule("habits") ? (
              <div className="rounded-[16px] border-[1.25px] border-[var(--sl-border)] bg-[var(--sl-card)] p-4 flex flex-col gap-1">
                <span className="text-[11px] font-semibold uppercase tracking-wider text-[var(--sl-muted)]">
                  Habit Discipline
                </span>
                <span className="text-[20px] font-bold tabular-nums">
                  {summary?.overall_habit_rate_percent ?? 0}%
                </span>
                <span className="text-[11px] text-[var(--sl-muted)]">
                  Last {range} days
                </span>
              </div>
            ) : (
              <div className="rounded-[16px] border-[1.25px] border-[var(--sl-border)] bg-[var(--sl-card)] p-4 flex flex-col gap-1">
                <span className="text-[11px] font-semibold uppercase tracking-wider text-[var(--sl-muted)]">
                  Calm &amp; Radiant
                </span>
                <span className="text-[20px] font-bold tabular-nums">
                  {summary?.calm_days_percent ?? 0}%
                </span>
                <span className="text-[11px] text-[var(--sl-muted)]">
                  Logged days
                </span>
              </div>
            )}

            {hasModule("sleep") ? (
              <div className="rounded-[16px] border-[1.25px] border-[var(--sl-border)] bg-[var(--sl-card)] p-4 flex flex-col gap-1">
                <span className="text-[11px] font-semibold uppercase tracking-wider text-[var(--sl-muted)]">
                  Avg Sleep
                </span>
                <span className="text-[20px] font-bold tabular-nums">
                  {summary?.avg_sleep_hours !== null &&
                  summary?.avg_sleep_hours !== undefined
                    ? `${summary.avg_sleep_hours}h`
                    : "—"}
                </span>
                <span className="text-[11px] text-[var(--sl-muted)]">
                  Target: 7.5h
                </span>
              </div>
            ) : (
              <div className="rounded-[16px] border-[1.25px] border-[var(--sl-border)] bg-[var(--sl-card)] p-4 flex flex-col gap-1">
                <span className="text-[11px] font-semibold uppercase tracking-wider text-[var(--sl-muted)]">
                  Calm Days
                </span>
                <span className="text-[20px] font-bold tabular-nums">
                  {summary?.calm_days_percent ?? 0}%
                </span>
                <span className="text-[11px] text-[var(--sl-muted)]">
                  Last {range} days
                </span>
              </div>
            )}
          </div>

          {/* 2. Custom Crisp SVG Charts */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-start">
            {(hasModule("day_score") || hasModule("mood")) && (
              <DayScoreMoodChart
                series={dashboard?.daily_series ?? []}
                moodDistribution={dashboard?.mood_distribution ?? {}}
                showScoreChart={hasModule("day_score")}
              />
            )}

            {(hasModule("sleep") || hasModule("screen_time")) && (
              <SleepScreenChart
                series={dashboard?.daily_series ?? []}
                avgSleepHours={summary?.avg_sleep_hours ?? null}
                avgScreenTimeMin={summary?.avg_screen_time_min ?? null}
                showSleep={hasModule("sleep")}
                showScreen={hasModule("screen_time")}
              />
            )}
          </div>

          {/* Habit Consistency & 30-Day Heatmap */}
          {hasModule("habits") && (
            <HabitConsistencyCard
              habitStats={dashboard?.habit_stats ?? []}
              dailySeries30={dashboard?.daily_series ?? []}
            />
          )}

          {/* 3. Achievements & 4. Sunday Life Letter */}
          <div className="grid grid-cols-1 lg:grid-cols-[1.15fr_1fr] gap-6 items-start">
            <SundayLetterCard
              letters={dashboard?.past_letters ?? []}
              activeIndex={letterIndex}
              onChangeIndex={setLetterIndex}
              isGenerating={isGeneratingLetter}
              globalSilentPaper={Boolean(dashboard?.global_silent_paper)}
              onGenerate={handleGenerateLetter}
            />

            <AchievementsTrophyCard
              achievements={dashboard?.achievements ?? []}
            />
          </div>
        </div>
      )}
    </AppShell>
  );
}
