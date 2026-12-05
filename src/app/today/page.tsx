"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  Mic,
  Camera,
  EyeOff,
  Check,
  PenLine,
  ChevronLeft,
  ChevronRight,
  Star,
  Plus,
  Trash2,
  RefreshCw,
  Maximize2,
  Lock,
  Unlock,
  AlertCircle,
  Sparkles,
  Loader2,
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
import { CloseTodayModal } from "@/components/today/CloseTodayModal";
import { PhotoLightboxModal } from "@/components/today/PhotoLightboxModal";
import { VoiceRecorderWidget } from "@/components/today/VoiceRecorderWidget";
import { InlineAudioPlayer } from "@/components/today/InlineAudioPlayer";
import { TalkTomorrowPanel } from "@/components/today/TalkTomorrowPanel";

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
  isClosed: number;
  closedAt: number | null;
}

interface TaskRecord {
  id: string;
  taskDate: string;
  title: string;
  timeSlot: string | null;
  isTopThree: number;
  isCompleted: number;
  rolledOverFrom: string | null;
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

const TIME_SLOTS = [
  { id: "anytime", label: "Anytime" },
  { id: "morning", label: "Morning" },
  { id: "afternoon", label: "Afternoon" },
  { id: "evening", label: "Evening" },
] as const;

export default function TodayPage() {
  const { resolvedTheme, openAuthModal } = useAppContext();
  const { data: session, isPending: sessionPending } = useSession();

  const [todayKey, setTodayKey] = useState<string>("2026-12-05");
  const [selectedDate, setSelectedDate] = useState<string>("2026-12-05");
  const [isDateInitialized, setIsDateInitialized] = useState(false);

  // Loaded data
  const [isLoading, setIsLoading] = useState(true);
  const [savedDates, setSavedDates] = useState<string[]>([]);
  const [todayTasks, setTodayTasks] = useState<TaskRecord[]>([]);
  const [tomorrowTasks, setTomorrowTasks] = useState<TaskRecord[]>([]);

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
  const [isClosed, setIsClosed] = useState<number>(0);

  // UI states
  const [saveState, setSaveState] = useState<"idle" | "saving" | "saved">("idle");
  const [toastError, setToastError] = useState<string | null>(null);
  const [taskTab, setTaskTab] = useState<"today" | "tomorrow">("today");
  const [newTaskTitle, setNewTaskTitle] = useState("");
  const [newTaskSlot, setNewTaskSlot] = useState<string>("anytime");
  const [newTaskTopThree, setNewTaskTopThree] = useState(false);
  const [isAddingTask, setIsAddingTask] = useState(false);

  const [showTagInput, setShowTagInput] = useState(false);
  const [customTagInput, setCustomTagInput] = useState("");

  const [isUploadingPhoto, setIsUploadingPhoto] = useState(false);
  const [isUploadingAudio, setIsUploadingAudio] = useState(false);
  const [isCleaningUp, setIsCleaningUp] = useState(false);
  const [isTalkTomorrowOpen, setIsTalkTomorrowOpen] = useState(false);
  const [overloadWarning, setOverloadWarning] = useState<string | null>(null);
  const [isLightboxOpen, setIsLightboxOpen] = useState(false);
  const [isCloseModalOpen, setIsCloseModalOpen] = useState(false);
  const [sandboxSavedBanner, setSandboxSavedBanner] = useState(false);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const debounceTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const isHydratingRef = useRef<boolean>(false);

  useEffect(() => {
    const localToday = getLocalTodayKey();
    setTodayKey(localToday);
    setSelectedDate(localToday);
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
        if (!res.ok) {
          if (res.status === 401) return;
          throw new Error("Failed to load");
        }
        const data = (await res.json()) as {
          entry: JournalEntryRecord | null;
          todayTasks: TaskRecord[];
          tomorrowTasks: TaskRecord[];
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
        setIsClosed(entry?.isClosed ?? 0);
        setTodayTasks(data.todayTasks ?? []);
        setTomorrowTasks(data.tomorrowTasks ?? []);
        setSavedDates(data.savedDates ?? []);
        setOverloadWarning(null);
        setSaveState("idle");
      } catch {
        showError("Could not load this day's page. Please try again.");
      } finally {
        setIsLoading(false);
        setTimeout(() => {
          isHydratingRef.current = false;
        }, 50);
      }
    },
    [showError]
  );

  // Handle pending sandbox entry after OAuth redirect, then load selectedDate
  useEffect(() => {
    if (!isDateInitialized || sessionPending) return;
    if (!session?.user) {
      setIsLoading(false);
      return;
    }

    const syncSandboxThenLoad = async () => {
      const raw = window.localStorage.getItem("selflog_pending_sandbox");
      if (raw) {
        try {
          const parsed = JSON.parse(raw) as {
            content?: string;
            chapterTitle?: string;
            mood?: string;
            entryDate?: string;
          };
          if (parsed.content) {
            const res = await fetch("/api/sandbox/save", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify(parsed),
            });
            if (res.ok) {
              window.localStorage.removeItem("selflog_pending_sandbox");
              setSandboxSavedBanner(true);
            }
          }
        } catch {
          // ignore malformed localStorage
        }
      }
      await loadEntryForDate(selectedDate);
    };

    syncSandboxThenLoad();
  }, [isDateInitialized, sessionPending, session?.user, selectedDate, loadEntryForDate]);

