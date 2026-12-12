"use client";

import React, { useEffect, useId, useMemo, useRef, useState } from "react";
import { useEditor, EditorContent } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import Highlight from "@tiptap/extension-highlight";
import Placeholder from "@tiptap/extension-placeholder";
import { SolarDuotone, SolarLinear } from "@/components/icons/SolarIcons";
import {
  DiaryPromptAnswer,
  DiarySectionsData,
} from "@/components/journal/PhysicalDiaryBook";
import { PhotoMemoryItem } from "@/components/journal/DailyMediaRow";
import {
  BottomSaveBar,
  JournalSaveState,
} from "@/components/journal/BottomSaveBar";
import {
  formatDurationSec,
  pickSupportedAudioMimeType,
} from "@/lib/audio-recorder";

const DEEP_PROMPTS: Array<{ id: string; text: string }> = [
  { id: "biggest_moment", text: "What was today's biggest moment?" },
  { id: "occupied_mind", text: "What occupied your mind the most today?" },
  { id: "like_expected", text: "Was today anything like you expected?" },
  { id: "special_different", text: "What made today special or different?" },
  {
    id: "bother_unexpressed",
    text: "Did anything bother you that you haven't expressed?",
  },
  { id: "replay_moment", text: "What moment would you replay from today?" },
  { id: "gone_differently", text: "What did you wish had gone differently?" },
  {
    id: "thought_to_bed",
    text: "What's one thought you're taking to bed tonight?",
  },
];

const FONT_OPTIONS: Array<{
  id: "handwriting" | "book" | "clean";
  label: string;
  editorClass: string;
}> = [
  {
    id: "handwriting",
    label: "Handwriting",
    editorClass: "font-handwriting text-[18px] tracking-[0.01em]",
  },
  {
    id: "book",
    label: "Book",
    editorClass: "font-headline text-[16.5px]",
  },
  {
    id: "clean",
    label: "Clean",
    editorClass: "font-sans text-[15.5px]",
  },
];

