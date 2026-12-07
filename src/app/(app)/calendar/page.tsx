"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { AnimatePresence, motion } from "framer-motion";
import {
  Search,
  Lock,
  X,
  BookOpen,
  ArrowRight,
  Camera,
  Play,
  Star,
  Images,
  ChevronLeft,
  ChevronRight,
} from "lucide-react";
import { AppShell } from "@/components/shell/AppShell";
import { useAppContext } from "@/components/providers/AppProviders";
import { useSession } from "@/lib/auth-client";
import {
  formatDisplayDate,
  getLocalMonthKey,
  getLocalTodayKey,
  shiftMonthKey,
} from "@/lib/date-utils";
import { BookEntryItem, SelfieVaultItem } from "@/components/book/types";
import {
  CalendarViewMode,
  PhotoCalendarGrid,
} from "@/components/book/PhotoCalendarGrid";
import { BookPageReader } from "@/components/book/BookPageReader";
import { PhysicalDiaryReaderPage } from "@/components/book/PhysicalDiaryReaderPage";
import { SelfieTimelapseModal } from "@/components/book/SelfieTimelapseModal";
import { BucketListTab } from "@/components/book/BucketListTab";
import { VoiceBoxTab } from "@/components/book/VoiceBoxTab";
import {
  BOOK_MOOD_META,
  CanonicalMoodId,
  MoodFaceSvg,
  normalizeBookMood,
} from "@/components/book/MoodFaceSvg";
import { SILKY_EASE } from "@/components/shell/PageTransition";

type MemoriesTabId = "calendar" | "diary" | "selfies" | "bucket" | "voices";

const MEMORY_TABS: Array<{ id: MemoriesTabId; label: string }> = [
  { id: "calendar", label: "Calendar" },
  { id: "diary", label: "Diary" },
  { id: "selfies", label: "Selfies" },
  { id: "bucket", label: "Bucket List" },
  { id: "voices", label: "Voice Box" },
];

const MOOD_FILTERS: Array<{ id: CanonicalMoodId; label: string }> = [
  { id: "great", label: "Great" },
  { id: "good", label: "Good" },
  { id: "okay", label: "Okay" },
  { id: "low", label: "Low" },
  { id: "tough", label: "Tough" },
];

