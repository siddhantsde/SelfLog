"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import dynamic from "next/dynamic";
import { AnimatePresence, motion } from "framer-motion";
import { SolarDuotone, SolarLinear } from "@/components/icons/SolarIcons";
import { AppShell } from "@/components/shell/AppShell";
import { useAppContext } from "@/components/providers/AppProviders";
import { useSession } from "@/lib/auth-client";
import { getLocalTodayKey } from "@/lib/date-utils";
import { fetchSWR } from "@/lib/client-cache";
import { SILKY_EASE } from "@/components/shell/PageTransition";
import {
  AskPastSelfCard,
  CitedEntryItem,
} from "@/components/insights/AskPastSelfCard";
import { SundayLetterCard } from "@/components/insights/SundayLetterCard";
import { LifeProofHeroCard } from "@/components/analytics/LifeProofHeroCard";
import { BestDayFormulaCard } from "@/components/analytics/BestDayFormulaCard";
import { TimeReclaimedRow } from "@/components/analytics/TimeReclaimedRow";
import { HallOfFameGrid } from "@/components/analytics/HallOfFameGrid";
import { LifePixelsHeatmap } from "@/components/analytics/LifePixelsHeatmap";
import { StreakHeroCard } from "@/components/analytics/StreakHeroCard";
import { AchievementsTrophyCard } from "@/components/analytics/AchievementsTrophyCard";
import type {
  AnalyticsDashboardPayload,
  AnalyticsRange,
  AnalyticsTabId,
} from "@/components/analytics/types";

const SmartSwitchableChart = dynamic(
  () =>
    import("@/components/analytics/SmartSwitchableChart").then(
      (m) => m.SmartSwitchableChart
    ),
  {
    ssr: false,
    loading: () => (
      <div className="h-[325px] w-full rounded-[18px] bg-card-surface zine-border zine-shadow p-5 animate-pulse" />
    ),
  }
);

const STARTER_CHIPS = [
  "When was I happiest?",
  "What drained me lately?",
  "My best wins",
];

