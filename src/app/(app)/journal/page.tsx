"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import dynamic from "next/dynamic";
import { motion, AnimatePresence } from "framer-motion";
import { SolarDuotone, SolarLinear } from "@/components/icons/SolarIcons";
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
import { QuickJournalView } from "@/components/journal/QuickJournalView";
import { DeepJournalView } from "@/components/journal/DeepJournalView";
import {
  CompactSaveButton,
  JournalSaveState,
  SaveStatusLabel,
} from "@/components/journal/BottomSaveBar";
import { parseJournalModules } from "@/lib/journal-modules";
import {
  AchievementToast,
  UnlockedBadgeBanner,
} from "@/components/ui/AchievementToast";
import { SILKY_EASE } from "@/components/shell/PageTransition";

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
  const [journalMode, setJournalMode] = useState<"quick" | "deep">("quick");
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
  const [saveState, setSaveState] = useState<JournalSaveState>("idle");
  const [lastSavedAt, setLastSavedAt] = useState<string | null>(null);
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
      setJournalMode("deep");
    } else if (params.get("mode") === "deep") {
      setJournalMode("deep");
    }
    const paramPrompt = params.get("prompt");
    if (paramPrompt && paramPrompt.trim()) {
      setInspirationPrompt(paramPrompt.trim());
    }
    setIsDateInitialized(true);
  }, []);

  useEffect(() => {
    const onOpenCustomize = () => setIsCustomizing((prev) => !prev);
    window.addEventListener("selflog:open-journal-customize", onOpenCustomize);
    return () => {
      window.removeEventListener(
        "selflog:open-journal-customize",
        onOpenCustomize
      );
    };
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
      prompt_answers: Array.isArray(ds?.prompt_answers) ? ds.prompt_answers : [],
      location_weather: ds?.location_weather ?? null,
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
    setSavedDates(data.savedDates ?? []);
    setSaveState("idle");
    setLastSavedAt(null);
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

      const rawTextForSave = overrides?.raw_content ?? rawContent;
      const plainDiaryText = rawTextForSave.replace(/<[^>]*>/g, " ").trim();
      const nowLocal = new Date();
      const localH = nowLocal.getHours();
      const localM = nowLocal.getMinutes();
      const isMidnightInk =
        plainDiaryText.length > 0 &&
        localH >= 0 &&
        (localH < 3 || (localH === 3 && localM <= 30));

      const payload = {
        entry_date: selectedDate,
        chapter_title: overrides?.chapter_title ?? chapterTitle,
        raw_content: rawTextForSave,
        is_midnight_ink: isMidnightInk,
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
        setLastSavedAt(
          new Date().toLocaleTimeString([], {
            hour: "numeric",
            minute: "2-digit",
          })
        );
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
      setSaveState("dirty");
      debounceRef.current = setTimeout(() => {
        persistJournal(overrides);
      }, 800);
    },
    [persistJournal]
  );

  const flushSaveNow = useCallback(() => {
    if (debounceRef.current) {
      clearTimeout(debounceRef.current);
      debounceRef.current = null;
    }
    persistJournal();
  }, [persistJournal]);

  const handleSelectDate = (dateKey: string) => {
    if (debounceRef.current) {
      clearTimeout(debounceRef.current);
      debounceRef.current = null;
    }
    setAutoFillBanner(null);
    setSelectedDate(dateKey);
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
                    day.dateKey === todayKey ? "bg-ink" : "bg-transparent"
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

  return (
    <AppShell activeTab="journal" title="JOURNAL" bandVariant="journal">
      <div className="max-w-[880px] mx-auto w-full">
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

          {/* Centered on Mobile, Left+Right Row on Desktop: Quick|Deep + Save */}
          <div className="mt-4 flex items-center justify-center md:justify-between w-full">
            <div
              role="tablist"
              aria-label="Journal mode"
              className="relative grid grid-cols-2 max-w-[340px] w-full mx-auto md:mx-0 rounded-full p-1 bg-[#EAE6DC] dark:bg-[#232721] border-[1.5px] border-[#232721] dark:border-[#333931]"
            >
              <span
                aria-hidden="true"
                className={`pointer-events-none absolute top-1 bottom-1 left-1 w-[calc(50%-4px)] rounded-full bg-marigold zine-border zine-shadow-sm transition-transform duration-200 ease-out ${
                  journalMode === "deep" ? "translate-x-full" : "translate-x-0"
                }`}
              />
              <button
                type="button"
                role="tab"
                aria-selected={journalMode === "quick"}
                onClick={() => setJournalMode("quick")}
                className={`relative z-10 flex items-center justify-center gap-1.5 py-1.5 rounded-full text-[13px] font-bold transition-colors ${
                  journalMode === "quick"
                    ? "text-on-marigold"
                    : "text-muted-ink hover:text-ink"
                }`}
              >
                <SolarDuotone.Sun className="w-4 h-4" />
                <span>Quick</span>
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={journalMode === "deep"}
                onClick={() => setJournalMode("deep")}
                className={`relative z-10 flex items-center justify-center gap-1.5 py-1.5 rounded-full text-[13px] font-bold transition-colors ${
                  journalMode === "deep"
                    ? "text-on-marigold"
                    : "text-muted-ink hover:text-ink"
                }`}
              >
                <SolarDuotone.Book className="w-4 h-4" />
                <span>Deep</span>
              </button>
            </div>

            <div className="hidden md:flex items-center gap-2.5">
              <SaveStatusLabel saveState={saveState} lastSavedAt={lastSavedAt} />
              <CompactSaveButton
                saveState={saveState}
                onSaveNow={flushSaveNow}
              />
            </div>
          </div>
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
      ) : journalMode === "quick" ? (
        <QuickJournalView
          selectedDate={selectedDate}
          displayDate={displayDate}
          mood={mood}
          emotions={emotions}
          dayScore={dayScore}
          energyLevel={energyLevel}
          sleepHours={sleepHours}
          selfieUrl={selfieUrl}
          locationWeather={diarySections.location_weather ?? null}
          isUploadingSelfie={isUploadingSelfie}
          saveState={saveState}
          lastSavedAt={lastSavedAt}
          onSaveNow={flushSaveNow}
          onChangeMood={(next) => {
            setMood(next);
            persistJournal({ mood: next });
          }}
          onToggleEmotion={(emotionId) => {
            const next = emotions.includes(emotionId)
              ? emotions.filter((id) => id !== emotionId)
              : [...emotions, emotionId];
            setEmotions(next);
            persistJournal({ emotions: next });
          }}
          onChangeDayScore={(next) => {
            setDayScore(next);
            persistJournal({ day_score: next });
          }}
          onChangeEnergy={(next) => {
            setEnergyLevel(next);
            persistJournal({ energy_level: next });
          }}
          onCommitSleep={(next) => {
            setSleepHours(next);
            persistJournal({ sleep_hours: next });
          }}
          onChangeLocationWeather={(next) => {
            const nextSections = {
              ...diarySections,
              location_weather: next,
            };
            setDiarySections(nextSections);
            persistJournal({ diary_sections: nextSections });
          }}
          onUploadSelfie={handleUploadSelfieFile}
          onDeleteSelfie={handleDeleteSelfie}
        />
      ) : (
        <DeepJournalView
          selectedDate={selectedDate}
          displayDate={displayDate}
          rawContent={rawContent}
          diarySections={diarySections}
          saveState={saveState}
          lastSavedAt={lastSavedAt}
          audioUrl={audioUrl}
          audioDurationSec={audioDurationSec}
          isUploadingAudio={isUploadingAudio}
          recordPromptActive={recordPromptActive}
          photos={photos}
          isUploadingPhoto={isUploadingPhoto}
          onChangeRawContent={(val) => {
            setRawContent(val);
            scheduleAutoSave({ raw_content: val });
          }}
          onChangeDiarySections={(next) => {
            setDiarySections(next);
            scheduleAutoSave({ diary_sections: next });
          }}
          onSaveNow={flushSaveNow}
          onVoiceCaptured={handleVoiceDayCaptured}
          onVoiceError={showError}
          onDeleteAudio={handleDeleteAudio}
          onUploadPhotos={handleUploadPhotosFiles}
          onDeletePhoto={handleDeletePhoto}
          onUpdatePhotoCaption={handleUpdatePhotoCaption}
        />
      )}
      </div>
    </AppShell>
  );
}
