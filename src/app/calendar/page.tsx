"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { AnimatePresence, motion } from "framer-motion";
import {
  ChevronLeft,
  ChevronRight,
  Search,
  Lock,
  X,
  BookOpen,
  ArrowRight,
} from "lucide-react";
import { AppShell } from "@/components/shell/AppShell";
import { useAppContext } from "@/components/providers/AppProviders";
import { useSession } from "@/lib/auth-client";
import {
  formatMonthTitle,
  getLocalMonthKey,
  getLocalTodayKey,
  shiftMonthKey,
} from "@/lib/date-utils";
import {
  BookEntryItem,
  MOOD_STYLES,
  OnThisDayMemory,
} from "@/components/book/types";
import { PhotoCalendarGrid } from "@/components/book/PhotoCalendarGrid";
import { BookPageReader } from "@/components/book/BookPageReader";
import { OnThisDayCard } from "@/components/book/OnThisDayCard";

export default function CalendarPage() {
  const { resolvedTheme, openAuthModal } = useAppContext();
  const { data: session, isPending: sessionPending } = useSession();

  const [view, setView] = useState<"calendar" | "book">("calendar");
  const [todayKey, setTodayKey] = useState("2026-12-05");
  const [monthKey, setMonthKey] = useState("2026-12");
  const [selectedDate, setSelectedDate] = useState("2026-12-05");
  const [isDateInit, setIsDateInit] = useState(false);

  // Calendar state
  const [totalPages, setTotalPages] = useState(0);
  const [calendarEntries, setCalendarEntries] = useState<BookEntryItem[]>([]);
  const [isCalendarLoading, setIsCalendarLoading] = useState(true);
  const [onThisDay, setOnThisDay] = useState<OnThisDayMemory | null>(null);
  const [mobileSheetOpen, setMobileSheetOpen] = useState(false);

  // Book View state
  const [feedEntries, setFeedEntries] = useState<BookEntryItem[]>([]);
  const [isFeedLoading, setIsFeedLoading] = useState(false);
  const [hasMoreFeed, setHasMoreFeed] = useState(false);
  const [availableTags, setAvailableTags] = useState<string[]>([]);
  const [moodFilter, setMoodFilter] = useState<string>("all");
  const [tagFilter, setTagFilter] = useState<string>("");
  const [searchQuery, setSearchQuery] = useState("");
  const [debouncedQuery, setDebouncedQuery] = useState("");

  // Photo lightbox
  const [lightboxPhoto, setLightboxPhoto] = useState<{
    url: string;
    caption: string;
  } | null>(null);

  useEffect(() => {
    const t = getLocalTodayKey();
    const m = getLocalMonthKey();
    setTodayKey(t);
    setMonthKey(m);
    setSelectedDate(t);
    setIsDateInit(true);
  }, []);

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedQuery(searchQuery);
    }, 300);
    return () => clearTimeout(timer);
  }, [searchQuery]);

  const loadCalendar = useCallback(async (targetMonth: string) => {
    setIsCalendarLoading(true);
    try {
      const res = await fetch(
        `/api/book/calendar?month=${encodeURIComponent(targetMonth)}`
      );
      if (!res.ok) return;
      const data = (await res.json()) as {
        total_pages_written: number;
        entries: BookEntryItem[];
      };
      setTotalPages(data.total_pages_written ?? 0);
      setCalendarEntries(data.entries ?? []);
    } finally {
      setIsCalendarLoading(false);
    }
  }, []);

  const loadOnThisDay = useCallback(async (dateKey: string) => {
    try {
      const res = await fetch(
        `/api/book/on-this-day?date=${encodeURIComponent(dateKey)}`
      );
      if (!res.ok) return;
      const data = (await res.json()) as { memory: OnThisDayMemory | null };
      setOnThisDay(data.memory ?? null);
    } catch {
      // ignore
    }
  }, []);

  const loadBookFeed = useCallback(
    async (offsetVal = 0, append = false) => {
      setIsFeedLoading(true);
      try {
        const params = new URLSearchParams({
          mood: moodFilter,
          tag: tagFilter,
          q: debouncedQuery,
          limit: "30",
          offset: String(offsetVal),
        });
        const res = await fetch(`/api/book/entries?${params.toString()}`);
        if (!res.ok) return;
        const data = (await res.json()) as {
          entries: BookEntryItem[];
          hasMore: boolean;
          availableTags: string[];
        };
        setFeedEntries((prev) =>
          append ? [...prev, ...(data.entries ?? [])] : data.entries ?? []
        );
        setHasMoreFeed(Boolean(data.hasMore));
        if (data.availableTags) setAvailableTags(data.availableTags);
      } finally {
        setIsFeedLoading(false);
      }
    },
    [moodFilter, tagFilter, debouncedQuery]
  );

  useEffect(() => {
    if (!isDateInit || sessionPending || !session?.user) return;
    loadCalendar(monthKey);
  }, [isDateInit, sessionPending, session?.user, monthKey, loadCalendar]);

  useEffect(() => {
    if (!isDateInit || sessionPending || !session?.user) return;
    loadOnThisDay(todayKey);
  }, [isDateInit, sessionPending, session?.user, todayKey, loadOnThisDay]);

  useEffect(() => {
    if (!isDateInit || sessionPending || !session?.user) return;
    if (view === "book") {
      loadBookFeed(0, false);
    }
  }, [isDateInit, sessionPending, session?.user, view, loadBookFeed]);

  const entriesByDate = useMemo(() => {
    const map = new Map<string, BookEntryItem>();
    for (const e of calendarEntries) {
      map.set(e.entry_date, e);
    }
    return map;
  }, [calendarEntries]);

  const selectedEntry = entriesByDate.get(selectedDate) ?? null;

  const handleSelectCalendarDate = (dateKey: string) => {
    setSelectedDate(dateKey);
    if (typeof window !== "undefined" && window.innerWidth < 1024) {
      setMobileSheetOpen(true);
    }
  };

  const viewToggle = (
    <div
      role="tablist"
      aria-label="Life Book view"
      className="inline-grid grid-cols-2 rounded-full bg-[var(--sl-card)] border-[1.25px] border-[var(--sl-border)] p-1 gap-1"
    >
      <button
        role="tab"
        aria-selected={view === "calendar"}
        type="button"
        onClick={() => setView("calendar")}
        className={`rounded-full px-4 py-1.5 text-[12px] font-medium transition-colors ${
          view === "calendar"
            ? resolvedTheme === "night"
              ? "bg-[#E89976] text-[#141312]"
              : "bg-[#1F1D1B] text-[#FFFFFF]"
            : "text-[var(--sl-ink)]"
        }`}
      >
        Photo Calendar
      </button>
      <button
        role="tab"
        aria-selected={view === "book"}
        type="button"
        onClick={() => setView("book")}
        className={`rounded-full px-4 py-1.5 text-[12px] font-medium transition-colors ${
          view === "book"
            ? resolvedTheme === "night"
              ? "bg-[#E89976] text-[#141312]"
              : "bg-[#1F1D1B] text-[#FFFFFF]"
            : "text-[var(--sl-ink)]"
        }`}
      >
        Book View
      </button>
    </div>
  );

  const monthSelector = (
    <div className="flex items-center justify-between md:justify-center gap-4 px-1">
      <button
        type="button"
        onClick={() => setMonthKey((m) => shiftMonthKey(m, -1))}
        aria-label="Previous month"
        className="w-8 h-8 rounded-full bg-[var(--sl-card)] border-[1.25px] border-[var(--sl-border)] flex items-center justify-center hover:opacity-80 transition-opacity"
      >
        <ChevronLeft className="w-4 h-4" />
      </button>
      <span className="font-display text-[22px] leading-[28px] min-w-[150px] text-center">
        {formatMonthTitle(monthKey)}
      </span>
      <button
        type="button"
        onClick={() => setMonthKey((m) => shiftMonthKey(m, 1))}
        aria-label="Next month"
        className="w-8 h-8 rounded-full bg-[var(--sl-card)] border-[1.25px] border-[var(--sl-border)] flex items-center justify-center hover:opacity-80 transition-opacity"
      >
        <ChevronRight className="w-4 h-4" />
      </button>
    </div>
  );

  const pagesBadge = session?.user ? (
    <span className="rounded-full border-[1.25px] border-[var(--sl-border)] bg-[var(--sl-card)] px-3 py-0.5 text-[11px] font-semibold tabular-nums">
      {totalPages} {totalPages === 1 ? "page" : "pages"} in your Life Book
    </span>
  ) : null;

  return (
    <AppShell
      activeTab="calendar"
      title="CALENDAR"
      bandVariant="calendar"
      headerLeftExtra={pagesBadge}
      headerCenter={view === "calendar" ? monthSelector : undefined}
      headerRight={viewToggle}
      mobileHeaderExtra={
        <div className="flex flex-col gap-2.5 items-center">
          {pagesBadge}
          {viewToggle}
          {view === "calendar" && <div className="w-full">{monthSelector}</div>}
        </div>
      }
    >
      {!sessionPending && !session?.user ? (
        <section className="rounded-[20px] border-[1.25px] border-[var(--sl-border)] bg-[var(--sl-card)] p-8 md:p-12 text-center flex flex-col items-center gap-4 max-w-lg mx-auto my-6">
          <div className="w-12 h-12 rounded-full border-[1.25px] border-[var(--sl-border)] bg-[#C5E3D3] text-[#1F1D1B] flex items-center justify-center">
            <Lock className="w-5 h-5" />
          </div>
          <h2 className="font-display text-[28px] leading-[34px]">
            Your private Life Book
          </h2>
          <p className="text-[14px] leading-[21px] text-[var(--sl-muted)]">
            Sign in to explore your 1-photo-a-day calendar, chronological
            autobiography, and On This Day memories.
          </p>
          <button
            type="button"
            onClick={() => openAuthModal()}
            className="mt-1 rounded-full border-[1.25px] border-[var(--sl-border)] bg-[var(--sl-cta)] text-[var(--sl-cta-text)] px-6 py-2.5 text-[13px] font-semibold hover:opacity-90"
          >
            Sign In to Open Calendar
          </button>
        </section>
      ) : view === "calendar" ? (
        isCalendarLoading ? (
          <div className="grid grid-cols-1 lg:grid-cols-[1.35fr_1fr] gap-6 items-start animate-pulse">
            <div className="h-[360px] rounded-[20px] border-[1.25px] border-[var(--sl-border-subtle)] bg-[var(--sl-card)]" />
            <div className="h-[260px] rounded-[20px] border-[1.25px] border-[var(--sl-border-subtle)] bg-[var(--sl-card)]" />
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-[1.35fr_1fr] gap-6 items-start">
            <div className="flex flex-col gap-5">
              <PhotoCalendarGrid
                monthKey={monthKey}
                todayKey={todayKey}
                selectedDate={selectedDate}
                entriesByDate={entriesByDate}
                onSelectDate={handleSelectCalendarDate}
              />
              <div className="lg:hidden">
                <OnThisDayCard memory={onThisDay} />
              </div>
            </div>

            <div className="hidden lg:flex flex-col gap-5">
              <BookPageReader
                dateKey={selectedDate}
                entry={selectedEntry}
                onExpandPhoto={(url, caption) =>
                  setLightboxPhoto({ url, caption })
                }
              />
              <OnThisDayCard memory={onThisDay} />
            </div>
          </div>
        )
      ) : (
        <div className="flex flex-col gap-6">
          <section className="rounded-[20px] border-[1.25px] border-[var(--sl-border)] bg-[var(--sl-card)] p-4 md:p-5 flex flex-col gap-3.5">
            <div className="rounded-full border-[1.25px] border-[var(--sl-border)] bg-[var(--sl-sheet)] px-4 py-2 flex items-center gap-2.5">
              <Search className="w-4 h-4 text-[var(--sl-muted)] shrink-0" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search chapters, moments, or reflections..."
                className="w-full bg-transparent border-0 p-0 text-[13px] text-[var(--sl-ink)] placeholder:text-[var(--sl-muted)] focus:outline-none"
              />
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => setMoodFilter("all")}
                className={`rounded-full border-[1.25px] px-3 py-1 text-[11px] font-semibold transition-colors ${
                  moodFilter === "all"
                    ? resolvedTheme === "night"
                      ? "bg-[#E89976] text-[#141312] border-[#E89976]"
                      : "bg-[#1F1D1B] text-[#FFFFFF] border-[#1F1D1B]"
                    : "border-[var(--sl-border-subtle)] bg-[var(--sl-sheet)] text-[var(--sl-muted)]"
                }`}
              >
                All Moods
              </button>
              {Object.entries(MOOD_STYLES).map(([id, info]) => {
                const active = moodFilter === id;
                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() => setMoodFilter(active ? "all" : id)}
                    style={
                      active
                        ? { backgroundColor: info.bg, color: "#1F1D1B" }
                        : undefined
                    }
                    className={`rounded-full border-[1.25px] px-3 py-1 text-[11px] font-semibold transition-colors ${
                      active
                        ? "border-[#1F1D1B]"
                        : "border-[var(--sl-border-subtle)] bg-[var(--sl-sheet)] text-[var(--sl-muted)]"
                    }`}
                  >
                    {info.label}
                  </button>
                );
              })}

              {availableTags.map((tag) => {
                const active = tagFilter === tag;
                return (
                  <button
                    key={tag}
                    type="button"
                    onClick={() => setTagFilter(active ? "" : tag)}
                    className={`rounded-full border px-2.5 py-1 text-[11px] font-medium transition-colors ${
                      active
                        ? "border-[#1F1D1B] bg-[#C5E3D3] text-[#1F1D1B]"
                        : "border-[var(--sl-border-subtle)] bg-[var(--sl-sheet)] text-[var(--sl-muted)]"
                    }`}
                  >
                    #{tag}
                  </button>
                );
              })}
            </div>
          </section>

          {isFeedLoading && feedEntries.length === 0 ? (
            <div className="flex flex-col gap-5 animate-pulse">
              <div className="h-48 rounded-[20px] border-[1.25px] border-[var(--sl-border-subtle)] bg-[var(--sl-card)]" />
              <div className="h-48 rounded-[20px] border-[1.25px] border-[var(--sl-border-subtle)] bg-[var(--sl-card)]" />
            </div>
          ) : feedEntries.length === 0 ? (
            <section className="rounded-[20px] border-[1.25px] border-[var(--sl-border)] bg-[var(--sl-card)] p-8 text-center flex flex-col items-center gap-3">
              <BookOpen className="w-6 h-6 text-[var(--sl-muted)]" />
              <h3 className="font-display text-[24px] leading-[30px]">
                No matching pages found
              </h3>
              <p className="text-[13px] text-[var(--sl-muted)] max-w-md">
                {moodFilter !== "all" || tagFilter || debouncedQuery
                  ? "Try clearing your mood, tag, or search filter to see all pages."
                  : "Your chronological autobiography begins as soon as you save your first page."}
              </p>
              {moodFilter !== "all" || tagFilter || debouncedQuery ? (
                <button
                  type="button"
                  onClick={() => {
                    setMoodFilter("all");
                    setTagFilter("");
                    setSearchQuery("");
                  }}
                  className="rounded-full border-[1.25px] border-[var(--sl-border)] bg-[var(--sl-sheet)] px-4 py-2 text-[12px] font-semibold"
                >
                  Clear Filters
                </button>
              ) : (
                <Link
                  href="/journal"
                  className="inline-flex items-center gap-1.5 rounded-full border-[1.25px] border-[var(--sl-border)] bg-[var(--sl-cta)] text-[var(--sl-cta-text)] px-5 py-2 text-[12px] font-semibold"
                >
                  <span>Write Today&apos;s Page</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </Link>
              )}
            </section>
          ) : (
            <div className="flex flex-col gap-6 max-w-3xl mx-auto w-full">
              {feedEntries.map((entry) => (
                <BookPageReader
                  key={entry.id}
                  dateKey={entry.entry_date}
                  entry={entry}
                  onExpandPhoto={(url, caption) =>
                    setLightboxPhoto({ url, caption })
                  }
                />
              ))}

              {hasMoreFeed && (
                <div className="flex justify-center pt-2">
                  <button
                    type="button"
                    onClick={() => loadBookFeed(feedEntries.length, true)}
                    disabled={isFeedLoading}
                    className="rounded-full border-[1.25px] border-[var(--sl-border)] bg-[var(--sl-card)] px-6 py-2.5 text-[13px] font-semibold hover:opacity-85 disabled:opacity-50"
                  >
                    {isFeedLoading ? "Loading..." : "Load Earlier Pages"}
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* Mobile Bottom Sheet Book Page Reader */}
      <AnimatePresence>
        {mobileSheetOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setMobileSheetOpen(false)}
            className="lg:hidden fixed inset-0 z-50 flex items-end bg-black/45 backdrop-blur-xs"
            role="dialog"
            aria-modal="true"
            aria-label="Day page reader"
          >
            <motion.div
              initial={{ y: "100%" }}
              animate={{ y: 0 }}
              exit={{ y: "100%" }}
              transition={{ duration: 0.24, ease: [0.2, 0, 0, 1] }}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-h-[85vh] overflow-y-auto rounded-t-[28px] border-t-[1.25px] border-[var(--sl-border)] bg-[var(--sl-sheet)] p-5 pb-8 flex flex-col gap-3"
            >
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-semibold uppercase tracking-wider text-[var(--sl-muted)]">
                  Page Reader
                </span>
                <button
                  type="button"
                  onClick={() => setMobileSheetOpen(false)}
                  aria-label="Close page reader"
                  className="w-8 h-8 rounded-full border-[1.25px] border-[var(--sl-border)] bg-[var(--sl-card)] flex items-center justify-center"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <BookPageReader
                dateKey={selectedDate}
                entry={selectedEntry}
                onExpandPhoto={(url, caption) =>
                  setLightboxPhoto({ url, caption })
                }
              />
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Fullscreen Photo Lightbox */}
      <AnimatePresence>
        {lightboxPhoto && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setLightboxPhoto(null)}
            className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm"
            role="dialog"
            aria-modal="true"
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-2xl rounded-[20px] border-[1.25px] border-[var(--sl-border)] bg-[var(--sl-card)] p-4 flex flex-col gap-3"
            >
              <div className="flex items-center justify-between">
                <span className="text-[13px] font-semibold">
                  {lightboxPhoto.caption}
                </span>
                <button
                  type="button"
                  onClick={() => setLightboxPhoto(null)}
                  aria-label="Close photo"
                  className="w-8 h-8 rounded-full border-[1.25px] border-[var(--sl-border)] bg-[var(--sl-sheet)] flex items-center justify-center"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <div className="rounded-[12px] border-[1.25px] border-[var(--sl-border)] overflow-hidden bg-[var(--sl-sheet)] max-h-[70vh] flex items-center justify-center">
                <img
                  src={lightboxPhoto.url}
                  alt={lightboxPhoto.caption}
                  className="max-h-[70vh] w-auto object-contain"
                />
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </AppShell>
  );
}
