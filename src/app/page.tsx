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
  if (
    cleaned.toLowerCase().includes("tea") ||
    cleaned.toLowerCase().includes("walk")
  ) {
    return "A Quiet Reset After a Long Day";
  }
  if (
    cleaned.toLowerCase().includes("rain") ||
    cleaned.toLowerCase().includes("studio")
  ) {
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
        // /home or /journal will retry from localStorage if needed
      }
      router.push("/home");
    });
  };

  return (
    <div className="min-h-screen flex flex-col graph-paper-bg text-ink transition-colors duration-200">
      {/* Top Field Notebook Header */}
      <header className="w-full max-w-[1080px] mx-auto px-5 md:px-10 py-5 flex items-center justify-between gap-4">
        <div className="flex items-center gap-2.5">
          <span
            className="w-7 h-7 rounded-full bg-marigold zine-border flex items-center justify-center zine-shadow-sm"
            aria-hidden="true"
          >
            <span className="w-2.5 h-2.5 rounded-full bg-ink" />
          </span>
          <span className="font-headline text-[26px] md:text-[30px] leading-none font-bold tracking-tight">
            Selflog
          </span>
          <span className="hidden sm:inline-flex items-center rounded-full zine-dashed bg-card-surface px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wider text-muted-ink">
            Field Notebook
          </span>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={cycleThemeMode}
            aria-label="Toggle day or night mode"
            className="inline-flex items-center gap-1.5 rounded-full zine-border bg-card-surface px-3 py-1.5 text-[12px] font-bold zine-shadow-sm active:translate-x-[1px] active:translate-y-[1px] active:shadow-none transition-transform"
          >
            {themeMode === "auto" ? (
              <Sparkles className="w-3.5 h-3.5" />
            ) : resolvedTheme === "day" ? (
              <Sun className="w-3.5 h-3.5" />
            ) : (
              <Moon className="w-3.5 h-3.5 text-marigold" />
            )}
            <span className="capitalize">{themeMode}</span>
          </button>

          {session?.user ? (
            <Link
              href="/home"
              className="inline-flex items-center gap-1.5 rounded-full zine-border bg-forest text-on-forest px-4 py-1.5 text-[13px] font-bold zine-shadow-sm active:translate-x-[1px] active:translate-y-[1px] active:shadow-none transition-transform"
            >
              <span>Open Home</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          ) : (
            <button
              type="button"
              onClick={() => openAuthModal()}
              className="inline-flex items-center gap-1.5 rounded-full zine-border bg-marigold text-on-marigold px-4 py-1.5 text-[13px] font-bold zine-shadow-sm active:translate-x-[1px] active:translate-y-[1px] active:shadow-none transition-transform"
            >
              Sign In
            </button>
          )}
        </div>
      </header>

      {/* Main Zine Spread */}
      <main className="flex-1 px-5 md:px-10 py-6 md:py-12">
        <div className="max-w-[1080px] mx-auto grid grid-cols-1 lg:grid-cols-[1.08fr_0.92fr] gap-8 lg:gap-10 items-start">
          {/* Left Column: Editorial Intro + 15-Second Sandbox */}
          <motion.section
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
            className="flex flex-col gap-6"
          >
            <div className="flex flex-col gap-3">
              <span className="inline-flex w-fit items-center rounded-full bg-card-surface zine-dashed px-3 py-1 text-[11px] font-bold uppercase tracking-widest text-muted-ink">
                Zero-login 15-second sandbox
              </span>
              <h1 className="font-headline text-[32px] md:text-[42px] leading-[1.12] font-bold tracking-[-0.02em]">
                Close today{" "}
                <span className="highlighter-swipe">peacefully</span>, in two
                quiet minutes.
              </h1>
              <p className="font-handwritten text-[20px] leading-[24px] font-semibold text-handwritten-ink">
                your private zine notebook for habits, voice dumps, and slow evenings
              </p>
            </div>

            {/* Interactive Zine Sandbox Card */}
            <div className="rounded-[14px] zine-border bg-card-surface zine-shadow p-5 md:p-6 flex flex-col gap-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-[13px] font-bold">
                  What is on your mind tonight?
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
                      className="inline-flex items-center gap-1 rounded-full zine-border bg-marigold text-on-marigold px-2.5 py-1 text-[11px] font-bold zine-shadow-sm active:translate-x-[1px] active:translate-y-[1px] active:shadow-none transition-transform"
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
                className="w-full rounded-[10px] zine-border bg-paper-bg p-3.5 text-[14px] leading-[22px] text-ink placeholder:text-muted-ink focus:outline-none resize-none"
              />

              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-1.5">
                  {(["calm", "grateful", "heavy"] as const).map((m) => (
                    <button
                      key={m}
                      type="button"
                      onClick={() => setMood(m)}
                      className={`rounded-full zine-border px-3 py-1 text-[12px] font-bold capitalize transition-colors ${
                        mood === m
                          ? "bg-sage text-on-sage"
                          : "bg-paper-bg text-muted-ink hover:text-ink"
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
                  className="inline-flex items-center gap-2 rounded-full zine-border bg-forest text-on-forest px-5 py-2.5 text-[13px] font-bold zine-shadow-sm active:translate-x-[1px] active:translate-y-[1px] active:shadow-none transition-transform disabled:opacity-60"
                >
                  <span>
                    {isSaving ? "Saving..." : "Save to My Selflog"}
                  </span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>

              {error && (
                <p className="text-[12px] font-bold text-[#B85038]">{error}</p>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-4 text-[12px] font-medium text-muted-ink">
              <span className="inline-flex items-center gap-1.5">
                <Lock className="w-3.5 h-3.5" />
                Private by default
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Check className="w-3.5 h-3.5" />
                30-day persistent sessions
              </span>
              <Link
                href="/home"
                className="font-bold text-forest underline underline-offset-4 hover:opacity-80"
              >
                Preview Home
              </Link>
            </div>
          </motion.section>

          {/* Right Column: Washi-Taped Live Page Preview Card */}
          <motion.aside
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.28, delay: 0.05, ease: [0.22, 1, 0.36, 1] }}
            className="relative rounded-[14px] zine-border bg-card-surface zine-shadow p-6 pt-7 md:p-8 flex flex-col gap-5 mt-2"
          >
            <div
              className="washi-tape w-24 h-4 mx-auto -mt-10 mb-0 -rotate-[1deg]"
              aria-hidden="true"
            />

            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-bold uppercase tracking-wider text-muted-ink tabular-nums">
                Live Page Preview · {todayLabel}
              </span>
              <span className="inline-flex items-center gap-1 rounded-full zine-border bg-sage text-on-sage px-2.5 py-0.5 text-[11px] font-bold capitalize">
                {mood}
              </span>
            </div>

            <div className="flex flex-col gap-2.5">
              <h2 className="font-headline text-[24px] md:text-[28px] leading-[32px] font-bold tracking-[-0.015em]">
                {chapterTitle}
              </h2>
              <svg
                width="160"
                height="8"
                viewBox="0 0 160 8"
                fill="none"
                aria-hidden="true"
              >
                <path
                  d="M1 4.5C5.5 1 10 1 14.5 4.5C19 8 23.5 8 28 4.5C32.5 1 37 1 41.5 4.5C46 8 50.5 8 55 4.5C59.5 1 64 1 68.5 4.5C73 8 77.5 8 82 4.5C86.5 1 91 1 95.5 4.5C100 8 104.5 8 109 4.5C113.5 1 118 1 122.5 4.5C127 8 131.5 8 136 4.5C140.5 1 145 1 149.5 4.5C153 7 156.5 7 159 4"
                  stroke="#A8C98E"
                  strokeWidth="2.2"
                  strokeLinecap="round"
                />
              </svg>
              <p className="text-[14px] leading-[22px] text-ink whitespace-pre-wrap min-h-[96px] pt-1">
                {thought.trim()
                  ? thought
                  : "Your words appear here as a crisp zine notebook page—ready to revisit a month or a year from tonight."}
              </p>
            </div>

            <div className="pt-4 border-t border-paper-grid flex items-center justify-between text-[12px] text-muted-ink">
              <span className="inline-flex items-center gap-1.5 font-handwritten text-[17px] font-semibold text-handwritten-ink">
                <BookOpen className="w-3.5 h-3.5" />
                Page 1 of your Life Book
              </span>
              <span className="tabular-nums font-bold">2 min ritual</span>
            </div>
          </motion.aside>
        </div>
      </main>
    </div>
  );
}
