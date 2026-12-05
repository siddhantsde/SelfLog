"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { motion } from "framer-motion";
import {
  Sparkles,
  Sun,
  Moon,
  Mic,
  BookOpen,
  ArrowRight,
  Lock,
  Check,
} from "lucide-react";
import { useAppContext } from "@/components/providers/AppProviders";
import { useSession } from "@/lib/auth-client";

const DEMO_THOUGHTS = [
  {
    label: "Evening unwind",
    mood: "calm",
    text: "Closed my laptop at six and walked down the quiet street without headphones. Brewed chamomile tea and finally felt my shoulders drop.",
  },
  {
    label: "15s voice dump",
    mood: "grateful",
    text: "Today felt scattered until I finished the studio notes. Grateful for the slow rain against the window and twenty pages before sleep.",
  },
];

function deriveChapterTitle(text: string): string {
  const cleaned = text.trim();
  if (!cleaned) return "An Unwritten Evening Page";
  if (cleaned.toLowerCase().includes("tea") || cleaned.toLowerCase().includes("walk")) {
    return "A Quiet Reset After a Long Day";
  }
  if (cleaned.toLowerCase().includes("rain") || cleaned.toLowerCase().includes("studio")) {
    return "Rain at the Window, Unhurried";
  }
  const words = cleaned.split(/\s+/).slice(0, 6).join(" ");
  return words.length < cleaned.length ? `${words}...` : words;
}