  const persistEntry = useCallback(
    async (overrides?: Partial<{
      chapterTitle: string;
      rawContent: string;
      highlightLine: string;
      mood: string | null;
      activityTags: string[];
      silentPaper: number;
    }>) => {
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
        showError("Could not auto-save your changes. Check your connection.");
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
    (overrides?: Partial<{
      chapterTitle: string;
      rawContent: string;
      highlightLine: string;
    }>) => {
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
    setTaskTab("today");
  };

  const handleToggleMood = (moodId: string) => {
    if (isClosed === 1) return;
    const nextMood = mood === moodId ? null : moodId;
    setMood(nextMood);
    persistEntry({ mood: nextMood });
  };

  const handleToggleTag = (tag: string) => {
    if (isClosed === 1) return;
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
    if (isClosed === 1) return;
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
      if (compressed.size > 2 * 1024 * 1024) {
        showError("Image is still over 2MB after compression.");
        return;
      }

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
      showError(
        err instanceof Error ? err.message : "Could not upload photo."
      );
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
      if (!res.ok) {
        throw new Error(data.error || "Could not save voice dump.");
      }

      if (data.entry) {
        setRawContent(data.entry.rawContent ?? "");
        setChapterTitle(data.entry.chapterTitle ?? "");
        setHighlightLine(data.entry.highlightLine ?? "");
        setMood(data.entry.mood ?? null);
        setAudioR2Key(data.entry.audioR2Key ?? null);
        setAudioDurationSec(data.entry.audioDurationSec ?? durationSec);
        setContentViewMode("raw");
        setSavedDates((prev) =>
          prev.includes(selectedDate) ? prev : [...prev, selectedDate]
        );
      }

      if (data.aiSkippedReason) {
        showError(data.aiSkippedReason);
      }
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
      // Ensure latest rawContent is saved before cleaning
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
      if (data.entry.chapterTitle) {
        setChapterTitle(data.entry.chapterTitle);
      }
      setContentViewMode("cleaned");
    } catch {
      showError("Could not tidy your entry right now.");
    } finally {
      setIsCleaningUp(false);
    }
  };

  const activeTasks = taskTab === "today" ? todayTasks : tomorrowTasks;
  const activeTaskDate =
    taskTab === "today" ? selectedDate : addDaysToDateKey(selectedDate, 1);

  const handleAddTask = async (e: React.FormEvent) => {
    e.preventDefault();
    const title = newTaskTitle.trim();
    if (!title || isAddingTask) return;

    setIsAddingTask(true);
    try {
      const res = await fetch("/api/tasks", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          taskDate: activeTaskDate,
          title,
          timeSlot: newTaskSlot,
          isTopThree: newTaskTopThree ? 1 : 0,
        }),
      });
      const data = (await res.json()) as { task?: TaskRecord; error?: string };
      if (!res.ok || !data.task) {
        showError(data.error || "Could not add task.");
        return;
      }

