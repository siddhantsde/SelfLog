"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { SolarLinear } from "@/components/icons/SolarIcons";
import { AppShell } from "@/components/shell/AppShell";
import { useAppContext } from "@/components/providers/AppProviders";
import { useSession } from "@/lib/auth-client";
import { getLocalTodayKey } from "@/lib/date-utils";
import { fetchSWR } from "@/lib/client-cache";
import { InsightsTabView } from "@/components/analytics/InsightsTabView";
import { RecapsTabView } from "@/components/analytics/RecapsTabView";
import { StreakHeroCard } from "@/components/analytics/StreakHeroCard";
import { AchievementsTrophyCard } from "@/components/analytics/AchievementsTrophyCard";
import type {
  AnalyticsDashboardPayload,
  AnalyticsRange,
  AnalyticsTabId,
} from "@/components/analytics/types";

export default function AnalyticsPage() {
  const { resolvedTheme, openAuthModal } = useAppContext();
  const { data: session, isPending: sessionPending } = useSession();
  const isDark = resolvedTheme === "night";

  const [activeTab, setActiveTab] = useState<AnalyticsTabId>("insights");
  const [range, setRange] = useState<AnalyticsRange>("30");
  const [isLoading, setIsLoading] = useState(true);
  const [dashboard, setDashboard] =
    useState<AnalyticsDashboardPayload | null>(null);
  const [toastError, setToastError] = useState<string | null>(null);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const param = new URLSearchParams(window.location.search).get("tab");
    if (param === "trophies") setActiveTab("trophies");
    else if (param === "recaps") setActiveTab("recaps");
    else if (param === "insights") setActiveTab("insights");
  }, []);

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
          `analytics:v2:${targetRange}:${today}`,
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
    { id: "insights", label: "Insights" },
    { id: "recaps", label: "Recaps" },
    {
      id: "trophies",
      label: "Trophies",
      badge: dashboard ? `${unlockedCount}/${totalBadgesCount}` : undefined,
    },
  ];

  return (
    <AppShell activeTab="analytics" title="ANALYTICS" bandVariant="analytics">
      <div className="max-w-[1040px] mx-auto w-full flex flex-col gap-6">
        {toastError && (
          <div className="rounded-[12px] border-[1.5px] border-rose-500/60 bg-rose-50 dark:bg-rose-950/40 px-4 py-2.5 flex items-center gap-2 text-[13px] font-semibold text-rose-700 dark:text-rose-200">
            <SolarLinear.Alert className="w-4 h-4 shrink-0" />
            <span>{toastError}</span>
          </div>
        )}

        {/* Top Header + 3-Tab Switcher */}
        <header className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex flex-col gap-0.5">
            <h1 className="font-headline text-[30px] sm:text-[34px] leading-tight font-semibold tracking-[-0.025em] text-ink">
              Analytics
            </h1>
            <p className="text-[13.5px] text-muted-ink">
              Your mood, energy, sleep, and life patterns.
            </p>
          </div>

          <div className="inline-flex items-center rounded-full zine-border bg-card-surface p-1 gap-1 shrink-0">
            {tabs.map((t) => {
              const active = activeTab === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setActiveTab(t.id)}
                  className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-[12.5px] font-semibold transition-colors ${
                    active
                      ? "bg-[#2D533E] text-[#FFFDF9] dark:bg-[#3D7356] animate-[navPop_160ms_ease-out]"
                      : "text-muted-ink hover:text-ink"
                  }`}
                >
                  <span>{t.label}</span>
                  {t.badge && (
                    <span
                      className={`text-[11px] tabular-nums opacity-85 ${
                        active ? "text-[#FFFDF9]" : "text-muted-ink"
                      }`}
                    >
                      {t.badge}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </header>

        {/* Body */}
        {!sessionPending && !session?.user ? (
          <div className="rounded-[18px] bg-card-surface zine-border zine-shadow p-8 text-center flex flex-col items-center gap-3">
            <h2 className="font-headline text-[21px] font-semibold text-ink">
              Sign in to see your Analytics
            </h2>
            <p className="text-[13.5px] text-muted-ink max-w-md">
              Your mood, energy, sleep, weather insights, and weekly recaps
              appear here once you sign in.
            </p>
            <button
              type="button"
              onClick={() => openAuthModal()}
              className="rounded-full bg-[#2D533E] dark:bg-[#3D7356] text-[#FFFDF9] zine-border px-5 py-2 text-[13px] font-semibold hover:opacity-95"
            >
              Sign in
            </button>
          </div>
        ) : isLoading && !dashboard ? (
          <div className="space-y-4">
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
              {[0, 1, 2, 3].map((i) => (
                <div
                  key={i}
                  className="h-28 rounded-[16px] bg-card-surface zine-border animate-pulse"
                />
              ))}
            </div>
            <div className="h-44 rounded-[16px] bg-card-surface zine-border animate-pulse" />
            <div className="h-72 rounded-[16px] bg-card-surface zine-border animate-pulse" />
          </div>
        ) : dashboard ? (
          <>
            {activeTab === "insights" && (
              <InsightsTabView
                dashboard={dashboard}
                range={range}
                onChangeRange={setRange}
                isDark={isDark}
              />
            )}

            {activeTab === "recaps" && (
              <RecapsTabView recaps={dashboard.recaps} />
            )}

            {activeTab === "trophies" && (
              <div className="space-y-5">
                <StreakHeroCard streak={dashboard.streak} />
                <AchievementsTrophyCard
                  achievements={dashboard.achievements}
                  closestNext={dashboard.closest_next}
                />
              </div>
            )}
          </>
        ) : null}
      </div>
    </AppShell>
  );
}