export default function LandingPage() {
  const router = useRouter();
  const { themeMode, resolvedTheme, cycleThemeMode, openAuthModal } =
    useAppContext();
  const { data: session } = useSession();

  const [thought, setThought] = useState("");
  const [mood, setMood] = useState<"calm" | "grateful" | "heavy">("calm");
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const chapterTitle = useMemo(() => deriveChapterTitle(thought), [thought]);
  const todayLabel = useMemo(() => {
    return new Date().toLocaleDateString("en-US", {
      weekday: "long",
      month: "short",
      day: "numeric",
    });
  }, []);

  const handleSaveToSelflog = async () => {
    const trimmed = thought.trim();
    if (!trimmed) {
      setError("Write a quick thought or try a sample first.");
      return;
    }
    setError(null);

    const payload = {
      content: trimmed,
      chapterTitle,
      mood,
      entryDate: new Date().toISOString().slice(0, 10),
    };

    if (session?.user) {
      setIsSaving(true);
      try {
        const res = await fetch("/api/sandbox/save", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        });
        if (!res.ok) throw new Error("Save failed");
        router.push("/home");
      } catch {
        setError("Could not save right now. Please try again.");
      } finally {
        setIsSaving(false);
      }
      return;
    }

    window.localStorage.setItem(
      "selflog_pending_sandbox",
      JSON.stringify(payload)
    );

    openAuthModal(async () => {
      try {
        await fetch("/api/sandbox/save", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        });
        window.localStorage.removeItem("selflog_pending_sandbox");
      } catch {
        // /today will also retry from localStorage if needed
      }
      router.push("/home");
    });
  };

  return (
    <div className="min-h-screen flex flex-col bg-[var(--sl-sheet)] text-[var(--sl-ink)] transition-colors duration-200">
      {/* Top Archival Header Bar */}
      <header className="w-full border-b-[1.5px] border-[var(--sl-border)] bg-[var(--sl-card)]">
        <div className="w-full max-w-[1060px] mx-auto px-5 md:px-10 py-4 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <span className="bg-[var(--sl-ochre)] ink-border ink-shadow-sm px-3.5 py-1.5 font-mono text-[14px] font-semibold tracking-[0.14em] uppercase text-[var(--sl-ink)]">
              SELFLOG
            </span>
            <span className="hidden sm:inline-flex items-center ink-border bg-[var(--sl-sheet)] px-2.5 py-1 font-mono text-[10px] font-semibold uppercase tracking-wider">
              PRIVATE LIFE BOOK
            </span>
          </div>

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={cycleThemeMode}
              aria-label="Toggle day or night mode"
              className="inline-flex items-center gap-1.5 ink-border ink-shadow-sm bg-[var(--sl-card)] px-3 py-1.5 font-mono text-[10px] font-semibold uppercase tracking-wider ink-press"
            >
              {themeMode === "auto" ? (
                <Sparkles className="w-3.5 h-3.5" />
              ) : resolvedTheme === "day" ? (
                <Sun className="w-3.5 h-3.5" />
              ) : (
                <Moon className="w-3.5 h-3.5 text-[#E89976]" />
              )}
              <span>{themeMode}</span>
            </button>

            {session?.user ? (
              <Link
                href="/home"
                className="inline-flex items-center gap-1.5 ink-border ink-shadow-sm bg-[var(--sl-cta)] text-[var(--sl-cta-text)] px-4 py-1.5 font-mono text-[11px] font-semibold uppercase tracking-wider ink-press"
              >
                <span>OPEN HOME</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            ) : (
              <button
                type="button"
                onClick={() => openAuthModal()}
                className="inline-flex items-center gap-1.5 ink-border ink-shadow-sm bg-[var(--sl-ochre)] text-[var(--sl-ink)] px-4 py-1.5 font-mono text-[11px] font-semibold uppercase tracking-wider ink-press"
              >
                SIGN IN
              </button>
            )}
          </div>
        </div>
      </header>

      {/* Archival Stone Workspace */}
      <main className="flex-1 px-5 md:px-10 py-8 md:py-14 transition-colors duration-200">
        <div className="max-w-[1060px] mx-auto grid grid-cols-1 lg:grid-cols-[1.05fr_1fr] gap-8 lg:gap-12 items-start">
          {/* Left Column: Editorial Intro + 15-Second Sandbox Input */}
          <motion.section
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
            className="flex flex-col gap-6"
          >
            <div className="flex flex-col gap-3">
              <span className="font-mono text-[10px] font-semibold uppercase tracking-[0.12em] text-[var(--sl-muted)]">
                ZERO-LOGIN 15-SECOND SANDBOX
              </span>
              <h1 className="font-display text-[38px] md:text-[46px] font-bold leading-[1.08] tracking-tight">
                Close today peacefully, in two quiet minutes.
              </h1>
              <p className="text-[15px] leading-[23px] text-[var(--sl-muted)] max-w-prose">
                Selflog turns your late-night thoughts into a calm, private
                autobiography—without streaks, noise, or social feeds. Try
                writing one line below.
              </p>
            </div>

            {/* Interactive Sandbox Box */}
            <div className="ink-border ink-shadow bg-[var(--sl-card)] p-5 md:p-6 flex flex-col gap-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-mono text-[11px] font-semibold uppercase tracking-wider">
                  WHAT IS ON YOUR MIND TONIGHT?
                </span>
                <div className="flex items-center gap-1.5">
                  {DEMO_THOUGHTS.map((demo) => (
                    <button
                      key={demo.label}
                      type="button"
                      onClick={() => {
                        setThought(demo.text);
                        setMood(demo.mood as "calm" | "grateful");
                        setError(null);
                      }}
                      className="inline-flex items-center gap-1 ink-border ink-shadow-sm bg-[var(--sl-ochre)] text-[var(--sl-ink)] px-2.5 py-1 font-mono text-[10px] font-semibold uppercase ink-press"
                    >
                      <Mic className="w-3 h-3" />
                      <span>{demo.label}</span>
                    </button>
                  ))}
                </div>
              </div>

              <textarea
                value={thought}
                onChange={(e) => {
                  setThought(e.target.value);
                  if (error) setError(null);
                }}
                rows={4}
                placeholder="Closed my laptop at six, took a slow walk without headphones..."
                className="w-full ink-border bg-[var(--sl-sheet)] p-3.5 text-[14px] leading-[21px] text-[var(--sl-ink)] placeholder:text-[var(--sl-muted)] focus:outline-none resize-none"
              />

              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="inline-grid grid-cols-3 ink-border bg-[var(--sl-sheet)]">
                  {(["calm", "grateful", "heavy"] as const).map((m) => (
                    <button
                      key={m}
                      type="button"
                      onClick={() => setMood(m)}
                      className={`px-3 py-1.5 border-r-[1.5px] border-[var(--sl-border)] last:border-r-0 font-mono text-[10px] font-semibold uppercase transition-colors ${
                        mood === m
                          ? "bg-[var(--sl-sage)] text-[var(--sl-ink)]"
                          : "text-[var(--sl-muted)] hover:text-[var(--sl-ink)]"
                      }`}
                    >
                      {m}
                    </button>
                  ))}
                </div>

                <button
                  type="button"
                  onClick={handleSaveToSelflog}
                  disabled={isSaving}
                  className="inline-flex items-center gap-2 ink-border ink-shadow-sm bg-[var(--sl-cta)] text-[var(--sl-cta-text)] px-5 py-2.5 font-mono text-[11px] font-semibold uppercase tracking-wider ink-press disabled:opacity-60"
                >
                  <span>
                    {isSaving ? "SAVING..." : "SAVE TO MY SELFLOG"}
                  </span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>

              {error && (
                <p className="font-mono text-[11px] font-semibold text-[#C84B31]">
                  {error}
                </p>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-4 font-mono text-[10px] uppercase tracking-wider text-[var(--sl-muted)]">
              <span className="inline-flex items-center gap-1.5">
                <Lock className="w-3.5 h-3.5" />
                PRIVATE BY DEFAULT
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Check className="w-3.5 h-3.5" />
                30-DAY SESSIONS
              </span>
              <Link
                href="/home"
                className="underline underline-offset-4 hover:text-[var(--sl-ink)]"
              >
                PREVIEW HOME
              </Link>
            </div>
          </motion.section>

          {/* Right Column: Live Selflog Page Preview Card */}
          <motion.aside
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.28, delay: 0.05, ease: [0.22, 1, 0.36, 1] }}
            className="ink-border ink-shadow bg-[var(--sl-card)] p-6 md:p-8 flex flex-col gap-5"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="font-mono text-[10px] font-semibold uppercase tracking-wider text-[var(--sl-muted)]">
                LIVE PAGE PREVIEW // {todayLabel}
              </span>
              <span className="inline-flex items-center gap-1 ink-border bg-[var(--sl-sage)] text-[var(--sl-ink)] px-2.5 py-0.5 font-mono text-[10px] font-semibold uppercase">
                {mood}
              </span>
            </div>

            <div className="flex flex-col gap-3">
              <h2 className="font-serif text-[28px] md:text-[32px] leading-[36px] tracking-[-0.25px]">
                {chapterTitle}
              </h2>
              <p className="text-[14px] leading-[22px] text-[var(--sl-ink)] whitespace-pre-wrap min-h-[88px]">
                {thought.trim()
                  ? thought
                  : "Your words appear here as a clean, hardcover Life Book page—ready to revisit a month or a year from tonight."}
              </p>
            </div>

            <div className="pt-4 border-t border-[var(--sl-border-subtle)] flex items-center justify-between font-mono text-[10px] uppercase tracking-wider text-[var(--sl-muted)]">
              <span className="inline-flex items-center gap-1.5">
                <BookOpen className="w-3.5 h-3.5" />
                PAGE 1 OF YOUR LIFE BOOK
              </span>
              <span className="tabular-nums">2 MIN RITUAL</span>
            </div>
          </motion.aside>
        </div>
      </main>
    </div>
  );
}