      if (taskTab === "today") {
        setTodayTasks((prev) => [...prev, data.task!]);
      } else {
        setTomorrowTasks((prev) => [...prev, data.task!]);
      }
      setNewTaskTitle("");
      setNewTaskTopThree(false);
      setNewTaskSlot("anytime");
    } catch {
      showError("Could not add task.");
    } finally {
      setIsAddingTask(false);
    }
  };

  const handleToggleTask = async (task: TaskRecord) => {
    const nextVal = task.isCompleted === 1 ? 0 : 1;
    const setter = taskTab === "today" ? setTodayTasks : setTomorrowTasks;
    setter((prev) =>
      prev.map((t) => (t.id === task.id ? { ...t, isCompleted: nextVal } : t))
    );

    try {
      const res = await fetch(`/api/tasks/${task.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ isCompleted: nextVal }),
      });
      if (!res.ok) throw new Error("Update failed");
    } catch {
      setter((prev) =>
        prev.map((t) =>
          t.id === task.id ? { ...t, isCompleted: task.isCompleted } : t
        )
      );
      showError("Could not update task.");
    }
  };

  const handleToggleTopThree = async (task: TaskRecord) => {
    const nextVal = task.isTopThree === 1 ? 0 : 1;
    try {
      const res = await fetch(`/api/tasks/${task.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ isTopThree: nextVal }),
      });
      const data = (await res.json()) as { task?: TaskRecord; error?: string };
      if (!res.ok || !data.task) {
        showError(data.error || "Could not pin Top 3 task.");
        return;
      }
      const setter = taskTab === "today" ? setTodayTasks : setTomorrowTasks;
      setter((prev) =>
        prev.map((t) => (t.id === task.id ? data.task! : t))
      );
    } catch {
      showError("Could not update task.");
    }
  };

  const handleDeleteTask = async (taskId: string) => {
    const setter = taskTab === "today" ? setTodayTasks : setTomorrowTasks;
    const backup = activeTasks;
    setter((prev) => prev.filter((t) => t.id !== taskId));
    try {
      const res = await fetch(`/api/tasks/${taskId}`, { method: "DELETE" });
      if (!res.ok) throw new Error("Delete failed");
    } catch {
      setter(backup);
      showError("Could not delete task.");
    }
  };

  const handleConfirmCloseToday = async (): Promise<boolean> => {
    try {
      const res = await fetch("/api/entries/close", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ date: selectedDate }),
      });
      if (!res.ok) return false;
      setIsClosed(1);
      await loadEntryForDate(selectedDate);
      return true;
    } catch {
      return false;
    }
  };

  const handleReopenPage = async () => {
    try {
      const res = await fetch("/api/entries/reopen", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ date: selectedDate }),
      });
      if (!res.ok) throw new Error("Reopen failed");
      setIsClosed(0);
    } catch {
      showError("Could not reopen this page.");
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
  const completedTodayCount = todayTasks.filter((t) => t.isCompleted === 1).length;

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
      activeTab="today"
      title="TODAY"
      bandVariant="today"
      headerLeftExtra={
        <span className="text-[12px] font-medium text-[var(--sl-ink)] opacity-75">
          Week {weekNumber}
        </span>
      }
      headerCenter={weekStrip}
      headerRight={
        session?.user ? (
          isClosed === 1 ? (
            <button
              type="button"
              onClick={handleReopenPage}
              className="inline-flex items-center gap-1.5 rounded-full border-[1.25px] border-[var(--sl-border)] bg-[var(--sl-card)] px-4 py-2 text-[12px] font-semibold hover:opacity-85"
            >
              <Unlock className="w-3.5 h-3.5" />
              <span>Reopen Page</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={() => setIsCloseModalOpen(true)}
              className={`inline-flex items-center justify-center rounded-full border-[1.25px] px-5 py-2.5 text-[13px] font-semibold transition-opacity hover:opacity-90 ${
                resolvedTheme === "night"
                  ? "bg-[#E89976] text-[#141312] border-[#E89976]"
                  : "bg-[#1F1D1B] text-[#FFFFFF] border-[#1F1D1B]"
              }`}
            >
              Close Today
            </button>
          )
        ) : null
      }
      mobileHeaderExtra={
        <div className="flex flex-col gap-2">
          {weekStrip}
          {selectedDate !== todayKey && (
            <div className="flex justify-center">
              <button
                type="button"
                onClick={() => handleSelectDate(todayKey)}
                className="rounded-full border-[1.25px] border-[var(--sl-border)] bg-[var(--sl-card)] px-3 py-0.5 text-[11px] font-semibold"
              >
                Jump to Today
              </button>
            </div>
          )}
        </div>
      }
    >
      {/* Hidden file input for daily photo upload */}
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={handlePhotoFileChange}
      />

      {/* Toast Error */}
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

      {/* Unauthenticated Gate */}
      {!sessionPending && !session?.user ? (
        <section className="rounded-[20px] border-[1.25px] border-[var(--sl-border)] bg-[var(--sl-card)] p-8 md:p-12 text-center flex flex-col items-center gap-4 max-w-lg mx-auto my-6">
          <div className="w-12 h-12 rounded-full border-[1.25px] border-[var(--sl-border)] bg-[#F7C59F] text-[#1F1D1B] flex items-center justify-center">
            <Lock className="w-5 h-5" />
          </div>
          <h2 className="font-display text-[28px] leading-[34px]">
            Your private desk awaits
          </h2>
          <p className="text-[14px] leading-[21px] text-[var(--sl-muted)]">
            Sign in or create an account to save your daily pages, private
            photos, and tasks securely to your Life Book.
          </p>
          <button
            type="button"
            onClick={() => openAuthModal()}
            className="mt-1 rounded-full border-[1.25px] border-[var(--sl-border)] bg-[var(--sl-cta)] text-[var(--sl-cta-text)] px-6 py-2.5 text-[13px] font-semibold hover:opacity-90"
          >
            Sign In to Open Today
          </button>
        </section>
      ) : isLoading ? (
        /* Loading Skeletons */
        <div className="grid grid-cols-1 lg:grid-cols-[1.85fr_1fr] gap-5 md:gap-8 items-start animate-pulse">
          <div className="rounded-[20px] border-[1.25px] border-[var(--sl-border-subtle)] bg-[var(--sl-card)] p-6 md:p-8 flex flex-col gap-5">
            <div className="h-3 w-36 rounded-full bg-[var(--sl-border-subtle)]/60" />
            <div className="h-9 w-3/4 rounded-[12px] bg-[var(--sl-border-subtle)]/60" />
            <div className="h-28 w-full rounded-[12px] bg-[var(--sl-border-subtle)]/40" />
            <div className="h-10 w-full rounded-[12px] bg-[var(--sl-border-subtle)]/40" />
          </div>
          <div className="rounded-[20px] border-[1.25px] border-[var(--sl-border-subtle)] bg-[var(--sl-card)] p-6 flex flex-col gap-4">
            <div className="h-5 w-32 rounded-full bg-[var(--sl-border-subtle)]/60" />
            <div className="h-10 w-full rounded-[12px] bg-[var(--sl-border-subtle)]/40" />
            <div className="h-10 w-full rounded-[12px] bg-[var(--sl-border-subtle)]/40" />
          </div>
        </div>
      ) : (
        /* Active Today Workspace */
        <div className="grid grid-cols-1 lg:grid-cols-[1.85fr_1fr] gap-5 md:gap-8 items-start">
          {/* Left Column (65%): Distraction-Free Journal Card */}
          <div className="flex flex-col gap-5">
            <section className="rounded-[20px] border-[1.25px] border-[var(--sl-border)] bg-[var(--sl-card)] p-5 md:p-8 flex flex-col gap-5">
              <header className="flex items-center justify-between gap-2">
                <span className="text-[12px] font-medium uppercase tracking-wider text-[var(--sl-muted)]">
                  {displayDate}
                </span>
                <div className="flex items-center gap-2">
                  {isClosed === 1 ? (
                    <span className="inline-flex items-center gap-1 rounded-full border-[1.25px] border-[var(--sl-border)] bg-[#C5E3D3] text-[#1F1D1B] px-2.5 py-0.5 text-[11px] font-semibold">
                      <Check className="w-3 h-3" />
                      Closed • Rest well
                    </span>
                  ) : saveState === "saving" ? (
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

              {/* Editable Serif Chapter Title */}
              {isClosed === 1 ? (
                <h2 className="font-display text-[28px] md:text-[36px] leading-[34px] md:leading-[42px] tracking-[-0.25px]">
                  {chapterTitle || displayDate}
                </h2>
              ) : (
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
              )}

              {/* Open Writing Textarea / Cleaned View */}
              {cleanedContent && (
                <div className="flex items-center justify-between gap-2">
                  <div
                    role="tablist"
                    aria-label="Entry text view"
                    className="inline-grid grid-cols-2 rounded-full border-[1.25px] border-[var(--sl-border)] bg-[var(--sl-sheet)] p-0.5 gap-0.5"
                  >
                    <button
                      type="button"
                      role="tab"
                      aria-selected={contentViewMode === "cleaned"}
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
                      role="tab"
                      aria-selected={contentViewMode === "raw"}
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

              {isClosed === 1 || (cleanedContent && contentViewMode === "cleaned") ? (
                <div className="text-[14px] leading-[22px] whitespace-pre-wrap max-w-prose">
                  {(contentViewMode === "cleaned" && cleanedContent
                    ? cleanedContent
                    : rawContent) || (
                    <span className="italic text-[var(--sl-muted)]">
                      A quiet page with no words written.
                    </span>
                  )}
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

              {/* Inline Audio Player for 60s Voice Dump */}
              {audioR2Key && (
                <InlineAudioPlayer
                  audioUrl={`/api/media/${audioR2Key}`}
                  durationSec={audioDurationSec}
                  isClosed={isClosed === 1}
                  onDelete={handleDeleteAudio}
                />
              )}

              {/* 1-Line Highlight Input */}
              <div className="py-3 border-y border-[var(--sl-border-subtle)] flex items-center gap-2.5">
                <PenLine className="w-4 h-4 text-[var(--sl-muted)] shrink-0" />
                {isClosed === 1 ? (
                  <p className="text-[13px] md:text-[14px] italic text-[var(--sl-ink)]">
                    {highlightLine || (
                      <span className="text-[var(--sl-muted)]">
                        No highlight line saved.
                      </span>
                    )}
                  </p>
                ) : (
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
                )}
              </div>

              {/* 1 Daily Photo Card */}
              {(photoUrl || isUploadingPhoto) && (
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
                        aria-label="View daily photo fullscreen"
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
                        Daily Photo
                      </span>
                      <span className="text-[12px] text-[var(--sl-muted)] truncate">
                        Private R2 archive • {displayDate}
                      </span>
                    </div>
                  </div>

                  {isClosed === 0 && photoUrl && (
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => fileInputRef.current?.click()}
                        aria-label="Replace photo"
                        title="Replace photo"
                        className="w-8 h-8 rounded-full border-[1.25px] border-[var(--sl-border)] bg-[var(--sl-card)] flex items-center justify-center hover:opacity-80"
                      >
                        <RefreshCw className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={handleDeletePhoto}
                        aria-label="Delete photo"
                        title="Delete photo"
                        className="w-8 h-8 rounded-full border-[1.25px] border-[var(--sl-border)] bg-[var(--sl-card)] flex items-center justify-center hover:opacity-80"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  )}
                </div>
              )}

              {/* Quiet Bottom Toolbar */}
              {isClosed === 0 ? (
                <footer className="pt-1 flex flex-col gap-3">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <VoiceRecorderWidget
                      maxSeconds={60}
                      isProcessing={isUploadingAudio}
                      label="60s Voice Dump"
                      onAudioCaptured={handleVoiceDumpCaptured}
                      onError={showError}
                    />

                    <div className="flex items-center gap-2">
                      {silentPaper === 1 || globalSilentPaper ? (
                        <span
                          title="Silent Paper is ON — AI paused for this page"
                          className="text-[11px] font-medium text-[var(--sl-muted)] hidden sm:inline"
                        >
                          Silent Paper — untouched private text
                        </span>
                      ) : rawContent.trim().length > 0 ? (
                        <button
                          type="button"
                          onClick={handleCleanUp}
                          disabled={isCleaningUp}
                          className="inline-flex items-center gap-1.5 rounded-full border-[1.25px] border-[var(--sl-border)] bg-[#FBE29D] text-[#1F1D1B] px-3.5 py-2 text-[12px] font-semibold hover:opacity-90 transition-opacity disabled:opacity-60"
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
                        onClick={() => fileInputRef.current?.click()}
                        disabled={isUploadingPhoto}
                        aria-label="Attach daily photo"
                        title="Attach daily photo"
                        className="w-10 h-10 rounded-full bg-[var(--sl-sheet)] border-[1.25px] border-[var(--sl-border)] flex items-center justify-center hover:opacity-80 transition-opacity disabled:opacity-50"
                      >
                        <Camera className="w-4 h-4" />
                      </button>

                      <button
                        type="button"
                        onClick={handleToggleSilentPaper}
                        aria-pressed={silentPaper === 1}
                        title="Silent Paper is ON — AI paused for this page"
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
                  </div>
                </footer>
              ) : (
                <footer className="pt-1 flex items-center justify-between">
                  <span className="text-[12px] text-[var(--sl-muted)]">
                    This page is sealed in your Life Book.
                  </span>
                  <button
                    type="button"
                    onClick={handleReopenPage}
                    className="inline-flex items-center gap-1.5 rounded-full border-[1.25px] border-[var(--sl-border)] bg-[var(--sl-sheet)] px-4 py-2 text-[12px] font-semibold hover:opacity-85"
                  >
                    <Unlock className="w-3.5 h-3.5" />
                    <span>Reopen Page</span>
                  </button>
                </footer>
              )}
            </section>
          </div>

          {/* Right Companion Column (35%): Tasks + Mood & Activity Tags */}
          <aside className="flex flex-col gap-5">
            {/* Sunsama-Style Today & Tomorrow Tasks Card */}
            <section className="rounded-[20px] border-[1.25px] border-[var(--sl-border)] bg-[var(--sl-card)] p-5 md:p-6 flex flex-col gap-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div
                  role="tablist"
                  aria-label="Task day switch"
                  className="inline-grid grid-cols-2 rounded-full border-[1.25px] border-[var(--sl-border)] bg-[var(--sl-sheet)] p-0.5 gap-0.5"
                >
                  <button
                    type="button"
                    role="tab"
                    aria-selected={taskTab === "today"}
                    onClick={() => setTaskTab("today")}
                    className={`rounded-full px-3 py-1 text-[12px] font-semibold transition-colors ${
                      taskTab === "today"
                        ? resolvedTheme === "night"
                          ? "bg-[#E89976] text-[#141312]"
                          : "bg-[#1F1D1B] text-[#FFFFFF]"
                        : "text-[var(--sl-muted)]"
                    }`}
                  >
                    Today
                  </button>
                  <button
                    type="button"
                    role="tab"
                    aria-selected={taskTab === "tomorrow"}
                    onClick={() => setTaskTab("tomorrow")}
                    className={`rounded-full px-3 py-1 text-[12px] font-semibold transition-colors ${
                      taskTab === "tomorrow"
                        ? resolvedTheme === "night"
                          ? "bg-[#E89976] text-[#141312]"
                          : "bg-[#1F1D1B] text-[#FFFFFF]"
                        : "text-[var(--sl-muted)]"
                    }`}
                  >
                    Tomorrow
                  </button>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setIsTalkTomorrowOpen((o) => !o)}
                    disabled={globalSilentPaper}
                    title={
                      globalSilentPaper
                        ? "Silent Paper is ON globally"
                        : "Talk out tomorrow's plan"
                    }
                    className={`inline-flex items-center gap-1 rounded-full border-[1.25px] px-2.5 py-1 text-[11px] font-semibold transition-opacity hover:opacity-90 disabled:opacity-50 ${
                      resolvedTheme === "night"
                        ? "bg-[var(--sl-sheet)] text-[#E89976] border-[#E89976]"
                        : "bg-[#C5E3D3] text-[#1F1D1B] border-[#1F1D1B]"
                    }`}
                  >
                    <Mic className="w-3 h-3" />
                    <span>Talk Tomorrow</span>
                  </button>

                  <span className="text-[12px] font-semibold text-[var(--sl-muted)] tabular-nums">
                    {activeTasks.filter((t) => t.isCompleted === 1).length} /{" "}
                    {activeTasks.length}
                  </span>
                </div>
              </div>

              <TalkTomorrowPanel
                targetDate={addDaysToDateKey(selectedDate, 1)}
                isOpen={isTalkTomorrowOpen}
                onClose={() => setIsTalkTomorrowOpen(false)}
                onTasksCreated={async (warning) => {
                  setOverloadWarning(warning);
                  setTaskTab("tomorrow");
                  await loadEntryForDate(selectedDate);
                }}
                onError={showError}
              />

              {overloadWarning && taskTab === "tomorrow" && (
                <div className="rounded-[12px] border-[1.25px] border-[var(--sl-border)] bg-[#FBE29D] text-[#1F1D1B] px-3 py-2 text-[12px] font-medium">
                  {overloadWarning}
                </div>
              )}

              {activeTasks.length === 0 ? (
                <p className="text-[13px] text-[var(--sl-muted)] py-2">
                  {taskTab === "today"
                    ? "No tasks for today yet. Add up to 3 priorities below."
                    : "Nothing queued for tomorrow yet."}
                </p>
              ) : (
                <ul className="flex flex-col gap-2.5">
                  {activeTasks.map((task) => (
                    <li
                      key={task.id}
                      className="group flex items-start justify-between gap-2"
                    >
                      <button
                        type="button"
                        onClick={() => handleToggleTask(task)}
                        aria-pressed={task.isCompleted === 1}
                        className="flex-1 flex items-start gap-2.5 text-left min-w-0"
                      >
                        <motion.span
                          whileTap={{ scale: 0.88 }}
                          className={`mt-0.5 w-5 h-5 rounded-full border-[1.25px] flex items-center justify-center shrink-0 transition-colors ${
                            task.isCompleted === 1
                              ? resolvedTheme === "night"
                                ? "bg-[#E89976] border-[#E89976] text-[#141312]"
                                : "bg-[#1F1D1B] border-[#1F1D1B] text-[#FFFFFF]"
                              : "bg-[var(--sl-sheet)] border-[var(--sl-border)] text-transparent"
                          }`}
                        >
                          <Check className="w-3 h-3" strokeWidth={2.5} />
                        </motion.span>
                        <div className="flex flex-col min-w-0">
                          <span
                            className={`text-[13px] leading-[19px] break-words ${
                              task.isCompleted === 1
                                ? "text-[var(--sl-muted)] line-through"
                                : "text-[var(--sl-ink)]"
                            }`}
                          >
                            {task.title}
                          </span>
                          <div className="flex flex-wrap items-center gap-1.5 mt-0.5">
                            {task.timeSlot && task.timeSlot !== "anytime" && (
                              <span className="text-[10px] font-semibold uppercase tracking-wider text-[var(--sl-muted)]">
                                {task.timeSlot}
                              </span>
                            )}
                            {task.rolledOverFrom && (
                              <span className="rounded-full border border-[var(--sl-border-subtle)] px-1.5 py-0.2 text-[10px] font-medium text-[var(--sl-muted)]">
                                From yesterday
                              </span>
                            )}
                          </div>
                        </div>
                      </button>

                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => handleToggleTopThree(task)}
                          aria-label={
                            task.isTopThree === 1
                              ? "Unpin from Top 3"
                              : "Pin as Top 3"
                          }
                          title="Pin as Top 3"
                          className={`w-7 h-7 rounded-full flex items-center justify-center transition-opacity ${
                            task.isTopThree === 1
                              ? "text-[#E88D67] opacity-100"
                              : "text-[var(--sl-muted)] opacity-40 hover:opacity-100"
                          }`}
                        >
                          <Star
                            className="w-3.5 h-3.5"
                            fill={task.isTopThree === 1 ? "currentColor" : "none"}
                          />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteTask(task.id)}
                          aria-label="Delete task"
                          className="w-7 h-7 rounded-full flex items-center justify-center text-[var(--sl-muted)] opacity-40 hover:opacity-100"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </li>
                  ))}
                </ul>
              )}

              {/* + Add task form */}
              <form
                onSubmit={handleAddTask}
                className="pt-2 border-t border-[var(--sl-border-subtle)] flex flex-col gap-2"
              >
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    value={newTaskTitle}
                    onChange={(e) => setNewTaskTitle(e.target.value)}
                    placeholder={`+ Add ${taskTab} task...`}
                    className="flex-1 rounded-full border-[1.25px] border-[var(--sl-border)] bg-[var(--sl-sheet)] px-3.5 py-1.5 text-[13px] text-[var(--sl-ink)] placeholder:text-[var(--sl-muted)] focus:outline-none"
                  />
                  <button
                    type="submit"
                    disabled={isAddingTask || !newTaskTitle.trim()}
                    aria-label="Add task"
                    className="w-8 h-8 rounded-full border-[1.25px] border-[var(--sl-border)] bg-[var(--sl-cta)] text-[var(--sl-cta-text)] flex items-center justify-center shrink-0 disabled:opacity-40"
                  >
                    <Plus className="w-4 h-4" />
                  </button>
                </div>

                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1 overflow-x-auto">
                    {TIME_SLOTS.map((slot) => (
                      <button
                        key={slot.id}
                        type="button"
                        onClick={() => setNewTaskSlot(slot.id)}
                        className={`rounded-full px-2 py-0.5 text-[10px] font-semibold transition-colors ${
                          newTaskSlot === slot.id
                            ? "bg-[#FBE29D] text-[#1F1D1B] border border-[#1F1D1B]"
                            : "text-[var(--sl-muted)] hover:text-[var(--sl-ink)]"
                        }`}
                      >
                        {slot.label}
                      </button>
                    ))}
                  </div>
                  <button
                    type="button"
                    onClick={() => setNewTaskTopThree((prev) => !prev)}
                    className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-semibold border transition-colors ${
                      newTaskTopThree
                        ? "border-[#E88D67] bg-[#E88D67]/20 text-[var(--sl-ink)]"
                        : "border-transparent text-[var(--sl-muted)]"
                    }`}
                  >
                    <Star
                      className="w-3 h-3"
                      fill={newTaskTopThree ? "currentColor" : "none"}
                    />
                    Top 3
                  </button>
                </div>
              </form>
            </section>

            {/* Daylio-Style Quick Mood & Activity Tags Card */}
            <section className="rounded-[20px] border-[1.25px] border-[var(--sl-border)] bg-[var(--sl-card)] p-5 md:p-6 flex flex-col gap-4">
              <div className="flex flex-col gap-2.5">
                <span className="text-[11px] font-semibold uppercase tracking-wider text-[var(--sl-muted)]">
                  How did today feel?
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {MOOD_OPTIONS.map((m) => {
                    const active = mood === m.id;
                    return (
                      <button
                        key={m.id}
                        type="button"
                        disabled={isClosed === 1}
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
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="pt-3 border-t border-[var(--sl-border-subtle)] flex flex-col gap-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-semibold uppercase tracking-wider text-[var(--sl-muted)]">
                    Activities &amp; Rhythm
                  </span>
                  {isClosed === 0 && (
                    <button
                      type="button"
                      onClick={() => setShowTagInput((p) => !p)}
                      className="text-[11px] font-semibold text-[var(--sl-muted)] hover:text-[var(--sl-ink)]"
                    >
                      + Tag
                    </button>
                  )}
                </div>

                <div className="flex flex-wrap gap-1.5">
                  {allDisplayTags.map((tag) => {
                    const active = activityTags.includes(tag);
                    return (
                      <button
                        key={tag}
                        type="button"
                        disabled={isClosed === 1}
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

                {showTagInput && isClosed === 0 && (
                  <form
                    onSubmit={handleAddCustomTag}
                    className="flex items-center gap-2 pt-1"
                  >
                    <input
                      type="text"
                      value={customTagInput}
                      onChange={(e) => setCustomTagInput(e.target.value)}
                      placeholder="Custom tag (e.g. Journaling)"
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

            {/* Mobile Close Today CTA */}
            {isClosed === 0 ? (
              <button
                type="button"
                onClick={() => setIsCloseModalOpen(true)}
                className={`md:hidden w-full inline-flex items-center justify-center rounded-full border-[1.25px] px-5 py-3 text-[13px] font-semibold ${
                  resolvedTheme === "night"
                    ? "bg-[#E89976] text-[#141312] border-[#E89976]"
                    : "bg-[#1F1D1B] text-[#FFFFFF] border-[#1F1D1B]"
                }`}
              >
                Close Today ({completedTodayCount}/{todayTasks.length} tasks)
              </button>
            ) : (
              <button
                type="button"
                onClick={handleReopenPage}
                className="md:hidden w-full inline-flex items-center justify-center gap-1.5 rounded-full border-[1.25px] border-[var(--sl-border)] bg-[var(--sl-card)] px-5 py-3 text-[13px] font-semibold"
              >
                <Unlock className="w-4 h-4" />
                <span>Reopen Page</span>
              </button>
            )}
          </aside>
        </div>
      )}

      {/* Close Today Evening Shutdown Modal */}
      <CloseTodayModal
        isOpen={isCloseModalOpen}
        displayDate={displayDate}
        tasks={todayTasks}
        onClose={() => setIsCloseModalOpen(false)}
        onConfirmClose={handleConfirmCloseToday}
      />

      {/* Daily Photo Lightbox Modal */}
      <PhotoLightboxModal
        isOpen={isLightboxOpen}
        photoUrl={photoUrl}
        caption={`Daily Photo • ${displayDate}`}
        isClosed={isClosed === 1}
        onClose={() => setIsLightboxOpen(false)}
        onReplace={() => fileInputRef.current?.click()}
        onDelete={handleDeletePhoto}
      />
    </AppShell>
  );
}
