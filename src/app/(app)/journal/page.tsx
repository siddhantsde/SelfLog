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
  } = useAppContext();
  const { data: session, isPending: sessionPending } = useSession();

  const [todayKey, setTodayKey] = useState("2026-12-05");
  const [selectedDate, setSelectedDate] = useState("2026-12-05");
  const [isDateInitialized, setIsDateInitialized] = useState(false);
  const [isCustomizing, setIsCustomizing] = useState(false);
  const [recordPromptActive, setRecordPromptActive] = useState(false);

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
      ? "ring-2 ring-[#E88D67] transition-all duration-300"
      : "";

  const weekStrip = (
    <div className="flex items-center gap-1.5">
      <button
        type="button"
        onClick={() => handleSelectDate(addDaysToDateKey(selectedDate, -7))}
        aria-label="Previous week"
        className="w-8 h-10 ink-border ink-shadow-sm bg-[var(--sl-card)] flex items-center justify-center ink-press shrink-0"
      >
        <ChevronLeft className="w-3.5 h-3.5" />
      </button>

      <nav
        aria-label="Week calendar"
        className="flex-1 grid grid-cols-7 ink-border ink-shadow-sm bg-[var(--sl-card)] text-center"
      >
        {weekDays.map((day) => {
          const isSelected = day.dateKey === selectedDate;
          const hasEntry = savedDates.includes(day.dateKey);
          return (
            <button
              key={day.dateKey}
              type="button"
              onClick={() => handleSelectDate(day.dateKey)}
              className={`relative flex flex-col items-center justify-center py-1.5 px-1 border-r-[1.5px] border-[var(--sl-border)] last:border-r-0 transition-colors ${
                isSelected
                  ? "bg-[var(--sl-ink)] text-[var(--sl-card)]"
                  : "hover:bg-[var(--sl-sheet)] text-[var(--sl-ink)]"
              }`}
            >
              <span className="font-mono text-[9px] font-semibold uppercase opacity-75">
                {day.weekday}
              </span>
              <span className="font-mono text-[12px] font-semibold tabular-nums leading-tight">
                {day.dayNum}
              </span>
              {hasEntry && (
                <span
                  aria-hidden="true"
                  className={`w-1.5 h-1.5 mt-0.5 ${
                    isSelected ? "bg-[var(--sl-ochre)]" : "bg-[var(--sl-ink)]"
                  }`}
                />
              )}
            </button>
          );
        })}
      </nav>

      <button
        type="button"
        onClick={() => handleSelectDate(addDaysToDateKey(selectedDate, 7))}
        aria-label="Next week"
        className="w-8 h-10 ink-border ink-shadow-sm bg-[var(--sl-card)] flex items-center justify-center ink-press shrink-0"
      >
        <ChevronRight className="w-3.5 h-3.5" />
      </button>

      {selectedDate !== todayKey && (
        <button
          type="button"
          onClick={() => handleSelectDate(todayKey)}
          className="hidden sm:inline-flex h-10 items-center ink-border ink-shadow-sm bg-[var(--sl-card)] px-3 font-mono text-[10px] font-semibold uppercase tracking-wider ink-press shrink-0"
        >
          TODAY
        </button>
      )}
    </div>
  );

  const curHours = Math.floor((screenTimeMin ?? 0) / 60);
  const curMins = (screenTimeMin ?? 0) % 60;

  return (
    <AppShell
      activeTab="journal"
      title="JOURNAL"
      bandVariant="journal"
      headerLeftExtra={
        <span className="font-mono text-[10px] font-semibold uppercase tracking-wider text-[var(--sl-muted)]">
          WEEK {weekNumber}
        </span>
      }
      headerCenter={weekStrip}
      headerRight={
        session?.user && cloudSettings.journal_setup_done === 1 ? (
          <button
            type="button"
            onClick={() => setIsCustomizing((prev) => !prev)}
            className="inline-flex items-center gap-1.5 ink-border ink-shadow-sm bg-[var(--sl-card)] px-3.5 py-2 font-mono text-[10px] font-semibold uppercase tracking-wider ink-press"
          >
            <SlidersHorizontal className="w-3.5 h-3.5" />
            <span>{isCustomizing ? "BACK TO PAGE" : "CUSTOMIZE"}</span>
          </button>
        ) : null
      }
      mobileHeaderExtra={
        <div className="flex flex-col gap-2">
          {weekStrip}
          <div className="flex items-center justify-between gap-2">
            {selectedDate !== todayKey ? (
              <button
                type="button"
                onClick={() => handleSelectDate(todayKey)}
                className="ink-border bg-[var(--sl-card)] px-2.5 py-1 font-mono text-[10px] font-semibold uppercase"
              >
                JUMP TO TODAY
              </button>
            ) : (
              <span className="font-mono text-[10px] font-semibold uppercase text-[var(--sl-ink)] opacity-75">
                WEEK {weekNumber} // {displayDate}
              </span>
            )}
            {session?.user && cloudSettings.journal_setup_done === 1 && (
              <button
                type="button"
                onClick={() => setIsCustomizing((prev) => !prev)}
                className="inline-flex items-center gap-1 ink-border bg-[var(--sl-card)] px-2.5 py-1 font-mono text-[10px] font-semibold uppercase"
              >
                <SlidersHorizontal className="w-3 h-3" />
                <span>{isCustomizing ? "DONE" : "CUSTOMIZE"}</span>
              </button>
            )}
          </div>
        </div>
      }
    >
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

      {/* Subtle 2px top shimmer bar when fetching uncached date */}
      {isFetchingDate && (
        <div className="mb-3 h-[2px] w-full overflow-hidden bg-[var(--sl-border-subtle)]">
          <div className="h-full w-1/3 bg-[var(--sl-ochre)] animate-pulse" />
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
            className="mb-5 ink-border ink-shadow-sm bg-[var(--sl-sage)] text-[var(--sl-ink)] px-4 py-3 flex items-center justify-between gap-3"
          >
            <span className="font-mono text-[11px] font-semibold uppercase tracking-wider">
              {autoFillBanner}
            </span>
            <button
              type="button"
              onClick={() => setAutoFillBanner(null)}
              className="font-mono text-[10px] font-semibold uppercase underline shrink-0"
            >
              DONE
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
            className="mb-5 ink-border ink-shadow-sm bg-[var(--sl-rose)] text-[var(--sl-ink)] px-4 py-3 flex items-center justify-between gap-3"
          >
            <span className="text-[13px] font-medium flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              {toastError}
            </span>
            <button
              type="button"
              onClick={() => setToastError(null)}
              className="font-mono text-[10px] font-semibold uppercase underline"
            >
              DISMISS
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      {!sessionPending && !session?.user ? (
        <section className="ink-border ink-shadow bg-[var(--sl-card)] p-8 md:p-12 text-center flex flex-col items-center gap-4 max-w-lg mx-auto my-6">
          <div className="w-12 h-12 ink-border bg-[var(--sl-slate)] text-[var(--sl-ink)] flex items-center justify-center">
            <Lock className="w-5 h-5" />
          </div>
          <h2 className="font-serif text-[28px] leading-[34px]">
            Your private journal awaits
          </h2>
          <p className="text-[14px] leading-[21px] text-[var(--sl-muted)]">
            Sign in to customize your daily check-in and save entries securely to
            your Life Book.
          </p>
          <button
            type="button"
            onClick={() => openAuthModal()}
            className="mt-1 ink-border ink-shadow-sm bg-[var(--sl-cta)] text-[var(--sl-cta-text)] px-6 py-2.5 font-mono text-[12px] font-semibold uppercase tracking-wider ink-press"
          >
            SIGN IN TO OPEN JOURNAL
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
          <div className="h-28 ink-border bg-[var(--sl-card)]" />
          <div className="h-56 ink-border bg-[var(--sl-card)]" />
        </div>
      ) : (
        <motion.div
          key={selectedDate}
          initial={{ opacity: 0.7 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 0.18, ease: SILKY_EASE }}
          className="flex flex-col gap-6"
        >
          {/* ZONE 1 — HERO "SPEAK YOUR DAY" AUTO-FILL BAR */}
          {hasModule("voice") && (
            <section
              className={`ink-border ink-shadow bg-[var(--sl-card)] p-5 md:p-6 flex flex-col gap-3.5 ${
                recordPromptActive ? "ring-2 ring-[var(--sl-ochre)]" : ""
              }`}
            >
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div className="flex flex-col gap-1">
                  <span className="font-mono text-[10px] font-semibold uppercase tracking-[0.12em] text-[var(--sl-muted)]">
                    SPEAK ONCE, FILL EVERYTHING // {displayDate}
                  </span>
                  <h2 className="font-serif text-[24px] leading-[30px]">
                    Tap to Speak Your Day
                  </h2>
                  <p className="text-[12px] text-[var(--sl-muted)]">
                    Mention your sleep, screen time, habits, mood, day score
                    &amp; story—Selflog fills everything automatically.
                  </p>
                </div>

                <div className="shrink-0">
                  <VoiceRecorderWidget
                    maxSeconds={60}
                    isProcessing={isUploadingAudio}
                    label="SPEAK YOUR DAY • 60S"
                    onAudioCaptured={handleVoiceDayCaptured}
                    onError={showError}
                  />
                </div>
              </div>

              {audioUrl && (
                <InlineAudioPlayer
                  audioUrl={audioUrl}
                  durationSec={audioDurationSec}
                  isClosed={false}
                  onDelete={handleDeleteAudio}
                />
              )}
            </section>
          )}

          {/* ZONE 2 — COMPACT DAILY VITALS & HABITS GRID */}
          {(hasModule("mood") ||
            hasModule("day_score") ||
            hasModule("sleep") ||
            hasModule("screen_time") ||
            hasModule("habits")) && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5 items-start">
              {/* Mood */}
              {hasModule("mood") && (
                <section
                  className={`ink-border ink-shadow-sm bg-[var(--sl-card)] p-4 flex flex-col gap-2.5 ${ringIfHighlighted(
                    "mood"
                  )}`}
                >
                  <span className="font-mono text-[10px] font-semibold uppercase tracking-[0.12em] text-[var(--sl-muted)]">
                    DAILY MOOD
                  </span>
                  <div className="grid grid-cols-5 ink-border bg-[var(--sl-sheet)]">
                    {MOOD_OPTIONS.map((m) => {
                      const active = mood === m.id;
                      return (
                        <button
                          key={m.id}
                          type="button"
                          onClick={() => {
                            const next = active ? null : m.id;
                            setMood(next);
                            persistJournal({ mood: next });
                          }}
                          style={
                            active
                              ? { backgroundColor: m.bg, color: "#121212" }
                              : undefined
                          }
                          className={`py-2.5 px-1 border-r-[1.5px] border-[var(--sl-border)] last:border-r-0 flex flex-col items-center justify-center gap-0.5 transition-colors ${
                            active
                              ? "font-semibold"
                              : "text-[var(--sl-muted)] hover:bg-[var(--sl-card)]"
                          }`}
                        >
                          <span className="text-[18px] leading-none">{m.emoji}</span>
                          <span className="font-mono text-[9px] uppercase tracking-wider">
                            {m.label}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </section>
              )}

              {/* Day Score (1–10) */}
              {hasModule("day_score") && (
                <section
                  className={`ink-border ink-shadow-sm bg-[var(--sl-card)] p-4 flex flex-col gap-2.5 ${ringIfHighlighted(
                    "day_score"
                  )}`}
                >
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-[10px] font-semibold uppercase tracking-[0.12em] text-[var(--sl-muted)]">
                      DAY SCORE
                    </span>
                    <span className="font-mono text-[10px] font-semibold uppercase tabular-nums">
                      {dayScore ? `${dayScore}/10 // ${getScoreLabel(dayScore)}` : "TAP 1–10"}
                    </span>
                  </div>
                  <div className="grid grid-cols-5 sm:grid-cols-10 ink-border bg-[var(--sl-sheet)]">
                    {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((num) => {
                      const active = dayScore === num;
                      return (
                        <button
                          key={num}
                          type="button"
                          onClick={() => {
                            const next = active ? null : num;
                            setDayScore(next);
                            persistJournal({ day_score: next });
                          }}
                          className={`h-9 border-r-[1.5px] border-b-[1.5px] sm:border-b-0 border-[var(--sl-border)] last:border-r-0 font-mono text-[12px] font-semibold tabular-nums transition-colors ${
                            active
                              ? "bg-[var(--sl-ochre)] text-[var(--sl-ink)]"
                              : "bg-[var(--sl-card)] text-[var(--sl-ink)] hover:bg-[var(--sl-sheet)]"
                          }`}
                        >
                          {num}
                        </button>
                      );
                    })}
                  </div>
                </section>
              )}

              {/* Sleep Hours */}
              {hasModule("sleep") && (
                <section
                  className={`ink-border ink-shadow-sm bg-[var(--sl-card)] p-4 flex flex-col gap-3 ${ringIfHighlighted(
                    "sleep"
                  )}`}
                >
                  <span className="font-mono text-[10px] font-semibold uppercase tracking-[0.12em] text-[var(--sl-muted)]">
                    SLEEP HOURS
                  </span>
                  <div className="flex items-center justify-between gap-3">
                    <button
                      type="button"
                      onClick={() => {
                        const next = Math.max(0, (sleepHours ?? 7) - 0.5);
                        setSleepHours(next);
                        persistJournal({ sleep_hours: next });
                      }}
                      aria-label="Decrease sleep hours"
                      className="w-9 h-9 ink-border ink-shadow-sm bg-[var(--sl-sheet)] flex items-center justify-center ink-press"
                    >
                      <Minus className="w-4 h-4" />
                    </button>
                    <span className="font-mono text-[24px] font-semibold leading-none tabular-nums">
                      {sleepHours !== null ? `${sleepHours}H` : "—"}
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        const next = Math.min(24, (sleepHours ?? 7) + 0.5);
                        setSleepHours(next);
                        persistJournal({ sleep_hours: next });
                      }}
                      aria-label="Increase sleep hours"
                      className="w-9 h-9 ink-border ink-shadow-sm bg-[var(--sl-sheet)] flex items-center justify-center ink-press"
                    >
                      <Plus className="w-4 h-4" />
                    </button>
                  </div>
                  <div className="grid grid-cols-4 ink-border bg-[var(--sl-sheet)]">
                    {[6, 7, 7.5, 8].map((preset) => (
                      <button
                        key={preset}
                        type="button"
                        onClick={() => {
                          setSleepHours(preset);
                          persistJournal({ sleep_hours: preset });
                        }}
                        className={`py-1 border-r-[1.5px] border-[var(--sl-border)] last:border-r-0 font-mono text-[10px] font-semibold tabular-nums ${
                          sleepHours === preset
                            ? "bg-[var(--sl-sage)] text-[var(--sl-ink)]"
                            : "text-[var(--sl-muted)]"
                        }`}
                      >
                        {preset}H
                      </button>
                    ))}
                  </div>
                </section>
              )}

              {/* Screen Time */}
              {hasModule("screen_time") && (
                <section
                  className={`ink-border ink-shadow-sm bg-[var(--sl-card)] p-4 flex flex-col gap-3 ${ringIfHighlighted(
                    "screen_time"
                  )}`}
                >
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-[10px] font-semibold uppercase tracking-[0.12em] text-[var(--sl-muted)]">
                      SCREEN TIME
                    </span>
                    <span className="font-mono text-[20px] font-semibold leading-none tabular-nums">
                      {screenTimeMin !== null ? `${curHours}H ${curMins}M` : "—"}
                    </span>
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => {
                          const next = Math.max(0, (screenTimeMin ?? 120) - 60);
                          setScreenTimeMin(next);
                          persistJournal({ screen_time_min: next });
                        }}
                        className="ink-border ink-shadow-sm bg-[var(--sl-sheet)] px-2.5 py-1 font-mono text-[10px] font-semibold ink-press"
                      >
                        -1H
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          const next = Math.min(960, (screenTimeMin ?? 0) + 60);
                          setScreenTimeMin(next);
                          persistJournal({ screen_time_min: next });
                        }}
                        className="ink-border ink-shadow-sm bg-[var(--sl-sheet)] px-2.5 py-1 font-mono text-[10px] font-semibold ink-press"
                      >
                        +1H
                      </button>
                    </div>
                    <div className="grid grid-cols-4 ink-border bg-[var(--sl-sheet)]">
                      {[0, 15, 30, 45].map((m) => (
                        <button
                          key={m}
                          type="button"
                          onClick={() => {
                            const next = curHours * 60 + m;
                            setScreenTimeMin(next);
                            persistJournal({ screen_time_min: next });
                          }}
                          className={`px-2 py-1 border-r-[1.5px] border-[var(--sl-border)] last:border-r-0 font-mono text-[10px] font-semibold tabular-nums ${
                            screenTimeMin !== null && curMins === m
                              ? "bg-[var(--sl-ochre)] text-[var(--sl-ink)]"
                              : "text-[var(--sl-muted)]"
                          }`}
                        >
                          :{String(m).padStart(2, "0")}
                        </button>
                      ))}
                    </div>
                  </div>
                </section>
              )}

              {/* Custom Habits */}
              {hasModule("habits") && (
                <section
                  className={`md:col-span-2 ink-border ink-shadow-sm bg-[var(--sl-card)] p-4 flex flex-col gap-3 ${ringIfHighlighted(
                    "habits"
                  )}`}
                >
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-[10px] font-semibold uppercase tracking-[0.12em] text-[var(--sl-muted)]">
                      DAILY HABITS ({habitsList.filter((h) => h.is_completed === 1).length}/{habitsList.length})
                    </span>
                    <button
                      type="button"
                      onClick={() => setIsAddHabitOpen(true)}
                      className="inline-flex items-center gap-1 ink-border ink-shadow-sm bg-[var(--sl-sheet)] px-2.5 py-1 font-mono text-[10px] font-semibold uppercase ink-press"
                    >
                      <Plus className="w-3 h-3" />
                      ADD
                    </button>
                  </div>

                  {habitsList.length === 0 ? (
                    <p className="text-[13px] text-[var(--sl-muted)]">
                      No habits scheduled for this day yet.
                    </p>
                  ) : (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {habitsList.map((h) => {
                        const done = h.is_completed === 1;
                        return (
                          <button
                            key={h.id}
                            type="button"
                            onClick={() => handleToggleHabit(h.id)}
                            className="h-[42px] ink-border ink-shadow-sm bg-[var(--sl-sheet)] flex items-center justify-between text-left ink-press"
                          >
                            <div className="flex items-center gap-2.5 px-3 min-w-0">
                              <span className="text-[15px]">{h.emoji}</span>
                              <span
                                className={`font-mono text-[11px] font-semibold uppercase truncate ${
                                  done ? "line-through text-[var(--sl-muted)]" : ""
                                }`}
                              >
                                {h.name}
                              </span>
                            </div>
                            <span
                              className={`w-10 h-full border-l-[1.5px] border-[var(--sl-border)] flex items-center justify-center shrink-0 ${
                                done
                                  ? "bg-[var(--sl-sage)] text-[var(--sl-ink)]"
                                  : "bg-[var(--sl-card)] text-transparent"
                              }`}
                            >
                              <Check className="w-3.5 h-3.5" strokeWidth={2.5} />
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  )}
                </section>
              )}
            </div>
          )}

          {/* ZONE 3 — MEMORIES & OPTIONAL WRITTEN DIARY */}
          {(hasModule("selfie") || hasModule("photos")) && (
            <div className="grid grid-cols-1 md:grid-cols-[0.8fr_1.2fr] gap-5 items-start">
              {hasModule("selfie") && (
                <section className="ink-border ink-shadow-sm bg-[var(--sl-card)] p-4 flex flex-col gap-3">
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-[10px] font-semibold uppercase tracking-[0.12em] text-[var(--sl-muted)]">
                      DAILY SELFIE
                    </span>
                    {selfieUrl && (
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => selfieInputRef.current?.click()}
                          aria-label="Retake selfie"
                          className="w-7 h-7 ink-border bg-[var(--sl-sheet)] flex items-center justify-center"
                        >
                          <RefreshCw className="w-3 h-3" />
                        </button>
                        <button
                          type="button"
                          onClick={handleDeleteSelfie}
                          aria-label="Remove selfie"
                          className="w-7 h-7 ink-border bg-[var(--sl-sheet)] flex items-center justify-center"
                        >
                          <Trash2 className="w-3 h-3" />
                        </button>
                      </div>
                    )}
                  </div>

                  {isUploadingSelfie ? (
                    <div className="h-44 ink-border bg-[var(--sl-sheet)] flex items-center justify-center font-mono text-[11px] uppercase text-[var(--sl-muted)]">
                      SAVING SELFIE...
                    </div>
                  ) : selfieUrl ? (
                    <button
                      type="button"
                      onClick={() =>
                        setLightbox({
                          url: selfieUrl,
                          caption: `Daily Selfie • ${displayDate}`,
                        })
                      }
                      className="relative group h-48 w-full ink-border overflow-hidden bg-[var(--sl-sheet)]"
                    >
                      <img
                        src={selfieUrl}
                        alt={`Selfie for ${displayDate}`}
                        className="w-full h-full object-cover"
                      />
                      <span className="absolute top-2 right-2 w-7 h-7 bg-black/70 text-white opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                        <Maximize2 className="w-3.5 h-3.5" />
                      </span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => selfieInputRef.current?.click()}
                      className="h-44 border-[1.5px] border-dashed border-[var(--sl-border)] bg-[var(--sl-sheet)] flex flex-col items-center justify-center gap-2 text-[var(--sl-muted)] hover:text-[var(--sl-ink)] transition-colors"
                    >
                      <Camera className="w-6 h-6" />
                      <span className="font-mono text-[10px] font-semibold uppercase tracking-wider">
                        SNAP TODAY&apos;S SELFIE
                      </span>
                    </button>
                  )}
                </section>
              )}

              {hasModule("photos") && (
                <section className="ink-border ink-shadow-sm bg-[var(--sl-card)] p-4 flex flex-col gap-3">
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-[10px] font-semibold uppercase tracking-[0.12em] text-[var(--sl-muted)]">
                      PHOTO MEMORIES ({photos.length}/4)
                    </span>
                    {photos.length < 4 && (
                      <button
                        type="button"
                        disabled={isUploadingPhoto}
                        onClick={() => photoInputRef.current?.click()}
                        className="inline-flex items-center gap-1 ink-border ink-shadow-sm bg-[var(--sl-sheet)] px-2.5 py-1 font-mono text-[10px] font-semibold uppercase ink-press disabled:opacity-50"
                      >
                        <Plus className="w-3 h-3" />
                        {isUploadingPhoto ? "UPLOADING..." : "ADD PHOTO"}
                      </button>
                    )}
                  </div>

                  {photos.length === 0 ? (
                    <button
                      type="button"
                      onClick={() => photoInputRef.current?.click()}
                      className="h-44 border-[1.5px] border-dashed border-[var(--sl-border)] bg-[var(--sl-sheet)] flex flex-col items-center justify-center gap-2 text-[var(--sl-muted)] hover:text-[var(--sl-ink)] transition-colors"
                    >
                      <Camera className="w-6 h-6" />
                      <span className="font-mono text-[10px] font-semibold uppercase tracking-wider">
                        ADD UP TO 4 PHOTO MEMORIES
                      </span>
                    </button>
                  ) : (
                    <div className="grid grid-cols-2 gap-3">
                      {photos.map((p) => (
                        <div
                          key={p.key}
                          className="ink-border bg-[var(--sl-sheet)] p-2 flex flex-col gap-1.5"
                        >
                          <div className="relative group h-28 overflow-hidden ink-border">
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
                              className="absolute top-1 right-1 w-6 h-6 bg-black/75 text-white flex items-center justify-center opacity-80 hover:opacity-100"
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
                            placeholder="Short caption..."
                            className="w-full bg-transparent border-0 px-1 py-0.5 font-mono text-[10px] text-[var(--sl-ink)] placeholder:text-[var(--sl-muted)] focus:outline-none"
                          />
                        </div>
                      ))}
                    </div>
                  )}
                </section>
              )}
            </div>
          )}

          {/* Optional Written Diary */}
          {hasModule("story") && (
            <section
              className={`ink-border ink-shadow bg-[var(--sl-card)] p-5 md:p-8 flex flex-col gap-5 ${ringIfHighlighted(
                "story"
              )}`}
            >
              <header className="flex items-center justify-between gap-2">
                <span className="font-mono text-[10px] font-semibold uppercase tracking-[0.12em] text-[var(--sl-muted)]">
                  TODAY&apos;S ENTRY // {displayDate}
                </span>
                <span className="font-mono text-[10px] font-semibold uppercase text-[var(--sl-muted)]">
                  {saveState === "saving"
                    ? "SAVING..."
                    : saveState === "saved"
                    ? "SAVED ✓"
                    : ""}
                </span>
              </header>

              <input
                type="text"
                value={chapterTitle}
                onChange={(e) => {
                  const val = e.target.value;
                  setChapterTitle(val);
                  scheduleAutoSave({ chapter_title: val });
                }}
                placeholder={`Give ${displayDate.split(",")[0]} a chapter title...`}
                className="w-full bg-transparent border-0 p-0 font-serif text-[28px] md:text-[36px] leading-[34px] md:leading-[42px] tracking-[-0.25px] text-[var(--sl-ink)] placeholder:text-[var(--sl-muted)]/60 focus:outline-none"
              />

              {cleanedContent && (
                <div className="flex items-center">
                  <div className="inline-grid grid-cols-2 ink-border bg-[var(--sl-sheet)]">
                    <button
                      type="button"
                      onClick={() => setContentViewMode("cleaned")}
                      className={`px-3 py-1 border-r-[1.5px] border-[var(--sl-border)] font-mono text-[10px] font-semibold uppercase transition-colors ${
                        contentViewMode === "cleaned"
                          ? "bg-[var(--sl-cta)] text-[var(--sl-cta-text)]"
                          : "text-[var(--sl-muted)]"
                      }`}
                    >
                      CLEANED
                    </button>
                    <button
                      type="button"
                      onClick={() => setContentViewMode("raw")}
                      className={`px-3 py-1 font-mono text-[10px] font-semibold uppercase transition-colors ${
                        contentViewMode === "raw"
                          ? "bg-[var(--sl-cta)] text-[var(--sl-cta-text)]"
                          : "text-[var(--sl-muted)]"
                      }`}
                    >
                      RAW ORIGINAL
                    </button>
                  </div>
                </div>
              )}

              {cleanedContent && contentViewMode === "cleaned" ? (
                <div className="text-[14px] leading-[22px] whitespace-pre-wrap max-w-prose">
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
                  className="w-full bg-transparent border-0 p-0 text-[14px] leading-[22px] text-[var(--sl-ink)] placeholder:text-[var(--sl-muted)]/60 focus:outline-none resize-none min-h-[120px] max-w-prose"
                />
              )}

              <div className="py-3 border-y border-[var(--sl-border-subtle)] flex items-center gap-2.5">
                <PenLine className="w-4 h-4 text-[var(--sl-muted)] shrink-0" />
                <input
                  type="text"
                  value={highlightLine}
                  onChange={(e) => {
                    const val = e.target.value;
                    setHighlightLine(val);
                    scheduleAutoSave({ highlight_line: val });
                  }}
                  placeholder="One good moment from today..."
                  className="w-full bg-transparent border-0 p-0 text-[13px] md:text-[14px] italic text-[var(--sl-ink)] placeholder:text-[var(--sl-muted)] focus:outline-none"
                />
              </div>

              <footer className="flex flex-wrap items-center justify-end gap-2">
                {silentPaper === 1 || globalSilentPaper ? (
                  <span className="font-mono text-[10px] uppercase text-[var(--sl-muted)]">
                    SILENT PAPER — UNTOUCHED PRIVATE TEXT
                  </span>
                ) : rawContent.trim().length > 0 ? (
                  <button
                    type="button"
                    onClick={handleCleanUp}
                    disabled={isCleaningUp}
                    className="inline-flex items-center gap-1.5 ink-border ink-shadow-sm bg-[var(--sl-ochre)] text-[var(--sl-ink)] px-3.5 py-2 font-mono text-[10px] font-semibold uppercase tracking-wider ink-press disabled:opacity-60"
                  >
                    {isCleaningUp ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <Sparkles className="w-3.5 h-3.5" />
                    )}
                    <span>{isCleaningUp ? "TIDYING..." : "CLEAN UP"}</span>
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
                  className={`inline-flex items-center gap-1.5 ink-border ink-shadow-sm px-3.5 py-2 font-mono text-[10px] font-semibold uppercase tracking-wider ink-press ${
                    silentPaper === 1
                      ? "bg-[var(--sl-cta)] text-[var(--sl-cta-text)]"
                      : "bg-[var(--sl-sheet)] text-[var(--sl-ink)]"
                  }`}
                >
                  <EyeOff className="w-3.5 h-3.5" />
                  <span>SILENT PAPER</span>
                </button>
              </footer>
            </section>
          )}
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
            className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75"
            role="dialog"
            aria-modal="true"
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.96 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.96 }}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-2xl ink-border ink-shadow bg-[var(--sl-card)] p-4 flex flex-col gap-3"
            >
              <div className="flex items-center justify-between">
                <span className="font-mono text-[11px] font-semibold uppercase tracking-wider">
                  {lightbox.caption}
                </span>
                <button
                  type="button"
                  onClick={() => setLightbox(null)}
                  aria-label="Close photo"
                  className="w-8 h-8 ink-border bg-[var(--sl-sheet)] flex items-center justify-center"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <div className="ink-border overflow-hidden bg-[var(--sl-sheet)] max-h-[70vh] flex items-center justify-center">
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
