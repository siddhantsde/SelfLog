"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  Sun,
  Moon,
  PenTool,
  ChevronUp,
  ChevronDown,
  Mic,
  Square,
  X,
  Loader2,
  Bold,
  Italic,
  Underline,
  Highlighter,
  List,
  ListOrdered,
  Quote,
  Heart,
  Star,
  Leaf,
  Sparkles,
} from "lucide-react";
import { SILKY_EASE } from "@/components/shell/PageTransition";
import { InlineAudioPlayer } from "@/components/today/InlineAudioPlayer";
import {
  formatDurationSec,
  pickSupportedAudioMimeType,
} from "@/lib/audio-recorder";

export interface DiarySectionsData {
  grateful: string[];
  win: string;
  letting_go: string;
  font_style?: "handwriting" | "book" | "clean";
}

interface PhysicalDiaryBookProps {
  selectedDate: string;
  displayDate: string;
  showVoice: boolean;
  showStory: boolean;
  chapterTitle: string;
  rawContent: string;
  cleanedContent: string | null;
  contentViewMode: "raw" | "cleaned";
  diarySections: DiarySectionsData;
  saveState: "idle" | "saving" | "saved";
  audioUrl: string | null;
  audioDurationSec: number | null;
  isUploadingAudio: boolean;
  isCleaningUp: boolean;
  recordPromptActive: boolean;
  inspirationPrompt: string | null;
  onDismissPrompt: () => void;
  onChangeChapterTitle: (val: string) => void;
  onChangeRawContent: (html: string) => void;
  onChangeContentViewMode: (mode: "raw" | "cleaned") => void;
  onChangeDiarySections: (next: DiarySectionsData) => void;
  onVoiceCaptured: (blob: Blob, durationSec: number, mimeType: string) => void;
  onVoiceError: (msg: string) => void;
  onDeleteAudio: () => void;
  onCleanUp: () => void;
}

function stripHtmlToPlain(html: string): string {
  return html
    .replace(/<br\s*\/?>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/g, " ")
    .trim();
}

function countWordsFromHtml(html: string): number {
  const text = stripHtmlToPlain(html);
  if (!text) return 0;
  return text.split(/\s+/).length;
}

