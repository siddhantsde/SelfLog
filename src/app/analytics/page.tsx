"use client";

import React, { useCallback, useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  Search,
  Sparkles,
  Loader2,
  Lock,
  AlertCircle,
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
import { RhythmCapsulesCard } from "@/components/insights/RhythmCapsulesCard";

interface InsightsOverviewData {
  total_pages_written: number;
  calm_days_percent: number;
  calm_days_count: number;
  mood_logged_30d: number;
  tasks_closed_percent: number;
  tasks_completed_30d: number;
  tasks_total_30d: number;
  top_themes: Array<{ tag: string; count: number }>;
  letters: WeeklyLetterItem[];
  global_silent_paper: boolean;
}

const SUGGESTION_CHIPS = [
  "When did I feel happiest?",
  "What stressed me out recently?",
  "My best wins lately",
];

export default function AnalyticsPage() {
  const { openAuthModal } = useAppContext();
  const { data: session, isPending: sessionPending } = useSession();

  const [isLoading, setIsLoading] = useState(true);
  const [overview, setOverview] = useState<InsightsOverviewData | null>(null);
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

  const loadOverview = useCallback(async () => {
    setIsLoading(true);
    try {
      const res = await fetch("/api/insights/overview");
      if (!res.ok) return;
      const data = (await res.json()) as InsightsOverviewData;
      setOverview(data);
      setLetterIndex(0);
    } catch {
      showError("Could not load your analytics right now.");
    } finally {
      setIsLoading(false);
    }
  }, [showError]);

  useEffect(() => {
    if (sessionPending) return;
    if (!session?.user) {
      setIsLoading(false);
      return;
    }
    loadOverview();
  }, [sessionPending, session?.user, loadOverview]);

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
        letter?: WeeklyLetterItem;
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
      await loadOverview();
    } catch {
      showError("Could not generate your Sunday Life Letter.");
    } finally {
      setIsGeneratingLetter(false);
    }
  };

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
            Sign in to ask your past self questions, track calm rhythms without
            streak guilt, and receive weekly keepsake letters.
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
        <div className="grid grid-cols-1 lg:grid-cols-[1.35fr_1fr] gap-6 items-start animate-pulse">
          <div className="h-[320px] rounded-[20px] border-[1.25px] border-[var(--sl-border-subtle)] bg-[var(--sl-card)]" />
          <div className="h-[280px] rounded-[20px] border-[1.25px] border-[var(--sl-border-subtle)] bg-[var(--sl-card)]" />
        </div>
      ) : (
        <>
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

          <div className="grid grid-cols-1 lg:grid-cols-[1.35fr_1fr] gap-6 items-start">
            <SundayLetterCard
              letters={overview?.letters ?? []}
              activeIndex={letterIndex}
              onChangeIndex={setLetterIndex}
              isGenerating={isGeneratingLetter}
              globalSilentPaper={Boolean(overview?.global_silent_paper)}
              onGenerate={handleGenerateLetter}
            />

            <RhythmCapsulesCard
              calmDaysPercent={overview?.calm_days_percent ?? 0}
              calmDaysCount={overview?.calm_days_count ?? 0}
              moodLogged30d={overview?.mood_logged_30d ?? 0}
              tasksClosedPercent={overview?.tasks_closed_percent ?? 0}
              tasksCompleted30d={overview?.tasks_completed_30d ?? 0}
              tasksTotal30d={overview?.tasks_total_30d ?? 0}
              totalPagesWritten={overview?.total_pages_written ?? 0}
              topThemes={overview?.top_themes ?? []}
            />
          </div>
        </>
      )}
    </AppShell>
  );
}
