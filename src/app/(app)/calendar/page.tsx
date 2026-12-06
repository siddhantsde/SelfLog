"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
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
  Camera,
  Play,
} from "lucide-react";
import { AppShell } from "@/components/shell/AppShell";
import { useAppContext } from "@/components/providers/AppProviders";
import { useSession } from "@/lib/auth-client";
import {
  formatDisplayDate,
  formatMonthTitle,
  getLocalMonthKey,
  getLocalTodayKey,
  shiftMonthKey,
} from "@/lib/date-utils";
import {
  BookEntryItem,
  MOOD_STYLES,
  OnThisDayMemory,
  SelfieVaultItem,
} from "@/components/book/types";
import { PhotoCalendarGrid } from "@/components/book/PhotoCalendarGrid";
import { BookPageReader } from "@/components/book/BookPageReader";
import { OnThisDayCard } from "@/components/book/OnThisDayCard";
import { SelfieTimelapseModal } from "@/components/book/SelfieTimelapseModal";
import { SILKY_EASE } from "@/components/shell/PageTransition";

export default function CalendarPage() {
  const { resolvedTheme, openAuthModal } = useAppContext();
  const { data: session, isPending: sessionPending } = useSession();

  const [view, setView] = useState<"calendar" | "diary" | "selfies">("calendar");
  const [todayKey, setTodayKey] = useState("2026-12-05");
  const [monthKey, setMonthKey] = useState("2026-12");
  const [selectedDate, setSelectedDate] = useState("2026-12-05");
  const [isDateInit, setIsDateInit] = useState(false);

  // Month cache for zero-glitch month switching
  const monthCacheRef = useRef<
    Map<string, { total: number; entries: BookEntryItem[] }>
  >(new Map());

  const [totalPages, setTotalPages] = useState(0);
  const [calendarEntries, setCalendarEntries] = useState<BookEntryItem[]>([]);
  const [isCalendarLoading, setIsCalendarLoading] = useState(true);
  const [onThisDay, setOnThisDay] = useState<OnThisDayMemory | null>(null);
  const [mobileSheetOpen, setMobileSheetOpen] = useState(false);

  // Diary state
  const [feedEntries, setFeedEntries] = useState<BookEntryItem[]>([]);
  const [isFeedLoading, setIsFeedLoading] = useState(false);
  const [hasMoreFeed, setHasMoreFeed] = useState(false);
  const [moodFilter, setMoodFilter] = useState<string>("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [debouncedQuery, setDebouncedQuery] = useState("");

  // Selfies state
  const [selfies, setSelfies] = useState<SelfieVaultItem[]>([]);
  const [isSelfiesLoading, setIsSelfiesLoading] = useState(false);
  const [isTimelapseOpen, setIsTimelapseOpen] = useState(false);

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
    const cached = monthCacheRef.current.get(targetMonth);
    if (cached) {
      setTotalPages(cached.total);
      setCalendarEntries(cached.entries);
      setIsCalendarLoading(false);
    } else {
      setIsCalendarLoading(true);
    }
    try {
      const res = await fetch(
        `/api/book/calendar?month=${encodeURIComponent(targetMonth)}`
      );
      if (!res.ok) return;
      const data = (await res.json()) as {
        total_pages_written: number;
        entries: BookEntryItem[];
      };
      const payload = {
        total: data.total_pages_written ?? 0,
        entries: data.entries ?? [],
      };
      monthCacheRef.current.set(targetMonth, payload);
      setTotalPages(payload.total);
      setCalendarEntries(payload.entries);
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

  const loadDiaryFeed = useCallback(
    async (offsetVal = 0, append = false) => {
      setIsFeedLoading(true);
      try {
        const params = new URLSearchParams({
          mood: moodFilter,
          q: debouncedQuery,
          limit: "30",
          offset: String(offsetVal),
        });
        const res = await fetch(`/api/book/entries?${params.toString()}`);
        if (!res.ok) return;
        const data = (await res.json()) as {
          entries: BookEntryItem[];
          hasMore: boolean;
        };
        setFeedEntries((prev) =>
          append ? [...prev, ...(data.entries ?? [])] : data.entries ?? []
        );
        setHasMoreFeed(Boolean(data.hasMore));
      } finally {
        setIsFeedLoading(false);
      }
    },
    [moodFilter, debouncedQuery]
  );

  const loadSelfies = useCallback(async () => {
    setIsSelfiesLoading(true);
    try {
      const res = await fetch("/api/calendar/selfies?limit=60");
      if (!res.ok) return;
      const data = (await res.json()) as { selfies: SelfieVaultItem[] };
      setSelfies(data.selfies ?? []);
    } finally {
      setIsSelfiesLoading(false);
    }
  }, []);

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
    if (view === "diary") {
      loadDiaryFeed(0, false);
    } else if (view === "selfies") {
      loadSelfies();
    }
  }, [isDateInit, sessionPending, session?.user, view, loadDiaryFeed, loadSelfies]);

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
      aria-label="Calendar view"
      className="inline-flex items-center gap-1.5 shrink-0"
    >
      {(
        [
          { id: "calendar", label: "Calendar" },
          { id: "diary", label: "Diary" },
          { id: "selfies", label: "Selfies" },
        ] as const
      ).map((tab) => {
        const active = view === tab.id;
        return (
          <button
            key={tab.id}
            role="tab"
            aria-selected={active}
            type="button"
            onClick={() => setView(tab.id)}
            className={`relative rounded-full zine-border px-3.5 py-1.5 text-[12px] font-bold transition-colors ${
              active
                ? "text-on-marigold zine-shadow-sm"
                : "bg-card-surface text-ink hover:bg-paper-bg"
            }`}
          >
            {active && (
              <motion.span
                layoutId="calendarSubTab"
                className="absolute inset-0 rounded-full bg-marigold"
                transition={{ duration: 0.22, ease: SILKY_EASE }}
              />
            )}
            <span className="relative z-10">{tab.label}</span>
          </button>
        );
      })}
    </div>
  );

  const monthSelector = (
    <div className="flex items-center justify-between md:justify-center gap-3">
      <button
        type="button"
        onClick={() => setMonthKey((m) => shiftMonthKey(m, -1))}
        aria-label="Previous month"
        className="w-8 h-8 rounded-full bg-card-surface zine-border zine-shadow-sm flex items-center justify-center hover:opacity-80 transition-opacity"
      >
        <ChevronLeft className="w-4 h-4" />
      </button>
      <h1 className="font-headline text-[22px] md:text-[26px] leading-[28px] md:leading-[32px] font-bold min-w-[160px] text-center tabular-nums">
        {formatMonthTitle(monthKey)}
      </h1>
      <button
        type="button"
        onClick={() => setMonthKey((m) => shiftMonthKey(m, 1))}
        aria-label="Next month"
        className="w-8 h-8 rounded-full bg-card-surface zine-border zine-shadow-sm flex items-center justify-center hover:opacity-80 transition-opacity"
      >
        <ChevronRight className="w-4 h-4" />
      </button>
    </div>
  );

  return (
    <AppShell activeTab="calendar" title="CALENDAR" bandVariant="calendar">
      {/* Top Control Bar: Segmented Pills + Month Switcher + Search */}
      <header className="flex flex-col gap-3.5 mb-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          {viewToggle}

          {view === "calendar" && (
            <div className="hidden lg:block">{monthSelector}</div>
          )}

          <div className="hidden md:flex items-center gap-2">
            {session?.user && (
              <span className="rounded-full zine-dashed bg-card-surface px-3 py-1 text-[11px] font-bold text-muted-ink tabular-nums">
                {totalPages} {totalPages === 1 ? "page" : "pages"}
              </span>
            )}
            <div className="w-56 flex items-center gap-2 rounded-full bg-card-surface zine-border zine-shadow-sm px-3.5 py-1.5">
              <Search className="w-4 h-4 text-muted-ink shrink-0" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  if (e.target.value.trim() && view !== "diary") {
                    setView("diary");
                  }
                }}
                placeholder="Search memories..."
                aria-label="Search memories"
                className="w-full bg-transparent border-0 p-0 text-[12px] text-ink placeholder:text-muted-ink focus:outline-none"
              />
            </div>
          </div>
        </div>

        {view === "calendar" && (
          <div className="lg:hidden">{monthSelector}</div>
        )}
      </header>

      {!sessionPending && !session?.user ? (
        <section className="rounded-[14px] zine-border zine-shadow bg-card-surface p-8 md:p-12 text-center flex flex-col items-center gap-4 max-w-lg mx-auto my-6">
          <div className="w-12 h-12 rounded-full zine-border bg-sage text-on-sage flex items-center justify-center">
            <Lock className="w-5 h-5" />
          </div>
          <h2 className="font-headline text-[26px] leading-[32px] font-bold">
            Your private Field Notebook
          </h2>
          <p className="text-[14px] leading-[21px] text-muted-ink">
            Sign in to explore your visual calendar, diary timeline, and daily
            selfie vault.
          </p>
          <button
            type="button"
            onClick={() => openAuthModal()}
            className="mt-1 rounded-full zine-border zine-shadow-sm bg-forest text-on-forest px-6 py-2.5 text-[13px] font-bold hover:opacity-95"
          >
            Sign In to Open Calendar
          </button>
        </section>
      ) : view === "calendar" ? (
        isCalendarLoading ? (
          <div className="grid grid-cols-1 lg:grid-cols-[58fr_42fr] gap-7 items-start animate-pulse">
            <div className="h-[360px] rounded-[14px] zine-border bg-card-surface" />
            <div className="h-[260px] rounded-[14px] zine-border bg-card-surface" />
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-[58fr_42fr] gap-6 md:gap-7 items-start">
            <div className="flex flex-col gap-5">
              <PhotoCalendarGrid
                monthKey={monthKey}
                todayKey={todayKey}
                selectedDate={selectedDate}
                entriesByDate={entriesByDate}
                onSelectDate={handleSelectCalendarDate}
              />
              {/* Wavy Squiggle Divider on mobile */}
              <div className="lg:hidden flex justify-center" aria-hidden="true">
                <svg width="220" height="10" viewBox="0 0 220 10" fill="none">
                  <path
                    d="M1 5C6 1.5 11 1.5 16 5C21 8.5 26 8.5 31 5C36 1.5 41 1.5 46 5C51 8.5 56 8.5 61 5C66 1.5 71 1.5 76 5C81 8.5 86 8.5 91 5C96 1.5 101 1.5 106 5C111 8.5 116 8.5 121 5C126 1.5 131 1.5 136 5C141 8.5 146 8.5 151 5C156 1.5 161 1.5 166 5C171 8.5 176 8.5 181 5C186 1.5 191 1.5 196 5C201 8.5 206 8.5 211 5C215 2 217 2 219 5"
                    stroke="#A8C98E"
                    strokeWidth="2.2"
                    strokeLinecap="round"
                  />
                </svg>
              </div>
              <OnThisDayCard memory={onThisDay} />
            </div>

            <div className="hidden lg:flex flex-col gap-5">
              <BookPageReader
                dateKey={selectedDate}
                entry={selectedEntry}
                onExpandPhoto={(url, caption) =>
                  setLightboxPhoto({ url, caption })
                }
              />
            </div>
          </div>
        )
      ) : view === "diary" ? (
        <div className="flex flex-col gap-6">
          <section className="rounded-[14px] zine-border zine-shadow bg-card-surface p-4 md:p-5 flex flex-col gap-3.5">
            <div className="rounded-full zine-border bg-paper-bg px-4 py-2 flex items-center gap-2.5">
              <Search className="w-4 h-4 text-muted-ink shrink-0" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search chapters, moments, or reflections..."
                className="w-full bg-transparent border-0 p-0 text-[13px] text-ink placeholder:text-muted-ink focus:outline-none"
              />
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => setMoodFilter("all")}
                className={`rounded-full zine-border px-3 py-1 text-[11px] font-bold transition-colors ${
                  moodFilter === "all"
                    ? "bg-marigold text-on-marigold zine-shadow-sm"
                    : "bg-paper-bg text-muted-ink hover:text-ink"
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
                    className={`rounded-full zine-border px-3 py-1 text-[11px] font-bold transition-colors ${
                      active
                        ? "bg-sage text-on-sage zine-shadow-sm"
                        : "bg-paper-bg text-muted-ink hover:text-ink"
                    }`}
                  >
                    {info.emoji} {info.label}
                  </button>
                );
              })}
            </div>
          </section>

          {isFeedLoading && feedEntries.length === 0 ? (
            <div className="flex flex-col gap-5 animate-pulse">
              <div className="h-48 rounded-[14px] zine-border bg-card-surface" />
              <div className="h-48 rounded-[14px] zine-border bg-card-surface" />
            </div>
          ) : feedEntries.length === 0 ? (
            <section className="rounded-[14px] zine-border zine-shadow bg-card-surface p-8 text-center flex flex-col items-center gap-3">
              <BookOpen className="w-6 h-6 text-muted-ink" />
              <h3 className="font-headline text-[22px] leading-[28px] font-bold">
                No matching pages found
              </h3>
              <p className="text-[13px] text-muted-ink max-w-md">
                {moodFilter !== "all" || debouncedQuery
                  ? "Try clearing your mood or search filter."
                  : "Your chronological diary begins as soon as you save your first page."}
              </p>
              {moodFilter !== "all" || debouncedQuery ? (
                <button
                  type="button"
                  onClick={() => {
                    setMoodFilter("all");
                    setSearchQuery("");
                  }}
                  className="rounded-full zine-border zine-shadow-sm bg-paper-bg px-4 py-2 text-[12px] font-bold"
                >
                  Clear Filters
                </button>
              ) : (
                <Link
                  href="/journal"
                  className="inline-flex items-center gap-1.5 rounded-full zine-border zine-shadow-sm bg-forest text-on-forest px-5 py-2 text-[12px] font-bold"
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
                    onClick={() => loadDiaryFeed(feedEntries.length, true)}
                    disabled={isFeedLoading}
                    className="rounded-full zine-border zine-shadow-sm bg-card-surface px-6 py-2.5 text-[13px] font-bold hover:opacity-85 disabled:opacity-50"
                  >
                    {isFeedLoading ? "Loading..." : "Load Earlier Pages"}
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
      ) : (
        /* SUB-VIEW C — Daily Selfie Vault & Timelapse */
        <div className="flex flex-col gap-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-headline text-[24px] leading-[30px] font-bold">
                Daily Selfie Vault
              </h2>
              <p className="font-handwritten text-[18px] font-semibold text-handwritten-ink">
                {selfies.length}{" "}
                {selfies.length === 1 ? "portrait" : "portraits"} saved
                privately
              </p>
            </div>

            {selfies.length >= 2 && (
              <motion.button
                whileTap={{ scale: 0.97 }}
                type="button"
                onClick={() => setIsTimelapseOpen(true)}
                className="inline-flex items-center gap-2 rounded-full zine-border zine-shadow-sm bg-forest text-on-forest px-5 py-2.5 text-[13px] font-bold hover:opacity-95"
              >
                <Play className="w-4 h-4 fill-current" />
                <span>Play Timelapse</span>
              </motion.button>
            )}
          </div>

          {isSelfiesLoading ? (
            <div className="grid grid-cols-3 md:grid-cols-5 gap-3 animate-pulse">
              {Array.from({ length: 5 }).map((_, i) => (
                <div
                  key={i}
                  className="aspect-[4/5] rounded-[8px] zine-border bg-card-surface"
                />
              ))}
            </div>
          ) : selfies.length === 0 ? (
            <section className="rounded-[14px] zine-border zine-shadow bg-card-surface p-8 text-center flex flex-col items-center gap-3">
              <div className="w-12 h-12 rounded-full zine-border bg-marigold text-on-marigold flex items-center justify-center">
                <Camera className="w-5 h-5" />
              </div>
              <h3 className="font-headline text-[22px] leading-[28px] font-bold">
                Your Daily Selfie Vault is waiting
              </h3>
              <p className="text-[13px] text-muted-ink max-w-md">
                Snap one quick daily portrait in Journal to build a private
                visual timelapse of your year.
              </p>
              <Link
                href="/journal"
                className="inline-flex items-center gap-1.5 rounded-full zine-border zine-shadow-sm bg-forest text-on-forest px-5 py-2 text-[12px] font-bold"
              >
                <span>Snap Today&apos;s Selfie</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </section>
          ) : (
            <div className="grid grid-cols-3 md:grid-cols-5 gap-3.5">
              {selfies.map((s, idx) => {
                const moodInfo = s.mood ? MOOD_STYLES[s.mood] : null;
                return (
                  <button
                    key={s.entry_date}
                    type="button"
                    onClick={() =>
                      setLightboxPhoto({
                        url: s.selfie_url,
                        caption: formatDisplayDate(s.entry_date),
                      })
                    }
                    className={`group bg-card-surface zine-border p-1.5 pb-2 rounded-[6px] zine-shadow-sm text-left transition-transform hover:rotate-0 ${
                      idx % 2 === 0 ? "-rotate-[1deg]" : "rotate-[1deg]"
                    }`}
                  >
                    <div className="relative aspect-square rounded-[4px] overflow-hidden zine-border">
                      <img
                        src={s.selfie_url}
                        alt={s.entry_date}
                        className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-300"
                      />
                    </div>
                    <div className="flex items-center justify-between pt-1 px-0.5">
                      <span className="font-handwritten text-[15px] font-semibold text-handwritten-ink tabular-nums">
                        {s.entry_date.slice(5)}
                      </span>
                      <span className="text-[11px] font-bold text-ink">
                        {moodInfo?.emoji || ""}
                        {s.day_score ? ` ${s.day_score}` : ""}
                      </span>
                    </div>
                  </button>
                );
              })}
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
              transition={{ duration: 0.24, ease: SILKY_EASE }}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-h-[85vh] overflow-y-auto rounded-t-[20px] border-t-[1.5px] border-outline graph-paper-bg p-5 pb-8 flex flex-col gap-3"
            >
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-bold uppercase tracking-wider text-muted-ink">
                  Page Reader
                </span>
                <button
                  type="button"
                  onClick={() => setMobileSheetOpen(false)}
                  aria-label="Close page reader"
                  className="w-8 h-8 rounded-full zine-border zine-shadow-sm bg-card-surface flex items-center justify-center"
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

      {/* Selfie Timelapse Modal */}
      <SelfieTimelapseModal
        isOpen={isTimelapseOpen}
        selfies={selfies}
        onClose={() => setIsTimelapseOpen(false)}
      />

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
              className="w-full max-w-2xl rounded-[14px] zine-border zine-shadow bg-card-surface p-4 flex flex-col gap-3 text-ink"
            >
              <div className="flex items-center justify-between">
                <span className="font-handwritten text-[18px] font-semibold text-handwritten-ink">
                  {lightboxPhoto.caption}
                </span>
                <button
                  type="button"
                  onClick={() => setLightboxPhoto(null)}
                  aria-label="Close photo"
                  className="w-8 h-8 rounded-full zine-border zine-shadow-sm bg-paper-bg flex items-center justify-center"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <div className="rounded-[10px] zine-border overflow-hidden bg-paper-bg max-h-[70vh] flex items-center justify-center">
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