export function PhysicalDiaryBook({
  selectedDate,
  displayDate,
  showVoice,
  showStory,
  chapterTitle,
  rawContent,
  cleanedContent,
  contentViewMode,
  diarySections,
  saveState,
  audioUrl,
  audioDurationSec,
  isUploadingAudio,
  isCleaningUp,
  recordPromptActive,
  inspirationPrompt,
  onDismissPrompt,
  onChangeChapterTitle,
  onChangeRawContent,
  onChangeContentViewMode,
  onChangeDiarySections,
  onVoiceCaptured,
  onVoiceError,
  onDeleteAudio,
  onCleanUp,
}: PhysicalDiaryBookProps) {
  const [isCollapsed, setIsCollapsed] = useState(false);
  const [isTitleFocused, setIsTitleFocused] = useState(false);
  const [isNightHour, setIsNightHour] = useState(false);

  // Voice recording state for the large circular mic
  const [isRecording, setIsRecording] = useState(false);
  const [elapsedSec, setElapsedSec] = useState(0);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const elapsedRef = useRef(0);
  const cancelledRef = useRef(false);

  // Cursor-safe rich-text editor ref
  const editorRef = useRef<HTMLDivElement | null>(null);
  const lastDateRef = useRef<string>(selectedDate);

  useEffect(() => {
    const h = new Date().getHours();
    setIsNightHour(h >= 18 || h < 6);
  }, []);

  const cleanupStreams = useCallback(() => {
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    mediaRecorderRef.current = null;
  }, []);

  useEffect(() => {
    return () => {
      cancelledRef.current = true;
      if (
        mediaRecorderRef.current &&
        mediaRecorderRef.current.state !== "inactive"
      ) {
        mediaRecorderRef.current.stop();
      }
      cleanupStreams();
    };
  }, [cleanupStreams]);

  // Sync rich-text DOM cleanly ONLY when switching dates or when not focused (e.g. voice auto-fill)
  useEffect(() => {
    const el = editorRef.current;
    if (!el) return;
    const isFocused = document.activeElement === el;
    const dateChanged = lastDateRef.current !== selectedDate;
    lastDateRef.current = selectedDate;

    if (dateChanged || (!isFocused && el.innerHTML !== rawContent)) {
      el.innerHTML = rawContent || "";
    }
  }, [selectedDate, rawContent, isCollapsed, contentViewMode]);

  const stopRecording = useCallback(
    (cancel = false) => {
      cancelledRef.current = cancel;
      if (
        mediaRecorderRef.current &&
        mediaRecorderRef.current.state !== "inactive"
      ) {
        mediaRecorderRef.current.stop();
      } else {
        cleanupStreams();
      }
      setIsRecording(false);
    },
    [cleanupStreams]
  );

  const startRecording = async () => {
    if (isUploadingAudio || isRecording) return;
    if (
      typeof navigator === "undefined" ||
      !navigator.mediaDevices?.getUserMedia ||
      typeof MediaRecorder === "undefined"
    ) {
      onVoiceError("Audio recording is not supported in this browser.");
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;

      const mimeType = pickSupportedAudioMimeType();
      const recorder = mimeType
        ? new MediaRecorder(stream, { mimeType })
        : new MediaRecorder(stream);

      chunksRef.current = [];
      cancelledRef.current = false;
      elapsedRef.current = 0;
      setElapsedSec(0);

      recorder.ondataavailable = (ev) => {
        if (ev.data && ev.data.size > 0) chunksRef.current.push(ev.data);
      };

      recorder.onstop = () => {
        const finalType = recorder.mimeType || mimeType || "audio/webm";
        const captured = elapsedRef.current;
        const chunks = [...chunksRef.current];
        cleanupStreams();

        if (cancelledRef.current || chunks.length === 0) return;
        const blob = new Blob(chunks, { type: finalType });
        if (blob.size < 256) {
          onVoiceError("Recording was too short. Please try again.");
          return;
        }
        onVoiceCaptured(blob, Math.max(1, captured), finalType);
      };

      mediaRecorderRef.current = recorder;
      recorder.start(250);
      setIsRecording(true);

      timerRef.current = setInterval(() => {
        elapsedRef.current += 1;
        setElapsedSec(elapsedRef.current);
        if (elapsedRef.current >= 60) {
          stopRecording(false);
        }
      }, 1000);
    } catch {
      cleanupStreams();
      onVoiceError(
        "Microphone permission was denied. Please allow mic access or write below."
      );
    }
  };

  const applyFormat = (cmd: string, value?: string) => {
    const el = editorRef.current;
    if (!el) return;
    el.focus();
    if (cmd === "highlight") {
      const sel = window.getSelection();
      if (sel && sel.rangeCount > 0 && !sel.isCollapsed) {
        const range = sel.getRangeAt(0);
        const parentMark =
          range.commonAncestorContainer.parentElement?.closest("mark");
        if (parentMark) {
          const textNode = document.createTextNode(
            parentMark.textContent || ""
          );
          parentMark.replaceWith(textNode);
        } else {
          const mark = document.createElement("mark");
          try {
            range.surroundContents(mark);
          } catch {
            document.execCommand("hiliteColor", false, "#F4CE65");
          }
        }
      }
    } else if (cmd === "blockquote") {
      document.execCommand("formatBlock", false, "blockquote");
    } else {
      document.execCommand(cmd, false, value);
    }
    onChangeRawContent(el.innerHTML);
  };

  const fontStyle = diarySections.font_style ?? "handwriting";
  const fontClass =
    fontStyle === "handwriting"
      ? "font-[family-name:var(--font-handwriting)] text-[18px]"
      : fontStyle === "book"
      ? "font-headline text-[16px]"
      : "font-body text-[15px]";

  const wordCount = useMemo(
    () => countWordsFromHtml(rawContent),
    [rawContent]
  );

  const gratefulLines = [
    diarySections.grateful?.[0] ?? "",
    diarySections.grateful?.[1] ?? "",
    diarySections.grateful?.[2] ?? "",
  ];

  const updateGratefulLine = (idx: number, val: string) => {
    const next = [...gratefulLines];
    next[idx] = val;
    onChangeDiarySections({ ...diarySections, grateful: next });
  };

  if (!showVoice && !showStory) return null;

  return (
    <div className="relative">
      {/* Outer Soft Pastel-Sage Linen Book Cover Rim */}
      <div className="relative p-1.5 sm:p-2 rounded-[22px] bg-[#DCE8D5] dark:bg-[#242B25] zine-border zine-shadow">
        {/* Mobile Top Spiral Loops */}
        <div
          className="flex md:hidden items-center justify-around px-8 -mt-3 mb-1 pointer-events-none"
          aria-hidden="true"
        >
          {[0, 1, 2, 3, 4].map((loop) => (
            <span
              key={loop}
              className="w-3 h-4 rounded-full bg-[#C7CDC5] dark:bg-[#5A6058] border-[1.5px] border-[#232721]"
            />
          ))}
        </div>

        {/* Desktop Left Spine Metallic Binder Rings (3 clasps) */}
        <div
          className="hidden md:flex flex-col justify-between py-14 absolute left-[-6px] top-0 bottom-0 z-20 pointer-events-none"
          aria-hidden="true"
        >
          {[0, 1, 2].map((ring) => (
            <div key={ring} className="flex items-center">
              <span className="w-7 h-3 rounded-full bg-gradient-to-b from-[#ECEEEB] via-[#B8BEB6] to-[#8C928A] border-[1.5px] border-[#232721] shadow-xs" />
            </div>
          ))}
        </div>

        {/* Inner Warm Ivory Ruled Diary Page */}
        <article className="relative rounded-[16px] zine-border diary-ruled-paper overflow-hidden">
          {/* COLLAPSIBLE DIARY HEADER BAR */}
          <header className="px-5 md:px-8 py-4 border-b border-dashed border-outline/30 flex flex-wrap items-center justify-between gap-3 bg-card-surface/75 backdrop-blur-xs">
            <div className="flex items-center gap-2.5 min-w-0">
              <motion.span
                animate={{ rotate: [0, 6, -6, 0] }}
                transition={{ duration: 6, repeat: Infinity, ease: "easeInOut" }}
                className="w-8 h-8 rounded-full bg-rail-butter zine-border flex items-center justify-center shrink-0"
              >
                {isNightHour ? (
                  <Moon className="w-4 h-4 text-[#4A6CF7]" />
                ) : (
                  <Sun className="w-4 h-4 text-[#D99B16]" />
                )}
              </motion.span>

              <div className="flex flex-col min-w-0">
                <div className="flex items-center gap-2">
                  <span className="text-[12px] sm:text-[13px] font-bold text-ink truncate">
                    {displayDate}
                  </span>
                  <span className="inline-flex items-center gap-1 rounded-full bg-rail-mint zine-border px-2 py-0.5 text-[10px] font-bold text-ink">
                    {saveState === "saving" && (
                      <motion.span
                        animate={{ rotate: [-12, 12, -12] }}
                        transition={{ duration: 0.4, repeat: Infinity }}
                        className="inline-flex"
                      >
                        <PenTool className="w-2.5 h-2.5" />
                      </motion.span>
                    )}
                    <span>
                      {saveState === "saving"
                        ? "Writing..."
                        : saveState === "saved"
                        ? "Saved ✓"
                        : "Diary"}
                    </span>
                  </span>
                </div>

                {isCollapsed && chapterTitle.trim() && (
                  <span className="text-[12px] font-semibold text-muted-ink truncate">
                    {chapterTitle}
                  </span>
                )}
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <span className="rounded-full bg-paper-bg zine-border px-2.5 py-1 text-[11px] font-bold text-muted-ink tabular-nums">
                {wordCount} {wordCount === 1 ? "word" : "words"}
              </span>

              <button
                type="button"
                onClick={() => setIsCollapsed((c) => !c)}
                aria-expanded={!isCollapsed}
                className="inline-flex items-center gap-1 rounded-full bg-paper-bg zine-border zine-shadow-sm px-3 py-1 text-[11px] font-bold text-ink hover:bg-marigold hover:text-on-marigold transition-colors"
              >
                {isCollapsed ? (
                  <>
                    <ChevronDown className="w-3.5 h-3.5" />
                    <span>Open Diary</span>
                  </>
                ) : (
                  <>
                    <ChevronUp className="w-3.5 h-3.5" />
                    <span>Collapse</span>
                  </>
                )}
              </button>
            </div>
          </header>

          {/* COLLAPSIBLE DIARY BODY */}
          <AnimatePresence initial={false}>
            {!isCollapsed && (
              <motion.div
                initial={{ height: 0, opacity: 0 }}
                animate={{ height: "auto", opacity: 1 }}
                exit={{ height: 0, opacity: 0 }}
                transition={{ duration: 0.26, ease: SILKY_EASE }}
                className="overflow-hidden"
              >
                <div className="p-5 md:p-8 flex flex-col gap-6">
                  {/* REDESIGNED VOICE SUB-BOX WITH LARGE CIRCULAR LEFT MIC */}
                  {showVoice && (
                    <section
                      className={`rounded-[14px] bg-rail-blush zine-border p-4 flex flex-col gap-3 ${
                        recordPromptActive ? "ring-2 ring-marigold" : ""
                      }`}
                    >
                      <div className="flex items-center gap-4">
                        {/* Large Circular Highlighted Mic Button */}
                        <div className="relative shrink-0">
                          {isRecording ? (
                            <div className="relative flex items-center justify-center">
                              <span className="animate-ping absolute inline-flex h-16 w-16 rounded-full bg-[#E05A5A]/45" />
                              <button
                                type="button"
                                onClick={() => stopRecording(false)}
                                aria-label="Stop and save recording"
                                className="relative w-14 h-14 sm:w-16 sm:h-16 rounded-full bg-[#E05A5A] text-white zine-border zine-shadow-sm flex items-center justify-center"
                              >
                                <Square className="w-5 h-5 fill-current" />
                              </button>
                            </div>
                          ) : isUploadingAudio ? (
                            <div className="w-14 h-14 sm:w-16 sm:h-16 rounded-full bg-forest text-on-forest zine-border flex items-center justify-center">
                              <Loader2 className="w-6 h-6 animate-spin" />
                            </div>
                          ) : (
                            <motion.button
                              type="button"
                              onClick={startRecording}
                              whileHover={{ scale: 1.04 }}
                              whileTap={{ scale: 0.95 }}
                              aria-label="Talk about your day"
                              className="relative w-14 h-14 sm:w-16 sm:h-16 rounded-full bg-forest text-white zine-border ring-4 ring-[#F4CE65]/70 flex items-center justify-center shadow-sm cursor-pointer"
                            >
                              <motion.span
                                animate={{ scale: [1, 1.15, 1], opacity: [0.4, 0, 0.4] }}
                                transition={{ duration: 2.6, repeat: Infinity }}
                                className="absolute inset-0 rounded-full bg-[#F4CE65]"
                              />
                              <Mic className="relative w-6 h-6 text-white" />
                            </motion.button>
                          )}
                        </div>

                        {/* Right Side Copy + Timer */}
                        <div className="flex-1 min-w-0 flex flex-col gap-1">
                          <div className="flex items-center justify-between gap-2">
                            <h2 className="text-[14px] sm:text-[15px] font-bold text-ink">
                              {isUploadingAudio
                                ? "Writing your diary..."
                                : isRecording
                                ? "Listening..."
                                : "Talk About Your Day"}
                            </h2>

                            {isRecording && (
                              <div className="flex items-center gap-2 shrink-0">
                                <span className="font-mono text-[12px] font-bold text-ink tabular-nums">
                                  {formatDurationSec(elapsedSec)} / 01:00
                                </span>
                                <button
                                  type="button"
                                  onClick={() => stopRecording(true)}
                                  aria-label="Cancel recording"
                                  className="w-6 h-6 rounded-full bg-card-surface zine-border flex items-center justify-center"
                                >
                                  <X className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            )}
                          </div>

                          <p className="text-[12px] leading-[18px] text-muted-ink">
                            {isUploadingAudio
                              ? "Turning your voice into today's diary page & check-in..."
                              : "Tap the mic and speak for 30s — we'll write your diary & fill your day automatically."}
                          </p>
                        </div>
                      </div>

                      {audioUrl && (
                        <InlineAudioPlayer
                          audioUrl={audioUrl}
                          durationSec={audioDurationSec}
                          isClosed={false}
                          onDelete={onDeleteAudio}
                        />
                      )}
                    </section>
                  )}

                  {/* OFFLINE-DIARY WRITING SECTIONS */}
                  {showStory && (
                    <div className="flex flex-col gap-6">
                      {inspirationPrompt && (
                        <div className="rounded-[10px] bg-rail-butter zine-border px-3.5 py-2 flex items-center justify-between gap-2">
                          <span className="font-handwritten text-[18px] leading-[22px] font-semibold text-ink">
                            Question: &ldquo;{inspirationPrompt}&rdquo;
                          </span>
                          <button
                            type="button"
                            onClick={onDismissPrompt}
                            aria-label="Dismiss question"
                            className="text-muted-ink hover:text-ink shrink-0"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      )}

                      {/* 1. PAGE TITLE */}
                      <div className="relative">
                        <input
                          type="text"
                          value={chapterTitle}
                          onFocus={() => setIsTitleFocused(true)}
                          onBlur={() => setIsTitleFocused(false)}
                          onChange={(e) => onChangeChapterTitle(e.target.value)}
                          placeholder={`Give ${displayDate.split(",")[0]} a title...`}
                          className="w-full bg-transparent border-0 p-0 font-headline text-[24px] md:text-[30px] leading-[32px] md:leading-[38px] font-bold tracking-[-0.015em] text-ink placeholder:text-muted-ink/50 focus:outline-none"
                        />
                        <motion.div
                          initial={false}
                          animate={{
                            scaleX: isTitleFocused ? 1 : 0.35,
                            opacity: isTitleFocused ? 1 : 0.45,
                          }}
                          style={{ originX: 0 }}
                          transition={{ duration: 0.22, ease: SILKY_EASE }}
                          className="h-[3px] w-48 rounded-full bg-marigold mt-1"
                        />
                      </div>

                      {/* FORMATTING TOOLBAR + 3-WAY FONT SWITCHER */}
                      <div className="flex flex-wrap items-center justify-between gap-2 rounded-[12px] bg-paper-bg/90 zine-border px-2.5 py-1.5">
                        <div className="flex items-center gap-0.5 flex-wrap">
                          <button
                            type="button"
                            onMouseDown={(e) => {
                              e.preventDefault();
                              applyFormat("bold");
                            }}
                            title="Bold"
                            aria-label="Bold"
                            className="w-7 h-7 rounded-[6px] flex items-center justify-center text-ink hover:bg-marigold/60"
                          >
                            <Bold className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onMouseDown={(e) => {
                              e.preventDefault();
                              applyFormat("italic");
                            }}
                            title="Italic"
                            aria-label="Italic"
                            className="w-7 h-7 rounded-[6px] flex items-center justify-center text-ink hover:bg-marigold/60"
                          >
                            <Italic className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onMouseDown={(e) => {
                              e.preventDefault();
                              applyFormat("underline");
                            }}
                            title="Underline"
                            aria-label="Underline"
                            className="w-7 h-7 rounded-[6px] flex items-center justify-center text-ink hover:bg-marigold/60"
                          >
                            <Underline className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onMouseDown={(e) => {
                              e.preventDefault();
                              applyFormat("highlight");
                            }}
                            title="Highlight"
                            aria-label="Highlight"
                            className="w-7 h-7 rounded-[6px] flex items-center justify-center text-ink bg-marigold/50 hover:bg-marigold"
                          >
                            <Highlighter className="w-3.5 h-3.5" />
                          </button>
                          <span className="w-[1px] h-4 bg-paper-grid mx-1" />
                          <button
                            type="button"
                            onMouseDown={(e) => {
                              e.preventDefault();
                              applyFormat("insertUnorderedList");
                            }}
                            title="Bullet List"
                            aria-label="Bullet list"
                            className="w-7 h-7 rounded-[6px] flex items-center justify-center text-ink hover:bg-marigold/60"
                          >
                            <List className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onMouseDown={(e) => {
                              e.preventDefault();
                              applyFormat("insertOrderedList");
                            }}
                            title="Numbered List"
                            aria-label="Numbered list"
                            className="w-7 h-7 rounded-[6px] flex items-center justify-center text-ink hover:bg-marigold/60"
                          >
                            <ListOrdered className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onMouseDown={(e) => {
                              e.preventDefault();
                              applyFormat("blockquote");
                            }}
                            title="Quote"
                            aria-label="Quote"
                            className="w-7 h-7 rounded-[6px] flex items-center justify-center text-ink hover:bg-marigold/60"
                          >
                            <Quote className="w-3.5 h-3.5" />
                          </button>
                        </div>

                        {/* 3-Way Font Switcher */}
                        <div className="inline-grid grid-cols-3 rounded-full bg-card-surface zine-border p-0.5 text-[10px] font-bold">
                          {(
                            [
                              { id: "handwriting", label: "Handwriting" },
                              { id: "book", label: "Book" },
                              { id: "clean", label: "Clean" },
                            ] as const
                          ).map((f) => {
                            const active = fontStyle === f.id;
                            return (
                              <button
                                key={f.id}
                                type="button"
                                onClick={() => {
                                  try {
                                    window.localStorage.setItem(
                                      "selflog_diary_font",
                                      f.id
                                    );
                                  } catch {}
                                  onChangeDiarySections({
                                    ...diarySections,
                                    font_style: f.id,
                                  });
                                }}
                                className={`rounded-full px-2 py-0.5 transition-colors ${
                                  active
                                    ? "bg-marigold text-on-marigold zine-border"
                                    : "text-muted-ink hover:text-ink"
                                }`}
                              >
                                {f.label}
                              </button>
                            );
                          })}
                        </div>
                      </div>

                      {/* Cleaned / Raw Toggle if AI Clean Up was used */}
                      {cleanedContent && (
                        <div className="flex items-center justify-between gap-2">
                          <div className="inline-grid grid-cols-2 rounded-full zine-border bg-paper-bg p-0.5 gap-0.5">
                            <button
                              type="button"
                              onClick={() => onChangeContentViewMode("cleaned")}
                              className={`rounded-full px-3 py-1 text-[11px] font-bold transition-colors ${
                                contentViewMode === "cleaned"
                                  ? "bg-marigold text-on-marigold zine-border"
                                  : "text-muted-ink"
                              }`}
                            >
                              Tidied
                            </button>
                            <button
                              type="button"
                              onClick={() => onChangeContentViewMode("raw")}
                              className={`rounded-full px-3 py-1 text-[11px] font-bold transition-colors ${
                                contentViewMode === "raw"
                                  ? "bg-marigold text-on-marigold zine-border"
                                  : "text-muted-ink"
                              }`}
                            >
                              My Draft
                            </button>
                          </div>
                        </div>
                      )}

                      {/* 2. DEAR DIARY / MY DAY RICH-TEXT RULED EDITOR */}
                      {cleanedContent && contentViewMode === "cleaned" ? (
                        <div
                          className={`min-h-[192px] leading-[32px] whitespace-pre-wrap text-ink ${fontClass}`}
                        >
                          {cleanedContent}
                        </div>
                      ) : (
                        <div
                          ref={editorRef}
                          contentEditable
                          suppressContentEditableWarning
                          role="textbox"
                          aria-multiline="true"
                          aria-label="Dear Diary"
                          data-placeholder="Write freely about your day — what happened, how you felt, or whatever's on your mind..."
                          onInput={(e) =>
                            onChangeRawContent(e.currentTarget.innerHTML)
                          }
                          className={`diary-prose w-full min-h-[192px] leading-[32px] text-ink focus:outline-none ${fontClass}`}
                        />
                      )}

                      {stripHtmlToPlain(rawContent).length > 0 && (
                        <div className="flex justify-end">
                          <button
                            type="button"
                            onClick={onCleanUp}
                            disabled={isCleaningUp}
                            className="inline-flex items-center gap-1.5 rounded-full zine-border zine-shadow-sm bg-marigold text-on-marigold px-3.5 py-1 text-[11px] font-bold hover:opacity-90 disabled:opacity-60"
                          >
                            {isCleaningUp ? (
                              <Loader2 className="w-3 h-3 animate-spin" />
                            ) : (
                              <Sparkles className="w-3 h-3" />
                            )}
                            <span>{isCleaningUp ? "Tidying..." : "Clean Up"}</span>
                          </button>
                        </div>
                      )}

                      {/* 3. GRATEFUL FOR (3 SMALL NUMBERED LINES) */}
                      <div className="rounded-[12px] bg-rail-blush/55 zine-border p-4 flex flex-col gap-2.5">
                        <div className="flex items-center gap-2">
                          <span
                            style={{ backgroundColor: "#FCE4EC" }}
                            className="w-7 h-7 rounded-[8px] zine-border flex items-center justify-center shrink-0"
                          >
                            <Heart className="w-3.5 h-3.5 text-[#E05A7A]" />
                          </span>
                          <span className="text-[13px] font-bold text-ink">
                            Grateful For
                          </span>
                        </div>

                        <div className="flex flex-col gap-1.5">
                          {[0, 1, 2].map((idx) => (
                            <div
                              key={idx}
                              className="flex items-center gap-2 border-b border-outline/20 pb-1"
                            >
                              <span className="text-[12px] font-bold text-muted-ink tabular-nums w-4">
                                {idx + 1}.
                              </span>
                              <input
                                type="text"
                                value={gratefulLines[idx]}
                                onChange={(e) =>
                                  updateGratefulLine(idx, e.target.value)
                                }
                                placeholder="Something small that made today better..."
                                className="w-full bg-transparent border-0 p-0 text-[13px] text-ink placeholder:text-muted-ink/55 focus:outline-none"
                              />
                            </div>
                          ))}
                        </div>
                      </div>

                      {/* 4. TWO OPTIONAL SIDE-BY-SIDE PROMPTS (Today's Win & Letting Go) */}
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <div className="rounded-[12px] bg-rail-butter/60 zine-border p-3.5 flex flex-col gap-2">
                          <div className="flex items-center gap-2">
                            <span
                              style={{ backgroundColor: "#FEF3D6" }}
                              className="w-7 h-7 rounded-[8px] zine-border flex items-center justify-center shrink-0"
                            >
                              <Star className="w-3.5 h-3.5 text-[#D99B16]" />
                            </span>
                            <span className="text-[13px] font-bold text-ink">
                              Today&apos;s Win
                            </span>
                          </div>
                          <textarea
                            rows={2}
                            value={diarySections.win}
                            onChange={(e) =>
                              onChangeDiarySections({
                                ...diarySections,
                                win: e.target.value,
                              })
                            }
                            placeholder="One thing I'm proud of or happy I did today..."
                            className="w-full bg-transparent border-0 p-0 text-[13px] leading-[20px] text-ink placeholder:text-muted-ink/55 focus:outline-none resize-none"
                          />
                        </div>

                        <div className="rounded-[12px] bg-rail-mint/60 zine-border p-3.5 flex flex-col gap-2">
                          <div className="flex items-center gap-2">
                            <span
                              style={{ backgroundColor: "#DFF5E8" }}
                              className="w-7 h-7 rounded-[8px] zine-border flex items-center justify-center shrink-0"
                            >
                              <Leaf className="w-3.5 h-3.5 text-[#2D8A5B]" />
                            </span>
                            <span className="text-[13px] font-bold text-ink">
                              Letting Go
                            </span>
                          </div>
                          <textarea
                            rows={2}
                            value={diarySections.letting_go}
                            onChange={(e) =>
                              onChangeDiarySections({
                                ...diarySections,
                                letting_go: e.target.value,
                              })
                            }
                            placeholder="Anything I want to get off my chest before sleep..."
                            className="w-full bg-transparent border-0 p-0 text-[13px] leading-[20px] text-ink placeholder:text-muted-ink/55 focus:outline-none resize-none"
                          />
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </article>
      </div>

      {/* Subtle 3px Layered Stacked Page Edge */}
      <div
        className="h-[4px] mx-4 rounded-b-[10px] border-x border-b border-outline/45 bg-card-surface/85"
        aria-hidden="true"
      />
    </div>
  );
}
