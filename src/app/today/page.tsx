"use client";

import React, { useEffect, useState } from "react";
import {
  Mic,
  Camera,
  Smile,
  Tag,
  EyeOff,
  Check,
  PenLine,
} from "lucide-react";
import { AppShell } from "@/components/shell/AppShell";
import { useAppContext } from "@/components/providers/AppProviders";
import { useSession } from "@/lib/auth-client";

const WEEK_DAYS = [
  { label: "MON", num: "15", active: false },
  { label: "TUE", num: "16", active: false },
  { label: "WED", num: "17", active: false },
  { label: "THU", num: "18", active: true },
  { label: "FRI", num: "19", active: false },
  { label: "SAT", num: "20", active: false },
  { label: "SUN", num: "21", active: false },
];

const INITIAL_TASKS = [
  { id: "1", title: "Send studio notes before 5 PM", completed: true },
  { id: "2", title: "20-minute walk without headphones", completed: true },
  { id: "3", title: "Read 15 pages by lamplight", completed: false },
];

export default function TodayPage() {
  const { resolvedTheme } = useAppContext();
  const { data: session } = useSession();

  const [tasks, setTasks] = useState(INITIAL_TASKS);
  const [selectedTags, setSelectedTags] = useState<string[]>([
    "Calm",
    "Grateful",
  ]);
  const [sandboxSavedBanner, setSandboxSavedBanner] = useState(false);
  const [savedStory, setSavedStory] = useState<{
    title: string;
    content: string;
  } | null>(null);

  useEffect(() => {
    if (!session?.user) return;
    const raw = window.localStorage.getItem("selflog_pending_sandbox");
    if (!raw) return;

    try {
      const parsed = JSON.parse(raw) as {
        content?: string;
        chapterTitle?: string;
        mood?: string;
        entryDate?: string;
      };
      if (!parsed.content) return;

      fetch("/api/sandbox/save", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(parsed),
      })
        .then((res) => {
          if (res.ok) {
            window.localStorage.removeItem("selflog_pending_sandbox");
            setSavedStory({
              title: parsed.chapterTitle || "A Quiet First Page",
              content: parsed.content || "",
            });
            setSandboxSavedBanner(true);
          }
        })
        .catch(() => {});
    } catch {
      // ignore malformed localStorage
    }
  }, [session?.user]);

  const toggleTask = (id: string) => {
    setTasks((prev) =>
      prev.map((t) => (t.id === id ? { ...t, completed: !t.completed } : t))
    );
  };

  const toggleTag = (tag: string) => {
    setSelectedTags((prev) =>
      prev.includes(tag) ? prev.filter((t) => t !== tag) : [...prev, tag]
    );
  };

  const completedCount = tasks.filter((t) => t.completed).length;

  const weekStrip = (
    <nav
      aria-label="Week calendar"
      className="grid grid-cols-7 md:flex items-center gap-1 md:gap-2 text-center"
    >
      {WEEK_DAYS.map((day) => (
        <div
          key={day.label}
          className={`flex flex-col md:flex-row items-center gap-1 md:gap-1.5 py-1.5 px-1 md:px-3 rounded-full ${
            day.active
              ? resolvedTheme === "night"
                ? "border-[1.25px] border-[#E89976] bg-[#1E1C1A]"
                : "border-[1.25px] border-[#1F1D1B] bg-[#F7C59F]"
              : ""
          }`}
        >
          <span
            className={`text-[11px] font-semibold ${
              day.active ? "text-[var(--sl-ink)]" : "text-[var(--sl-ink)] opacity-70"
            }`}
          >
            {day.label}
          </span>
          <span
            className={`w-7 h-7 rounded-full text-[13px] font-semibold tabular-nums flex items-center justify-center ${
              day.active
                ? resolvedTheme === "night"
                  ? "bg-[#E89976] text-[#141312]"
                  : "bg-[#1F1D1B] text-[#FFFFFF]"
                : "text-[var(--sl-ink)]"
            }`}
          >
            {day.num}
          </span>
        </div>
      ))}
    </nav>
  );

  return (
    <AppShell
      activeTab="today"
      title="TODAY"
      bandVariant="today"
      headerLeftExtra={
        <span className="text-[12px] font-medium text-[var(--sl-ink)] opacity-75">
          {resolvedTheme === "night" ? "Candlelight Mode" : "Week 51"}
        </span>
      }
      headerCenter={weekStrip}
      headerRight={
        <button
          type="button"
          className={`inline-flex items-center justify-center rounded-full border-[1.25px] px-5 py-2.5 text-[13px] font-semibold transition-opacity hover:opacity-90 ${
            resolvedTheme === "night"
              ? "bg-[#E89976] text-[#141312] border-[#E89976]"
              : "bg-[#1F1D1B] text-[#FFFFFF] border-[#1F1D1B]"
          }`}
        >
          Close Today
        </button>
      }
      mobileHeaderExtra={weekStrip}
    >
      {sandboxSavedBanner && (
        <div className="mb-5 rounded-[16px] border-[1.25px] border-[var(--sl-border)] bg-[#C5E3D3] text-[#1F1D1B] px-4 py-3 flex items-center justify-between gap-3">
          <span className="text-[13px] font-semibold">
            Your first sandbox page has been saved to your private Selflog.
          </span>
          <button
            type="button"
            onClick={() => setSandboxSavedBanner(false)}
            className="text-[12px] font-semibold underline underline-offset-2"
          >
            Dismiss
          </button>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-[1.85fr_1fr] gap-5 md:gap-8 items-start">
        {/* Left Main Column: Open Journal Page */}
        <section className="rounded-[20px] border-[1.25px] border-[var(--sl-border)] bg-[var(--sl-card)] p-5 md:p-8 flex flex-col gap-5 md:gap-6">
          <header className="flex flex-col gap-1.5">
            <span className="text-[12px] font-medium uppercase tracking-wider text-[var(--sl-muted)]">
              {resolvedTheme === "night" ? "Night Entry" : "Evening Entry"} •
              Quiet Page
            </span>
            <h2 className="font-display text-[28px] md:text-[36px] leading-[34px] md:leading-[42px] tracking-[-0.25px] md:tracking-[-0.5px]">
              {savedStory?.title || "A Quiet Reset After a Long Week"}
            </h2>
          </header>

          <div className="flex flex-col gap-4 max-w-prose">
            {savedStory ? (
              <p className="text-[14px] leading-[22px] whitespace-pre-wrap">
                {savedStory.content}
              </p>
            ) : (
              <>
                <p className="text-[14px] leading-[22px]">
                  Closed the laptop right at six and left my phone on the
                  hallway shelf. The twenty-minute walk down Elm Street felt
                  slower than usual—cold air, amber porch lights, and no
                  notifications pulling at my attention.
                </p>
                <p className="text-[14px] leading-[22px]">
                  Brewed a pot of chamomile tea and opened Selflog to sketch out
                  tomorrow without rushing.
                </p>
              </>
            )}
          </div>

          <div className="py-3 border-y border-[var(--sl-border-subtle)] flex items-center gap-2.5">
            <PenLine className="w-4 h-4 text-[var(--sl-muted)] shrink-0" />
            <p className="text-[13px] md:text-[14px] text-[var(--sl-muted)] italic">
              One good moment from today...
            </p>
          </div>

          {/* Quiet Bottom Action Bar */}
          <footer className="pt-1 flex flex-wrap items-center justify-between gap-3">
            <button
              type="button"
              className="inline-flex items-center gap-2 rounded-full bg-[var(--sl-cta)] text-[var(--sl-cta-text)] border-[1.25px] border-[var(--sl-border)] px-5 py-2.5 text-[13px] font-semibold tabular-nums hover:opacity-90 transition-opacity"
            >
              <Mic className="w-4 h-4" />
              <span>Hold to Talk • 60s</span>
            </button>

            <div className="flex items-center gap-2">
              <button
                type="button"
                aria-label="Attach photo"
                className="w-10 h-10 rounded-full bg-[var(--sl-sheet)] border-[1.25px] border-[var(--sl-border)] flex items-center justify-center hover:opacity-80 transition-opacity"
              >
                <Camera className="w-4 h-4" />
              </button>
              <button
                type="button"
                aria-label="Set mood"
                className="w-10 h-10 rounded-full bg-[var(--sl-sheet)] border-[1.25px] border-[var(--sl-border)] flex items-center justify-center hover:opacity-80 transition-opacity"
              >
                <Smile className="w-4 h-4" />
              </button>
              <button
                type="button"
                aria-label="Add tag"
                className="w-10 h-10 rounded-full bg-[var(--sl-sheet)] border-[1.25px] border-[var(--sl-border)] flex items-center justify-center hover:opacity-80 transition-opacity"
              >
                <Tag className="w-4 h-4" />
              </button>
              <button
                type="button"
                className="inline-flex items-center gap-1.5 rounded-full bg-[var(--sl-sheet)] border-[1.25px] border-[var(--sl-border)] px-3.5 py-2 text-[12px] font-medium hover:opacity-80 transition-opacity"
              >
                <EyeOff className="w-3.5 h-3.5" />
                <span>Silent Paper</span>
              </button>
            </div>
          </footer>
        </section>

        {/* Right Companion Column: Today & Tomorrow Plan */}
        <aside className="flex flex-col gap-5">
          <section className="rounded-[20px] border-[1.25px] border-[var(--sl-border)] bg-[var(--sl-card)] p-5 md:p-6 flex flex-col gap-5">
            <div className="flex items-center justify-between">
              <h2 className="text-[15px] font-semibold">
                Today&apos;s Top 3
              </h2>
              <span className="text-[12px] font-semibold text-[var(--sl-muted)] tabular-nums">
                {completedCount} / {tasks.length}
              </span>
            </div>

            <ul className="flex flex-col gap-3">
              {tasks.map((task) => (
                <li key={task.id}>
                  <button
                    type="button"
                    onClick={() => toggleTask(task.id)}
                    aria-pressed={task.completed}
                    className="w-full flex items-center gap-3 text-left"
                  >
                    <span
                      className={`w-5 h-5 rounded-full border-[1.25px] flex items-center justify-center shrink-0 transition-colors ${
                        task.completed
                          ? resolvedTheme === "night"
                            ? "bg-[#E89976] border-[#E89976] text-[#141312]"
                            : "bg-[#1F1D1B] border-[#1F1D1B] text-[#FFFFFF]"
                          : "bg-[var(--sl-sheet)] border-[var(--sl-border)] text-transparent"
                      }`}
                    >
                      <Check className="w-3 h-3" strokeWidth={2.5} />
                    </span>
                    <span
                      className={`text-[13px] ${
                        task.completed
                          ? "text-[var(--sl-muted)] line-through"
                          : "text-[var(--sl-ink)]"
                      }`}
                    >
                      {task.title}
                    </span>
                  </button>
                </li>
              ))}
            </ul>

            <button
              type="button"
              className={`w-full inline-flex items-center justify-center gap-2 rounded-full border-[1.25px] px-4 py-2.5 text-[13px] font-semibold transition-opacity hover:opacity-90 ${
                resolvedTheme === "night"
                  ? "bg-[var(--sl-sheet)] text-[#E89976] border-[#E89976]"
                  : "bg-[#C5E3D3] text-[#1F1D1B] border-[#1F1D1B]"
              }`}
            >
              <Mic className="w-4 h-4" />
              <span>Talk Your Tomorrow</span>
            </button>

            {/* Mood & Rhythm Tags */}
            <div className="pt-3 border-t border-[var(--sl-border-subtle)] flex flex-col gap-2.5">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-[var(--sl-muted)]">
                Mood &amp; Rhythm
              </span>
              <div className="flex flex-wrap gap-2">
                {["Calm", "Grateful", "Deep Work", "Walk"].map((tag, idx) => {
                  const active = selectedTags.includes(tag);
                  const bgColor =
                    resolvedTheme === "night"
                      ? active
                        ? "bg-[var(--sl-sheet)] border-[#E89976] text-[var(--sl-ink)]"
                        : "bg-[var(--sl-sheet)] border-[var(--sl-border)] text-[var(--sl-muted)] opacity-75"
                      : idx % 2 === 0
                      ? `bg-[#C5E3D3] border-[#1F1D1B] text-[#1F1D1B] ${
                          active ? "opacity-100" : "opacity-65"
                        }`
                      : `bg-[#FBE29D] border-[#1F1D1B] text-[#1F1D1B] ${
                          active ? "opacity-100" : "opacity-65"
                        }`;
                  return (
                    <button
                      key={tag}
                      type="button"
                      onClick={() => toggleTag(tag)}
                      aria-pressed={active}
                      className={`inline-flex items-center rounded-full border-[1.25px] px-3 py-1 text-[12px] font-medium transition-opacity ${bgColor}`}
                    >
                      {tag}
                    </button>
                  );
                })}
              </div>
            </div>
          </section>

          {/* Mobile Close Today CTA */}
          <button
            type="button"
            className={`md:hidden w-full inline-flex items-center justify-center rounded-full border-[1.25px] px-5 py-3 text-[13px] font-semibold ${
              resolvedTheme === "night"
                ? "bg-[#E89976] text-[#141312] border-[#E89976]"
                : "bg-[#1F1D1B] text-[#FFFFFF] border-[#1F1D1B]"
            }`}
          >
            Close Today
          </button>
        </aside>
      </div>
    </AppShell>
  );
}