export default function MemoriesPage() {
  const { openAuthModal, toggleBlur } = useAppContext();
  const { data: session, isPending: sessionPending } = useSession();

  const [view, setView] = useState<MemoriesTabId>("calendar");
  const [calendarView, setCalendarView] = useState<CalendarViewMode>("photos");
  const [todayKey, setTodayKey] = useState("2026-12-07");
  const [monthKey, setMonthKey] = useState("2026-12");
  const [monthDirection, setMonthDirection] = useState<1 | -1>(1);
  const [selectedDate, setSelectedDate] = useState("2026-12-07");
  const [isDateInit, setIsDateInit] = useState(false);

  // Month cache for zero-glitch month switching
  const monthCacheRef = useRef<
    Map<string, { total: number; entries: BookEntryItem[] }>
  >(new Map());

  const [totalPages, setTotalPages] = useState(0);
  const [calendarEntries, setCalendarEntries] = useState<BookEntryItem[]>([]);
  const [isCalendarLoading, setIsCalendarLoading] = useState(true);
  const [mobileSheetOpen, setMobileSheetOpen] = useState(false);

  // Diary state
  const [feedEntries, setFeedEntries] = useState<BookEntryItem[]>([]);
  const [feedTotal, setFeedTotal] = useState(0);
  const [isFeedLoading, setIsFeedLoading] = useState(false);
  const [hasMoreFeed, setHasMoreFeed] = useState(false);
  const [moodFilter, setMoodFilter] = useState<string>("all");
  const [favoritesOnly, setFavoritesOnly] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [debouncedQuery, setDebouncedQuery] = useState("");
  const [activeDiaryIdx, setActiveDiaryIdx] = useState(0);

  // Selfies & Photos Vault state
  const [vaultMode, setVaultMode] = useState<"selfies" | "photos">("selfies");
  const [selfies, setSelfies] = useState<SelfieVaultItem[]>([]);
  const [allDayPhotos, setAllDayPhotos] = useState<
    Array<{ entry_date: string; url: string; caption: string }>
  >([]);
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
    }, 280);
    return () => clearTimeout(timer);
  }, [searchQuery]);

  const loadCalendar = useCallback(async (targetMonth: string) => {
    const cached = monthCacheRef.current.get(targetMonth);
    if (cached) {
      setTotalPages(cached.total);
      setCalendarEntries(cached.entries);
      setIsCalendarLoading(false);
    }

    try {
      const res = await fetch(
        `/api/book/calendar?month=${encodeURIComponent(targetMonth)}`
      );
      if (!res.ok) return;
      const data = (await res.json()) as {
        total_pages_written?: number;
        entries?: BookEntryItem[];
      };
      const entryList = data.entries ?? [];
      const total = data.total_pages_written ?? 0;
      monthCacheRef.current.set(targetMonth, { total, entries: entryList });
      setTotalPages(total);
      setCalendarEntries(entryList);

      // Silent prefetch of previous month
      const prevM = shiftMonthKey(targetMonth, -1);
      if (!monthCacheRef.current.has(prevM)) {
        fetch(`/api/book/calendar?month=${encodeURIComponent(prevM)}`)
          .then((r) =>
            r.ok
              ? (r.json() as Promise<{
                  total_pages_written?: number;
                  entries?: BookEntryItem[];
                }>)
              : null
          )
          .then((pData) => {
            if (pData?.entries) {
              monthCacheRef.current.set(prevM, {
                total: pData.total_pages_written ?? 0,
                entries: pData.entries,
              });
            }
          })
          .catch(() => {});
      }
    } finally {
      setIsCalendarLoading(false);
    }
  }, []);

  const loadDiary = useCallback(
    async (reset = true, offsetVal = 0) => {
      setIsFeedLoading(true);
      try {
        const params = new URLSearchParams({
          limit: "25",
          offset: String(offsetVal),
        });
        if (moodFilter !== "all") params.set("mood", moodFilter);
        if (favoritesOnly) params.set("favorites", "1");
        if (debouncedQuery.trim()) params.set("q", debouncedQuery.trim());

        const res = await fetch(`/api/book/entries?${params.toString()}`);
        if (!res.ok) return;
        const data = (await res.json()) as {
          entries?: BookEntryItem[];
          total?: number;
          hasMore?: boolean;
        };
        const nextList = data.entries ?? [];
        setFeedEntries((prev) => (reset ? nextList : [...prev, ...nextList]));
        if (reset) setActiveDiaryIdx(0);
        setFeedTotal(data.total ?? nextList.length);
        setHasMoreFeed(Boolean(data.hasMore));
      } finally {
        setIsFeedLoading(false);
      }
    },
    [moodFilter, favoritesOnly, debouncedQuery]
  );

  const loadSelfiesAndPhotos = useCallback(async () => {
    setIsSelfiesLoading(true);
    try {
      const [selfieRes, entriesRes] = await Promise.all([
        fetch("/api/calendar/selfies"),
        fetch("/api/book/entries?limit=100"),
      ]);
      if (selfieRes.ok) {
        const sData = (await selfieRes.json()) as {
          selfies?: SelfieVaultItem[];
        };
        setSelfies(sData.selfies ?? []);
      }
      if (entriesRes.ok) {
        const eData = (await entriesRes.json()) as {
          entries?: BookEntryItem[];
        };
        const collected: Array<{
          entry_date: string;
          url: string;
          caption: string;
        }> = [];
        for (const ent of eData.entries ?? []) {
          for (const p of ent.photos ?? []) {
            collected.push({
              entry_date: ent.entry_date,
              url: p.url,
              caption: p.caption || formatDisplayDate(ent.entry_date),
            });
          }
        }
        setAllDayPhotos(collected);
      }
    } finally {
      setIsSelfiesLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!isDateInit || sessionPending || !session?.user) {
      if (!sessionPending && !session?.user) setIsCalendarLoading(false);
      return;
    }
    loadCalendar(monthKey);
  }, [isDateInit, sessionPending, session?.user, monthKey, loadCalendar]);

  useEffect(() => {
    if (!session?.user || view !== "diary") return;
    loadDiary(true, 0);
  }, [session?.user, view, loadDiary]);

  useEffect(() => {
    if (!session?.user || view !== "selfies") return;
    loadSelfiesAndPhotos();
  }, [session?.user, view, loadSelfiesAndPhotos]);

  const handleToggleFavorite = async (dateKey: string) => {
    const updateEntryFav = (list: BookEntryItem[], nextFav: number) =>
      list.map((e) =>
        e.entry_date === dateKey ? { ...e, is_favorite: nextFav } : e
      );

    const curEntry =
      calendarEntries.find((e) => e.entry_date === dateKey) ||
      feedEntries.find((e) => e.entry_date === dateKey);
    const nextFav = curEntry?.is_favorite === 1 ? 0 : 1;

    setCalendarEntries((prev) => updateEntryFav(prev, nextFav));
    setFeedEntries((prev) => updateEntryFav(prev, nextFav));
    const targetM = dateKey.slice(0, 7);
    const cached = monthCacheRef.current.get(targetM);
    if (cached) {
      monthCacheRef.current.set(targetM, {
        ...cached,
        entries: updateEntryFav(cached.entries, nextFav),
      });
    }

    await fetch("/api/journal/favorite", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ date: dateKey }),
    });
  };

  const selectedEntry = useMemo(
    () =>
      calendarEntries.find((e) => e.entry_date === selectedDate) ?? null,
    [calendarEntries, selectedDate]
  );

  const filteredCalendarEntries = useMemo(() => {
    const q = debouncedQuery.trim().toLowerCase();
    if (!q) return calendarEntries;
    return calendarEntries.filter((e) =>
      [
        e.chapter_title || "",
        e.preview || "",
        e.diary_sections?.win || "",
        e.diary_sections?.memories_today || "",
        ...(e.diary_sections?.grateful || []),
      ]
        .join(" ")
        .toLowerCase()
        .includes(q)
    );
  }, [calendarEntries, debouncedQuery]);

  const handleSelectDate = (dateKey: string) => {
    setSelectedDate(dateKey);
    if (typeof window !== "undefined" && window.innerWidth < 1024) {
      setMobileSheetOpen(true);
    }
  };

  const handlePrevMonth = () => {
    setMonthDirection(-1);
    setMonthKey((m) => shiftMonthKey(m, -1));
  };

  const handleNextMonth = () => {
    setMonthDirection(1);
    setMonthKey((m) => shiftMonthKey(m, 1));
  };

  const handleJumpToday = () => {
    const tMonth = todayKey.slice(0, 7);
    if (tMonth !== monthKey) {
      setMonthDirection(tMonth > monthKey ? 1 : -1);
      setMonthKey(tMonth);
    }
    setSelectedDate(todayKey);
  };

  const jumpToDiaryPage = (idx: number) => {
    if (idx < 0 || idx >= feedEntries.length) return;
    setActiveDiaryIdx(idx);
    const target = document.getElementById(
      `diary-page-${feedEntries[idx].entry_date}`
    );
    target?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  return (
    <AppShell activeTab="calendar" title="MEMORIES" bandVariant="calendar">
      {/* Mobile Top Bar (< md) */}
      <header className="md:hidden flex items-center justify-between mb-3">
        <div className="flex items-baseline gap-2">
          <h1 className="font-headline text-[28px] leading-[34px] font-bold text-ink">
            Memories
          </h1>
          <span className="text-[12px] font-bold text-muted-ink tabular-nums">
            {totalPages} {totalPages === 1 ? "day" : "days"}
          </span>
        </div>
        <button
          type="button"
          onClick={toggleBlur}
          aria-label="Instant blur lock"
          className="inline-flex items-center justify-center w-9 h-9 rounded-full bg-card-surface text-ink zine-border zine-shadow-sm active:translate-x-[1px] active:translate-y-[1px] active:shadow-none transition-transform"
        >
          <Lock className="w-4 h-4" />
        </button>
      </header>

      {!sessionPending && !session?.user ? (
        <section className="rounded-[16px] bg-card-surface zine-border zine-shadow p-8 text-center flex flex-col items-center gap-4 max-w-lg mx-auto mt-6">
          <div className="w-12 h-12 rounded-full bg-rail-mint zine-border flex items-center justify-center">
            <BookOpen className="w-5 h-5 text-[#2D533E] dark:text-[#A8C98E]" />
          </div>
          <h2 className="font-headline text-[24px] font-bold text-ink">
            Your Memories Archive
          </h2>
          <p className="text-[14px] text-muted-ink">
            Sign in to browse your calendar, open diary pages, selfies, bucket
            list, and voice memories.
          </p>
          <button
            type="button"
            onClick={() => openAuthModal()}
            className="rounded-full bg-forest text-on-forest zine-border zine-shadow-sm px-6 py-2.5 text-[13px] font-bold hover:opacity-95"
          >
            Sign In to Open Memories
          </button>
        </section>
      ) : (
        <div className="flex flex-col gap-5">
          {/* Clean Top Header Bar: 5-Tab Switcher + Search */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            {/* 5-Tab Segmented Switcher */}
            <nav
              aria-label="Memories sections"
              className="flex items-center gap-1 overflow-x-auto no-scrollbar rounded-full bg-card-surface zine-border p-1 shrink-0"
            >
              {MEMORY_TABS.map((t) => {
                const active = view === t.id;
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setView(t.id)}
                    className={`relative rounded-full px-3.5 py-1.5 text-[12px] font-bold transition-colors whitespace-nowrap shrink-0 ${
                      active
                        ? "text-on-marigold"
                        : "text-muted-ink hover:text-ink"
                    }`}
                  >
                    {active && (
                      <motion.span
                        layoutId="memories-tab-pill"
                        transition={{ duration: 0.22, ease: SILKY_EASE }}
                        className="absolute inset-0 rounded-full bg-marigold border border-[#232721]"
                      />
                    )}
                    <span className="relative z-10">{t.label}</span>
                  </button>
                );
              })}
            </nav>

            {/* Clean Search Input */}
            {(view === "calendar" || view === "diary") && (
              <div className="relative w-full sm:w-[240px]">
                <Search className="w-3.5 h-3.5 text-muted-ink absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search memories..."
                  className="w-full rounded-full bg-card-surface zine-border pl-8 pr-3 py-1.5 text-[12.5px] text-ink placeholder:text-muted-ink/60 focus:outline-none"
                />
              </div>
            )}
          </div>

          {/* 1. CALENDAR TAB */}
          {view === "calendar" && (
            <div className="grid grid-cols-1 lg:grid-cols-[58fr_42fr] gap-5 md:gap-6 items-start">
              <div className="w-full">
                {isCalendarLoading && calendarEntries.length === 0 ? (
                  <div className="h-[380px] rounded-[16px] zine-border bg-card-surface animate-pulse" />
                ) : (
                  <PhotoCalendarGrid
                    monthKey={monthKey}
                    monthDirection={monthDirection}
                    selectedDate={selectedDate}
                    todayKey={todayKey}
                    entries={filteredCalendarEntries}
                    calendarView={calendarView}
                    onChangeCalendarView={setCalendarView}
                    onSelectDate={handleSelectDate}
                    onPrevMonth={handlePrevMonth}
                    onNextMonth={handleNextMonth}
                    onJumpToday={handleJumpToday}
                  />
                )}
              </div>

              {/* Desktop Right-Side Day Reader */}
              <div className="hidden lg:block sticky top-6">
                <BookPageReader
                  selectedDate={selectedDate}
                  entry={selectedEntry}
                  onToggleFavorite={handleToggleFavorite}
                  onOpenPhoto={(url, caption) =>
                    setLightboxPhoto({ url, caption })
                  }
                />
              </div>
            </div>
          )}

          {/* 2. DIARY TAB — Real Always-Open Physical Spiral Diary */}
          {view === "diary" && (
            <div className="flex flex-col gap-5 max-w-4xl mx-auto w-full">
              {/* Compact Zine Filter & Page-Jump Bar */}
              <div className="flex flex-col gap-3">
                <div className="flex flex-wrap items-center justify-between gap-2.5">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        setMoodFilter("all");
                        setFavoritesOnly(false);
                      }}
                      className={`rounded-full zine-border px-3 py-1 text-[11.5px] font-bold transition-colors ${
                        moodFilter === "all" && !favoritesOnly
                          ? "bg-marigold text-on-marigold"
                          : "bg-card-surface text-muted-ink hover:text-ink"
                      }`}
                    >
                      All
                    </button>

                    <button
                      type="button"
                      onClick={() => setFavoritesOnly((f) => !f)}
                      className={`inline-flex items-center gap-1 rounded-full zine-border px-3 py-1 text-[11.5px] font-bold transition-colors ${
                        favoritesOnly
                          ? "bg-[#F4CE65] text-[#232721]"
                          : "bg-card-surface text-muted-ink hover:text-ink"
                      }`}
                    >
                      <Star
                        className={`w-3 h-3 ${favoritesOnly ? "fill-current" : ""}`}
                      />
                      <span>Favorites</span>
                    </button>

                    {MOOD_FILTERS.map((m) => {
                      const active = moodFilter === m.id;
                      const meta = BOOK_MOOD_META[m.id];
                      return (
                        <button
                          key={m.id}
                          type="button"
                          onClick={() => setMoodFilter(active ? "all" : m.id)}
                          style={
                            active ? { backgroundColor: meta.bg } : undefined
                          }
                          className={`inline-flex items-center gap-1.5 rounded-full zine-border px-3 py-1 text-[11.5px] font-bold transition-colors ${
                            active
                              ? "text-[#232721]"
                              : "bg-card-surface text-muted-ink hover:text-ink"
                          }`}
                        >
                          <MoodFaceSvg mood={m.id} className="w-3.5 h-3.5" />
                          <span>{m.label}</span>
                        </button>
                      );
                    })}
                  </div>

                  <span className="text-[12px] font-bold text-muted-ink tabular-nums">
                    Showing {feedEntries.length}
                    {feedTotal > feedEntries.length ? ` of ${feedTotal}` : ""}{" "}
                    {feedEntries.length === 1 ? "diary page" : "diary pages"}
                  </span>
                </div>

                {/* Page-Flip / Quick Jump Bar when multiple pages exist */}
                {feedEntries.length > 1 && (
                  <div className="flex flex-wrap items-center justify-between gap-2 rounded-[12px] bg-card-surface zine-border px-3 py-2">
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        disabled={activeDiaryIdx >= feedEntries.length - 1}
                        onClick={() => jumpToDiaryPage(activeDiaryIdx + 1)}
                        className="inline-flex items-center gap-1 rounded-full bg-paper-bg zine-border px-2.5 py-1 text-[11px] font-bold text-ink disabled:opacity-40 hover:bg-rail-butter/60"
                      >
                        <ChevronLeft className="w-3 h-3" />
                        <span>Older Page</span>
                      </button>

                      <span className="px-2 text-[12px] font-bold text-ink tabular-nums">
                        {formatDisplayDate(
                          feedEntries[activeDiaryIdx]?.entry_date ??
                            feedEntries[0].entry_date
                        )}
                      </span>

                      <button
                        type="button"
                        disabled={activeDiaryIdx <= 0}
                        onClick={() => jumpToDiaryPage(activeDiaryIdx - 1)}
                        className="inline-flex items-center gap-1 rounded-full bg-paper-bg zine-border px-2.5 py-1 text-[11px] font-bold text-ink disabled:opacity-40 hover:bg-rail-butter/60"
                      >
                        <span>Newer Page</span>
                        <ChevronRight className="w-3 h-3" />
                      </button>
                    </div>

                    <div className="flex items-center gap-1 overflow-x-auto no-scrollbar">
                      {feedEntries.slice(0, 6).map((ent, idx) => (
                        <button
                          key={ent.entry_date}
                          type="button"
                          onClick={() => jumpToDiaryPage(idx)}
                          className={`rounded-full px-2.5 py-0.5 text-[10.5px] font-bold tabular-nums whitespace-nowrap transition-colors ${
                            activeDiaryIdx === idx
                              ? "bg-sage text-on-sage border border-[#232721]"
                              : "bg-paper-bg text-muted-ink hover:text-ink border border-paper-grid"
                          }`}
                        >
                          {ent.entry_date.slice(5)}
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              {isFeedLoading && feedEntries.length === 0 ? (
                <div className="flex flex-col gap-6">
                  <div className="h-72 rounded-[18px] zine-border bg-card-surface animate-pulse" />
                  <div className="h-72 rounded-[18px] zine-border bg-card-surface animate-pulse" />
                </div>
              ) : feedEntries.length === 0 ? (
                <div className="rounded-[16px] bg-card-surface zine-border zine-shadow p-8 text-center flex flex-col items-center gap-2">
                  <BookOpen className="w-6 h-6 text-muted-ink" />
                  <p className="font-headline text-[18px] font-bold text-ink">
                    No diary pages match this filter
                  </p>
                  <p className="text-[13px] text-muted-ink">
                    Try clearing your search or choosing &ldquo;All&rdquo;.
                  </p>
                </div>
              ) : (
                <div className="flex flex-col gap-8">
                  {feedEntries.map((ent) => (
                    <PhysicalDiaryReaderPage
                      key={ent.entry_date}
                      entry={ent}
                      onToggleFavorite={handleToggleFavorite}
                      onOpenPhoto={(url, caption) =>
                        setLightboxPhoto({ url, caption })
                      }
                    />
                  ))}
                </div>
              )}

              {hasMoreFeed && (
                <div className="flex justify-center pt-2">
                  <button
                    type="button"
                    disabled={isFeedLoading}
                    onClick={() => loadDiary(false, feedEntries.length)}
                    className="rounded-full bg-card-surface zine-border zine-shadow-sm px-5 py-2 text-[12px] font-bold text-ink hover:bg-rail-butter"
                  >
                    {isFeedLoading ? "Loading..." : "Load Older Pages"}
                  </button>
                </div>
              )}
            </div>
          )}

          {/* 3. SELFIES & PHOTOS VAULT TAB */}
          {view === "selfies" && (
            <div className="flex flex-col gap-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="inline-flex items-center rounded-full bg-card-surface zine-border p-1 gap-1">
                  <button
                    type="button"
                    onClick={() => setVaultMode("selfies")}
                    className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1 text-[12px] font-bold transition-colors ${
                      vaultMode === "selfies"
                        ? "bg-marigold text-on-marigold border border-[#232721]"
                        : "text-muted-ink hover:text-ink"
                    }`}
                  >
                    <Camera className="w-3.5 h-3.5" />
                    <span>Daily Selfies ({selfies.length})</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setVaultMode("photos")}
                    className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1 text-[12px] font-bold transition-colors ${
                      vaultMode === "photos"
                        ? "bg-marigold text-on-marigold border border-[#232721]"
                        : "text-muted-ink hover:text-ink"
                    }`}
                  >
                    <Images className="w-3.5 h-3.5" />
                    <span>All Day Photos ({allDayPhotos.length})</span>
                  </button>
                </div>

                {vaultMode === "selfies" && selfies.length > 0 && (
                  <motion.button
                    whileTap={{ scale: 0.96 }}
                    type="button"
                    onClick={() => setIsTimelapseOpen(true)}
                    className="inline-flex items-center gap-1.5 rounded-full bg-forest text-on-forest zine-border zine-shadow-sm px-4 py-2 text-[12px] font-bold hover:opacity-95"
                  >
                    <Play className="w-3.5 h-3.5 fill-current" />
                    <span>Play Timelapse</span>
                  </motion.button>
                )}
              </div>

              {isSelfiesLoading ? (
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  <div className="aspect-square rounded-[12px] zine-border bg-card-surface animate-pulse" />
                  <div className="aspect-square rounded-[12px] zine-border bg-card-surface animate-pulse" />
                  <div className="aspect-square rounded-[12px] zine-border bg-card-surface animate-pulse" />
                  <div className="aspect-square rounded-[12px] zine-border bg-card-surface animate-pulse" />
                </div>
              ) : vaultMode === "selfies" ? (
                selfies.length === 0 ? (
                  <div className="rounded-[16px] bg-card-surface zine-border zine-shadow p-8 text-center flex flex-col items-center gap-3">
                    <Camera className="w-7 h-7 text-[#E05A7A]" />
                    <h3 className="font-headline text-[19px] font-bold text-ink">
                      No daily selfies yet
                    </h3>
                    <p className="text-[13px] text-muted-ink max-w-sm">
                      Snap a quick selfie in Journal to build your visual
                      timelapse across the year.
                    </p>
                    <Link
                      href="/journal"
                      className="inline-flex items-center gap-1.5 rounded-full bg-forest text-on-forest zine-border px-4 py-2 text-[12px] font-bold"
                    >
                      <span>Open Journal</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </Link>
                  </div>
                ) : (
                  <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3.5">
                    {selfies.map((s) => {
                      const mood = normalizeBookMood(s.mood);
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
                          className="rounded-[12px] bg-card-surface zine-border zine-shadow-sm p-2 pb-3 flex flex-col gap-2 group text-left"
                        >
                          <div className="aspect-square w-full rounded-[8px] overflow-hidden bg-paper-bg">
                            <img
                              src={s.selfie_url}
                              alt={`Selfie on ${s.entry_date}`}
                              loading="lazy"
                              className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-200"
                            />
                          </div>
                          <div className="flex items-center justify-between gap-1 px-0.5">
                            <span className="font-handwriting text-[15px] font-semibold text-ink truncate">
                              {formatDisplayDate(s.entry_date)}
                            </span>
                            {mood && (
                              <MoodFaceSvg
                                mood={mood}
                                className="w-4 h-4 shrink-0"
                              />
                            )}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                )
              ) : allDayPhotos.length === 0 ? (
                <div className="rounded-[16px] bg-card-surface zine-border zine-shadow p-8 text-center flex flex-col items-center gap-3">
                  <Images className="w-7 h-7 text-[#EA7C30]" />
                  <h3 className="font-headline text-[19px] font-bold text-ink">
                    No day photos yet
                  </h3>
                  <p className="text-[13px] text-muted-ink max-w-sm">
                    Add up to 4 memory photos on any day in Journal and they
                    will all appear here.
                  </p>
                </div>
              ) : (
                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3.5">
                  {allDayPhotos.map((p, idx) => (
                    <button
                      key={`${p.url}-${idx}`}
                      type="button"
                      onClick={() =>
                        setLightboxPhoto({ url: p.url, caption: p.caption })
                      }
                      className="rounded-[12px] bg-card-surface zine-border zine-shadow-sm p-2 pb-3 flex flex-col gap-1.5 group text-left"
                    >
                      <div className="aspect-square w-full rounded-[8px] overflow-hidden bg-paper-bg">
                        <img
                          src={p.url}
                          alt={p.caption}
                          loading="lazy"
                          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-200"
                        />
                      </div>
                      <span className="font-handwriting text-[14px] text-ink truncate px-0.5">
                        {p.caption}
                      </span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* 4. BUCKET LIST TAB */}
          {view === "bucket" && (
            <BucketListTab
              onOpenPhoto={(url, caption) => setLightboxPhoto({ url, caption })}
            />
          )}

          {/* 5. VOICE BOX TAB */}
          {view === "voices" && <VoiceBoxTab />}
        </div>
      )}

      {/* Mobile Slide-Up Day Reader Sheet */}
      <AnimatePresence>
        {mobileSheetOpen && (
          <motion.div
            key="mobile-day-backdrop"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.18, ease: SILKY_EASE }}
            onClick={() => setMobileSheetOpen(false)}
            className="lg:hidden fixed inset-0 z-50 bg-black/50 backdrop-blur-[2px] flex items-end"
          >
            <motion.div
              key="mobile-day-sheet"
              initial={{ y: "100%" }}
              animate={{ y: 0 }}
              exit={{ y: "100%" }}
              transition={{ duration: 0.26, ease: SILKY_EASE }}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-h-[85vh] overflow-y-auto rounded-t-[24px] bg-paper-bg zine-border p-4 pb-8 flex flex-col gap-3"
            >
              <div className="flex items-center justify-between">
                <span className="w-10 h-1 rounded-full bg-paper-grid mx-auto" />
                <button
                  type="button"
                  onClick={() => setMobileSheetOpen(false)}
                  aria-label="Close day reader"
                  className="w-8 h-8 rounded-full bg-card-surface zine-border flex items-center justify-center"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <BookPageReader
                selectedDate={selectedDate}
                entry={selectedEntry}
                onToggleFavorite={handleToggleFavorite}
                onOpenPhoto={(url, caption) =>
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
            key="photo-lightbox-backdrop"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.18, ease: SILKY_EASE }}
            onClick={() => setLightboxPhoto(null)}
            className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
            role="dialog"
            aria-modal="true"
          >
            <motion.div
              key="photo-lightbox-dialog"
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              transition={{ duration: 0.2, ease: SILKY_EASE }}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-xl rounded-[16px] bg-card-surface zine-border zine-shadow p-4 flex flex-col gap-3"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="font-handwriting text-[18px] font-semibold text-ink truncate">
                  {lightboxPhoto.caption}
                </span>
                <button
                  type="button"
                  onClick={() => setLightboxPhoto(null)}
                  aria-label="Close photo"
                  className="w-8 h-8 rounded-full bg-paper-bg zine-border flex items-center justify-center shrink-0"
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
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </AppShell>
  );
}
