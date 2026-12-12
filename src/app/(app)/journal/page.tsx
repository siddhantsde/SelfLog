"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import dynamic from "next/dynamic";
import { motion, AnimatePresence } from "framer-motion";
import { SolarLinear } from "@/components/icons/SolarIcons";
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
import {
  getCached,
  invalidatePrefixes,
  prefetchJSON,
  setCached,
} from "@/lib/client-cache";
import { compressImageToWebp } from "@/lib/image-compress";
import type { DiarySectionsData } from "@/components/journal/PhysicalDiaryBook";

const JournalModuleCustomizer = dynamic(
  () =>
    import("@/components/journal/JournalModuleCustomizer").then(
      (m) => m.JournalModuleCustomizer
    ),
  { ssr: false }
);

const PhysicalDiaryBook = dynamic(
  () =>
    import("@/components/journal/PhysicalDiaryBook").then(
      (m) => m.PhysicalDiaryBook
    ),
  {
    ssr: false,
    loading: () => (
      <div className="w-full min-h-[260px] rounded-[16px] bg-card-surface zine-border zine-shadow p-6 animate-pulse" />
    ),
  }
);
import { VoiceDayHeroCard } from "@/components/journal/VoiceDayHeroCard";
import {
  DailyMediaRow,
  PhotoMemoryItem,
} from "@/components/journal/DailyMediaRow";
import { UnifiedDailyCheckInCard } from "@/components/journal/UnifiedDailyCheckInCard";
import { parseJournalModules } from "@/lib/journal-modules";
import { HabitIcon } from "@/lib/habit-icons";
import { AddHabitModal } from "@/components/habits/AddHabitModal";
import {
  AchievementToast,
  UnlockedBadgeBanner,
} from "@/components/ui/AchievementToast";
import { SILKY_EASE } from "@/components/shell/PageTransition";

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
  energy_level?: string | null;
  emotions?: string[];
  diary_sections?: DiarySectionsData;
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

const FIELD_LABELS: Record<string, string> = {
  mood: "Mood",
  day_score: "Day Score",
  sleep: "Sleep",
  screen_time: "Screen Time",
  energy: "Energy Level",
  emotions: "Emotions",
  habits: "Habits",
  story: "Story",
  grateful: "Grateful For",
  win: "Today's Win",
  memories_today: "Memories from Today",
};

const DEFAULT_DIARY_SECTIONS: DiarySectionsData = {
  grateful: ["", "", ""],
  win: "",
  memories_today: "",
  font_style: "handwriting",
};

function getSavedDiaryFont(): "handwriting" | "book" | "clean" {
  if (typeof window === "undefined") return "handwriting";
  const saved = window.localStorage.getItem("selflog_diary_font");
  if (saved === "handwriting" || saved === "book" || saved === "clean") {
    return saved;
  }
  return "handwriting";
}

function getWeekMonthYearLabel(
  startDateKey: string,
  endDateKey: string
): string {
  const [sy, sm, sd] = startDateKey.split("-").map(Number);
  const [ey, em, ed] = endDateKey.split("-").map(Number);
  const startDt = new Date(sy, (sm || 1) - 1, sd || 1);
  const endDt = new Date(ey, (em || 1) - 1, ed || 1);

  if (sm === em && sy === ey) {
    return startDt.toLocaleDateString("en-US", {
      month: "long",
      year: "numeric",
    });
  }
  const sMonth = startDt.toLocaleDateString("en-US", { month: "short" });
  const eMonth = endDt.toLocaleDateString("en-US", { month: "short" });
  return sy === ey
    ? `${sMonth} – ${eMonth} ${ey}`
    : `${sMonth} – ${eMonth} ${ey}`;
}

