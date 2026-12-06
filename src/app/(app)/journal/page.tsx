"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  Camera,
  EyeOff,
  PenLine,
  ChevronLeft,
  ChevronRight,
  Trash2,
  RefreshCw,
  Maximize2,
  Lock,
  AlertCircle,
  Sparkles,
  Loader2,
  SlidersHorizontal,
  Plus,
  Minus,
  Check,
  X,
  Smile,
  Moon,
  Smartphone,
} from "lucide-react";
import { AppShell } from "@/components/shell/AppShell";
import { useAppContext } from "@/components/providers/AppProviders";
import { useSession } from "@/lib/auth-client";
import {
  addDaysToDateKey,
  formatDisplayDate,
  getIsoWeekNumber,
  getLocalTodayKey,
  getWeekDatesForDateKey,
} from "@/lib/date-utils";
import { compressImageToWebp } from "@/lib/image-compress";
import { VoiceRecorderWidget } from "@/components/today/VoiceRecorderWidget";
import { InlineAudioPlayer } from "@/components/today/InlineAudioPlayer";
import { JournalModuleCustomizer } from "@/components/journal/JournalModuleCustomizer";
import { parseJournalModules } from "@/lib/journal-modules";
import { AddHabitModal } from "@/components/habits/AddHabitModal";
import {
  AchievementToast,
  UnlockedBadgeBanner,
} from "@/components/ui/AchievementToast";
import { SILKY_EASE } from "@/components/shell/PageTransition";

interface PhotoMemoryItem {
  key: string;
  url: string;
  caption?: string;
}

interface JournalHabitItem {
  id: string;
  name: string;
  emoji: string;
  color_tint: string;
  is_completed: number;
}

interface JournalEntryPayload {
  id?: string;
  entry_date: string;
  chapter_title: string | null;
  raw_content: string | null;
  cleaned_content: string | null;
  highlight_line: string | null;
  mood: string | null;
  activity_tags?: string[];
  day_score: number | null;
  sleep_hours: number | null;
  screen_time_min: number | null;
  selfie_url: string | null;
  photos: PhotoMemoryItem[];
  audio_url: string | null;
  audio_duration_sec: number | null;
  silent_paper: number;
}

interface JournalDayResponse {
  date: string;
  entry: JournalEntryPayload | null;
  habits: JournalHabitItem[];
  savedDates: string[];
  globalSilentPaper: boolean;
}

const MOOD_OPTIONS = [
  { id: "radiant", label: "Radiant", emoji: "😄", bg: "#FBE29D" },
  { id: "calm", label: "Calm", emoji: "😌", bg: "#C5E3D3" },
  { id: "okay", label: "Okay", emoji: "🙂", bg: "#DDD4EE" },
  { id: "heavy", label: "Heavy", emoji: "😔", bg: "#E5E0D8" },
  { id: "stressed", label: "Stressed", emoji: "😣", bg: "#F5C6C2" },
] as const;

const FIELD_LABELS: Record<string, string> = {
  mood: "Mood",
  day_score: "Day Score",
  sleep: "Sleep",
  screen_time: "Screen Time",
  habits: "Habits",
  story: "Story",
};

function getScoreLabel(score: number): string {
  if (score >= 9) return "Peak Day";
  if (score >= 7) return "Great Day";
  if (score >= 5) return "Steady Day";
  return "Tough Day";
}

