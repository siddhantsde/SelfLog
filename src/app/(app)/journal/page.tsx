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
    <div className="flex items-center gap-1.5 md:gap-2">
      <button
        type="button"
        onClick={() => handleSelectDate(addDaysToDateKey(selectedDate, -7))}
        aria-label="Previous week"
        className="w-7 h-7 rounded-full border-[1.25px] border-[var(--sl-border)] bg-[var(--sl-card)] flex items-center justify-center hover:opacity-80 shrink-0"
      >
        <ChevronLeft className="w-3.5 h-3.5" />
      </button>

      <nav
        aria-label="Week calendar"
        className="flex-1 grid grid-cols-7 md:flex items-center gap-0.5 md:gap-1.5 text-center"
      >
        {weekDays.map((day) => {
          const isSelected = day.dateKey === selectedDate;
          const hasEntry = savedDates.includes(day.dateKey);
          return (
            <button
              key={day.dateKey}
              type="button"
              onClick={() => handleSelectDate(day.dateKey)}
              className={`flex flex-col md:flex-row items-center justify-center gap-0.5 md:gap-1.5 py-1 px-0.5 md:px-2.5 rounded-full transition-colors ${
                isSelected
                  ? resolvedTheme === "night"
                    ? "border-[1.25px] border-[#E89976] bg-[#1E1C1A]"
                    : "border-[1.25px] border-[#1F1D1B] bg-[#F7C59F]"
                  : "hover:bg-black/5"
              }`}
            >
              <span
                className={`text-[10px] md:text-[11px] font-semibold ${
                  isSelected
                    ? "text-[var(--sl-ink)]"
                    : "text-[var(--sl-ink)] opacity-70"
                }`}
              >
                {day.weekday}
              </span>
              <span className="relative flex flex-col items-center">
                <span
                  className={`w-7 h-7 rounded-full text-[12px] md:text-[13px] font-semibold tabular-nums flex items-center justify-center ${
                    isSelected
                      ? resolvedTheme === "night"
                        ? "bg-[#E89976] text-[#141312]"
                        : "bg-[#1F1D1B] text-[#FFFFFF]"
                      : "text-[var(--sl-ink)]"
                  }`}
                >
                  {day.dayNum}
                </span>
                {hasEntry && (
                  <span
                    aria-hidden="true"
                    className={`w-1 h-1 rounded-full mt-0.5 ${
                      resolvedTheme === "night"
                        ? "bg-[#E89976]"
                        : "bg-[#1F1D1B]"
                    }`}
                  />
                )}
              </span>
            </button>
          );
        })}
      </nav>

      <button
        type="button"
        onClick={() => handleSelectDate(addDaysToDateKey(selectedDate, 7))}
        aria-label="Next week"
        className="w-7 h-7 rounded-full border-[1.25px] border-[var(--sl-border)] bg-[var(--sl-card)] flex items-center justify-center hover:opacity-80 shrink-0"
      >
        <ChevronRight className="w-3.5 h-3.5" />
      </button>

      {selectedDate !== todayKey && (
        <button
          type="button"
          onClick={() => handleSelectDate(todayKey)}
          className="hidden sm:inline-flex rounded-full border-[1.25px] border-[var(--sl-border)] bg-[var(--sl-card)] px-2.5 py-1 text-[11px] font-semibold hover:opacity-85 shrink-0"
        >
          Today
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
        <span className="text-[12px] font-medium text-[var(--sl-ink)] opacity-75">
          Week {weekNumber}
        </span>
      }
      headerCenter={weekStrip}
      headerRight={
        session?.user && cloudSettings.journal_setup_done === 1 ? (
          <motion.button
            whileTap={{ scale: 0.97 }}
            type="button"
            onClick={() => setIsCustomizing((prev) => !prev)}
            className="inline-flex items-center gap-1.5 rounded-full border-[1.25px] border-[var(--sl-border)] bg-[var(--sl-card)] px-4 py-2 text-[12px] font-semibold hover:opacity-85"
          >
            <SlidersHorizontal className="w-3.5 h-3.5" />
            <span>{isCustomizing ? "Back to Page" : "Customize"}</span>
          </motion.button>
        ) : null
      }
      mobileHeaderExtra={
        <div className="flex flex-col gap-2">
          {weekStrip}
          <div className="flex items-center justify-center gap-2">
            {selectedDate !== todayKey && (
              <button
                type="button"
                onClick={() => handleSelectDate(todayKey)}
                className="rounded-full border-[1.25px] border-[var(--sl-border)] bg-[var(--sl-card)] px-3 py-0.5 text-[11px] font-semibold"
              >
                Jump to Today
              </button>
            )}
            {session?.user && cloudSettings.journal_setup_done === 1 && (
              <button
                type="button"
                onClick={() => setIsCustomizing((prev) => !prev)}
                className="inline-flex items-center gap-1 rounded-full border-[1.25px] border-[var(--sl-border)] bg-[var(--sl-card)] px-3 py-0.5 text-[11px] font-semibold"
              >
                <SlidersHorizontal className="w-3 h-3" />
                <span>{isCustomizing ? "Done" : "Customize"}</span>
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
        <div className="mb-3 h-[2px] w-full overflow-hidden rounded-full bg-[var(--sl-border-subtle)]/40">
          <div className="h-full w-1/3 bg-[#E88D67] animate-pulse rounded-full" />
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
            className="mb-5 rounded-[16px] border-[1.25px] border-[#1F1D1B] bg-[#C5E3D3] text-[#1F1D1B] px-4 py-3 flex items-center justify-between gap-3"
          >
            <span className="text-[13px] font-semibold">{autoFillBanner}</span>
            <button
              type="button"
              onClick={() => setAutoFillBanner(null)}
              className="text-[12px] font-semibold underline shrink-0"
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
          <div className="w-12 h-12 rounded-full border-[1.25px] border-[var(--sl-border)] bg-[#F7C59F] text-[#1F1D1B] flex items-center justify-center">
            <Lock className="w-5 h-5" />
          </div>
          <h2 className="font-display text-[28px] leading-[34px]">
            Your private journal awaits
          </h2>
          <p className="text-[14px] leading-[21px] text-[var(--sl-muted)]">
            Sign in to customize your daily check-in and save entries securely to
            your Life Book.
          </p>
          <button
            type="button"
            onClick={() => openAuthModal()}
            className="mt-1 rounded-full border-[1.25px] border-[var(--sl-border)] bg-[var(--sl-cta)] text-[var(--sl-cta-text)] px-6 py-2.5 text-[13px] font-semibold hover:opacity-90"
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
          <div className="h-28 rounded-[20px] border-[1.25px] border-[var(--sl-border-subtle)] bg-[var(--sl-card)]" />
          <div className="h-56 rounded-[20px] border-[1.25px] border-[var(--sl-border-subtle)] bg-[var(--sl-card)]" />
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
              className={`rounded-[20px] border-[1.25px] border-[var(--sl-border)] bg-[var(--sl-card)] p-5 md:p-6 flex flex-col gap-3.5 ${
                recordPromptActive ? "ring-2 ring-[#E88D67]" : ""
              }`}
            >
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div className="flex flex-col gap-1">
                  <span className="text-[11px] font-semibold uppercase tracking-wider text-[var(--sl-muted)]">
                    Speak Once, Fill Everything • {displayDate}
                  </span>
                  <h2 className="font-display text-[24px] leading-[30px]">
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
                    label="Speak Your Day • 60s"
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
                  className={`rounded-[20px] border-[1.25px] border-[var(--sl-border)] bg-[var(--sl-card)] p-5 flex flex-col gap-3 ${ringIfHighlighted(
                    "mood"
                  )}`}
                >
                  <span className="text-[11px] font-semibold uppercase tracking-wider text-[var(--sl-muted)]">
                    Daily Mood
                  </span>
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
                          style={
                            active
                              ? { backgroundColor: m.bg, color: "#1F1D1B" }
                              : undefined
                          }
                          className={`rounded-full border-[1.25px] px-3 py-1.5 text-[12px] font-semibold transition-colors ${
                            active
                              ? "border-[#1F1D1B]"
                              : "border-[var(--sl-border)] bg-[var(--sl-sheet)] text-[var(--sl-muted)] hover:text-[var(--sl-ink)]"
                          }`}
                        >
                          {m.emoji} {m.label}
                        </motion.button>
                      );
                    })}
                  </div>
                </section>
              )}

              {/* Day Score (1–10) */}
              {hasModule("day_score") && (
                <section
                  className={`rounded-[20px] border-[1.25px] border-[var(--sl-border)] bg-[var(--sl-card)] p-5 flex flex-col gap-3 ${ringIfHighlighted(
                    "day_score"
                  )}`}
                >
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-semibold uppercase tracking-wider text-[var(--sl-muted)]">
                      Day Score
                    </span>
                    <span className="text-[12px] font-semibold tabular-nums">
                      {dayScore ? `${dayScore} / 10 • ${getScoreLabel(dayScore)}` : "Tap 1–10"}
                    </span>
                  </div>
                  <div className="grid grid-cols-5 sm:grid-cols-10 gap-1.5">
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
                          className={`h-9 rounded-full border-[1.25px] text-[12px] font-bold tabular-nums transition-colors ${
                            active
                              ? "bg-[var(--sl-cta)] text-[var(--sl-cta-text)] border-[var(--sl-border)]"
                              : "bg-[var(--sl-sheet)] text-[var(--sl-ink)] border-[var(--sl-border-subtle)] hover:border-[var(--sl-border)]"
                          }`}
                        >
                          {num}
                        </motion.button>
                      );
                    })}
                  </div>
                </section>
              )}

              {/* Sleep Hours */}
              {hasModule("sleep") && (
                <section
                  className={`rounded-[20px] border-[1.25px] border-[var(--sl-border)] bg-[var(--sl-card)] p-5 flex flex-col gap-3 ${ringIfHighlighted(
                    "sleep"
                  )}`}
                >
                  <span className="text-[11px] font-semibold uppercase tracking-wider text-[var(--sl-muted)]">
                    Sleep Hours
                  </span>
                  <div className="flex items-center justify-between gap-3">
                    <motion.button
                      whileTap={{ scale: 0.92 }}
                      type="button"
                      onClick={() => {
                        const next = Math.max(0, (sleepHours ?? 7) - 0.5);
                        setSleepHours(next);
                        persistJournal({ sleep_hours: next });
                      }}
                      aria-label="Decrease sleep hours"
                      className="w-9 h-9 rounded-full border-[1.25px] border-[var(--sl-border)] bg-[var(--sl-sheet)] flex items-center justify-center"
                    >
                      <Minus className="w-4 h-4" />
                    </motion.button>
                    <span className="font-display text-[32px] leading-none tabular-nums">
                      {sleepHours !== null ? `${sleepHours}h` : "—"}
                    </span>
                    <motion.button
                      whileTap={{ scale: 0.92 }}
                      type="button"
                      onClick={() => {
                        const next = Math.min(24, (sleepHours ?? 7) + 0.5);
                        setSleepHours(next);
                        persistJournal({ sleep_hours: next });
                      }}
                      aria-label="Increase sleep hours"
                      className="w-9 h-9 rounded-full border-[1.25px] border-[var(--sl-border)] bg-[var(--sl-sheet)] flex items-center justify-center"
                    >
                      <Plus className="w-4 h-4" />
                    </motion.button>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {[6, 7, 7.5, 8].map((preset) => (
                      <button
                        key={preset}
                        type="button"
                        onClick={() => {
                          setSleepHours(preset);
                          persistJournal({ sleep_hours: preset });
                        }}
                        className={`rounded-full border px-2.5 py-0.5 text-[11px] font-semibold tabular-nums ${
                          sleepHours === preset
                            ? "border-[#1F1D1B] bg-[#C5E3D3] text-[#1F1D1B]"
                            : "border-[var(--sl-border-subtle)] bg-[var(--sl-sheet)] text-[var(--sl-muted)]"
                        }`}
                      >
                        {preset}h
                      </button>
                    ))}
                  </div>
                </section>
              )}

              {/* Screen Time */}
              {hasModule("screen_time") && (
                <section
                  className={`rounded-[20px] border-[1.25px] border-[var(--sl-border)] bg-[var(--sl-card)] p-5 flex flex-col gap-3 ${ringIfHighlighted(
                    "screen_time"
                  )}`}
                >
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-semibold uppercase tracking-wider text-[var(--sl-muted)]">
                      Screen Time
                    </span>
                    <span className="font-display text-[26px] leading-none tabular-nums">
                      {screenTimeMin !== null ? `${curHours}h ${curMins}m` : "—"}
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
                        className="rounded-full border border-[var(--sl-border)] bg-[var(--sl-sheet)] px-2.5 py-1 text-[11px] font-semibold"
                      >
                        -1h
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          const next = Math.min(960, (screenTimeMin ?? 0) + 60);
                          setScreenTimeMin(next);
                          persistJournal({ screen_time_min: next });
                        }}
                        className="rounded-full border border-[var(--sl-border)] bg-[var(--sl-sheet)] px-2.5 py-1 text-[11px] font-semibold"
                      >
                        +1h
                      </button>
                    </div>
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
                          className={`rounded-full border px-2 py-1 text-[11px] font-semibold tabular-nums ${
                            screenTimeMin !== null && curMins === m
                              ? "border-[#1F1D1B] bg-[#FBE29D] text-[#1F1D1B]"
                              : "border-[var(--sl-border-subtle)] bg-[var(--sl-sheet)] text-[var(--sl-muted)]"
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
                  className={`md:col-span-2 rounded-[20px] border-[1.25px] border-[var(--sl-border)] bg-[var(--sl-card)] p-5 flex flex-col gap-3.5 ${ringIfHighlighted(
                    "habits"
                  )}`}
                >
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-semibold uppercase tracking-wider text-[var(--sl-muted)]">
                      Daily Habits ({habitsList.filter((h) => h.is_completed === 1).length}/{habitsList.length})
                    </span>
                    <button
                      type="button"
                      onClick={() => setIsAddHabitOpen(true)}
                      className="inline-flex items-center gap-1 rounded-full border-[1.25px] border-[var(--sl-border)] bg-[var(--sl-sheet)] px-3 py-1 text-[11px] font-semibold"
                    >
                      <Plus className="w-3 h-3" />
                      Add Habit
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
                          <motion.button
                            whileTap={{ scale: 0.98 }}
                            key={h.id}
                            type="button"
                            onClick={() => handleToggleHabit(h.id)}
                            className="rounded-[14px] border-[1.25px] border-[var(--sl-border)] bg-[var(--sl-sheet)] px-3.5 py-2.5 flex items-center gap-3 text-left"
                          >
                            <motion.span
                              animate={done ? { scale: [1, 1.15, 1] } : { scale: 1 }}
                              className={`w-5 h-5 rounded-full border-[1.25px] flex items-center justify-center shrink-0 ${
                                done
                                  ? resolvedTheme === "night"
                                    ? "bg-[#E89976] border-[#E89976] text-[#141312]"
                                    : "bg-[#1F1D1B] border-[#1F1D1B] text-[#FFFFFF]"
                                  : "bg-[var(--sl-card)] border-[var(--sl-border)] text-transparent"
                              }`}
                            >
                              <Check className="w-3 h-3" strokeWidth={2.5} />
                            </motion.span>
                            <span className="text-[15px]">{h.emoji}</span>
                            <span
                              className={`text-[13px] font-medium truncate ${
                                done ? "line-through text-[var(--sl-muted)]" : ""
                              }`}
                            >
                              {h.name}
                            </span>
                          </motion.button>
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
                <section className="rounded-[20px] border-[1.25px] border-[var(--sl-border)] bg-[var(--sl-card)] p-5 flex flex-col gap-3">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-semibold uppercase tracking-wider text-[var(--sl-muted)]">
                      Daily Selfie
                    </span>
                    {selfieUrl && (
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => selfieInputRef.current?.click()}
                          aria-label="Retake selfie"
                          className="w-7 h-7 rounded-full border border-[var(--sl-border)] bg-[var(--sl-sheet)] flex items-center justify-center"
                        >
                          <RefreshCw className="w-3 h-3" />
                        </button>
                        <button
                          type="button"
                          onClick={handleDeleteSelfie}
                          aria-label="Remove selfie"
                          className="w-7 h-7 rounded-full border border-[var(--sl-border)] bg-[var(--sl-sheet)] flex items-center justify-center"
                        >
                          <Trash2 className="w-3 h-3" />
                        </button>
                      </div>
                    )}
                  </div>

                  {isUploadingSelfie ? (
                    <div className="h-44 rounded-[14px] border-[1.25px] border-dashed border-[var(--sl-border)] bg-[var(--sl-sheet)] flex items-center justify-center text-[12px] text-[var(--sl-muted)]">
                      Saving selfie...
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
                      className="relative group h-48 w-full rounded-[14px] border-[1.25px] border-[var(--sl-border)] overflow-hidden bg-[var(--sl-sheet)]"
                    >
                      <img
                        src={selfieUrl}
                        alt={`Selfie for ${displayDate}`}
                        className="w-full h-full object-cover"
                      />
                      <span className="absolute top-2 right-2 w-7 h-7 rounded-full bg-black/50 text-white opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                        <Maximize2 className="w-3.5 h-3.5" />
                      </span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => selfieInputRef.current?.click()}
                      className="h-44 rounded-[14px] border-[1.25px] border-dashed border-[var(--sl-border)] bg-[var(--sl-sheet)] flex flex-col items-center justify-center gap-2 text-[var(--sl-muted)] hover:text-[var(--sl-ink)] transition-colors"
                    >
                      <Camera className="w-6 h-6" />
                      <span className="text-[12px] font-semibold">
                        Snap Today&apos;s Selfie
                      </span>
                    </button>
                  )}
                </section>
              )}

              {hasModule("photos") && (
                <section className="rounded-[20px] border-[1.25px] border-[var(--sl-border)] bg-[var(--sl-card)] p-5 flex flex-col gap-3">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-semibold uppercase tracking-wider text-[var(--sl-muted)]">
                      Photo Memories ({photos.length}/4)
                    </span>
                    {photos.length < 4 && (
                      <button
                        type="button"
                        disabled={isUploadingPhoto}
                        onClick={() => photoInputRef.current?.click()}
                        className="inline-flex items-center gap-1 rounded-full border-[1.25px] border-[var(--sl-border)] bg-[var(--sl-sheet)] px-3 py-1 text-[11px] font-semibold disabled:opacity-50"
                      >
                        <Plus className="w-3 h-3" />
                        {isUploadingPhoto ? "Uploading..." : "Add Photo"}
                      </button>
                    )}
                  </div>

                  {photos.length === 0 ? (
                    <button
                      type="button"
                      onClick={() => photoInputRef.current?.click()}
                      className="h-44 rounded-[14px] border-[1.25px] border-dashed border-[var(--sl-border)] bg-[var(--sl-sheet)] flex flex-col items-center justify-center gap-2 text-[var(--sl-muted)] hover:text-[var(--sl-ink)] transition-colors"
                    >
                      <Camera className="w-6 h-6" />
                      <span className="text-[12px] font-semibold">
                        Add up to 4 Photo Memories
                      </span>
                    </button>
                  ) : (
                    <div className="grid grid-cols-2 gap-3">
                      {photos.map((p) => (
                        <div
                          key={p.key}
                          className="rounded-[14px] border-[1.25px] border-[var(--sl-border)] bg-[var(--sl-sheet)] p-2 flex flex-col gap-1.5"
                        >
                          <div className="relative group h-28 rounded-[10px] overflow-hidden border border-[var(--sl-border-subtle)]">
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
                              className="absolute top-1.5 right-1.5 w-6 h-6 rounded-full bg-black/60 text-white flex items-center justify-center opacity-80 hover:opacity-100"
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
                            className="w-full bg-transparent border-0 px-1 py-0.5 text-[11px] text-[var(--sl-ink)] placeholder:text-[var(--sl-muted)] focus:outline-none"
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
              className={`rounded-[20px] border-[1.25px] border-[var(--sl-border)] bg-[var(--sl-card)] p-5 md:p-8 flex flex-col gap-5 ${ringIfHighlighted(
                "story"
              )}`}
            >
              <header className="flex items-center justify-between gap-2">
                <span className="text-[12px] font-medium uppercase tracking-wider text-[var(--sl-muted)]">
                  Written Diary • {displayDate}
                </span>
                <span className="text-[11px] font-medium text-[var(--sl-muted)]">
                  {saveState === "saving"
                    ? "Saving..."
                    : saveState === "saved"
                    ? "Saved ✓"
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
                className="w-full bg-transparent border-0 p-0 font-display text-[28px] md:text-[36px] leading-[34px] md:leading-[42px] tracking-[-0.25px] text-[var(--sl-ink)] placeholder:text-[var(--sl-muted)]/60 focus:outline-none"
              />

              {cleanedContent && (
                <div className="flex items-center">
                  <div className="inline-grid grid-cols-2 rounded-full border-[1.25px] border-[var(--sl-border)] bg-[var(--sl-sheet)] p-0.5 gap-0.5">
                    <button
                      type="button"
                      onClick={() => setContentViewMode("cleaned")}
                      className={`rounded-full px-3 py-1 text-[11px] font-semibold transition-colors ${
                        contentViewMode === "cleaned"
                          ? resolvedTheme === "night"
                            ? "bg-[#E89976] text-[#141312]"
                            : "bg-[#1F1D1B] text-[#FFFFFF]"
                          : "text-[var(--sl-muted)]"
                      }`}
                    >
                      Cleaned
                    </button>
                    <button
                      type="button"
                      onClick={() => setContentViewMode("raw")}
                      className={`rounded-full px-3 py-1 text-[11px] font-semibold transition-colors ${
                        contentViewMode === "raw"
                          ? resolvedTheme === "night"
                            ? "bg-[#E89976] text-[#141312]"
                            : "bg-[#1F1D1B] text-[#FFFFFF]"
                          : "text-[var(--sl-muted)]"
                      }`}
                    >
                      Raw Original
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
                  <span className="text-[11px] font-medium text-[var(--sl-muted)]">
                    Silent Paper — untouched private text
                  </span>
                ) : rawContent.trim().length > 0 ? (
                  <button
                    type="button"
                    onClick={handleCleanUp}
                    disabled={isCleaningUp}
                    className="inline-flex items-center gap-1.5 rounded-full border-[1.25px] border-[var(--sl-border)] bg-[#FBE29D] text-[#1F1D1B] px-3.5 py-2 text-[12px] font-semibold hover:opacity-90 disabled:opacity-60"
                  >
                    {isCleaningUp ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <Sparkles className="w-3.5 h-3.5" />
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
                  className={`inline-flex items-center gap-1.5 rounded-full border-[1.25px] px-3.5 py-2 text-[12px] font-medium transition-colors ${
                    silentPaper === 1
                      ? resolvedTheme === "night"
                        ? "bg-[#E89976] text-[#141312] border-[#E89976]"
                        : "bg-[#1F1D1B] text-[#FFFFFF] border-[#1F1D1B]"
                      : "bg-[var(--sl-sheet)] text-[var(--sl-ink)] border-[var(--sl-border)] hover:opacity-80"
                  }`}
                >
                  <EyeOff className="w-3.5 h-3.5" />
                  <span>Silent Paper</span>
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
            className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm"
            role="dialog"
            aria-modal="true"
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.96 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.96 }}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-2xl rounded-[20px] border-[1.25px] border-[var(--sl-border)] bg-[var(--sl-card)] p-4 flex flex-col gap-3"
            >
              <div className="flex items-center justify-between">
                <span className="text-[13px] font-semibold">
                  {lightbox.caption}
                </span>
                <button
                  type="button"
                  onClick={() => setLightbox(null)}
                  aria-label="Close photo"
                  className="w-8 h-8 rounded-full border-[1.25px] border-[var(--sl-border)] bg-[var(--sl-sheet)] flex items-center justify-center"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <div className="rounded-[12px] border-[1.25px] border-[var(--sl-border)] overflow-hidden bg-[var(--sl-sheet)] max-h-[70vh] flex items-center justify-center">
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
