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
  Gauge,
  Moon,
  Smartphone,
  CheckSquare,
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
import { PhotoLightboxModal } from "@/components/today/PhotoLightboxModal";
import { VoiceRecorderWidget } from "@/components/today/VoiceRecorderWidget";
import { InlineAudioPlayer } from "@/components/today/InlineAudioPlayer";
import { JournalModuleCustomizer } from "@/components/journal/JournalModuleCustomizer";
import { parseJournalModules } from "@/lib/journal-modules";

interface JournalEntryRecord {
  id: string;
  entryDate: string;
  chapterTitle: string | null;
  rawContent: string | null;
  cleanedContent: string | null;
  highlightLine: string | null;
  mood: string | null;
  activityTagsJson: string | null;
  photoR2Key: string | null;
  audioR2Key: string | null;
  audioDurationSec: number | null;
  silentPaper: number;
}

const MOOD_OPTIONS = [
  { id: "radiant", label: "Radiant", bg: "#FBE29D" },
  { id: "calm", label: "Calm", bg: "#C5E3D3" },
  { id: "okay", label: "Okay", bg: "#DDD4EE" },
  { id: "heavy", label: "Heavy", bg: "#E5E0D8" },
  { id: "stressed", label: "Stressed", bg: "#F5C6C2" },
] as const;

const DEFAULT_ACTIVITY_TAGS = [
  "Deep Work",
  "Gym",
  "Walk",
  "Friends",
  "Reading",
  "Family",
  "Study",
  "Rest",
];