interface SpeechRecognitionAlternativeLike {
  transcript: string;
}
interface SpeechRecognitionResultLike {
  isFinal: boolean;
  length: number;
  [index: number]: SpeechRecognitionAlternativeLike;
}
interface SpeechRecognitionEventLike {
  resultIndex: number;
  results: {
    length: number;
    [index: number]: SpeechRecognitionResultLike;
  };
}
interface SpeechRecognitionErrorEventLike {
  error: string;
}
interface SpeechRecognitionLike {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: ((event: SpeechRecognitionErrorEventLike) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}
type SpeechRecognitionCtor = new () => SpeechRecognitionLike;

function stripHtmlToText(html: string): string {
  return html
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

function normalizeInitialHtml(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return "";
  if (/<[a-z][\s\S]*>/i.test(trimmed)) return raw;
  return trimmed
    .split(/\r?\n/)
    .map((line) => (line.trim() ? `<p>${escapeHtml(line)}</p>` : "<p></p>"))
    .join("");
}

function AutoGrowPromptTextarea({
  value,
  autoFocus,
  onChange,
}: {
  value: string;
  autoFocus?: boolean;
  onChange: (val: string) => void;
}) {
  const ref = useRef<HTMLTextAreaElement | null>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.max(48, el.scrollHeight)}px`;
  }, [value]);

  useEffect(() => {
    if (autoFocus && ref.current) {
      ref.current.focus();
    }
  }, [autoFocus]);

  return (
    <textarea
      ref={ref}
      value={value}
      onChange={(e) => onChange(e.target.value)}
      placeholder="Write your answer..."
      rows={2}
      className="w-full resize-none bg-transparent font-handwriting text-[17px] leading-[28px] text-ink placeholder:text-muted-ink/60 focus:outline-none"
    />
  );
}

interface DeepJournalViewProps {
  selectedDate: string;
  displayDate: string;
  rawContent: string;
  diarySections: DiarySectionsData;
  saveState: JournalSaveState;
  lastSavedAt: string | null;
  audioUrl: string | null;
  audioDurationSec: number | null;
  isUploadingAudio: boolean;
  recordPromptActive: boolean;
  photos: PhotoMemoryItem[];
  isUploadingPhoto: boolean;
  onChangeRawContent: (val: string) => void;
  onChangeDiarySections: (next: DiarySectionsData) => void;
  onSaveNow: () => void;
  onVoiceCaptured: (
    blob: Blob,
    durationSec: number,
    mimeType: string
  ) => Promise<void>;
  onVoiceError: (msg: string) => void;
  onDeleteAudio: () => Promise<void>;
  onUploadPhotos: (files: FileList | File[]) => Promise<void>;
  onDeletePhoto: (key: string) => Promise<void>;
  onUpdatePhotoCaption: (key: string, caption: string) => Promise<void>;
}

export function DeepJournalView({
  selectedDate,
  displayDate,
  rawContent,
  diarySections,
  saveState,
  lastSavedAt,
  audioUrl,
  audioDurationSec,
  isUploadingAudio,
  recordPromptActive,
  photos,
  isUploadingPhoto,
  onChangeRawContent,
  onChangeDiarySections,
  onSaveNow,
  onVoiceCaptured,
  onVoiceError,
  onDeleteAudio,
  onUploadPhotos,
  onDeletePhoto,
  onUpdatePhotoCaption,
}: DeepJournalViewProps) {
  const uid = useId().replace(/:/g, "");
  const [promptPickerOpen, setPromptPickerOpen] = useState(false);
  const [newlyAddedPromptId, setNewlyAddedPromptId] = useState<string | null>(
    null
  );

  // Native Web Speech API dictation state
  const [speechSupported, setSpeechSupported] = useState(false);
  const [isListening, setIsListening] = useState(false);
  const [interimText, setInterimText] = useState("");
  const [speechError, setSpeechError] = useState<string | null>(null);
  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const isListeningRef = useRef(false);

  // Voice Journal Recorder state
  const [recState, setRecState] = useState<"idle" | "recording">("idle");
  const [elapsedSec, setElapsedSec] = useState(0);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const startTimeRef = useRef<number>(0);

  // Voice Playback Timeline state
  const audioElRef = useRef<HTMLAudioElement | null>(null);
  const [isPlayingAudio, setIsPlayingAudio] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [totalDuration, setTotalDuration] = useState(audioDurationSec || 0);
  const [playbackRate, setPlaybackRate] = useState<1 | 1.5>(1);
  const [confirmDeleteAudio, setConfirmDeleteAudio] = useState(false);

  // Day Photos input & lightbox state
  const photosInputRef = useRef<HTMLInputElement | null>(null);
  const [galleryIndex, setGalleryIndex] = useState<number | null>(null);
  const [captionDraft, setCaptionDraft] = useState("");

  // Tiptap sync refs
  const isSyncingRef = useRef(false);
  const lastDateRef = useRef(selectedDate);
  const lastEmittedRef = useRef(normalizeInitialHtml(rawContent));

  const editor = useEditor({
    immediatelyRender: false,
    shouldRerenderOnTransaction: true,
    extensions: [
      StarterKit.configure({
        heading: false,
        codeBlock: false,
        code: false,
      }),
      Highlight.configure({ multicolor: false }),
      Placeholder.configure({
        placeholder:
          "Write freely about your day — whatever's on your mind or just speak about it...",
      }),
    ],
    content: normalizeInitialHtml(rawContent),
    onUpdate: ({ editor: ed }) => {
      if (isSyncingRef.current) return;
      const html = ed.getHTML();
      const plain = stripHtmlToText(html);
      const nextVal = plain.length === 0 ? "" : html;
      lastEmittedRef.current = nextVal;
      onChangeRawContent(nextVal);
    },
  });

  // Sync Tiptap on date change or external hydration (e.g. Voice Auto-Fill)
  useEffect(() => {
    if (!editor) return;
    const normalized = normalizeInitialHtml(rawContent);
    if (lastDateRef.current !== selectedDate) {
      lastDateRef.current = selectedDate;
      lastEmittedRef.current = normalized;
      isSyncingRef.current = true;
      editor.commands.setContent(normalized, { emitUpdate: false });
      isSyncingRef.current = false;
      return;
    }
    if (
      rawContent !== lastEmittedRef.current &&
      normalized !== lastEmittedRef.current
    ) {
      lastEmittedRef.current = normalized;
      isSyncingRef.current = true;
      editor.commands.setContent(normalized, { emitUpdate: false });
      isSyncingRef.current = false;
    }
  }, [editor, selectedDate, rawContent]);

  // Detect Web Speech API support on mount
  useEffect(() => {
    if (typeof window === "undefined") return;
    const w = window as unknown as {
      SpeechRecognition?: SpeechRecognitionCtor;
      webkitSpeechRecognition?: SpeechRecognitionCtor;
    };
    setSpeechSupported(Boolean(w.SpeechRecognition || w.webkitSpeechRecognition));
  }, []);

  // Reset audio playback state on date/url change
  useEffect(() => {
    setIsPlayingAudio(false);
    setCurrentTime(0);
    setTotalDuration(audioDurationSec || 0);
  }, [selectedDate, audioUrl, audioDurationSec]);

  const stopTracks = () => {
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
  };

  useEffect(() => {
    return () => {
      stopTracks();
      if (isListeningRef.current) {
        isListeningRef.current = false;
        try {
          recognitionRef.current?.stop();
        } catch {
          // ignore
        }
        recognitionRef.current = null;
      }
    };
  }, [selectedDate]);

  // Voice Journal Recording (MediaRecorder -> /api/ai/voice-day)
  const startVoiceRecording = async () => {
    if (isUploadingAudio || recState === "recording") return;
    if (
      typeof navigator === "undefined" ||
      !navigator.mediaDevices?.getUserMedia ||
      typeof MediaRecorder === "undefined"
    ) {
      onVoiceError("Voice recording is not supported in this browser.");
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;
      const mimeType = pickSupportedAudioMimeType();
      const recorder = mimeType
        ? new MediaRecorder(stream, { mimeType, audioBitsPerSecond: 32000 })
        : new MediaRecorder(stream, { audioBitsPerSecond: 32000 });
      mediaRecorderRef.current = recorder;
      chunksRef.current = [];
      startTimeRef.current = Date.now();
      setElapsedSec(0);

      recorder.ondataavailable = (ev) => {
        if (ev.data && ev.data.size > 0) chunksRef.current.push(ev.data);
      };

      recorder.onstop = async () => {
        const finalType = recorder.mimeType || mimeType || "audio/webm";
        const blob = new Blob(chunksRef.current, { type: finalType });
        const dur = Math.max(
          1,
          Math.round((Date.now() - startTimeRef.current) / 1000)
        );
        stopTracks();
        setRecState("idle");
        if (blob.size < 1000) {
          onVoiceError("No sound heard — please try speaking again");
          return;
        }
        await onVoiceCaptured(blob, dur, finalType);
      };

      recorder.start(250);
      setRecState("recording");

      timerRef.current = setInterval(() => {
        const sec = Math.floor((Date.now() - startTimeRef.current) / 1000);
        setElapsedSec(sec);
        if (sec >= 60 && mediaRecorderRef.current?.state === "recording") {
          mediaRecorderRef.current.stop();
        }
      }, 250);
    } catch {
      stopTracks();
      setRecState("idle");
      onVoiceError(
        "Microphone permission is blocked. Please allow mic access in your browser."
      );
    }
  };

  const stopVoiceRecording = () => {
    if (
      mediaRecorderRef.current &&
      mediaRecorderRef.current.state === "recording"
    ) {
      mediaRecorderRef.current.stop();
    } else {
      stopTracks();
      setRecState("idle");
    }
  };

  const togglePlayAudio = async () => {
    const el = audioElRef.current;
    if (!el) return;
    if (isPlayingAudio) {
      el.pause();
      setIsPlayingAudio(false);
    } else {
      el.playbackRate = playbackRate;
      try {
        await el.play();
        setIsPlayingAudio(true);
      } catch {
        setIsPlayingAudio(false);
      }
    }
  };

  const toggleSpeed = () => {
    const next: 1 | 1.5 = playbackRate === 1 ? 1.5 : 1;
    setPlaybackRate(next);
    if (audioElRef.current) {
      audioElRef.current.playbackRate = next;
    }
  };

  // Native Web Speech API Dictation
  const stopDictation = () => {
    isListeningRef.current = false;
    setIsListening(false);
    setInterimText("");
    try {
      recognitionRef.current?.stop();
    } catch {
      // ignore
    }
    recognitionRef.current = null;
    onSaveNow();
  };

  const toggleDictation = () => {
    if (!speechSupported) return;
    if (isListening) {
      stopDictation();
      return;
    }

    setSpeechError(null);
    const w = window as unknown as {
      SpeechRecognition?: SpeechRecognitionCtor;
      webkitSpeechRecognition?: SpeechRecognitionCtor;
    };
    const Ctor = w.SpeechRecognition || w.webkitSpeechRecognition;
    if (!Ctor) return;

    try {
      const rec = new Ctor();
      rec.continuous = true;
      rec.interimResults = true;
      rec.lang =
        (typeof navigator !== "undefined" && navigator.language) || "en-US";

      rec.onresult = (event: SpeechRecognitionEventLike) => {
        let interim = "";
        let finalChunk = "";
        for (let i = event.resultIndex; i < event.results.length; i++) {
          const res = event.results[i];
          const text = res[0]?.transcript ?? "";
          if (res.isFinal) finalChunk += text;
          else interim += text;
        }
        setInterimText(interim.trim());
        const cleanFinal = finalChunk.trim();
        if (cleanFinal && editor) {
          editor.chain().focus().insertContent(`${cleanFinal} `).run();
        }
      };

      rec.onerror = (event: SpeechRecognitionErrorEventLike) => {
        if (
          event.error === "not-allowed" ||
          event.error === "service-not-allowed"
        ) {
          setSpeechError("Allow microphone access to dictate");
        }
        isListeningRef.current = false;
        setIsListening(false);
        setInterimText("");
      };

      rec.onend = () => {
        if (isListeningRef.current) {
          try {
            rec.start();
          } catch {
            isListeningRef.current = false;
            setIsListening(false);
            setInterimText("");
          }
        } else {
          setIsListening(false);
          setInterimText("");
        }
      };

      recognitionRef.current = rec;
      isListeningRef.current = true;
      setIsListening(true);
      rec.start();
    } catch {
      setSpeechError("Allow microphone access to dictate");
      isListeningRef.current = false;
      setIsListening(false);
    }
  };

  const wordCount = useMemo(() => {
    const plain = stripHtmlToText(rawContent);
    return plain ? plain.split(/\s+/).filter(Boolean).length : 0;
  }, [rawContent]);

  const activeFontId = diarySections.font_style ?? "handwriting";
  const activeFont =
    FONT_OPTIONS.find((f) => f.id === activeFontId) ?? FONT_OPTIONS[0];

  const handleSelectFont = (fontId: "handwriting" | "book" | "clean") => {
    if (typeof window !== "undefined") {
      window.localStorage.setItem("selflog_diary_font", fontId);
    }
    onChangeDiarySections({
      ...diarySections,
      font_style: fontId,
    });
  };

  const promptAnswers: DiaryPromptAnswer[] = diarySections.prompt_answers ?? [];
  const addedPromptIds = useMemo(
    () => new Set(promptAnswers.map((p) => p.id)),
    [promptAnswers]
  );

  const handleAddPrompt = (promptObj: { id: string; text: string }) => {
    if (addedPromptIds.has(promptObj.id)) return;
    setNewlyAddedPromptId(promptObj.id);
    onChangeDiarySections({
      ...diarySections,
      prompt_answers: [
        ...promptAnswers,
        { id: promptObj.id, prompt: promptObj.text, answer: "" },
      ],
    });
  };

  const handleChangePromptAnswer = (id: string, answer: string) => {
    onChangeDiarySections({
      ...diarySections,
      prompt_answers: promptAnswers.map((p) =>
        p.id === id ? { ...p, answer } : p
      ),
    });
  };

  const handleRemovePrompt = (id: string) => {
    onChangeDiarySections({
      ...diarySections,
      prompt_answers: promptAnswers.filter((p) => p.id !== id),
    });
  };

  // Day Photos Lightbox sync
  const activeGalleryPhoto =
    galleryIndex !== null && photos[galleryIndex] ? photos[galleryIndex] : null;
  useEffect(() => {
    if (activeGalleryPhoto) {
      setCaptionDraft(activeGalleryPhoto.caption || "");
    }
  }, [activeGalleryPhoto]);

  const toolbarButtons = [
    {
      label: "Bold",
      Icon: SolarLinear.Bold,
      active: editor?.isActive("bold") ?? false,
      action: () => editor?.chain().focus().toggleBold().run(),
    },
    {
      label: "Italic",
      Icon: SolarLinear.Italic,
      active: editor?.isActive("italic") ?? false,
      action: () => editor?.chain().focus().toggleItalic().run(),
    },
    {
      label: "Underline",
      Icon: SolarLinear.Underline,
      active: editor?.isActive("underline") ?? false,
      action: () => editor?.chain().focus().toggleUnderline().run(),
    },
    {
      label: "Highlight",
      Icon: SolarLinear.Highlighter,
      active: editor?.isActive("highlight") ?? false,
      action: () => editor?.chain().focus().toggleHighlight().run(),
    },
    {
      label: "Bullet List",
      Icon: SolarLinear.List,
      active: editor?.isActive("bulletList") ?? false,
      action: () => editor?.chain().focus().toggleBulletList().run(),
    },
    {
      label: "Numbered List",
      Icon: SolarLinear.ListOrdered,
      active: editor?.isActive("orderedList") ?? false,
      action: () => editor?.chain().focus().toggleOrderedList().run(),
    },
    {
      label: "Quote",
      Icon: SolarLinear.Quote,
      active: editor?.isActive("blockquote") ?? false,
      action: () => editor?.chain().focus().toggleBlockquote().run(),
    },
  ];

  const hour = new Date().getHours();
  const isEvening = hour >= 18 || hour < 5;

  const displayDuration = totalDuration > 0 ? totalDuration : audioDurationSec || 0;
  const audioProgressPct =
    displayDuration > 0 ? Math.min(100, (currentTime / displayDuration) * 100) : 0;

  return (
    <div className="w-full flex flex-col gap-5 animate-[modeIn_180ms_ease-out]">
      {/* 1. CLASSIC "TALK ABOUT YOUR DAY" VOICE AUTO-FILL CARD */}
      <section
        aria-label="Talk about your day"
        className={`w-full rounded-[16px] bg-rail-blush zine-border zine-shadow p-4 sm:p-5 flex flex-col gap-3.5 transition-shadow ${
          recordPromptActive ? "ring-3 ring-[#F4CE65]" : ""
        }`}
      >
        <div className="flex items-center gap-4">
          <button
            type="button"
            disabled={isUploadingAudio}
            onClick={
              recState === "recording"
                ? stopVoiceRecording
                : startVoiceRecording
            }
            aria-label={
              recState === "recording"
                ? "Stop recording"
                : "Talk about your day"
            }
            className={`relative shrink-0 w-14 h-14 rounded-full zine-border zine-shadow-sm flex items-center justify-center transition-all active:scale-95 disabled:opacity-60 ${
              recState === "recording"
                ? "bg-[#D94A4A] text-white ring-[4px] ring-[#D94A4A]/35"
                : "bg-[#2D533E] text-white ring-[4px] ring-[#F4CE65] hover:scale-[1.03]"
            }`}
          >
            {isUploadingAudio ? (
              <SolarLinear.Spinner className="w-6 h-6 animate-spin" />
            ) : recState === "recording" ? (
              <SolarLinear.Stop className="w-5 h-5 fill-current" />
            ) : (
              <SolarDuotone.Mic className="w-6 h-6" />
            )}
          </button>

          <div className="flex flex-col gap-1 min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-marigold text-on-marigold border border-[#232721] px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider">
                <span
                  className={`w-1.5 h-1.5 rounded-full ${
                    recState === "recording"
                      ? "bg-[#D94A4A] animate-ping"
                      : "bg-[#2D533E] animate-pulse"
                  }`}
                />
                {recState === "recording"
                  ? `Recording · ${formatDurationSec(elapsedSec)} / 1:00`
                  : "Voice Auto-Fill · 60s"}
              </span>
            </div>

            <h2 className="font-headline text-[17px] sm:text-[18px] font-bold text-ink leading-tight">
              {isUploadingAudio
                ? "Listening & filling your journal..."
                : recState === "recording"
                ? "Listening — tap the red button when done"
                : "Talk About Your Day"}
            </h2>

            <p className="text-[12px] sm:text-[12.5px] leading-snug text-muted-ink flex items-start gap-1">
              <SolarDuotone.Sparkles className="w-3.5 h-3.5 text-[#D99B16] shrink-0 mt-0.5" />
              <span>
                Speak naturally — automatically fills your mood, energy, sleep,
                day rating &amp; diary.
              </span>
            </p>
          </div>
        </div>

        {/* Audio Playback Timeline */}
        {audioUrl && (
          <div className="rounded-full border-[1.5px] border-[#232721] dark:border-[#3B4239] bg-[#F4EFE6] dark:bg-[#252823] px-3.5 py-2 flex items-center gap-2.5">
            <audio
              ref={audioElRef}
              src={audioUrl}
              preload="metadata"
              onLoadedMetadata={(e) => {
                const d = e.currentTarget.duration;
                if (Number.isFinite(d) && d > 0) setTotalDuration(Math.round(d));
              }}
              onTimeUpdate={(e) => setCurrentTime(e.currentTarget.currentTime)}
              onEnded={() => {
                setIsPlayingAudio(false);
                setCurrentTime(0);
              }}
            />

            <button
              type="button"
              onClick={togglePlayAudio}
              aria-label={isPlayingAudio ? "Pause voice note" : "Play voice note"}
              className="w-8 h-8 rounded-full bg-[#2D533E] dark:bg-[#3D7356] text-[#FFFDF9] flex items-center justify-center shrink-0 hover:scale-[1.04] transition-transform"
            >
              {isPlayingAudio ? (
                <SolarLinear.Pause className="w-3.5 h-3.5 fill-current" />
              ) : (
                <SolarLinear.Play className="w-3.5 h-3.5 fill-current ml-0.5" />
              )}
            </button>

            <div className="flex-1 min-w-0">
              <div className="relative w-full h-2 rounded-full bg-[#D8D1C5] dark:bg-[#3F453D]">
                <div
                  style={{ width: `${audioProgressPct}%` }}
                  className="h-full rounded-full bg-[#2D533E] dark:bg-[#7BA870]"
                />
                <span
                  aria-hidden="true"
                  style={{ left: `calc(${audioProgressPct}% - 7px)` }}
                  className="pointer-events-none absolute top-1/2 -translate-y-1/2 w-[14px] h-[14px] rounded-full bg-[#FFFDF9] border-2 border-[#232721] dark:bg-[#E2BE5C] dark:border-[#121411]"
                />
                <input
                  type="range"
                  min={0}
                  max={Math.max(1, displayDuration)}
                  step={0.1}
                  value={currentTime}
                  onChange={(e) => {
                    const next = Number(e.target.value);
                    setCurrentTime(next);
                    if (audioElRef.current && Number.isFinite(next)) {
                      audioElRef.current.currentTime = next;
                    }
                  }}
                  aria-label="Seek voice note"
                  className="absolute -inset-y-1.5 inset-x-0 w-full h-5 opacity-0 cursor-pointer"
                />
              </div>
            </div>

            <span className="text-[11.5px] font-bold tabular-nums text-ink shrink-0">
              {formatDurationSec(currentTime)} /{" "}
              {formatDurationSec(displayDuration)}
            </span>

            <button
              type="button"
              onClick={toggleSpeed}
              aria-label="Playback speed"
              className="rounded-full bg-card-surface border border-[#232721]/25 dark:border-[#4A5247] px-2 py-0.5 text-[10.5px] font-bold tabular-nums text-ink shrink-0"
            >
              {playbackRate}x
            </button>

            <button
              type="button"
              onClick={() => setConfirmDeleteAudio(true)}
              aria-label="Delete voice note"
              className="w-7 h-7 rounded-full flex items-center justify-center text-muted-ink hover:text-[#D94A4A] shrink-0 transition-colors"
            >
              <SolarLinear.Trash className="w-3.5 h-3.5" />
            </button>
          </div>
        )}
      </section>

      {/* 2. CLASSIC SPIRAL DIARY (Original Binder Frame, Twin-Wire Rings, Bookmark, Margin Rule) */}
      <div className="relative w-full">
        <div className="diary-cover-linen rounded-[18px] p-2 sm:p-2.5 zine-border zine-shadow relative">
          {/* Swallowtail Coral-Red Ribbon Bookmark at Top-Right */}
          <div
            aria-hidden="true"
            className="absolute -top-1.5 right-6 z-30 pointer-events-none"
          >
            <svg width="20" height="30" viewBox="0 0 20 30" fill="none">
              <path
                d="M1 1H19V28L10 21.5L1 28V1Z"
                fill="#C85A44"
                stroke="#232721"
                strokeWidth="1.5"
                strokeLinejoin="round"
              />
              <path
                d="M4.5 2V23.5M15.5 2V23.5"
                stroke="rgba(255,255,255,0.22)"
                strokeWidth="1"
                strokeDasharray="2 2"
              />
            </svg>
          </div>

          <div className="diary-page-sheet rounded-[12px] border-[1.5px] border-[#232721] dark:border-[#3A352E] relative overflow-visible">
            {/* Cotton Paper Grain Overlay */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 z-10 rounded-[11px] overflow-hidden"
            >
              <svg className="w-full h-full opacity-[0.22] dark:opacity-[0.08] mix-blend-multiply dark:mix-blend-soft-light">
                <filter id={`diary-grain-${uid}`}>
                  <feTurbulence
                    type="fractalNoise"
                    baseFrequency="0.85"
                    numOctaves="3"
                    stitchTiles="stitch"
                  />
                </filter>
                <rect
                  width="100%"
                  height="100%"
                  filter={`url(#diary-grain-${uid})`}
                />
              </svg>
            </div>

            {/* Vertical Rose Margin Rule */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute top-0 bottom-0 left-[26px] md:left-[44px] w-[1px] bg-[rgba(214,102,102,0.28)] dark:bg-[rgba(214,102,102,0.18)] z-10"
            />

            {/* 3D Metallic Twin-Wire Spiral Binding — Desktop LEFT Spine */}
            <div
              aria-hidden="true"
              className="hidden md:flex flex-col justify-between py-6 absolute -left-[18px] top-0 bottom-0 w-9 z-20 pointer-events-none"
            >
              {Array.from({ length: 11 }).map((_, idx) => (
                <svg
                  key={idx}
                  width="36"
                  height="24"
                  viewBox="0 0 36 24"
                  fill="none"
                  className="overflow-visible"
                >
                  <defs>
                    <linearGradient
                      id={`wire-v-${uid}-${idx}`}
                      x1="0"
                      y1="0"
                      x2="0"
                      y2="24"
                      gradientUnits="userSpaceOnUse"
                    >
                      <stop offset="0%" stopColor="#6D7278" />
                      <stop offset="30%" stopColor="#F4F5F6" />
                      <stop offset="62%" stopColor="#A6ACB4" />
                      <stop offset="100%" stopColor="#464A4F" />
                    </linearGradient>
                  </defs>
                  <ellipse
                    cx="26"
                    cy="13.5"
                    rx="4.8"
                    ry="4.2"
                    fill="rgba(35, 39, 33, 0.18)"
                  />
                  <circle
                    cx="26"
                    cy="12"
                    r="4.2"
                    fill="#2A2621"
                    stroke="#181613"
                    strokeWidth="1"
                  />
                  <path
                    d="M2 8.5C2 5.8 18 5.2 26 9.5"
                    stroke={`url(#wire-v-${uid}-${idx})`}
                    strokeWidth="2.8"
                    strokeLinecap="round"
                  />
                  <path
                    d="M2 15.5C2 12.8 18 12.2 26 14.5"
                    stroke={`url(#wire-v-${uid}-${idx})`}
                    strokeWidth="2.8"
                    strokeLinecap="round"
                  />
                  <path
                    d="M5 7.4C10 6 17 6.2 23 8.4"
                    stroke="rgba(255,255,255,0.75)"
                    strokeWidth="0.9"
                    strokeLinecap="round"
                  />
                </svg>
              ))}
            </div>

            {/* 3D Metallic Twin-Wire Spiral Binding — Mobile TOP Edge (9 loops) */}
            <div
              aria-hidden="true"
              className="flex md:hidden justify-between px-5 absolute -top-[14px] left-0 right-0 h-7 z-20 pointer-events-none"
            >
              {Array.from({ length: 9 }).map((_, idx) => (
                <svg
                  key={idx}
                  width="20"
                  height="28"
                  viewBox="0 0 20 28"
                  fill="none"
                  className="overflow-visible"
                >
                  <defs>
                    <linearGradient
                      id={`wire-h-${uid}-${idx}`}
                      x1="0"
                      y1="0"
                      x2="20"
                      y2="0"
                      gradientUnits="userSpaceOnUse"
                    >
                      <stop offset="0%" stopColor="#6D7278" />
                      <stop offset="35%" stopColor="#F4F5F6" />
                      <stop offset="68%" stopColor="#A6ACB4" />
                      <stop offset="100%" stopColor="#464A4F" />
                    </linearGradient>
                  </defs>
                  <circle
                    cx="10"
                    cy="21"
                    r="3.4"
                    fill="#2A2621"
                    stroke="#181613"
                    strokeWidth="0.9"
                  />
                  <path
                    d="M7 2C5 7 5 16 8.5 21"
                    stroke={`url(#wire-h-${uid}-${idx})`}
                    strokeWidth="2.4"
                    strokeLinecap="round"
                  />
                  <path
                    d="M13 2C11 7 11 16 11.5 21"
                    stroke={`url(#wire-h-${uid}-${idx})`}
                    strokeWidth="2.4"
                    strokeLinecap="round"
                  />
                </svg>
              ))}
            </div>

            {/* Inner Page Content */}
            <div className="relative z-10 pl-[34px] md:pl-[56px] pr-4 md:pr-7 pt-6 md:pt-5 pb-6 flex flex-col gap-3.5">
              {/* DIARY TOP HEADER ROW */}
              <header className="flex items-center justify-between gap-2 pb-3 border-b border-[rgba(96,130,168,0.22)] dark:border-[rgba(235,226,208,0.14)]">
                <div className="flex items-center gap-2.5 min-w-0 flex-1">
                  {isEvening ? (
                    <SolarDuotone.Moon className="w-6 h-6 text-[#8B6B16] shrink-0" />
                  ) : (
                    <SolarDuotone.Sun className="w-6 h-6 text-[#D99B16] shrink-0" />
                  )}
                  <div className="flex flex-col min-w-0">
                    <span className="text-[11px] font-bold uppercase tracking-wider text-muted-ink tabular-nums truncate">
                      {displayDate}
                    </span>
                    <div className="flex items-center gap-1.5 text-[11px] font-semibold text-muted-ink whitespace-nowrap">
                      <SolarLinear.Pen className="w-3.5 h-3.5 text-[#2D533E] dark:text-[#A8C98E] shrink-0" />
                      <span className="tabular-nums">
                        {wordCount} {wordCount === 1 ? "word" : "words"}
                      </span>
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => setPromptPickerOpen((v) => !v)}
                    className={`inline-flex items-center gap-1.5 rounded-full border-[1.5px] px-3 py-1 text-[11.5px] font-bold whitespace-nowrap transition-colors ${
                      promptPickerOpen
                        ? "bg-marigold text-on-marigold border-[#232721]"
                        : "bg-card-surface text-ink border-[#232721]/30 dark:border-[#4A5247] hover:bg-rail-butter"
                    }`}
                  >
                    <SolarLinear.List className="w-3.5 h-3.5 shrink-0" />
                    <span>Prompts</span>
                  </button>

                  {/* Fixed-Width Dictate Button (w-[92px] — zero layout shift on mobile!) */}
                  <button
                    type="button"
                    onClick={toggleDictation}
                    disabled={!speechSupported}
                    title={
                      speechSupported
                        ? isListening
                          ? "Stop dictation"
                          : "Dictate with your voice"
                        : "Voice typing works in Chrome, Safari & Edge"
                    }
                    className={`w-[92px] inline-flex items-center justify-center gap-1.5 rounded-full border-[1.5px] py-1 text-[11.5px] font-bold shrink-0 whitespace-nowrap transition-colors ${
                      !speechSupported
                        ? "opacity-45 cursor-not-allowed border-[#232721]/20 text-muted-ink"
                        : isListening
                        ? "bg-[#C94A3E] text-white border-[#232721]"
                        : "bg-card-surface text-ink border-[#232721] dark:border-[#4A5247] hover:bg-marigold hover:text-on-marigold"
                    }`}
                  >
                    {isListening ? (
                      <>
                        <span className="w-2 h-2 rounded-full bg-white animate-ping shrink-0" />
                        <span>Stop</span>
                      </>
                    ) : (
                      <>
                        <SolarDuotone.Mic className="w-3.5 h-3.5 shrink-0" />
                        <span>Dictate</span>
                      </>
                    )}
                  </button>
                </div>
              </header>

              {/* RECESSED FORMATTING + FONT SWITCHER BAR */}
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-1.5 rounded-[8px] bg-paper-bg/65 dark:bg-[#25221D]/70 border-b border-[rgba(96,130,168,0.22)] dark:border-[rgba(235,226,208,0.14)] px-2 py-1.5">
                <div className="flex items-center gap-0.5 overflow-x-auto no-scrollbar">
                  {toolbarButtons.map((btn) => (
                    <button
                      key={btn.label}
                      type="button"
                      title={btn.label}
                      aria-label={btn.label}
                      aria-pressed={btn.active}
                      onMouseDown={(e) => e.preventDefault()}
                      onClick={btn.action}
                      className={`w-6 h-6 rounded-[6px] flex items-center justify-center shrink-0 transition-colors ${
                        btn.active
                          ? "bg-[#F4CE65] text-[#232721] border border-[#232721]"
                          : "text-ink hover:bg-rail-butter/70"
                      }`}
                    >
                      <btn.Icon className="w-3.5 h-3.5" />
                    </button>
                  ))}

                  <span
                    aria-hidden="true"
                    className="w-[1px] h-3.5 bg-paper-grid mx-0.5 shrink-0"
                  />

                  <button
                    type="button"
                    title="Undo"
                    aria-label="Undo"
                    disabled={!editor?.can().undo()}
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => editor?.chain().focus().undo().run()}
                    className="w-6 h-6 rounded-[6px] flex items-center justify-center text-ink hover:bg-rail-butter/70 disabled:opacity-35 shrink-0"
                  >
                    <SolarLinear.Undo className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    title="Redo"
                    aria-label="Redo"
                    disabled={!editor?.can().redo()}
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => editor?.chain().focus().redo().run()}
                    className="w-6 h-6 rounded-[6px] flex items-center justify-center text-ink hover:bg-rail-butter/70 disabled:opacity-35 shrink-0"
                  >
                    <SolarLinear.Redo className="w-3.5 h-3.5" />
                  </button>
                </div>

                <div className="inline-flex items-center rounded-full bg-card-surface/80 border border-[#232721]/20 dark:border-[#3A4036] p-0.5 gap-0.5 shrink-0 self-start md:self-auto">
                  {FONT_OPTIONS.map((f) => {
                    const active = activeFontId === f.id;
                    return (
                      <button
                        key={f.id}
                        type="button"
                        onClick={() => handleSelectFont(f.id)}
                        className={`rounded-full px-2 py-0.5 text-[10px] font-bold transition-colors whitespace-nowrap ${
                          active
                            ? "bg-marigold text-on-marigold border border-[#232721]"
                            : "text-muted-ink hover:text-ink"
                        }`}
                      >
                        {f.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* LIVE INTERIM DICTATION RIBBON */}
              <div
                className={`grid transition-[grid-template-rows,opacity] duration-200 ease-out ${
                  isListening || speechError
                    ? "grid-rows-[1fr] opacity-100"
                    : "grid-rows-[0fr] opacity-0 pointer-events-none"
                }`}
              >
                <div className="overflow-hidden min-h-0">
                  <div className="rounded-[10px] bg-card-surface/85 border border-[#232721]/15 dark:border-white/10 px-3 py-1.5 text-[12px] flex items-center justify-between gap-2">
                    {speechError ? (
                      <span className="font-semibold text-[#C94A3E]">
                        {speechError}
                      </span>
                    ) : (
                      <span className="italic text-muted-ink truncate">
                        Listening...{" "}
                        {interimText ||
                          "speak naturally, words appear as you talk"}
                      </span>
                    )}
                  </div>
                </div>
              </div>

              {/* OPTIONAL 8-PROMPT PICKER */}
              <div
                className={`grid transition-[grid-template-rows,opacity] duration-200 ease-out ${
                  promptPickerOpen
                    ? "grid-rows-[1fr] opacity-100"
                    : "grid-rows-[0fr] opacity-0 pointer-events-none"
                }`}
              >
                <div className="overflow-hidden min-h-0">
                  <div className="rounded-[12px] bg-card-surface/90 dark:bg-[#171916] border-[1.5px] border-[#232721]/20 dark:border-[#333931] p-2.5 grid grid-cols-1 sm:grid-cols-2 gap-1.5 mb-1">
                    {DEEP_PROMPTS.map((p) => {
                      const alreadyAdded = addedPromptIds.has(p.id);
                      return (
                        <button
                          key={p.id}
                          type="button"
                          disabled={alreadyAdded}
                          onClick={() => handleAddPrompt(p)}
                          className={`rounded-[9px] px-3 py-1.5 text-left text-[12px] flex items-center justify-between gap-2 transition-colors ${
                            alreadyAdded
                              ? "bg-paper-bg/50 text-muted-ink/60 cursor-default"
                              : "bg-paper-bg/85 text-ink font-medium hover:bg-marigold/35"
                          }`}
                        >
                          <span className="leading-snug">{p.text}</span>
                          {alreadyAdded && (
                            <SolarLinear.Check className="w-3.5 h-3.5 text-forest dark:text-sage shrink-0" />
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>

              {/* PLAIN RULED-LINE TIPTAP WRITING CANVAS */}
              <div className={`diary-tiptap ${activeFont.editorClass} text-ink`}>
                <EditorContent editor={editor} />
              </div>

              {/* OPTIONAL PROMPT CARDS */}
              {promptAnswers.length > 0 && (
                <div className="flex flex-col gap-3 pt-2 border-t border-dashed border-[#232721]/15 dark:border-white/10">
                  {promptAnswers.map((item) => (
                    <div
                      key={item.id}
                      className="relative rounded-[12px] bg-card-surface/90 dark:bg-[#171916] border-[1.5px] border-[#232721]/20 dark:border-[#333931] p-3.5 flex flex-col gap-1 animate-[modeIn_180ms_ease-out]"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <span className="text-[12.5px] font-bold text-forest dark:text-sage leading-snug">
                          {item.prompt}
                        </span>
                        <button
                          type="button"
                          onClick={() => handleRemovePrompt(item.id)}
                          aria-label="Remove prompt"
                          className="w-6 h-6 rounded-full flex items-center justify-center text-muted-ink hover:text-ink shrink-0"
                        >
                          <SolarLinear.Close className="w-3.5 h-3.5" />
                        </button>
                      </div>
                      <AutoGrowPromptTextarea
                        value={item.answer}
                        autoFocus={newlyAddedPromptId === item.id}
                        onChange={(val) =>
                          handleChangePromptAnswer(item.id, val)
                        }
                      />
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* 3. SYMMETRICAL 4-SLOT HORIZONTAL SQUARE DAY PHOTOS CARD */}
      <section className="w-full rounded-[16px] border-[1.5px] border-[#232721] dark:border-[#333931] p-3.5 sm:p-4 bg-[#FFFDF9] dark:bg-[#1C1F1B] zine-shadow">
        <input
          ref={photosInputRef}
          type="file"
          accept="image/*"
          multiple
          className="hidden"
          onChange={(e) => {
            if (e.target.files && e.target.files.length > 0) {
              onUploadPhotos(e.target.files);
            }
            e.target.value = "";
          }}
        />

        <div className="flex items-center justify-between mb-3">
          <div className="flex items-center gap-2">
            <SolarDuotone.Gallery className="w-5 h-5 text-[#EA7C30] shrink-0" />
            <h2 className="font-headline text-[16px] font-semibold text-ink">
              Day Photos
            </h2>
            <span className="rounded-full bg-paper-bg zine-border px-2 py-0.5 text-[11px] font-bold text-muted-ink tabular-nums">
              {photos.length} / 4
            </span>
          </div>

          {photos.length < 4 && (
            <button
              type="button"
              disabled={isUploadingPhoto}
              onClick={() => photosInputRef.current?.click()}
              className="inline-flex items-center gap-1 rounded-full bg-marigold text-on-marigold zine-border px-3 py-1 text-xs font-bold hover:opacity-90 disabled:opacity-60"
            >
              {isUploadingPhoto ? (
                <SolarLinear.Spinner className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <SolarLinear.Plus className="w-3.5 h-3.5" />
              )}
              <span>Add Photo</span>
            </button>
          )}
        </div>

        <div className="grid grid-cols-4 gap-2 sm:gap-3">
          {[0, 1, 2, 3].map((slotIdx) => {
            const photo = photos[slotIdx];
            if (photo) {
              return (
                <div
                  key={photo.key}
                  className="relative aspect-square w-full rounded-[11px] overflow-hidden border-[1.5px] border-[#232721] dark:border-[#333931] bg-paper-bg group"
                >
                  <button
                    type="button"
                    onClick={() => setGalleryIndex(slotIdx)}
                    aria-label={`View day photo ${slotIdx + 1}`}
                    className="w-full h-full block"
                  >
                    <img
                      src={photo.url}
                      alt={photo.caption || `Day photo ${slotIdx + 1}`}
                      loading="lazy"
                      decoding="async"
                      className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-200"
                    />
                  </button>
                  <button
                    type="button"
                    onClick={() => onDeletePhoto(photo.key)}
                    aria-label={`Delete photo ${slotIdx + 1}`}
                    className="absolute top-1 right-1 w-6 h-6 rounded-full bg-black/65 text-white flex items-center justify-center hover:bg-[#C94A3E] transition-colors"
                  >
                    <SolarLinear.Close className="w-3.5 h-3.5" />
                  </button>
                </div>
              );
            }

            const isNextEmpty = slotIdx === photos.length;
            if (isNextEmpty) {
              return (
                <button
                  key={`empty-${slotIdx}`}
                  type="button"
                  disabled={isUploadingPhoto}
                  onClick={() => photosInputRef.current?.click()}
                  aria-label="Add day photo"
                  className="aspect-square w-full rounded-[11px] border-[1.5px] border-dashed border-[#232721]/35 dark:border-[#4A5247] bg-paper-bg/70 flex items-center justify-center text-muted-ink hover:text-ink hover:bg-rail-butter/35 transition-colors cursor-pointer"
                >
                  {isUploadingPhoto ? (
                    <SolarLinear.Spinner className="w-5 h-5 animate-spin text-[#EA7C30]" />
                  ) : (
                    <SolarLinear.Plus className="w-5 h-5" />
                  )}
                </button>
              );
            }

            return (
              <div
                key={`ghost-${slotIdx}`}
                aria-hidden="true"
                className="aspect-square w-full rounded-[11px] border-[1.5px] border-[#232721]/10 dark:border-[#333931]/60 bg-paper-bg/30"
              />
            );
          })}
        </div>
      </section>

      {/* 4. MOBILE BOTTOM SAVE BAR */}
      <BottomSaveBar
        saveState={saveState}
        lastSavedAt={lastSavedAt}
        onSaveNow={onSaveNow}
      />

      {/* Delete Voice Confirmation Modal */}
      {confirmDeleteAudio && (
        <div
          onClick={() => setConfirmDeleteAudio(false)}
          className="fixed inset-0 z-50 bg-black/45 backdrop-blur-[2px] flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-sm rounded-[16px] bg-card-surface zine-border zine-shadow p-5 flex flex-col gap-3.5"
          >
            <h3 className="font-headline text-[18px] font-bold text-ink">
              Delete this voice note?
            </h3>
            <p className="text-[13px] text-muted-ink">
              Your voice recording will be removed, while your written diary
              stays safe.
            </p>
            <div className="flex items-center justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setConfirmDeleteAudio(false)}
                className="rounded-full zine-border bg-paper-bg px-4 py-1.5 text-[12px] font-bold text-ink"
              >
                Keep
              </button>
              <button
                type="button"
                onClick={async () => {
                  setConfirmDeleteAudio(false);
                  await onDeleteAudio();
                }}
                className="rounded-full zine-border bg-[#C94A3E] text-white px-4 py-1.5 text-[12px] font-bold"
              >
                Delete
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Photo Gallery Lightbox */}
      {activeGalleryPhoto && galleryIndex !== null && (
        <div
          onClick={() => setGalleryIndex(null)}
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-label="Day photos gallery"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-2xl rounded-[14px] zine-border zine-shadow bg-card-surface p-4 flex flex-col gap-3 text-ink"
          >
            <div className="flex items-center justify-between">
              <span className="text-[12px] font-bold text-muted-ink tabular-nums">
                Photo {galleryIndex + 1} of {photos.length} · {displayDate}
              </span>
              <button
                type="button"
                onClick={() => setGalleryIndex(null)}
                aria-label="Close gallery"
                className="w-8 h-8 rounded-full zine-border bg-paper-bg flex items-center justify-center"
              >
                <SolarLinear.Close className="w-4 h-4" />
              </button>
            </div>

            <div className="relative rounded-[10px] zine-border overflow-hidden bg-paper-bg h-[48vh] sm:h-[58vh] flex items-center justify-center">
              <img
                src={activeGalleryPhoto.url}
                alt={activeGalleryPhoto.caption || "Day photo"}
                className="max-h-full max-w-full object-contain"
              />
              {photos.length > 1 && (
                <>
                  <button
                    type="button"
                    onClick={() =>
                      setGalleryIndex(
                        (galleryIndex - 1 + photos.length) % photos.length
                      )
                    }
                    aria-label="Previous photo"
                    className="absolute left-3 top-1/2 -translate-y-1/2 w-9 h-9 rounded-full zine-border bg-card-surface flex items-center justify-center"
                  >
                    <SolarLinear.ChevronLeft className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setGalleryIndex((galleryIndex + 1) % photos.length)
                    }
                    aria-label="Next photo"
                    className="absolute right-3 top-1/2 -translate-y-1/2 w-9 h-9 rounded-full zine-border bg-card-surface flex items-center justify-center"
                  >
                    <SolarLinear.ChevronRight className="w-4 h-4" />
                  </button>
                </>
              )}
            </div>

            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <input
                type="text"
                value={captionDraft}
                onChange={(e) => setCaptionDraft(e.target.value)}
                onBlur={() =>
                  onUpdatePhotoCaption(activeGalleryPhoto.key, captionDraft)
                }
                placeholder="Add a caption..."
                className="flex-1 rounded-[10px] zine-border bg-paper-bg px-3 py-1.5 text-[13px] text-ink focus:outline-none"
              />
              <button
                type="button"
                onClick={async () => {
                  const k = activeGalleryPhoto.key;
                  setGalleryIndex(null);
                  await onDeletePhoto(k);
                }}
                className="rounded-full zine-border bg-rail-blush text-ink px-4 py-1.5 text-[12px] font-bold shrink-0"
              >
                Delete Photo
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