export default function JournalPage() {
  const {
    resolvedTheme,
    openAuthModal,
    cloudSettings,
    settingsLoaded,
    toggleBlur,
  } = useAppContext();
  const { data: session, isPending: sessionPending } = useSession();

  const [todayKey, setTodayKey] = useState("2026-12-05");
  const [selectedDate, setSelectedDate] = useState("2026-12-05");
  const [isDateInitialized, setIsDateInitialized] = useState(false);
  const [isCustomizing, setIsCustomizing] = useState(false);
  const [recordPromptActive, setRecordPromptActive] = useState(false);
  const [inspirationPrompt, setInspirationPrompt] = useState<string | null>(
    null
  );

  // Client cache for zero-glitch date switching
  const dayCacheRef = useRef<Map<string, JournalDayResponse>>(new Map());
  const [isInitialLoad, setIsInitialLoad] = useState(true);
  const [isFetchingDate, setIsFetchingDate] = useState(false);

  // Active Day State
  const [savedDates, setSavedDates] = useState<string[]>([]);
  const [habitsList, setHabitsList] = useState<JournalHabitItem[]>([]);
  const [chapterTitle, setChapterTitle] = useState("");
  const [rawContent, setRawContent] = useState("");
  const [cleanedContent, setCleanedContent] = useState<string | null>(null);
  const [contentViewMode, setContentViewMode] = useState<"raw" | "cleaned">("raw");
  const [highlightLine, setHighlightLine] = useState("");
  const [mood, setMood] = useState<string | null>(null);
  const [dayScore, setDayScore] = useState<number | null>(null);
  const [sleepHours, setSleepHours] = useState<number | null>(null);
  const [screenTimeMin, setScreenTimeMin] = useState<number | null>(null);
  const [selfieUrl, setSelfieUrl] = useState<string | null>(null);
  const [photos, setPhotos] = useState<PhotoMemoryItem[]>([]);
  const [audioUrl, setAudioUrl] = useState<string | null>(null);
  const [audioDurationSec, setAudioDurationSec] = useState<number | null>(null);
  const [silentPaper, setSilentPaper] = useState<number>(0);
  const [globalSilentPaper, setGlobalSilentPaper] = useState<boolean>(false);

  // UI Feedback States
  const [saveState, setSaveState] = useState<"idle" | "saving" | "saved">("idle");
  const [toastError, setToastError] = useState<string | null>(null);
  const [autoFillBanner, setAutoFillBanner] = useState<string | null>(null);
  const [highlightedFields, setHighlightedFields] = useState<Set<string>>(
    new Set()
  );
  const [unlockedToast, setUnlockedToast] = useState<UnlockedBadgeBanner[]>([]);

  // Media / Modals
  const [isUploadingAudio, setIsUploadingAudio] = useState(false);
  const [isUploadingSelfie, setIsUploadingSelfie] = useState(false);
  const [isUploadingPhoto, setIsUploadingPhoto] = useState(false);
  const [isCleaningUp, setIsCleaningUp] = useState(false);
  const [isAddHabitOpen, setIsAddHabitOpen] = useState(false);
  const [lightbox, setLightbox] = useState<{
    url: string;
    caption: string;
  } | null>(null);

  const selfieInputRef = useRef<HTMLInputElement | null>(null);
  const photoInputRef = useRef<HTMLInputElement | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const isHydratingRef = useRef(false);

  const activeModules = useMemo(
    () => parseJournalModules(cloudSettings.journal_modules_json),
    [cloudSettings.journal_modules_json]
  );

  const hasModule = useCallback(
    (key: string) => activeModules.includes(key as never),
    [activeModules]
  );

  useEffect(() => {
    const localToday = getLocalTodayKey();
    setTodayKey(localToday);
    const params = new URLSearchParams(window.location.search);
    const paramDate = params.get("date");
    if (paramDate && /^\d{4}-\d{2}-\d{2}$/.test(paramDate)) {
      setSelectedDate(paramDate);
    } else {
      setSelectedDate(localToday);
    }
    if (params.get("record") === "1") {
      setRecordPromptActive(true);
    }
    const paramPrompt = params.get("prompt");
    if (paramPrompt && paramPrompt.trim()) {
      setInspirationPrompt(paramPrompt.trim());
    }
    setIsDateInitialized(true);
  }, []);

  const showError = useCallback((msg: string) => {
    setToastError(msg);
    setTimeout(() => {
      setToastError((prev) => (prev === msg ? null : prev));
    }, 4500);
  }, []);

  const showBadges = useCallback((badges?: UnlockedBadgeBanner[]) => {
    if (!badges || badges.length === 0) return;
    setUnlockedToast(badges);
    setTimeout(() => setUnlockedToast([]), 4500);
  }, []);

  const resizeTextarea = useCallback(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.max(120, el.scrollHeight)}px`;
  }, []);

  useEffect(() => {
    resizeTextarea();
  }, [rawContent, resizeTextarea]);

  const applyPayloadToState = useCallback((data: JournalDayResponse) => {
    isHydratingRef.current = true;
    const e = data.entry;
    setChapterTitle(e?.chapter_title ?? "");
    setRawContent(e?.raw_content ?? "");
    setCleanedContent(e?.cleaned_content ?? null);
    setContentViewMode(e?.cleaned_content ? "cleaned" : "raw");
    setHighlightLine(e?.highlight_line ?? "");
    setMood(e?.mood ?? null);
    setDayScore(e?.day_score ?? null);
    setSleepHours(e?.sleep_hours ?? null);
    setScreenTimeMin(e?.screen_time_min ?? null);
    setSelfieUrl(e?.selfie_url ?? null);
    setPhotos(e?.photos ?? []);
    setAudioUrl(e?.audio_url ?? null);
    setAudioDurationSec(e?.audio_duration_sec ?? null);
    setSilentPaper(e?.silent_paper ?? 0);
    setGlobalSilentPaper(Boolean(data.globalSilentPaper));
    setHabitsList(data.habits ?? []);
    setSavedDates(data.savedDates ?? []);
    setSaveState("idle");
    setTimeout(() => {
      isHydratingRef.current = false;
    }, 40);
  }, []);

  const fetchDayPayload = useCallback(
    async (dateKey: string): Promise<JournalDayResponse | null> => {
      try {
        const res = await fetch(
          `/api/journal?date=${encodeURIComponent(dateKey)}`
        );
        if (!res.ok) return null;
        const json = (await res.json()) as JournalDayResponse;
        dayCacheRef.current.set(dateKey, json);
        return json;
      } catch {
        return null;
      }
    },
    []
  );

  const loadDate = useCallback(
    async (dateKey: string) => {
      const cached = dayCacheRef.current.get(dateKey);
      if (cached) {
        applyPayloadToState(cached);
        setIsInitialLoad(false);
      } else {
        setIsFetchingDate(true);
      }

      const fresh = await fetchDayPayload(dateKey);
      if (fresh) {
        applyPayloadToState(fresh);
      }
      setIsInitialLoad(false);
      setIsFetchingDate(false);

      // Silent prefetch of adjacent dates
      const prevKey = addDaysToDateKey(dateKey, -1);
      const nextKey = addDaysToDateKey(dateKey, 1);
      if (!dayCacheRef.current.has(prevKey)) fetchDayPayload(prevKey);
      if (!dayCacheRef.current.has(nextKey)) fetchDayPayload(nextKey);
    },
    [applyPayloadToState, fetchDayPayload]
  );

  useEffect(() => {
    if (!isDateInitialized || sessionPending) return;
    if (!session?.user) {
      setIsInitialLoad(false);
      return;
    }
    loadDate(selectedDate);
  }, [isDateInitialized, sessionPending, session?.user, selectedDate, loadDate]);

  const persistJournal = useCallback(
    async (
      overrides?: Partial<{
        chapter_title: string;
        raw_content: string;
        highlight_line: string;
        mood: string | null;
        day_score: number | null;
        sleep_hours: number | null;
        screen_time_min: number | null;
        silent_paper: number;
      }>
    ) => {
      if (!session?.user || isHydratingRef.current) return;

      const payload = {
        entry_date: selectedDate,
        chapter_title: overrides?.chapter_title ?? chapterTitle,
        raw_content: overrides?.raw_content ?? rawContent,
        highlight_line: overrides?.highlight_line ?? highlightLine,
        mood: overrides?.mood !== undefined ? overrides.mood : mood,
        day_score:
          overrides?.day_score !== undefined ? overrides.day_score : dayScore,
        sleep_hours:
          overrides?.sleep_hours !== undefined
            ? overrides.sleep_hours
            : sleepHours,
        screen_time_min:
          overrides?.screen_time_min !== undefined
            ? overrides.screen_time_min
            : screenTimeMin,
        silent_paper:
          overrides?.silent_paper !== undefined
            ? overrides.silent_paper
            : silentPaper,
      };

      setSaveState("saving");
      try {
        const res = await fetch("/api/journal", {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        });
        const data = (await res.json()) as {
          ok?: boolean;
          newly_unlocked_badges?: UnlockedBadgeBanner[];
        };
        if (!res.ok) throw new Error("Save failed");
        setSaveState("saved");
        setSavedDates((prev) =>
          prev.includes(selectedDate) ? prev : [...prev, selectedDate]
        );
        showBadges(data.newly_unlocked_badges);
        // Update cache silently
        fetchDayPayload(selectedDate);
      } catch {
        setSaveState("idle");
        showError("Could not auto-save your changes.");
      }
    },
    [
      session?.user,
      selectedDate,
      chapterTitle,
      rawContent,
      highlightLine,
      mood,
      dayScore,
      sleepHours,
      screenTimeMin,
      silentPaper,
      showBadges,
      showError,
      fetchDayPayload,
    ]
  );

  const scheduleAutoSave = useCallback(
    (
      overrides?: Partial<{
        chapter_title: string;
        raw_content: string;
        highlight_line: string;
      }>
    ) => {
      if (debounceRef.current) clearTimeout(debounceRef.current);
      setSaveState("saving");
      debounceRef.current = setTimeout(() => {
        persistJournal(overrides);
      }, 800);
    },
    [persistJournal]
  );

  const handleSelectDate = (dateKey: string) => {
    if (debounceRef.current) {
      clearTimeout(debounceRef.current);
      debounceRef.current = null;
    }
    setAutoFillBanner(null);
    setSelectedDate(dateKey);
  };

  const handleToggleHabit = async (habitId: string) => {
    const prev = habitsList;
    setHabitsList((list) =>
      list.map((h) =>
        h.id === habitId
          ? { ...h, is_completed: h.is_completed === 1 ? 0 : 1 }
          : h
      )
    );
    try {
      const res = await fetch("/api/habits/toggle", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ habit_id: habitId, log_date: selectedDate }),
      });
      const json = (await res.json()) as {
        newly_unlocked_badges?: UnlockedBadgeBanner[];
      };
      if (!res.ok) throw new Error("Failed");
      showBadges(json.newly_unlocked_badges);
      fetchDayPayload(selectedDate);
    } catch {
      setHabitsList(prev);
      showError("Could not toggle habit.");
    }
  };

  // Hero "Speak Once, Fill Everything" handler
  const handleVoiceDayCaptured = async (
    blob: Blob,
    durationSec: number,
    mimeType: string
  ) => {
    setIsUploadingAudio(true);
    setRecordPromptActive(false);
    try {
      const ext = mimeType.includes("mp4") ? "m4a" : "webm";
      const file = new File([blob], `voice-day.${ext}`, { type: mimeType });
      const formData = new FormData();
      formData.append("file", file);
      formData.append("entry_date", selectedDate);
      formData.append("duration_sec", String(durationSec));

      const res = await fetch("/api/ai/voice-day", {
        method: "POST",
        body: formData,
      });
      const data = (await res.json()) as {
        audio_url?: string;
        silent_paper?: boolean;
        ai_skipped_reason?: string;
        filled_fields?: string[];
        newly_unlocked_badges?: UnlockedBadgeBanner[];
        error?: string;
      };
      if (!res.ok) throw new Error(data.error || "Voice check-in failed.");

      if (data.audio_url) {
        setAudioUrl(data.audio_url);
        setAudioDurationSec(durationSec);
      }

      if (data.silent_paper && data.ai_skipped_reason) {
        showError(data.ai_skipped_reason);
      } else if (data.filled_fields && data.filled_fields.length > 0) {
        const labels = data.filled_fields
          .map((f) => FIELD_LABELS[f] || f)
          .join(", ");
        setAutoFillBanner(`✨ Auto-filled: ${labels}`);
        setHighlightedFields(new Set(data.filled_fields));
        setTimeout(() => setHighlightedFields(new Set()), 2600);
      }

      showBadges(data.newly_unlocked_badges);
      const refreshed = await fetchDayPayload(selectedDate);
      if (refreshed) applyPayloadToState(refreshed);
    } catch (err) {
      showError(
        err instanceof Error ? err.message : "Could not save voice check-in."
      );
    } finally {
      setIsUploadingAudio(false);
    }
  };

  const handleDeleteAudio = async () => {
    try {
      const res = await fetch(
        `/api/media/audio?date=${encodeURIComponent(selectedDate)}`,
        { method: "DELETE" }
      );
      if (!res.ok) throw new Error("Failed");
      setAudioUrl(null);
      setAudioDurationSec(null);
      fetchDayPayload(selectedDate);
    } catch {
      showError("Could not remove audio clip.");
    }
  };

  const handleSelfieUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setIsUploadingSelfie(true);
    try {
      const compressed = await compressImageToWebp(file, 1400, 1024 * 1024);
      const fd = new FormData();
      fd.append("file", compressed);
      fd.append("date", selectedDate);
      const res = await fetch("/api/media/selfie", { method: "POST", body: fd });
      const data = (await res.json()) as {
        selfie_url?: string;
        newly_unlocked_badges?: UnlockedBadgeBanner[];
        error?: string;
      };
      if (!res.ok || !data.selfie_url) {
        throw new Error(data.error || "Upload failed");
      }
      setSelfieUrl(data.selfie_url);
      showBadges(data.newly_unlocked_badges);
      fetchDayPayload(selectedDate);
    } catch (err) {
      showError(err instanceof Error ? err.message : "Could not upload selfie.");
    } finally {
      setIsUploadingSelfie(false);
    }
  };

  const handleDeleteSelfie = async () => {
    try {
      const res = await fetch(
        `/api/media/selfie?date=${encodeURIComponent(selectedDate)}`,
        { method: "DELETE" }
      );
      if (!res.ok) throw new Error("Failed");
      setSelfieUrl(null);
      fetchDayPayload(selectedDate);
    } catch {
      showError("Could not remove selfie.");
    }
  };

  const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setIsUploadingPhoto(true);
    try {
      const compressed = await compressImageToWebp(file, 1600, 1024 * 1024);
      const fd = new FormData();
      fd.append("file", compressed);
      fd.append("date", selectedDate);
      const res = await fetch("/api/media/photos", { method: "POST", body: fd });
      const data = (await res.json()) as {
        photos?: PhotoMemoryItem[];
        error?: string;
      };
      if (!res.ok || !data.photos) {
        throw new Error(data.error || "Upload failed");
      }
      setPhotos(data.photos);
      fetchDayPayload(selectedDate);
    } catch (err) {
      showError(err instanceof Error ? err.message : "Could not upload photo.");
    } finally {
      setIsUploadingPhoto(false);
    }
  };

  const handleUpdatePhotoCaption = async (key: string, caption: string) => {
    try {
      const res = await fetch("/api/media/photos", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ date: selectedDate, key, caption }),
      });
      const data = (await res.json()) as { photos?: PhotoMemoryItem[] };
      if (res.ok && data.photos) setPhotos(data.photos);
    } catch {
      // ignore
    }
  };

  const handleDeletePhoto = async (key: string) => {
    try {
      const res = await fetch(
        `/api/media/photos?date=${encodeURIComponent(
          selectedDate
        )}&key=${encodeURIComponent(key)}`,
        { method: "DELETE" }
      );
      const data = (await res.json()) as { photos?: PhotoMemoryItem[] };
      if (res.ok && data.photos) setPhotos(data.photos);
      fetchDayPayload(selectedDate);
    } catch {
      showError("Could not remove photo.");
    }
  };

  const handleCleanUp = async () => {
    if (isCleaningUp || silentPaper === 1 || globalSilentPaper) return;
    setIsCleaningUp(true);
    try {
      await persistJournal();
      const res = await fetch("/api/ai/cleanup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ date: selectedDate }),
      });
      const data = (await res.json()) as {
        entry?: { cleanedContent?: string | null; chapterTitle?: string | null };
        error?: string;
      };
      if (!res.ok || !data.entry) {
        showError(data.error || "Could not tidy your entry right now.");
        return;
      }
      setCleanedContent(data.entry.cleanedContent ?? null);
      if (data.entry.chapterTitle) setChapterTitle(data.entry.chapterTitle);
      setContentViewMode("cleaned");
    } catch {
      showError("Could not tidy your entry right now.");
    } finally {
      setIsCleaningUp(false);
    }
  };

  const weekDays = useMemo(
    () => getWeekDatesForDateKey(selectedDate),
    [selectedDate]
  );
  const displayDate = useMemo(
    () => formatDisplayDate(selectedDate),
    [selectedDate]
  );
  const weekNumber = useMemo(
    () => getIsoWeekNumber(selectedDate),
    [selectedDate]
  );

  const showSetupPicker =
    Boolean(session?.user) &&
    settingsLoaded &&
    (cloudSettings.journal_setup_done === 0 || isCustomizing);

  const ringIfHighlighted = (field: string) =>
    highlightedFields.has(field)
      ? "ring-2 ring-[#F4CE65] transition-all duration-300"
      : "";

  const weekStrip = (
    <div className="flex items-center gap-1.5 sm:gap-2">
      <button
        type="button"
        onClick={() => handleSelectDate(addDaysToDateKey(selectedDate, -7))}
        aria-label="Previous week"
        className="w-8 h-8 rounded-full zine-border zine-shadow-sm bg-card-surface flex items-center justify-center hover:opacity-80 shrink-0"
      >
        <ChevronLeft className="w-4 h-4" />
      </button>

      <nav
        aria-label="Week calendar"
        className="grid grid-cols-7 gap-1 sm:gap-1.5 flex-1 sm:flex-initial"
      >
        {weekDays.map((day) => {
          const isSelected = day.dateKey === selectedDate;
          const hasEntry = savedDates.includes(day.dateKey);
          return (
            <button
              key={day.dateKey}
              type="button"
              onClick={() => handleSelectDate(day.dateKey)}
              aria-pressed={isSelected}
              className={`sm:w-[54px] rounded-[10px] zine-border zine-shadow-sm py-1.5 px-1 flex flex-col items-center gap-0.5 transition-colors ${
                isSelected
                  ? "bg-sage text-on-sage"
                  : "bg-card-surface text-ink hover:bg-paper-bg"
              }`}
            >
              <span
                className={`text-[10px] font-bold uppercase tracking-[0.04em] ${
                  isSelected ? "text-on-sage" : "text-muted-ink"
                }`}
              >
                {day.weekday.slice(0, 3)}
              </span>
              <span className="font-headline text-[18px] leading-[22px] font-bold tabular-nums">
                {day.dayNum}
              </span>
              <span
                aria-hidden="true"
                className={`w-1.5 h-1.5 rounded-full ${
                  hasEntry ? "bg-ink" : "bg-transparent"
                }`}
              />
            </button>
          );
        })}
      </nav>

      <button
        type="button"
        onClick={() => handleSelectDate(addDaysToDateKey(selectedDate, 7))}
        aria-label="Next week"
        className="w-8 h-8 rounded-full zine-border zine-shadow-sm bg-card-surface flex items-center justify-center hover:opacity-80 shrink-0"
      >
        <ChevronRight className="w-4 h-4" />
      </button>

      {selectedDate !== todayKey && (
        <button
          type="button"
          onClick={() => handleSelectDate(todayKey)}
          className="hidden sm:inline-flex rounded-full zine-border zine-shadow-sm bg-card-surface px-3 py-1.5 text-[11px] font-bold hover:opacity-85 shrink-0"
        >
          Today
        </button>
      )}
    </div>
  );

  const curHours = Math.floor((screenTimeMin ?? 0) / 60);
  const curMins = (screenTimeMin ?? 0) % 60;
  const habitsDoneCount = habitsList.filter((h) => h.is_completed === 1).length;

  return (
    <AppShell activeTab="journal" title="JOURNAL" bandVariant="journal">
      <input
        ref={selfieInputRef}
        type="file"
        accept="image/*"
        capture="user"
        className="hidden"
        onChange={handleSelfieUpload}
      />
      <input
        ref={photoInputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={handlePhotoUpload}
      />

      {/* Mobile Top Bar (< md) */}
      <header className="md:hidden flex items-center justify-between mb-3">
        <h1 className="font-headline text-[28px] leading-[34px] font-bold text-ink">
          Journal
        </h1>
        <div className="flex items-center gap-1.5">
          {session?.user && cloudSettings.journal_setup_done === 1 && (
            <button
              type="button"
              onClick={() => setIsCustomizing((prev) => !prev)}
              aria-label="Customize modules"
              className="inline-flex items-center justify-center w-9 h-9 rounded-full bg-card-surface text-ink zine-border zine-shadow-sm active:translate-x-[1px] active:translate-y-[1px] active:shadow-none transition-transform"
            >
              <SlidersHorizontal className="w-4 h-4" />
            </button>
          )}
          <button
            type="button"
            onClick={toggleBlur}
            aria-label="Instant blur lock"
            className="inline-flex items-center justify-center w-9 h-9 rounded-full bg-card-surface text-ink zine-border zine-shadow-sm active:translate-x-[1px] active:translate-y-[1px] active:shadow-none transition-transform"
          >
            <Lock className="w-4 h-4" />
          </button>
        </div>
      </header>

      {/* Top Control Strip: Week Date Cards + Desktop Silent Paper / Customize */}
      {session?.user && !showSetupPicker && (
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 mb-5">
          {weekStrip}

          <div className="flex items-center justify-between md:justify-end gap-2 shrink-0">
            <span className="md:hidden text-[11px] font-bold uppercase tracking-wider text-muted-ink">
              Week {weekNumber}
            </span>
            <div className="flex items-center gap-2">
              {selectedDate !== todayKey && (
                <button
                  type="button"
                  onClick={() => handleSelectDate(todayKey)}
                  className="sm:hidden rounded-full zine-border zine-shadow-sm bg-card-surface px-3 py-1 text-[11px] font-bold"
                >
                  Today
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  const next = silentPaper === 1 ? 0 : 1;
                  setSilentPaper(next);
                  persistJournal({ silent_paper: next });
                }}
                aria-pressed={silentPaper === 1}
                className={`hidden md:inline-flex items-center gap-1.5 rounded-full zine-border zine-shadow-sm px-3.5 py-1.5 text-[12px] font-bold transition-colors ${
                  silentPaper === 1
                    ? "bg-sage text-on-sage"
                    : "bg-card-surface text-ink hover:bg-paper-bg"
                }`}
              >
                <EyeOff className="w-3.5 h-3.5" />
                <span>Silent Paper</span>
              </button>
              {cloudSettings.journal_setup_done === 1 && (
                <button
                  type="button"
                  onClick={() => setIsCustomizing((prev) => !prev)}
                  className="hidden md:inline-flex items-center gap-1.5 rounded-full zine-border zine-shadow-sm bg-card-surface text-ink px-3.5 py-1.5 text-[12px] font-bold hover:bg-paper-bg"
                >
                  <SlidersHorizontal className="w-3.5 h-3.5" />
                  <span>{isCustomizing ? "Back to Page" : "Customize"}</span>
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Subtle 2px top shimmer bar when fetching uncached date */}
      {isFetchingDate && (
        <div className="mb-3 h-[2px] w-full overflow-hidden rounded-full bg-paper-grid">
          <div className="h-full w-1/3 bg-forest animate-pulse rounded-full" />
        </div>
      )}

      <AchievementToast
        badges={unlockedToast}
        onDismiss={() => setUnlockedToast([])}
      />

      <AnimatePresence>
        {autoFillBanner && (
          <motion.div
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.22, ease: SILKY_EASE }}
            className="mb-5 rounded-[14px] zine-border zine-shadow-sm bg-sage text-on-sage px-4 py-3 flex items-center justify-between gap-3"
          >
            <span className="text-[13px] font-bold">{autoFillBanner}</span>
            <button
              type="button"
              onClick={() => setAutoFillBanner(null)}
              className="rounded-full bg-card-surface text-ink zine-border px-2.5 py-0.5 text-[11px] font-bold shrink-0"
            >
              Done
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {toastError && (
          <motion.div
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            className="mb-5 rounded-[14px] zine-border zine-shadow-sm bg-rail-blush text-ink px-4 py-3 flex items-center justify-between gap-3"
          >
            <span className="text-[13px] font-bold flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              {toastError}
            </span>
            <button
              type="button"
              onClick={() => setToastError(null)}
              className="text-[12px] font-bold underline"
            >
              Dismiss
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      {!sessionPending && !session?.user ? (
        <section className="rounded-[14px] zine-border zine-shadow bg-card-surface p-8 md:p-12 text-center flex flex-col items-center gap-4 max-w-lg mx-auto my-6">
          <div className="w-12 h-12 rounded-full zine-border bg-marigold text-on-marigold flex items-center justify-center">
            <Lock className="w-5 h-5" />
          </div>
          <h2 className="font-headline text-[26px] leading-[32px] font-bold">
            Your private journal awaits
          </h2>
          <p className="text-[14px] leading-[21px] text-muted-ink">
            Sign in to customize your daily check-in and save entries securely to
            your Field Notebook.
          </p>
          <button
            type="button"
            onClick={() => openAuthModal()}
            className="mt-1 rounded-full zine-border zine-shadow-sm bg-forest text-on-forest px-6 py-2.5 text-[13px] font-bold hover:opacity-95"
          >
            Sign In to Open Journal
          </button>
        </section>
      ) : showSetupPicker ? (
        <JournalModuleCustomizer
          initialSelected={activeModules}
          onSaved={() => setIsCustomizing(false)}
          onCancel={
            cloudSettings.journal_setup_done === 1
              ? () => setIsCustomizing(false)
              : undefined
          }
        />
      ) : isInitialLoad ? (
        <div className="flex flex-col gap-5 animate-pulse">
          <div className="h-28 rounded-[14px] zine-border bg-card-surface" />
          <div className="h-64 rounded-[14px] zine-border bg-card-surface" />
        </div>
      ) : (
        <motion.div
          key={selectedDate}
          initial={{ opacity: 0.75 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 0.18, ease: SILKY_EASE }}
          className="grid grid-cols-1 lg:grid-cols-[62fr_38fr] gap-5 md:gap-7 items-start"
        >
          {/* LEFT COLUMN (62% — Main Diary Sheet: Voice Bar + Story + Photo Scraps) */}
          <article className="w-full rounded-[14px] bg-card-surface zine-border zine-shadow p-5 md:p-8 flex flex-col gap-5">
            {/* Top Integrated Voice Auto-Fill Bar (Soft Blush) */}
            {hasModule("voice") && (
              <div
                className={`rounded-[12px] bg-rail-blush zine-border p-3.5 flex flex-col gap-2.5 ${
                  recordPromptActive ? "ring-2 ring-[#F4CE65]" : ""
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2.5">
                  <div className="flex flex-col min-w-0">
                    <span className="text-[11px] font-bold uppercase tracking-wider text-muted-ink">
                      Speak Once, Fill Everything
                    </span>
                    <span className="text-[12px] font-medium text-ink">
                      Auto-fills sleep, mood, habits &amp; diary
                    </span>
                  </div>
                  <VoiceRecorderWidget
                    maxSeconds={60}
                    isProcessing={isUploadingAudio}
                    label="Speak Your Day • 60s"
                    onAudioCaptured={handleVoiceDayCaptured}
                    onError={showError}
                  />
                </div>

                {audioUrl && (
                  <InlineAudioPlayer
                    audioUrl={audioUrl}
                    durationSec={audioDurationSec}
                    isClosed={false}
                    onDelete={handleDeleteAudio}
                  />
                )}
              </div>
            )}

            {/* Chapter Title + Wavy Sage Divider + Open Writing Canvas */}
            {hasModule("story") && (
              <div
                className={`flex flex-col gap-4 ${ringIfHighlighted("story")}`}
              >
                <div className="flex flex-col gap-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-bold uppercase tracking-wider text-muted-ink tabular-nums">
                      {displayDate}
                    </span>
                    <span className="inline-flex items-center gap-1 rounded-full bg-rail-mint zine-border px-2.5 py-0.5 text-[11px] font-bold text-ink">
                      {saveState === "saving"
                        ? "Saving..."
                        : saveState === "saved"
                        ? "Saved ✓"
                        : "Draft"}
                    </span>
                  </div>

                  <input
                    type="text"
                    value={chapterTitle}
                    onChange={(e) => {
                      const val = e.target.value;
                      setChapterTitle(val);
                      scheduleAutoSave({ chapter_title: val });
                    }}
                    placeholder={`Give ${displayDate.split(",")[0]} a chapter title...`}
                    className="w-full bg-transparent border-0 p-0 font-headline text-[24px] md:text-[30px] leading-[30px] md:leading-[36px] font-bold tracking-[-0.015em] text-ink placeholder:text-muted-ink/55 focus:outline-none"
                  />

                  <svg
                    width="180"
                    height="8"
                    viewBox="0 0 200 8"
                    fill="none"
                    aria-hidden="true"
                  >
                    <path
                      d="M1 4.5C5.5 1 10 1 14.5 4.5C19 8 23.5 8 28 4.5C32.5 1 37 1 41.5 4.5C46 8 50.5 8 55 4.5C59.5 1 64 1 68.5 4.5C73 8 77.5 8 82 4.5C86.5 1 91 1 95.5 4.5C100 8 104.5 8 109 4.5C113.5 1 118 1 122.5 4.5C127 8 131.5 8 136 4.5C140.5 1 145 1 149.5 4.5C154 8 158.5 8 163 4.5C167.5 1 172 1 176.5 4.5C181 8 185.5 8 190 4.5C194 1.5 197 1.5 199 4"
                      stroke="#A8C98E"
                      strokeWidth="2.2"
                      strokeLinecap="round"
                    />
                  </svg>
                </div>

                {inspirationPrompt && (
                  <div className="rounded-[10px] bg-rail-butter zine-border px-3.5 py-2 flex items-center justify-between gap-2">
                    <span className="font-handwritten text-[17px] leading-[21px] font-semibold text-ink">
                      Spark: &ldquo;{inspirationPrompt}&rdquo;
                    </span>
                    <button
                      type="button"
                      onClick={() => setInspirationPrompt(null)}
                      aria-label="Dismiss spark prompt"
                      className="text-muted-ink hover:text-ink shrink-0"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                )}

                {cleanedContent && (
                  <div className="flex items-center">
                    <div className="inline-grid grid-cols-2 rounded-full zine-border bg-paper-bg p-0.5 gap-0.5">
                      <button
                        type="button"
                        onClick={() => setContentViewMode("cleaned")}
                        className={`rounded-full px-3 py-1 text-[11px] font-bold transition-colors ${
                          contentViewMode === "cleaned"
                            ? "bg-marigold text-on-marigold zine-border"
                            : "text-muted-ink"
                        }`}
                      >
                        Cleaned
                      </button>
                      <button
                        type="button"
                        onClick={() => setContentViewMode("raw")}
                        className={`rounded-full px-3 py-1 text-[11px] font-bold transition-colors ${
                          contentViewMode === "raw"
                            ? "bg-marigold text-on-marigold zine-border"
                            : "text-muted-ink"
                        }`}
                      >
                        Raw Original
                      </button>
                    </div>
                  </div>
                )}

                {cleanedContent && contentViewMode === "cleaned" ? (
                  <div className="text-[14px] leading-[23px] whitespace-pre-wrap min-h-[160px] text-ink">
                    {cleanedContent}
                  </div>
                ) : (
                  <textarea
                    ref={textareaRef}
                    value={rawContent}
                    onChange={(e) => {
                      const val = e.target.value;
                      setRawContent(val);
                      scheduleAutoSave({ raw_content: val });
                    }}
                    placeholder="Write freely about today—what felt heavy, what felt light, or what you want to remember..."
                    className="w-full bg-transparent border-0 p-0 text-[14px] leading-[23px] text-ink placeholder:text-muted-ink/55 focus:outline-none resize-none min-h-[170px]"
                  />
                )}

                <div className="py-2.5 border-t border-paper-grid flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-2 flex-1 min-w-[200px]">
                    <PenLine className="w-4 h-4 text-handwritten-ink shrink-0" />
                    <input
                      type="text"
                      value={highlightLine}
                      onChange={(e) => {
                        const val = e.target.value;
                        setHighlightLine(val);
                        scheduleAutoSave({ highlight_line: val });
                      }}
                      placeholder="one good moment from today..."
                      className="w-full bg-transparent border-0 p-0 font-handwritten text-[18px] leading-[22px] font-semibold text-handwritten-ink placeholder:text-muted-ink/60 focus:outline-none"
                    />
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    {silentPaper === 1 || globalSilentPaper ? (
                      <span className="text-[11px] font-bold text-muted-ink">
                        Silent Paper
                      </span>
                    ) : rawContent.trim().length > 0 ? (
                      <button
                        type="button"
                        onClick={handleCleanUp}
                        disabled={isCleaningUp}
                        className="inline-flex items-center gap-1.5 rounded-full zine-border zine-shadow-sm bg-marigold text-on-marigold px-3 py-1 text-[11px] font-bold hover:opacity-90 disabled:opacity-60"
                      >
                        {isCleaningUp ? (
                          <Loader2 className="w-3 h-3 animate-spin" />
                        ) : (
                          <Sparkles className="w-3 h-3" />
                        )}
                        <span>{isCleaningUp ? "Tidying..." : "Clean Up"}</span>
                      </button>
                    ) : null}

                    <button
                      type="button"
                      onClick={() => {
                        const next = silentPaper === 1 ? 0 : 1;
                        setSilentPaper(next);
                        persistJournal({ silent_paper: next });
                      }}
                      aria-pressed={silentPaper === 1}
                      className={`md:hidden inline-flex items-center gap-1 rounded-full zine-border px-2.5 py-1 text-[11px] font-bold ${
                        silentPaper === 1
                          ? "bg-sage text-on-sage"
                          : "bg-paper-bg text-ink"
                      }`}
                    >
                      <EyeOff className="w-3 h-3" />
                      <span>Silent</span>
                    </button>
                  </div>
                </div>
              </div>
            )}

            {/* Bottom Photo Scraps Contact Strip */}
            {hasModule("photos") && (
              <div className="pt-4 border-t border-paper-grid flex flex-col gap-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-muted-ink">
                    Photo Scraps ({photos.length}/4)
                  </span>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  {photos.map((p, idx) => (
                    <figure
                      key={p.key}
                      className={`bg-card-surface zine-border p-1.5 pb-2 rounded-[6px] zine-shadow-sm flex flex-col gap-1 ${
                        idx % 2 === 0 ? "-rotate-[1deg]" : "rotate-[1deg]"
                      }`}
                    >
                      <div className="relative group aspect-square rounded-[4px] overflow-hidden">
                        <button
                          type="button"
                          onClick={() =>
                            setLightbox({
                              url: p.url,
                              caption: p.caption || displayDate,
                            })
                          }
                          className="w-full h-full"
                        >
                          <img
                            src={p.url}
                            alt={p.caption || "Photo memory"}
                            className="w-full h-full object-cover"
                          />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeletePhoto(p.key)}
                          aria-label="Remove photo"
                          className="absolute top-1 right-1 w-5 h-5 rounded-full bg-black/65 text-white flex items-center justify-center opacity-80 hover:opacity-100"
                        >
                          <X className="w-3 h-3" />
                        </button>
                      </div>
                      <input
                        type="text"
                        defaultValue={p.caption || ""}
                        onBlur={(e) =>
                          handleUpdatePhotoCaption(p.key, e.target.value)
                        }
                        placeholder="caption..."
                        className="w-full bg-transparent border-0 p-0 font-handwritten text-[15px] leading-[18px] font-semibold text-handwritten-ink text-center placeholder:text-muted-ink/50 focus:outline-none"
                      />
                    </figure>
                  ))}

                  {photos.length < 4 && (
                    <button
                      type="button"
                      disabled={isUploadingPhoto}
                      onClick={() => photoInputRef.current?.click()}
                      className="aspect-square rounded-[6px] bg-paper-bg zine-dashed flex flex-col items-center justify-center gap-1 text-ink hover:bg-rail-mint transition-colors disabled:opacity-50"
                    >
                      <Camera className="w-5 h-5" />
                      <span className="text-[11px] font-bold">
                        {isUploadingPhoto ? "Saving..." : "+ Add Photo"}
                      </span>
                    </button>
                  )}
                </div>
              </div>
            )}
          </article>

          {/* RIGHT COLUMN (38% — Tactile Zine Check-In Column) */}
          <div className="flex flex-col gap-4">
            {/* Top Feature: Washi-Taped Polaroid Selfie + Retake/Expand */}
            {hasModule("selfie") && (
              <div className="flex items-center justify-between gap-4 px-1">
                <div className="relative pt-2 w-32 shrink-0">
                  <div
                    className="absolute inset-0 top-3 left-1.5 bg-sage zine-border rounded-[6px] rotate-[3deg]"
                    aria-hidden="true"
                  />
                  <figure className="relative bg-card-surface zine-border p-1.5 pb-2 rounded-[6px] -rotate-[2deg] zine-shadow-sm">
                    <div
                      className="washi-tape w-10 h-3 mx-auto -mt-3 mb-1 rotate-[2deg]"
                      aria-hidden="true"
                    />
                    {isUploadingSelfie ? (
                      <div className="w-full aspect-square bg-paper-bg zine-dashed rounded-[4px] flex items-center justify-center text-[11px] font-bold text-muted-ink">
                        Saving...
                      </div>
                    ) : selfieUrl ? (
                      <button
                        type="button"
                        onClick={() =>
                          setLightbox({
                            url: selfieUrl,
                            caption: `Daily Selfie · ${displayDate}`,
                          })
                        }
                        className="w-full aspect-square block overflow-hidden zine-border rounded-[4px]"
                      >
                        <img
                          src={selfieUrl}
                          alt={`Daily selfie for ${displayDate}`}
                          className="w-full h-full object-cover"
                        />
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => selfieInputRef.current?.click()}
                        className="w-full aspect-square bg-paper-bg zine-dashed rounded-[4px] flex flex-col items-center justify-center gap-1 text-muted-ink hover:text-ink"
                      >
                        <Camera className="w-5 h-5" />
                        <span className="text-[10px] font-bold">Snap</span>
                      </button>
                    )}
                    <figcaption className="font-handwritten text-[15px] leading-[18px] font-semibold text-handwritten-ink text-center mt-1">
                      Daily Selfie
                    </figcaption>
                  </figure>
                </div>

                <div className="flex flex-col gap-2">
                  <button
                    type="button"
                    onClick={() => selfieInputRef.current?.click()}
                    className="inline-flex items-center gap-1.5 rounded-full bg-card-surface zine-border zine-shadow-sm px-3 py-1.5 text-[11px] font-bold text-ink hover:bg-paper-bg"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                    <span>{selfieUrl ? "Retake" : "Take Selfie"}</span>
                  </button>
                  {selfieUrl && (
                    <>
                      <button
                        type="button"
                        onClick={() =>
                          setLightbox({
                            url: selfieUrl,
                            caption: `Daily Selfie · ${displayDate}`,
                          })
                        }
                        className="inline-flex items-center gap-1.5 rounded-full bg-card-surface zine-border zine-shadow-sm px-3 py-1.5 text-[11px] font-bold text-ink hover:bg-paper-bg"
                      >
                        <Maximize2 className="w-3.5 h-3.5" />
                        <span>Expand</span>
                      </button>
                      <button
                        type="button"
                        onClick={handleDeleteSelfie}
                        className="inline-flex items-center gap-1.5 rounded-full bg-rail-blush zine-border px-3 py-1.5 text-[11px] font-bold text-ink hover:opacity-85"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>Remove</span>
                      </button>
                    </>
                  )}
                </div>
              </div>
            )}

            {/* Split-Column: Mood & Day Score (Butter Left Rail) */}
            {(hasModule("mood") || hasModule("day_score")) && (
              <article
                className={`w-full rounded-[14px] bg-card-surface zine-border zine-shadow overflow-hidden grid grid-cols-[64px_1fr] ${ringIfHighlighted(
                  "mood"
                )} ${ringIfHighlighted("day_score")}`}
              >
                <div className="bg-rail-butter border-r-[1.5px] border-outline flex flex-col items-center justify-center gap-1 py-3 px-2">
                  <div className="w-8 h-8 rounded-full bg-card-surface zine-border flex items-center justify-center">
                    <Smile className="w-[18px] h-[18px] text-ink" />
                  </div>
                  <span className="text-[12px] font-bold text-ink tabular-nums">
                    {dayScore ? `${dayScore} / 10` : "— / 10"}
                  </span>
                </div>

                <div className="p-3.5 flex flex-col gap-2.5">
                  {hasModule("mood") && (
                    <div className="flex flex-wrap gap-1.5">
                      {MOOD_OPTIONS.map((m) => {
                        const active = mood === m.id;
                        return (
                          <motion.button
                            whileTap={{ scale: 0.96 }}
                            key={m.id}
                            type="button"
                            onClick={() => {
                              const next = active ? null : m.id;
                              setMood(next);
                              persistJournal({ mood: next });
                            }}
                            className={`rounded-full zine-border px-2.5 py-0.5 text-[11px] font-bold transition-colors ${
                              active
                                ? "bg-sage text-on-sage"
                                : "bg-card-surface text-ink hover:bg-paper-bg"
                            }`}
                          >
                            {m.emoji} {m.label}
                          </motion.button>
                        );
                      })}
                    </div>
                  )}

                  {hasModule("day_score") && (
                    <div className="grid grid-cols-5 sm:grid-cols-10 gap-1">
                      {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((num) => {
                        const active = dayScore === num;
                        return (
                          <motion.button
                            whileTap={{ scale: 0.93 }}
                            key={num}
                            type="button"
                            onClick={() => {
                              const next = active ? null : num;
                              setDayScore(next);
                              persistJournal({ day_score: next });
                            }}
                            className={`rounded-[6px] zine-border py-1 text-[11px] font-bold tabular-nums transition-colors ${
                              active
                                ? "bg-sage text-on-sage"
                                : "bg-card-surface text-ink hover:bg-paper-bg"
                            }`}
                          >
                            {num}
                          </motion.button>
                        );
                      })}
                    </div>
                  )}
                </div>
              </article>
            )}

            {/* Split-Column: Sleep & Screen Time (Powder Sky Left Rail) */}
            {(hasModule("sleep") || hasModule("screen_time")) && (
              <article
                className={`w-full rounded-[14px] bg-card-surface zine-border zine-shadow overflow-hidden grid grid-cols-[64px_1fr] ${ringIfHighlighted(
                  "sleep"
                )} ${ringIfHighlighted("screen_time")}`}
              >
                <div className="bg-rail-sky border-r-[1.5px] border-outline flex flex-col items-center justify-center gap-1 py-3 px-2">
                  <div className="w-8 h-8 rounded-full bg-card-surface zine-border flex items-center justify-center">
                    <Moon className="w-[18px] h-[18px] text-ink" />
                  </div>
                  <span className="text-[11px] font-bold text-ink">Vitals</span>
                </div>

                <div className="p-3.5 flex flex-col gap-3">
                  {hasModule("sleep") && (
                    <div className="flex flex-col gap-1.5">
                      <div className="flex items-center justify-between">
                        <span className="text-[11px] font-bold text-muted-ink">
                          Sleep
                        </span>
                        <div className="flex items-center gap-1">
                          {[6, 7, 7.5, 8].map((preset) => (
                            <button
                              key={preset}
                              type="button"
                              onClick={() => {
                                setSleepHours(preset);
                                persistJournal({ sleep_hours: preset });
                              }}
                              className={`rounded-full zine-border px-2 py-0.5 text-[10px] font-bold tabular-nums ${
                                sleepHours === preset
                                  ? "bg-sage text-on-sage"
                                  : "bg-paper-bg text-muted-ink"
                              }`}
                            >
                              {preset}h
                            </button>
                          ))}
                        </div>
                      </div>
                      <div className="inline-flex items-center justify-between rounded-[10px] bg-paper-bg zine-border px-3 py-1.5">
                        <button
                          type="button"
                          onClick={() => {
                            const next = Math.max(0, (sleepHours ?? 7) - 0.5);
                            setSleepHours(next);
                            persistJournal({ sleep_hours: next });
                          }}
                          aria-label="Decrease sleep hours"
                          className="p-0.5 text-ink hover:opacity-70"
                        >
                          <Minus className="w-4 h-4" />
                        </button>
                        <span className="text-[14px] font-bold text-ink tabular-nums">
                          {sleepHours !== null ? `${sleepHours}h` : "—"}
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            const next = Math.min(24, (sleepHours ?? 7) + 0.5);
                            setSleepHours(next);
                            persistJournal({ sleep_hours: next });
                          }}
                          aria-label="Increase sleep hours"
                          className="p-0.5 text-ink hover:opacity-70"
                        >
                          <Plus className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  )}

                  {hasModule("screen_time") && (
                    <div className="flex flex-col gap-1.5">
                      <div className="flex items-center justify-between">
                        <span className="text-[11px] font-bold text-muted-ink">
                          Screen Time
                        </span>
                        <div className="flex items-center gap-1">
                          {[0, 15, 30, 45].map((m) => (
                            <button
                              key={m}
                              type="button"
                              onClick={() => {
                                const next = curHours * 60 + m;
                                setScreenTimeMin(next);
                                persistJournal({ screen_time_min: next });
                              }}
                              className={`rounded-full zine-border px-1.5 py-0.5 text-[10px] font-bold tabular-nums ${
                                screenTimeMin !== null && curMins === m
                                  ? "bg-marigold text-on-marigold"
                                  : "bg-paper-bg text-muted-ink"
                              }`}
                            >
                              :{String(m).padStart(2, "0")}
                            </button>
                          ))}
                        </div>
                      </div>
                      <div className="inline-flex items-center justify-between rounded-[10px] bg-paper-bg zine-border px-3 py-1.5">
                        <button
                          type="button"
                          onClick={() => {
                            const next = Math.max(
                              0,
                              (screenTimeMin ?? 120) - 60
                            );
                            setScreenTimeMin(next);
                            persistJournal({ screen_time_min: next });
                          }}
                          className="text-[11px] font-bold text-ink px-1"
                        >
                          -1h
                        </button>
                        <span className="inline-flex items-center gap-1 text-[13px] font-bold text-ink tabular-nums">
                          <Smartphone className="w-3.5 h-3.5 text-muted-ink" />
                          {screenTimeMin !== null
                            ? `${curHours}h ${curMins}m`
                            : "—"}
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            const next = Math.min(
                              960,
                              (screenTimeMin ?? 0) + 60
                            );
                            setScreenTimeMin(next);
                            persistJournal({ screen_time_min: next });
                          }}
                          className="text-[11px] font-bold text-ink px-1"
                        >
                          +1h
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              </article>
            )}

            {/* Split-Column: Today's Habits (Mint Left Rail) */}
            {hasModule("habits") && (
              <article
                className={`w-full rounded-[14px] bg-card-surface zine-border zine-shadow overflow-hidden grid grid-cols-[64px_1fr] ${ringIfHighlighted(
                  "habits"
                )}`}
              >
                <div className="bg-rail-mint border-r-[1.5px] border-outline flex flex-col items-center justify-center gap-1 py-3 px-2">
                  <div className="w-8 h-8 rounded-full bg-card-surface zine-border flex items-center justify-center">
                    <Check className="w-[18px] h-[18px] text-ink" />
                  </div>
                  <span className="text-[12px] font-bold text-ink tabular-nums">
                    {habitsDoneCount} / {habitsList.length}
                  </span>
                </div>

                <div className="p-3.5 flex flex-col gap-2">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-bold uppercase tracking-wider text-muted-ink">
                      Today&apos;s Habits
                    </span>
                    <button
                      type="button"
                      onClick={() => setIsAddHabitOpen(true)}
                      className="inline-flex items-center gap-1 rounded-full bg-paper-bg zine-border px-2.5 py-0.5 text-[11px] font-bold hover:bg-rail-mint"
                    >
                      <Plus className="w-3 h-3" />
                      Add
                    </button>
                  </div>

                  {habitsList.length === 0 ? (
                    <p className="text-[12px] text-muted-ink">
                      No habits scheduled for this day yet.
                    </p>
                  ) : (
                    <div className="flex flex-col gap-1.5">
                      {habitsList.map((h) => {
                        const done = h.is_completed === 1;
                        return (
                          <motion.button
                            whileTap={{ scale: 0.985 }}
                            key={h.id}
                            type="button"
                            onClick={() => handleToggleHabit(h.id)}
                            className="w-full flex items-center justify-between gap-2 py-0.5 text-left"
                          >
                            <span className="flex items-center gap-2 min-w-0">
                              <span className="text-[14px] shrink-0">
                                {h.emoji}
                              </span>
                              <span
                                className={`text-[13px] truncate ${
                                  done
                                    ? "font-semibold text-ink"
                                    : "font-medium text-muted-ink"
                                }`}
                              >
                                {h.name}
                              </span>
                            </span>
                            <span
                              className={`w-5 h-5 rounded-[6px] zine-border flex items-center justify-center shrink-0 transition-colors ${
                                done
                                  ? "bg-sage text-on-sage"
                                  : "bg-card-surface text-transparent"
                              }`}
                            >
                              <Check className="w-3 h-3" strokeWidth={2.5} />
                            </span>
                          </motion.button>
                        );
                      })}
                    </div>
                  )}
                </div>
              </article>
            )}
          </div>
        </motion.div>
      )}

      <AddHabitModal
        isOpen={isAddHabitOpen}
        onClose={() => setIsAddHabitOpen(false)}
        onCreated={async () => {
          const fresh = await fetchDayPayload(selectedDate);
          if (fresh) applyPayloadToState(fresh);
        }}
      />

      {/* Fullscreen Photo / Selfie Lightbox */}
      <AnimatePresence>
        {lightbox && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2, ease: SILKY_EASE }}
            onClick={() => setLightbox(null)}
            className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm"
            role="dialog"
            aria-modal="true"
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.96 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.96 }}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-2xl rounded-[14px] zine-border zine-shadow bg-card-surface p-4 flex flex-col gap-3 text-ink"
            >
              <div className="flex items-center justify-between">
                <span className="font-handwritten text-[18px] font-semibold text-handwritten-ink">
                  {lightbox.caption}
                </span>
                <button
                  type="button"
                  onClick={() => setLightbox(null)}
                  aria-label="Close photo"
                  className="w-8 h-8 rounded-full zine-border zine-shadow-sm bg-paper-bg flex items-center justify-center"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <div className="rounded-[10px] zine-border overflow-hidden bg-paper-bg max-h-[70vh] flex items-center justify-center">
                <img
                  src={lightbox.url}
                  alt={lightbox.caption}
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