export default function JournalPage() {
  const {
    resolvedTheme,
    openAuthModal,
    cloudSettings,
    settingsLoaded,
  } = useAppContext();
  const { data: session, isPending: sessionPending } = useSession();

  const [todayKey, setTodayKey] = useState<string>("2026-12-05");
  const [selectedDate, setSelectedDate] = useState<string>("2026-12-05");
  const [isDateInitialized, setIsDateInitialized] = useState(false);
  const [isCustomizing, setIsCustomizing] = useState(false);

  // Loaded data
  const [isLoading, setIsLoading] = useState(true);
  const [savedDates, setSavedDates] = useState<string[]>([]);

  // Journal form state
  const [chapterTitle, setChapterTitle] = useState("");
  const [rawContent, setRawContent] = useState("");
  const [cleanedContent, setCleanedContent] = useState<string | null>(null);
  const [contentViewMode, setContentViewMode] = useState<"raw" | "cleaned">("raw");
  const [highlightLine, setHighlightLine] = useState("");
  const [mood, setMood] = useState<string | null>(null);
  const [activityTags, setActivityTags] = useState<string[]>([]);
  const [silentPaper, setSilentPaper] = useState<number>(0);
  const [globalSilentPaper, setGlobalSilentPaper] = useState<boolean>(false);
  const [photoR2Key, setPhotoR2Key] = useState<string | null>(null);
  const [audioR2Key, setAudioR2Key] = useState<string | null>(null);
  const [audioDurationSec, setAudioDurationSec] = useState<number | null>(null);

  // UI states
  const [saveState, setSaveState] = useState<"idle" | "saving" | "saved">("idle");
  const [toastError, setToastError] = useState<string | null>(null);
  const [showTagInput, setShowTagInput] = useState(false);
  const [customTagInput, setCustomTagInput] = useState("");
  const [isUploadingPhoto, setIsUploadingPhoto] = useState(false);
  const [isUploadingAudio, setIsUploadingAudio] = useState(false);
  const [isCleaningUp, setIsCleaningUp] = useState(false);
  const [isLightboxOpen, setIsLightboxOpen] = useState(false);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const debounceTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const isHydratingRef = useRef<boolean>(false);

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
    const paramDate = new URLSearchParams(window.location.search).get("date");
    if (paramDate && /^\d{4}-\d{2}-\d{2}$/.test(paramDate)) {
      setSelectedDate(paramDate);
    } else {
      setSelectedDate(localToday);
    }
    setIsDateInitialized(true);
  }, []);

  const showError = useCallback((msg: string) => {
    setToastError(msg);
    setTimeout(() => {
      setToastError((prev) => (prev === msg ? null : prev));
    }, 4500);
  }, []);

  const resizeTextarea = useCallback(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.max(136, el.scrollHeight)}px`;
  }, []);

  useEffect(() => {
    resizeTextarea();
  }, [rawContent, resizeTextarea]);

  const loadEntryForDate = useCallback(
    async (dateKey: string) => {
      setIsLoading(true);
      isHydratingRef.current = true;
      try {
        const res = await fetch(`/api/entries?date=${encodeURIComponent(dateKey)}`);
        if (!res.ok) return;
        const data = (await res.json()) as {
          entry: JournalEntryRecord | null;
          savedDates: string[];
          globalSilentPaper?: boolean;
        };

        const entry = data.entry;
        setChapterTitle(entry?.chapterTitle ?? "");
        setRawContent(entry?.rawContent ?? "");
        setCleanedContent(entry?.cleanedContent ?? null);
        setContentViewMode(entry?.cleanedContent ? "cleaned" : "raw");
        setHighlightLine(entry?.highlightLine ?? "");
        setMood(entry?.mood ?? null);
        let parsedTags: string[] = [];
        try {
          parsedTags = entry?.activityTagsJson
            ? JSON.parse(entry.activityTagsJson)
            : [];
        } catch {
          parsedTags = [];
        }
        setActivityTags(Array.isArray(parsedTags) ? parsedTags : []);
        setSilentPaper(entry?.silentPaper ?? 0);
        setGlobalSilentPaper(Boolean(data.globalSilentPaper));
        setPhotoR2Key(entry?.photoR2Key ?? null);
        setAudioR2Key(entry?.audioR2Key ?? null);
        setAudioDurationSec(entry?.audioDurationSec ?? null);
        setSavedDates(data.savedDates ?? []);
        setSaveState("idle");
      } catch {
        showError("Could not load this day's page.");
      } finally {
        setIsLoading(false);
        setTimeout(() => {
          isHydratingRef.current = false;
        }, 50);
      }
    },
    [showError]
  );

  useEffect(() => {
    if (!isDateInitialized || sessionPending || !session?.user) {
      if (!sessionPending && !session?.user) setIsLoading(false);
      return;
    }
    loadEntryForDate(selectedDate);
  }, [isDateInitialized, sessionPending, session?.user, selectedDate, loadEntryForDate]);

  const persistEntry = useCallback(
    async (
      overrides?: Partial<{
        chapterTitle: string;
        rawContent: string;
        highlightLine: string;
        mood: string | null;
        activityTags: string[];
        silentPaper: number;
      }>
    ) => {
      if (!session?.user || isHydratingRef.current) return;

      const payload = {
        entryDate: selectedDate,
        chapterTitle: overrides?.chapterTitle ?? chapterTitle,
        rawContent: overrides?.rawContent ?? rawContent,
        highlightLine: overrides?.highlightLine ?? highlightLine,
        mood: overrides?.mood !== undefined ? overrides.mood : mood,
        activityTagsJson: JSON.stringify(
          overrides?.activityTags ?? activityTags
        ),
        silentPaper:
          overrides?.silentPaper !== undefined
            ? overrides.silentPaper
            : silentPaper,
      };

      setSaveState("saving");
      try {
        const res = await fetch("/api/entries", {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        });
        if (!res.ok) throw new Error("Save failed");
        setSaveState("saved");
        setSavedDates((prev) =>
          prev.includes(selectedDate) ? prev : [...prev, selectedDate]
        );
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
      activityTags,
      silentPaper,
      showError,
    ]
  );

  const scheduleAutoSave = useCallback(
    (
      overrides?: Partial<{
        chapterTitle: string;
        rawContent: string;
        highlightLine: string;
      }>
    ) => {
      if (debounceTimerRef.current) {
        clearTimeout(debounceTimerRef.current);
      }
      setSaveState("saving");
      debounceTimerRef.current = setTimeout(() => {
        persistEntry(overrides);
      }, 800);
    },
    [persistEntry]
  );

  const handleSelectDate = (dateKey: string) => {
    if (debounceTimerRef.current) {
      clearTimeout(debounceTimerRef.current);
      debounceTimerRef.current = null;
    }
    setSelectedDate(dateKey);
  };

  const handleToggleMood = (moodId: string) => {
    const nextMood = mood === moodId ? null : moodId;
    setMood(nextMood);
    persistEntry({ mood: nextMood });
  };

  const handleToggleTag = (tag: string) => {
    const nextTags = activityTags.includes(tag)
      ? activityTags.filter((t) => t !== tag)
      : [...activityTags, tag];
    setActivityTags(nextTags);
    persistEntry({ activityTags: nextTags });
  };

  const handleAddCustomTag = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = customTagInput.trim();
    if (!trimmed) return;
    if (!activityTags.includes(trimmed)) {
      const nextTags = [...activityTags, trimmed];
      setActivityTags(nextTags);
      persistEntry({ activityTags: nextTags });
    }
    setCustomTagInput("");
    setShowTagInput(false);
  };

  const handleToggleSilentPaper = () => {
    const next = silentPaper === 1 ? 0 : 1;
    setSilentPaper(next);
    persistEntry({ silentPaper: next });
  };

  const handlePhotoFileChange = async (
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      showError("Please choose an image file.");
      return;
    }
    setIsUploadingPhoto(true);
    try {
      const compressed = await compressImageToWebp(file, 1600, 1024 * 1024);
      const formData = new FormData();
      formData.append("file", compressed);
      formData.append("date", selectedDate);
      const res = await fetch("/api/media/photo", {
        method: "POST",
        body: formData,
      });
      const data = (await res.json()) as { key?: string; error?: string };
      if (!res.ok || !data.key) {
        throw new Error(data.error || "Upload failed");
      }
      setPhotoR2Key(data.key);
      setSavedDates((prev) =>
        prev.includes(selectedDate) ? prev : [...prev, selectedDate]
      );
    } catch (err) {
      showError(err instanceof Error ? err.message : "Could not upload photo.");
    } finally {
      setIsUploadingPhoto(false);
    }
  };

  const handleDeletePhoto = async () => {
    try {
      const res = await fetch(
        `/api/media/photo?date=${encodeURIComponent(selectedDate)}`,
        { method: "DELETE" }
      );
      if (!res.ok) throw new Error("Delete failed");
      setPhotoR2Key(null);
    } catch {
      showError("Could not remove photo.");
    }
  };

  const handleVoiceDumpCaptured = async (
    blob: Blob,
    durationSec: number,
    mimeType: string
  ) => {
    setIsUploadingAudio(true);
    try {
      const ext = mimeType.includes("mp4") ? "m4a" : "webm";
      const file = new File([blob], `voice-dump.${ext}`, { type: mimeType });
      const formData = new FormData();
      formData.append("file", file);
      formData.append("entry_date", selectedDate);
      formData.append("duration_sec", String(durationSec));
      const res = await fetch("/api/media/audio", {
        method: "POST",
        body: formData,
      });
      const data = (await res.json()) as {
        entry?: JournalEntryRecord | null;
        aiSkippedReason?: string | null;
        error?: string;
      };
      if (!res.ok) throw new Error(data.error || "Could not save voice dump.");
      if (data.entry) {
        setRawContent(data.entry.rawContent ?? "");
        setChapterTitle(data.entry.chapterTitle ?? "");
        setHighlightLine(data.entry.highlightLine ?? "");
        setMood(data.entry.mood ?? null);
        setAudioR2Key(data.entry.audioR2Key ?? null);
        setAudioDurationSec(data.entry.audioDurationSec ?? durationSec);
        setContentViewMode("raw");
      }
      if (data.aiSkippedReason) showError(data.aiSkippedReason);
    } catch (err) {
      showError(
        err instanceof Error ? err.message : "Could not save voice dump."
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
      if (!res.ok) throw new Error("Delete failed");
      setAudioR2Key(null);
      setAudioDurationSec(null);
    } catch {
      showError("Could not remove audio clip.");
    }
  };

  const handleCleanUp = async () => {
    if (isCleaningUp || silentPaper === 1 || globalSilentPaper) return;
    setIsCleaningUp(true);
    try {
      await persistEntry();
      const res = await fetch("/api/ai/cleanup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ date: selectedDate }),
      });
      const data = (await res.json()) as {
        entry?: JournalEntryRecord;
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
  const allDisplayTags = useMemo(() => {
    const merged = [...DEFAULT_ACTIVITY_TAGS];
    for (const t of activityTags) {
      if (!merged.includes(t)) merged.push(t);
    }
    return merged;
  }, [activityTags]);

  const photoUrl = photoR2Key ? `/api/media/${photoR2Key}` : null;
  const showSetupPicker =
    Boolean(session?.user) &&
    settingsLoaded &&
    (cloudSettings.journal_setup_done === 0 || isCustomizing);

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
        ref={fileInputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={handlePhotoFileChange}
      />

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
      ) : isLoading ? (
        <div className="grid grid-cols-1 lg:grid-cols-[1.85fr_1fr] gap-5 md:gap-8 items-start animate-pulse">
          <div className="h-64 rounded-[20px] border-[1.25px] border-[var(--sl-border-subtle)] bg-[var(--sl-card)]" />
          <div className="h-48 rounded-[20px] border-[1.25px] border-[var(--sl-border-subtle)] bg-[var(--sl-card)]" />
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-[1.85fr_1fr] gap-5 md:gap-8 items-start">
          {/* Left Main Column */}
          <div className="flex flex-col gap-5">
            {(hasModule("story") || hasModule("voice") || hasModule("photos")) && (
              <section className="rounded-[20px] border-[1.25px] border-[var(--sl-border)] bg-[var(--sl-card)] p-5 md:p-8 flex flex-col gap-5">
                <header className="flex items-center justify-between gap-2">
                  <span className="text-[12px] font-medium uppercase tracking-wider text-[var(--sl-muted)]">
                    {displayDate}
                  </span>
                  <div className="flex items-center gap-2">
                    {saveState === "saving" ? (
                      <span className="text-[11px] font-medium text-[var(--sl-muted)]">
                        Saving...
                      </span>
                    ) : saveState === "saved" ? (
                      <span className="text-[11px] font-medium text-[var(--sl-muted)]">
                        Saved ✓
                      </span>
                    ) : null}
                  </div>
                </header>

                <input
                  type="text"
                  value={chapterTitle}
                  onChange={(e) => {
                    const val = e.target.value;
                    setChapterTitle(val);
                    scheduleAutoSave({ chapterTitle: val });
                  }}
                  placeholder={`Give ${displayDate.split(",")[0]} a chapter title...`}
                  className="w-full bg-transparent border-0 p-0 font-display text-[28px] md:text-[36px] leading-[34px] md:leading-[42px] tracking-[-0.25px] text-[var(--sl-ink)] placeholder:text-[var(--sl-muted)]/60 focus:outline-none"
                />

                {hasModule("story") && (
                  <>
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
                          scheduleAutoSave({ rawContent: val });
                        }}
                        placeholder="Write freely about today—what felt heavy, what felt light, or what you want to remember..."
                        className="w-full bg-transparent border-0 p-0 text-[14px] leading-[22px] text-[var(--sl-ink)] placeholder:text-[var(--sl-muted)]/60 focus:outline-none resize-none min-h-[136px] max-w-prose"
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
                          scheduleAutoSave({ highlightLine: val });
                        }}
                        placeholder="One good moment from today..."
                        className="w-full bg-transparent border-0 p-0 text-[13px] md:text-[14px] italic text-[var(--sl-ink)] placeholder:text-[var(--sl-muted)] focus:outline-none"
                      />
                    </div>
                  </>
                )}

                {hasModule("voice") && audioR2Key && (
                  <InlineAudioPlayer
                    audioUrl={`/api/media/${audioR2Key}`}
                    durationSec={audioDurationSec}
                    isClosed={false}
                    onDelete={handleDeleteAudio}
                  />
                )}

                {hasModule("photos") && (photoUrl || isUploadingPhoto) && (
                  <div className="rounded-[16px] border-[1.25px] border-[var(--sl-border)] bg-[var(--sl-sheet)] p-3 flex items-center justify-between gap-4">
                    <div className="flex items-center gap-3.5 min-w-0">
                      {isUploadingPhoto ? (
                        <div className="w-20 h-20 rounded-[10px] border-[1.25px] border-[var(--sl-border)] bg-[var(--sl-card)] flex items-center justify-center text-[11px] text-[var(--sl-muted)] shrink-0">
                          Compressing...
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setIsLightboxOpen(true)}
                          className="relative group w-20 h-20 rounded-[10px] border-[1.25px] border-[var(--sl-border)] overflow-hidden shrink-0"
                        >
                          <img
                            src={photoUrl!}
                            alt={`Daily photo for ${displayDate}`}
                            className="w-full h-full object-cover"
                          />
                          <span className="absolute inset-0 bg-black/30 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center text-white">
                            <Maximize2 className="w-4 h-4" />
                          </span>
                        </button>
                      )}
                      <div className="flex flex-col gap-0.5 min-w-0">
                        <span className="text-[13px] font-semibold">
                          Photo Memory
                        </span>
                        <span className="text-[12px] text-[var(--sl-muted)] truncate">
                          Private R2 archive • {displayDate}
                        </span>
                      </div>
                    </div>

                    {photoUrl && (
                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => fileInputRef.current?.click()}
                          aria-label="Replace photo"
                          className="w-8 h-8 rounded-full border-[1.25px] border-[var(--sl-border)] bg-[var(--sl-card)] flex items-center justify-center hover:opacity-80"
                        >
                          <RefreshCw className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={handleDeletePhoto}
                          aria-label="Delete photo"
                          className="w-8 h-8 rounded-full border-[1.25px] border-[var(--sl-border)] bg-[var(--sl-card)] flex items-center justify-center hover:opacity-80"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    )}
                  </div>
                )}

                <footer className="pt-1 flex flex-wrap items-center justify-between gap-3">
                  {hasModule("voice") ? (
                    <VoiceRecorderWidget
                      maxSeconds={60}
                      isProcessing={isUploadingAudio}
                      label="60s Voice Dump"
                      onAudioCaptured={handleVoiceDumpCaptured}
                      onError={showError}
                    />
                  ) : (
                    <div />
                  )}

                  <div className="flex items-center gap-2">
                    {hasModule("story") &&
                      (silentPaper === 1 || globalSilentPaper ? (
                        <span className="text-[11px] font-medium text-[var(--sl-muted)] hidden sm:inline">
                          Silent Paper — untouched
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
                      ) : null)}

                    {hasModule("photos") && (
                      <button
                        type="button"
                        onClick={() => fileInputRef.current?.click()}
                        disabled={isUploadingPhoto}
                        aria-label="Attach photo"
                        className="w-10 h-10 rounded-full bg-[var(--sl-sheet)] border-[1.25px] border-[var(--sl-border)] flex items-center justify-center hover:opacity-80"
                      >
                        <Camera className="w-4 h-4" />
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={handleToggleSilentPaper}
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
                  </div>
                </footer>
              </section>
            )}
          </div>

          {/* Right Companion Column: Selected Modules */}
          <aside className="flex flex-col gap-5">
            {hasModule("mood") && (
              <section className="rounded-[20px] border-[1.25px] border-[var(--sl-border)] bg-[var(--sl-card)] p-5 md:p-6 flex flex-col gap-4">
                <div className="flex flex-col gap-2.5">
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
                          onClick={() => handleToggleMood(m.id)}
                          aria-pressed={active}
                          style={
                            active
                              ? { backgroundColor: m.bg, color: "#1F1D1B" }
                              : undefined
                          }
                          className={`rounded-full border-[1.25px] px-3 py-1 text-[12px] font-semibold transition-all ${
                            active
                              ? "border-[#1F1D1B]"
                              : "border-[var(--sl-border)] bg-[var(--sl-sheet)] text-[var(--sl-muted)] hover:text-[var(--sl-ink)]"
                          }`}
                        >
                          {m.label}
                        </motion.button>
                      );
                    })}
                  </div>
                </div>

                <div className="pt-3 border-t border-[var(--sl-border-subtle)] flex flex-col gap-2.5">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-semibold uppercase tracking-wider text-[var(--sl-muted)]">
                      Activities
                    </span>
                    <button
                      type="button"
                      onClick={() => setShowTagInput((p) => !p)}
                      className="text-[11px] font-semibold text-[var(--sl-muted)] hover:text-[var(--sl-ink)]"
                    >
                      + Tag
                    </button>
                  </div>

                  <div className="flex flex-wrap gap-1.5">
                    {allDisplayTags.map((tag) => {
                      const active = activityTags.includes(tag);
                      return (
                        <button
                          key={tag}
                          type="button"
                          onClick={() => handleToggleTag(tag)}
                          aria-pressed={active}
                          className={`rounded-full border-[1.25px] px-2.5 py-1 text-[12px] font-medium transition-colors ${
                            active
                              ? resolvedTheme === "night"
                                ? "bg-[#E89976] text-[#141312] border-[#E89976]"
                                : "bg-[#C5E3D3] text-[#1F1D1B] border-[#1F1D1B]"
                              : "bg-[var(--sl-sheet)] text-[var(--sl-muted)] border-[var(--sl-border-subtle)] hover:text-[var(--sl-ink)]"
                          }`}
                        >
                          {tag}
                        </button>
                      );
                    })}
                  </div>

                  {showTagInput && (
                    <form
                      onSubmit={handleAddCustomTag}
                      className="flex items-center gap-2 pt-1"
                    >
                      <input
                        type="text"
                        value={customTagInput}
                        onChange={(e) => setCustomTagInput(e.target.value)}
                        placeholder="Custom tag..."
                        className="flex-1 rounded-full border-[1.25px] border-[var(--sl-border)] bg-[var(--sl-sheet)] px-3 py-1 text-[12px] focus:outline-none"
                      />
                      <button
                        type="submit"
                        className="rounded-full border-[1.25px] border-[var(--sl-border)] bg-[#FBE29D] text-[#1F1D1B] px-3 py-1 text-[11px] font-semibold"
                      >
                        Add
                      </button>
                    </form>
                  )}
                </div>
              </section>
            )}

            {(hasModule("day_score") ||
              hasModule("sleep") ||
              hasModule("screen_time") ||
              hasModule("selfie") ||
              hasModule("habits")) && (
              <section className="rounded-[20px] border-[1.25px] border-[var(--sl-border)] bg-[var(--sl-card)] p-5 flex flex-col gap-3">
                <div className="flex items-center justify-between">
                  <span className="text-[12px] font-semibold uppercase tracking-wider text-[var(--sl-muted)]">
                    Active Discipline Modules
                  </span>
                  <span className="text-[11px] font-semibold text-[var(--sl-muted)]">
                    Step 2
                  </span>
                </div>
                <div className="flex flex-col gap-2 text-[12px] text-[var(--sl-muted)]">
                  {hasModule("day_score") && (
                    <div className="flex items-center gap-2 rounded-[12px] bg-[var(--sl-sheet)] border border-[var(--sl-border-subtle)] px-3 py-2">
                      <Gauge className="w-3.5 h-3.5 text-[#E88D67]" />
                      <span>Day Score (1–10)</span>
                    </div>
                  )}
                  {hasModule("sleep") && (
                    <div className="flex items-center gap-2 rounded-[12px] bg-[var(--sl-sheet)] border border-[var(--sl-border-subtle)] px-3 py-2">
                      <Moon className="w-3.5 h-3.5 text-[#E88D67]" />
                      <span>Sleep Hours</span>
                    </div>
                  )}
                  {hasModule("screen_time") && (
                    <div className="flex items-center gap-2 rounded-[12px] bg-[var(--sl-sheet)] border border-[var(--sl-border-subtle)] px-3 py-2">
                      <Smartphone className="w-3.5 h-3.5 text-[#E88D67]" />
                      <span>Screen Time</span>
                    </div>
                  )}
                  {hasModule("selfie") && (
                    <div className="flex items-center gap-2 rounded-[12px] bg-[var(--sl-sheet)] border border-[var(--sl-border-subtle)] px-3 py-2">
                      <Camera className="w-3.5 h-3.5 text-[#E88D67]" />
                      <span>Daily Selfie</span>
                    </div>
                  )}
                  {hasModule("habits") && (
                    <div className="flex items-center gap-2 rounded-[12px] bg-[var(--sl-sheet)] border border-[var(--sl-border-subtle)] px-3 py-2">
                      <CheckSquare className="w-3.5 h-3.5 text-[#E88D67]" />
                      <span>Custom Habits</span>
                    </div>
                  )}
                </div>
              </section>
            )}
          </aside>
        </div>
      )}

      <PhotoLightboxModal
        isOpen={isLightboxOpen}
        photoUrl={photoUrl}
        caption={`Photo Memory • ${displayDate}`}
        isClosed={false}
        onClose={() => setIsLightboxOpen(false)}
        onReplace={() => fileInputRef.current?.click()}
        onDelete={handleDeletePhoto}
      />
    </AppShell>
  );
}