export default function JournalPage() {
  const {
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
  const [diarySections, setDiarySections] = useState<DiarySectionsData>(
    DEFAULT_DIARY_SECTIONS
  );
  const [mood, setMood] = useState<string | null>(null);
  const [dayScore, setDayScore] = useState<number | null>(null);
  const [sleepHours, setSleepHours] = useState<number | null>(null);
  const [screenTimeMin, setScreenTimeMin] = useState<number | null>(null);
  const [energyLevel, setEnergyLevel] = useState<string | null>(null);
  const [emotions, setEmotions] = useState<string[]>([]);
  const [selfieUrl, setSelfieUrl] = useState<string | null>(null);
  const [photos, setPhotos] = useState<PhotoMemoryItem[]>([]);
  const [audioUrl, setAudioUrl] = useState<string | null>(null);
  const [audioDurationSec, setAudioDurationSec] = useState<number | null>(null);
  const [, setGlobalSilentPaper] = useState<boolean>(false);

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
  const [weekDirection, setWeekDirection] = useState<1 | -1>(1);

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

  const applyPayloadToState = useCallback((data: JournalDayResponse) => {
    isHydratingRef.current = true;
    const e = data.entry;
    setChapterTitle(e?.chapter_title ?? "");
    setRawContent(e?.raw_content ?? "");
    setCleanedContent(e?.cleaned_content ?? null);
    setContentViewMode(e?.cleaned_content ? "cleaned" : "raw");
    const ds = e?.diary_sections;
    const gratefulArr = Array.isArray(ds?.grateful)
      ? [ds.grateful[0] ?? "", ds.grateful[1] ?? "", ds.grateful[2] ?? ""]
      : ["", "", ""];
    setDiarySections({
      grateful: gratefulArr,
      win: ds?.win ?? "",
      memories_today: ds?.memories_today ?? "",
      font_style: ds?.font_style ?? getSavedDiaryFont(),
    });
    setMood(e?.mood ?? null);
    setDayScore(e?.day_score ?? null);
    setSleepHours(e?.sleep_hours ?? null);
    setScreenTimeMin(e?.screen_time_min ?? null);
    setEnergyLevel(e?.energy_level ?? null);
    setEmotions(Array.isArray(e?.emotions) ? e.emotions : []);
    setSelfieUrl(e?.selfie_url ?? null);
    setPhotos(e?.photos ?? []);
    setAudioUrl(e?.audio_url ?? null);
    setAudioDurationSec(e?.audio_duration_sec ?? null);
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
        setCached(`journal:day:${dateKey}`, json);
        return json;
      } catch {
        return null;
      }
    },
    []
  );

  const loadDate = useCallback(
    async (dateKey: string) => {
      const cached =
        dayCacheRef.current.get(dateKey) ??
        getCached<JournalDayResponse>(`journal:day:${dateKey}`);
      if (cached) {
        dayCacheRef.current.set(dateKey, cached);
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
      if (!dayCacheRef.current.has(prevKey)) {
        prefetchJSON(
          `journal:day:${prevKey}`,
          `/api/journal?date=${encodeURIComponent(prevKey)}`
        );
      }
      if (!dayCacheRef.current.has(nextKey)) {
        prefetchJSON(
          `journal:day:${nextKey}`,
          `/api/journal?date=${encodeURIComponent(nextKey)}`
        );
      }
    },
    [applyPayloadToState, fetchDayPayload]
  );

  useEffect(() => {
    if (!isDateInitialized || sessionPending) return;
    if (!session?.user?.id) {
      setIsInitialLoad(false);
      return;
    }
    loadDate(selectedDate);
  }, [isDateInitialized, sessionPending, session?.user?.id, selectedDate, loadDate]);

  const persistJournal = useCallback(
    async (
      overrides?: Partial<{
        chapter_title: string;
        raw_content: string;
        cleaned_content: string | null;
        diary_sections: DiarySectionsData;
        mood: string | null;
        day_score: number | null;
        sleep_hours: number | null;
        screen_time_min: number | null;
        energy_level: string | null;
        emotions: string[];
      }>
    ) => {
      if (!session?.user || isHydratingRef.current) return;

      const payload = {
        entry_date: selectedDate,
        chapter_title: overrides?.chapter_title ?? chapterTitle,
        raw_content: overrides?.raw_content ?? rawContent,
        cleaned_content:
          overrides?.cleaned_content !== undefined
            ? overrides.cleaned_content
            : cleanedContent,
        diary_sections: overrides?.diary_sections ?? diarySections,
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
        energy_level:
          overrides?.energy_level !== undefined
            ? overrides.energy_level
            : energyLevel,
        emotions:
          overrides?.emotions !== undefined ? overrides.emotions : emotions,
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
        invalidatePrefixes([
          "home:",
          "analytics:",
          "calendar:",
          `journal:day:${selectedDate}`,
        ]);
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
      cleanedContent,
      diarySections,
      mood,
      dayScore,
      sleepHours,
      screenTimeMin,
      energyLevel,
      emotions,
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
        cleaned_content: string | null;
        diary_sections: DiarySectionsData;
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
        empty_speech?: boolean;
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

      if (data.empty_speech) {
        showError("Couldn't hear anything — try speaking a little closer.");
      } else if (data.silent_paper && data.ai_skipped_reason) {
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

  const updateDayCacheMedia = (
    patch: Partial<{ selfie_url: string | null; photos: PhotoMemoryItem[] }>
  ) => {
    const existing = dayCacheRef.current.get(selectedDate);
    if (existing) {
      dayCacheRef.current.set(selectedDate, {
        ...existing,
        entry: existing.entry
          ? { ...existing.entry, ...patch }
          : {
              entry_date: selectedDate,
              chapter_title: null,
              raw_content: null,
              cleaned_content: null,
              highlight_line: null,
              mood: null,
              day_score: null,
              sleep_hours: null,
              screen_time_min: null,
              energy_level: null,
              emotions: [],
              selfie_url: patch.selfie_url ?? null,
              photos: patch.photos ?? [],
              audio_url: null,
              audio_duration_sec: null,
              silent_paper: 0,
            },
      });
    }
  };

  const handleUploadSelfieFile = async (file: File) => {
    setIsUploadingSelfie(true);
    try {
      const compressed = await compressImageToWebp(file, "selfie");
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
        throw new Error(data.error || "Could not upload selfie.");
      }
      setSelfieUrl(data.selfie_url);
      updateDayCacheMedia({ selfie_url: data.selfie_url });
      setSavedDates((prev) =>
        prev.includes(selectedDate) ? prev : [...prev, selectedDate]
      );
      showBadges(data.newly_unlocked_badges);
      await fetchDayPayload(selectedDate);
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
      updateDayCacheMedia({ selfie_url: null });
      await fetchDayPayload(selectedDate);
    } catch {
      showError("Could not remove selfie.");
    }
  };

  const handleUploadPhotosFiles = async (filesInput: FileList | File[]) => {
    const incoming = Array.from(filesInput);
    const remainingSlots = Math.max(0, 4 - photos.length);
    const batch = incoming.slice(0, remainingSlots);
    if (batch.length === 0) return;

    setIsUploadingPhoto(true);
    try {
      let latestPhotos = photos;
      for (const file of batch) {
        const compressed = await compressImageToWebp(file, "photo");
        const fd = new FormData();
        fd.append("file", compressed);
        fd.append("date", selectedDate);
        const res = await fetch("/api/media/photos", {
          method: "POST",
          body: fd,
        });
        const data = (await res.json()) as {
          photos?: PhotoMemoryItem[];
          error?: string;
        };
        if (!res.ok || !data.photos) {
          throw new Error(data.error || "Could not upload photo.");
        }
        latestPhotos = data.photos;
        setPhotos(latestPhotos);
      }
      updateDayCacheMedia({ photos: latestPhotos });
      setSavedDates((prev) =>
        prev.includes(selectedDate) ? prev : [...prev, selectedDate]
      );
      await fetchDayPayload(selectedDate);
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
    if (isCleaningUp) return;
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
  const weekMonthYear = useMemo(
    () =>
      getWeekMonthYearLabel(
        weekDays[0]?.dateKey ?? selectedDate,
        weekDays[6]?.dateKey ?? selectedDate
      ),
    [weekDays, selectedDate]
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
    <div className="w-full flex items-center gap-1.5 sm:gap-2.5">
      <motion.button
        whileTap={{ scale: 0.92 }}
        type="button"
        onClick={() => {
          setWeekDirection(-1);
          handleSelectDate(addDaysToDateKey(selectedDate, -7));
        }}
        aria-label="Previous week"
        className="w-8 h-8 sm:w-9 sm:h-9 rounded-full zine-border zine-shadow-sm bg-card-surface flex items-center justify-center hover:bg-rail-butter/60 transition-colors shrink-0"
      >
        <SolarLinear.ChevronLeft className="w-4 h-4" />
      </motion.button>

      <div className="flex-1 min-w-0 overflow-hidden p-1 -m-1">
        <motion.nav
          key={weekDays[0]?.dateKey ?? "week"}
          initial={{ opacity: 0.35, x: weekDirection * 22 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ duration: 0.2, ease: SILKY_EASE }}
          aria-label="Week calendar"
          className="grid grid-cols-7 gap-1.5 sm:gap-2.5 w-full"
        >
          {weekDays.map((day) => {
            const isSelected = day.dateKey === selectedDate;
            const hasEntry = savedDates.includes(day.dateKey);
            return (
              <motion.button
                key={day.dateKey}
                whileTap={{ scale: 0.96 }}
                type="button"
                onClick={() => handleSelectDate(day.dateKey)}
                aria-pressed={isSelected}
                className={`w-full rounded-[10px] zine-border zine-shadow-sm py-1.5 sm:py-2 px-1 flex flex-col items-center gap-0.5 transition-colors ${
                  isSelected
                    ? "bg-sage text-on-sage"
                    : "bg-card-surface text-ink hover:bg-paper-bg"
                }`}
              >
                <span
                  className={`text-[10px] sm:text-[11px] font-bold uppercase tracking-[0.04em] ${
                    isSelected ? "text-on-sage" : "text-muted-ink"
                  }`}
                >
                  {day.weekday.slice(0, 3)}
                </span>
                <span className="font-headline text-[17px] sm:text-[20px] leading-[22px] sm:leading-[24px] font-bold tabular-nums">
                  {day.dayNum}
                </span>
                <span
                  aria-hidden="true"
                  className={`w-1.5 h-1.5 rounded-full transition-colors ${
                    hasEntry ? "bg-ink" : "bg-transparent"
                  }`}
                />
              </motion.button>
            );
          })}
        </motion.nav>
      </div>

      <motion.button
        whileTap={{ scale: 0.92 }}
        type="button"
        onClick={() => {
          setWeekDirection(1);
          handleSelectDate(addDaysToDateKey(selectedDate, 7));
        }}
        aria-label="Next week"
        className="w-8 h-8 sm:w-9 sm:h-9 rounded-full zine-border zine-shadow-sm bg-card-surface flex items-center justify-center hover:bg-rail-butter/60 transition-colors shrink-0"
      >
        <SolarLinear.ChevronRight className="w-4 h-4" />
      </motion.button>
    </div>
  );

  const habitsDoneCount = habitsList.filter((h) => h.is_completed === 1).length;

  return (
    <AppShell activeTab="journal" title="JOURNAL" bandVariant="journal">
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
              <SolarLinear.Sliders className="w-4 h-4" />
            </button>
          )}
        </div>
      </header>

      {/* Top Control Strip: Week + Month Header Row + 7-Day Date Cards */}
      {session?.user && !showSetupPicker && (
        <div className="flex flex-col gap-3 mb-6">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 shrink-0">
              <span className="rounded-full bg-card-surface zine-dashed px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-ink tabular-nums whitespace-nowrap">
                Week {weekNumber}
              </span>
              {selectedDate !== todayKey && (
                <button
                  type="button"
                  onClick={() => handleSelectDate(todayKey)}
                  className="rounded-full zine-border zine-shadow-sm bg-marigold text-on-marigold px-3 py-1 text-[11px] font-bold hover:opacity-90 whitespace-nowrap"
                >
                  Today
                </button>
              )}
            </div>

            <div className="flex items-center gap-2.5 min-w-0">
              <span className="font-headline text-[15px] sm:text-[20px] font-bold text-ink tabular-nums whitespace-nowrap truncate">
                {weekMonthYear}
              </span>
              {cloudSettings.journal_setup_done === 1 && (
                <button
                  type="button"
                  onClick={() => setIsCustomizing((prev) => !prev)}
                  className="hidden md:inline-flex items-center gap-1.5 rounded-full zine-border zine-shadow-sm bg-card-surface text-ink px-3.5 py-1.5 text-[12px] font-bold hover:bg-paper-bg"
                >
                  <SolarLinear.Sliders className="w-3.5 h-3.5" />
                  <span>{isCustomizing ? "Back to Page" : "Customize"}</span>
                </button>
              )}
            </div>
          </div>

          {weekStrip}
        </div>
      )}

      {/* Fixed-height 2px top shimmer slot (zero layout shift on date change) */}
      <div
        aria-hidden="true"
        className={`mb-3 h-[2px] w-full overflow-hidden rounded-full transition-opacity duration-150 ${
          isFetchingDate ? "bg-paper-grid opacity-100" : "bg-transparent opacity-0"
        }`}
      >
        <div className="h-full w-1/3 bg-forest animate-pulse rounded-full" />
      </div>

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
              <SolarLinear.Alert className="w-4 h-4 shrink-0" />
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
            <SolarLinear.Lock className="w-5 h-5" />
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
        <div className="grid grid-cols-1 lg:grid-cols-[58fr_42fr] lg:grid-rows-[auto_1fr] gap-5 md:gap-7 items-start">
          {/* LEFT COLUMN (58% — Eye-Catching Voice Card ABOVE Living Physical Spiral Diary) */}
          {(hasModule("voice") || hasModule("story")) && (
            <div className="lg:col-start-1 flex flex-col gap-5">
              {hasModule("voice") && (
                <VoiceDayHeroCard
                  audioUrl={audioUrl}
                  audioDurationSec={audioDurationSec}
                  isUploadingAudio={isUploadingAudio}
                  recordPromptActive={recordPromptActive}
                  onVoiceCaptured={handleVoiceDayCaptured}
                  onVoiceError={showError}
                  onDeleteAudio={handleDeleteAudio}
                />
              )}

              {hasModule("story") && (
                <div className={ringIfHighlighted("story")}>
                  <PhysicalDiaryBook
                    selectedDate={selectedDate}
                    displayDate={displayDate}
                    chapterTitle={chapterTitle}
                    rawContent={rawContent}
                    cleanedContent={cleanedContent}
                    contentViewMode={contentViewMode}
                    diarySections={diarySections}
                    saveState={saveState}
                    isCleaningUp={isCleaningUp}
                    inspirationPrompt={inspirationPrompt}
                    onDismissPrompt={() => setInspirationPrompt(null)}
                    onChangeChapterTitle={(val) => {
                      setChapterTitle(val);
                      scheduleAutoSave({ chapter_title: val });
                    }}
                    onChangeRawContent={(val) => {
                      setRawContent(val);
                      scheduleAutoSave({ raw_content: val });
                    }}
                    onChangeCleanedContent={(val) => {
                      setCleanedContent(val);
                      scheduleAutoSave({ cleaned_content: val });
                    }}
                    onChangeContentViewMode={setContentViewMode}
                    onChangeDiarySections={(next) => {
                      setDiarySections(next);
                      scheduleAutoSave({ diary_sections: next });
                    }}
                    onCleanUp={handleCleanUp}
                  />
                </div>
              )}
            </div>
          )}

          {/* RIGHT COLUMN (42% — Unified Check-In STRICTLY ABOVE Selfie + Photos) */}
          <div className="lg:col-start-2 lg:row-start-1 lg:row-span-2 flex flex-col gap-5">
            <UnifiedDailyCheckInCard
              showMood={hasModule("mood")}
              showDayScore={hasModule("day_score")}
              showSleep={hasModule("sleep")}
              showScreenTime={hasModule("screen_time")}
              showEnergy={hasModule("energy")}
              showEmotions={hasModule("emotions")}
              mood={mood}
              dayScore={dayScore}
              sleepHours={sleepHours}
              screenTimeMin={screenTimeMin}
              energyLevel={energyLevel}
              emotions={emotions}
              highlightedFields={highlightedFields}
              onChangeMood={(next) => {
                setMood(next);
                persistJournal({ mood: next });
              }}
              onChangeDayScore={(next) => {
                setDayScore(next);
                persistJournal({ day_score: next });
              }}
              onCommitSleep={(next) => {
                setSleepHours(next);
                persistJournal({ sleep_hours: next });
              }}
              onCommitScreenTime={(next) => {
                setScreenTimeMin(next);
                persistJournal({ screen_time_min: next });
              }}
              onChangeEnergy={(next) => {
                setEnergyLevel(next);
                persistJournal({ energy_level: next });
              }}
              onToggleEmotion={(emotionId) => {
                const next = emotions.includes(emotionId)
                  ? emotions.filter((id) => id !== emotionId)
                  : [...emotions, emotionId];
                setEmotions(next);
                persistJournal({ emotions: next });
              }}
            />

            {(hasModule("selfie") || hasModule("photos")) && (
              <DailyMediaRow
                showSelfie={hasModule("selfie")}
                showPhotos={hasModule("photos")}
                displayDate={displayDate}
                selfieUrl={selfieUrl}
                photos={photos}
                isUploadingSelfie={isUploadingSelfie}
                isUploadingPhoto={isUploadingPhoto}
                onUploadSelfie={handleUploadSelfieFile}
                onDeleteSelfie={handleDeleteSelfie}
                onUploadPhotos={handleUploadPhotosFiles}
                onDeletePhoto={handleDeletePhoto}
                onUpdatePhotoCaption={handleUpdatePhotoCaption}
              />
            )}
          </div>

          {/* LEFT/BOTTOM: Optimized Today's Habits Card (smoothly shifts below Diary on PC, below Photos on Mobile) */}
          {hasModule("habits") && (
            <motion.article
              layout="position"
              transition={{ duration: 0.24, ease: SILKY_EASE }}
              className={`lg:col-start-1 w-full rounded-[14px] bg-card-surface zine-border zine-shadow overflow-hidden grid grid-cols-[64px_1fr] ${ringIfHighlighted(
                "habits"
              )}`}
            >
              <div className="bg-rail-mint border-r-[1.5px] border-outline flex flex-col items-center justify-center gap-1 py-3 px-2">
                <div className="w-8 h-8 rounded-full bg-card-surface zine-border flex items-center justify-center">
                  <SolarLinear.Check className="w-[18px] h-[18px] text-ink" />
                </div>
                <span className="text-[12px] font-bold text-ink tabular-nums">
                  {habitsDoneCount} / {habitsList.length}
                </span>
              </div>

              <div className="p-3.5 sm:p-4 flex flex-col gap-2.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-muted-ink">
                    Today&apos;s Habits
                  </span>
                  <motion.button
                    whileTap={{ scale: 0.94 }}
                    type="button"
                    onClick={() => setIsAddHabitOpen(true)}
                    className="inline-flex items-center gap-1 rounded-full bg-paper-bg zine-border px-2.5 py-0.5 text-[11px] font-bold hover:bg-rail-mint transition-colors"
                  >
                    <SolarLinear.Plus className="w-3.5 h-3.5" />
                    Add
                  </motion.button>
                </div>

                {habitsList.length > 0 && (
                  <div className="w-full h-1.5 rounded-full bg-paper-bg border border-[#232721]/20 overflow-hidden">
                    <motion.div
                      animate={{
                        width: `${Math.round(
                          (habitsDoneCount / habitsList.length) * 100
                        )}%`,
                      }}
                      transition={{ duration: 0.25, ease: SILKY_EASE }}
                      className="h-full bg-sage rounded-full"
                    />
                  </div>
                )}

                {habitsList.length === 0 ? (
                  <p className="text-[12px] text-muted-ink">
                    No habits yet — add one to track your daily routine
                  </p>
                ) : (
                  <div className="flex flex-col gap-1.5">
                    {habitsList.map((h) => {
                      const done = h.is_completed === 1;
                      return (
                        <motion.button
                          whileHover={{ x: 2 }}
                          whileTap={{ scale: 0.985 }}
                          key={h.id}
                          type="button"
                          onClick={() => handleToggleHabit(h.id)}
                          className={`w-full flex items-center justify-between gap-2.5 px-2.5 py-1.5 rounded-[10px] text-left transition-colors ${
                            done
                              ? "bg-rail-mint/55"
                              : "hover:bg-paper-bg/80"
                          }`}
                        >
                          <span className="flex items-center gap-2.5 min-w-0">
                            <span
                              style={{
                                backgroundColor: h.color_tint || "#E6EFE4",
                              }}
                              className="w-7 h-7 rounded-[8px] border border-[#232721]/25 flex items-center justify-center shrink-0"
                            >
                              <HabitIcon
                                value={h.emoji}
                                className="w-3.5 h-3.5"
                              />
                            </span>
                            <span
                              className={`text-[13px] truncate transition-all ${
                                done
                                  ? "font-semibold text-ink line-through decoration-ink/40"
                                  : "font-medium text-ink"
                              }`}
                            >
                              {h.name}
                            </span>
                          </span>
                          <motion.span
                            animate={
                              done ? { scale: [1, 1.2, 1] } : { scale: 1 }
                            }
                            transition={{ duration: 0.18, ease: SILKY_EASE }}
                            className={`w-5 h-5 rounded-[6px] zine-border flex items-center justify-center shrink-0 transition-colors ${
                              done
                                ? "bg-sage text-on-sage"
                                : "bg-card-surface text-transparent"
                            }`}
                          >
                            <SolarLinear.Check className="w-3 h-3" />
                          </motion.span>
                        </motion.button>
                      );
                    })}
                  </div>
                )}
              </div>
            </motion.article>
          )}
        </div>
      )}

      <AddHabitModal
        isOpen={isAddHabitOpen}
        onClose={() => setIsAddHabitOpen(false)}
        onCreated={async () => {
          const fresh = await fetchDayPayload(selectedDate);
          if (fresh) applyPayloadToState(fresh);
        }}
      />
    </AppShell>
  );
}