export default function AnalyticsPage() {
  const { resolvedTheme, openAuthModal } = useAppContext();
  const { data: session, isPending: sessionPending } = useSession();
  const isDark = resolvedTheme === "night";

  const [activeTab, setActiveTab] = useState<AnalyticsTabId>("life");

  useEffect(() => {
    if (typeof window === "undefined") return;
    const param = new URLSearchParams(window.location.search).get("tab");
    if (param === "trophies") setActiveTab("trophies");
    else if (param === "reflections") setActiveTab("reflections");
    else if (param === "my-life" || param === "life") setActiveTab("life");
  }, []);
  const [range, setRange] = useState<AnalyticsRange>("month");
  const [isLoading, setIsLoading] = useState(true);
  const [dashboard, setDashboard] =
    useState<AnalyticsDashboardPayload | null>(null);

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
    async (targetRange: AnalyticsRange, forceRefresh = false) => {
      try {
        const today = getLocalTodayKey();
        await fetchSWR<AnalyticsDashboardPayload>(
          `analytics:${targetRange}:${today}`,
          async () => {
            const res = await fetch(
              `/api/analytics/dashboard?range=${targetRange}&today=${encodeURIComponent(
                today
              )}`
            );
            if (!res.ok) throw new Error("Failed");
            return (await res.json()) as AnalyticsDashboardPayload;
          },
          {
            staleMs: 15_000,
            force: forceRefresh,
            onData: (data) => {
              setDashboard(data);
              setLetterIndex(0);
              setIsLoading(false);
            },
          }
        );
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
    if (!session?.user?.id) {
      setIsLoading(false);
      return;
    }
    loadDashboard(range);
  }, [sessionPending, session?.user?.id, range, loadDashboard]);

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
        ai_paused_reason: data.ai_paused_reason || null,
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
        error?: string;
        ai_paused_reason?: string | null;
      };
      if (!res.ok) {
        showError(data.error || "Could not create your Sunday Letter.");
        return;
      }
      if (data.ai_paused_reason) {
        showError(data.ai_paused_reason);
      }
      await loadDashboard(range, true);
    } catch {
      showError("Could not create your Sunday Letter right now.");
    } finally {
      setIsGeneratingLetter(false);
    }
  };

  const enabledSet = useMemo(
    () => new Set(dashboard?.enabled_modules ?? []),
    [dashboard?.enabled_modules]
  );
  const hasSleep = enabledSet.has("sleep");
  const hasScreen = enabledSet.has("screen_time");

  const unlockedCount = useMemo(
    () => (dashboard?.achievements ?? []).filter((a) => a.unlocked).length,
    [dashboard?.achievements]
  );
  const totalBadgesCount = dashboard?.achievements.length ?? 24;

  const tabs: Array<{
    id: AnalyticsTabId;
    label: string;
    badge?: string;
  }> = [
    { id: "life", label: "My Life" },
    {
      id: "trophies",
      label: "Trophies",
      badge: dashboard ? `${unlockedCount}/${totalBadgesCount}` : undefined,
    },
    { id: "reflections", label: "Reflections" },
  ];

  return (
    <AppShell activeTab="analytics" title="ANALYTICS" bandVariant="analytics">
      <div className="max-w-[1060px] mx-auto w-full flex flex-col gap-6">
        {/* Toast Error */}
        <AnimatePresence>
          {toastError && (
            <motion.div
              initial={{ opacity: 0, y: -8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              className="rounded-[12px] border-[1.5px] border-rose-500/60 bg-rose-50 dark:bg-rose-950/40 px-4 py-2.5 flex items-center gap-2 text-[13px] font-semibold text-rose-700 dark:text-rose-200"
            >
              <SolarLinear.Alert className="w-4 h-4 shrink-0" />
              <span>{toastError}</span>
            </motion.div>
          )}
        </AnimatePresence>

        {/* PART 2: CLEAN 3-TAB HEADER */}
        <header className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex flex-col gap-0.5">
            <h1 className="font-headline text-[30px] sm:text-[34px] leading-tight font-semibold tracking-[-0.025em] text-ink">
              Analytics
            </h1>
            <p className="text-[13.5px] text-muted-ink">
              Proof of the life you&apos;re building.
            </p>
          </div>

          <div className="inline-flex items-center rounded-full zine-border bg-card-surface p-1 gap-1 shrink-0">
            {tabs.map((tab) => {
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={`relative rounded-full px-3.5 py-1.5 text-[12.5px] font-bold transition-colors whitespace-nowrap inline-flex items-center gap-1.5 ${
                    active ? "text-on-marigold" : "text-muted-ink hover:text-ink"
                  }`}
                >
                  {active && (
                    <motion.span
                      layoutId="analyticsMainTabPill"
                      transition={{ duration: 0.22, ease: SILKY_EASE }}
                      className="absolute inset-0 rounded-full bg-[#F4CE65] dark:bg-[#E2BE5C] zine-border"
                    />
                  )}
                  <span className="relative z-10">{tab.label}</span>
                  {tab.badge && (
                    <span
                      className={`relative z-10 rounded-full px-1.5 py-0.2 text-[10px] font-extrabold tabular-nums ${
                        active
                          ? "bg-[#232721]/15 text-[#232721]"
                          : "bg-paper-bg text-muted-ink"
                      }`}
                    >
                      {tab.badge}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </header>

        {!sessionPending && !session?.user ? (
          <section className="rounded-[18px] zine-border zine-shadow bg-card-surface p-10 text-center flex flex-col items-center gap-3 max-w-lg mx-auto my-6">
            <SolarDuotone.Lock className="w-8 h-8 text-muted-ink" />
            <h2 className="font-headline text-[24px] font-semibold text-ink">
              Sign in to view your Analytics
            </h2>
            <p className="text-[13.5px] text-muted-ink">
              Your streaks, best-day formula, trophies, and Sunday Life Letters
              stay private to your account.
            </p>
            <button
              type="button"
              onClick={() => openAuthModal()}
              className="mt-1 rounded-full zine-border zine-shadow-sm bg-forest text-on-forest px-6 py-2.5 text-[13px] font-bold hover:opacity-95"
            >
              Sign In to Continue
            </button>
          </section>
        ) : isLoading && !dashboard ? (
          <div className="flex flex-col gap-6 animate-pulse">
            <div className="h-56 rounded-[20px] bg-card-surface zine-border" />
            <div className="h-28 rounded-[18px] bg-card-surface zine-border" />
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              <div className="h-52 rounded-[18px] bg-card-surface zine-border" />
              <div className="h-52 rounded-[18px] bg-card-surface zine-border" />
            </div>
          </div>
        ) : dashboard ? (
          <AnimatePresence mode="wait">
            {activeTab === "life" && (
              <motion.div
                key="tab-life"
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                transition={{ duration: 0.2, ease: SILKY_EASE }}
                className="space-y-6"
              >
                {/* BLOCK 1 — LIFE PROOF HERO CARD */}
                <LifeProofHeroCard
                  lifeProof={dashboard.life_proof}
                  streak={dashboard.streak}
                  hallOfFame={dashboard.hall_of_fame}
                  range={range}
                  onChangeRange={setRange}
                />

                {/* BLOCK 2 — BEST-DAY FORMULA */}
                <BestDayFormulaCard
                  formula={dashboard.best_day_formula}
                  hasSleep={hasSleep}
                  hasScreen={hasScreen}
                />

                {/* BLOCK 3 — TIME RECLAIMED & WEEKLY RHYTHM */}
                <TimeReclaimedRow
                  timeReclaimed={dashboard.time_reclaimed}
                  weekdayRhythm={dashboard.weekday_rhythm}
                />

                {/* BLOCK 4 — YOUR HALL OF FAME */}
                <HallOfFameGrid hallOfFame={dashboard.hall_of_fame} />

                {/* BLOCK 5 — TWO CLEAN VISUALS */}
                <div className="space-y-6">
                  <SmartSwitchableChart
                    dailySeries={dashboard.daily_series}
                    showSleepScreen={hasSleep || hasScreen}
                    isDark={isDark}
                  />
                  <LifePixelsHeatmap pixels={dashboard.heatmap_90d} />
                </div>
              </motion.div>
            )}

            {activeTab === "trophies" && (
              <motion.div
                key="tab-trophies"
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                transition={{ duration: 0.2, ease: SILKY_EASE }}
                className="space-y-6"
              >
                <StreakHeroCard streak={dashboard.streak} />
                <AchievementsTrophyCard
                  achievements={dashboard.achievements}
                  closestNext={dashboard.closest_next}
                />
              </motion.div>
            )}

            {activeTab === "reflections" && (
              <motion.div
                key="tab-reflections"
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                transition={{ duration: 0.2, ease: SILKY_EASE }}
                className="space-y-6"
              >
                {/* Ask Your Past Self */}
                <section className="flex flex-col gap-2.5">
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      runAskQuery(queryInput);
                    }}
                    className="rounded-[16px] bg-card-surface zine-border zine-shadow-sm px-3.5 py-2.5 flex items-center gap-2.5"
                  >
                    <SolarLinear.Search className="w-4 h-4 text-muted-ink shrink-0" />
                    <input
                      type="text"
                      value={queryInput}
                      onChange={(e) => setQueryInput(e.target.value)}
                      placeholder="Ask your past self anything... e.g. When was I happiest?"
                      className="flex-1 min-w-0 bg-transparent border-0 py-1 text-[13.5px] text-ink placeholder:text-muted-ink/70 focus:outline-none"
                    />
                    <button
                      type="submit"
                      disabled={isAsking || !queryInput.trim()}
                      className="rounded-full bg-forest text-on-forest zine-border px-4 py-1.5 text-[12px] font-bold hover:opacity-92 disabled:opacity-50 shrink-0 inline-flex items-center gap-1.5"
                    >
                      {isAsking ? (
                        <SolarLinear.Spinner className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <SolarDuotone.Sparkles className="w-3.5 h-3.5" />
                      )}
                      <span>{isAsking ? "Asking..." : "Ask"}</span>
                    </button>
                  </form>

                  <div className="flex flex-wrap items-center gap-1.5 px-1">
                    {STARTER_CHIPS.map((chip) => (
                      <button
                        key={chip}
                        type="button"
                        onClick={() => runAskQuery(chip)}
                        className="rounded-full bg-card-surface/80 hover:bg-marigold/35 border border-paper-grid px-3 py-1 text-[11.5px] font-semibold text-muted-ink hover:text-ink transition-colors"
                      >
                        {chip}
                      </button>
                    ))}
                  </div>

                  <AnimatePresence>
                    {askResult && (
                      <motion.div
                        initial={{ opacity: 0, y: -6 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: -6 }}
                        transition={{ duration: 0.2, ease: SILKY_EASE }}
                      >
                        <AskPastSelfCard
                          query={askResult.query}
                          answer={askResult.answer}
                          citedEntries={askResult.cited_entries}
                          aiPausedReason={askResult.ai_paused_reason}
                          onClear={() => setAskResult(null)}
                        />
                      </motion.div>
                    )}
                  </AnimatePresence>
                </section>

                {/* Sunday Life Letters */}
                <SundayLetterCard
                  letters={dashboard.past_letters}
                  activeIndex={letterIndex}
                  onChangeIndex={setLetterIndex}
                  isGenerating={isGeneratingLetter}
                  globalSilentPaper={false}
                  onGenerate={handleGenerateLetter}
                />
              </motion.div>
            )}
          </AnimatePresence>
        ) : null}
      </div>
    </AppShell>
  );
}
