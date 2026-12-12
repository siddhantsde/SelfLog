"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { useEditor, EditorContent } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import Placeholder from "@tiptap/extension-placeholder";
import { SolarDuotone, SolarLinear } from "@/components/icons/SolarIcons";
import {
  DiaryPromptAnswer,
  DiarySectionsData,
} from "@/components/journal/PhysicalDiaryBook";
import {
  DailyMediaRow,
  PhotoMemoryItem,
} from "@/components/journal/DailyMediaRow";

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
  saveState: "idle" | "saving" | "saved";
  photos: PhotoMemoryItem[];
  isUploadingPhoto: boolean;
  onChangeRawContent: (val: string) => void;
  onChangeDiarySections: (next: DiarySectionsData) => void;
  onFlushSave: () => void;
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
  photos,
  isUploadingPhoto,
  onChangeRawContent,
  onChangeDiarySections,
  onFlushSave,
  onUploadPhotos,
  onDeletePhoto,
  onUpdatePhotoCaption,
}: DeepJournalViewProps) {
  const [promptPickerOpen, setPromptPickerOpen] = useState(false);
  const [newlyAddedPromptId, setNewlyAddedPromptId] = useState<string | null>(
    null
  );

  // Native Web Speech API state
  const [speechSupported, setSpeechSupported] = useState(false);
  const [isListening, setIsListening] = useState(false);
  const [interimText, setInterimText] = useState("");
  const [speechError, setSpeechError] = useState<string | null>(null);
  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const isListeningRef = useRef(false);

  const isSyncingRef = useRef(false);
  const lastDateRef = useRef(selectedDate);

  const editor = useEditor({
    immediatelyRender: false,
    extensions: [
      StarterKit.configure({
        heading: false,
        codeBlock: false,
        code: false,
      }),
      Placeholder.configure({
        placeholder: "Write freely about your day...",
      }),
    ],
    content: normalizeInitialHtml(rawContent),
    editorProps: {
      attributes: {
        class:
          "diary-ruled-surface font-handwriting text-[18px] tracking-[0.01em] text-ink focus:outline-none min-h-[260px] px-1 py-1",
      },
    },
    onUpdate: ({ editor: ed }) => {
      if (isSyncingRef.current) return;
      onChangeRawContent(ed.getHTML());
    },
  });

  // Sync editor when switching dates
  useEffect(() => {
    if (!editor) return;
    if (lastDateRef.current !== selectedDate) {
      lastDateRef.current = selectedDate;
      isSyncingRef.current = true;
      editor.commands.setContent(normalizeInitialHtml(rawContent), {
        emitUpdate: false,
      });
      isSyncingRef.current = false;
    }
  }, [editor, selectedDate, rawContent]);

  // Also hydrate editor if external load fills empty editor on same date
  useEffect(() => {
    if (!editor) return;
    const currentText = stripHtmlToText(editor.getHTML());
    const incomingText = stripHtmlToText(rawContent);
    if (!currentText && incomingText) {
      isSyncingRef.current = true;
      editor.commands.setContent(normalizeInitialHtml(rawContent), {
        emitUpdate: false,
      });
      isSyncingRef.current = false;
    }
  }, [editor, rawContent]);

  // Detect Web Speech API support on mount
  useEffect(() => {
    if (typeof window === "undefined") return;
    const w = window as unknown as {
      SpeechRecognition?: SpeechRecognitionCtor;
      webkitSpeechRecognition?: SpeechRecognitionCtor;
    };
    setSpeechSupported(Boolean(w.SpeechRecognition || w.webkitSpeechRecognition));
  }, []);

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
    onFlushSave();
  };

  // Stop dictation on date switch or unmount
  useEffect(() => {
    return () => {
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
          if (res.isFinal) {
            finalChunk += text;
          } else {
            interim += text;
          }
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
          // Restart seamlessly if user hasn't clicked Stop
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

  const promptAnswers: DiaryPromptAnswer[] = diarySections.prompt_answers ?? [];
  const addedPromptIds = useMemo(
    () => new Set(promptAnswers.map((p) => p.id)),
    [promptAnswers]
  );

  const handleAddPrompt = (promptObj: { id: string; text: string }) => {
    if (addedPromptIds.has(promptObj.id)) return;
    const nextList: DiaryPromptAnswer[] = [
      ...promptAnswers,
      { id: promptObj.id, prompt: promptObj.text, answer: "" },
    ];
    setNewlyAddedPromptId(promptObj.id);
    onChangeDiarySections({
      ...diarySections,
      prompt_answers: nextList,
    });
  };

  const handleChangePromptAnswer = (id: string, answer: string) => {
    const nextList = promptAnswers.map((p) =>
      p.id === id ? { ...p, answer } : p
    );
    onChangeDiarySections({
      ...diarySections,
      prompt_answers: nextList,
    });
  };

  const handleRemovePrompt = (id: string) => {
    const nextList = promptAnswers.filter((p) => p.id !== id);
    onChangeDiarySections({
      ...diarySections,
      prompt_answers: nextList,
    });
  };

  return (
    <div className="max-w-3xl mx-auto w-full flex flex-col gap-5 animate-[modeIn_180ms_ease-out]">
      {/* 1. PLAIN, DISTRACTION-FREE DIARY CARD */}
      <section className="rounded-[18px] bg-[#FAF5E8] dark:bg-[#1F1C18] border-[1.5px] border-[#232721] dark:border-[#333931] shadow-[2px_3px_0px_#232721] dark:shadow-[2px_3px_0px_#080907] p-4 sm:p-6 flex flex-col gap-3.5">
        {/* Minimal Formatting + Voice-to-Text Toolbar */}
        <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[#232721]/12 dark:border-white/10">
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => editor?.chain().focus().toggleBold().run()}
              aria-label="Bold"
              className={`w-8 h-8 rounded-[8px] flex items-center justify-center text-[13px] font-bold transition-colors ${
                editor?.isActive("bold")
                  ? "bg-marigold text-on-marigold border border-[#232721]"
                  : "text-muted-ink hover:text-ink hover:bg-black/5 dark:hover:bg-white/10"
              }`}
            >
              B
            </button>
            <button
              type="button"
              onClick={() => editor?.chain().focus().toggleItalic().run()}
              aria-label="Italic"
              className={`w-8 h-8 rounded-[8px] flex items-center justify-center text-[13px] italic font-serif transition-colors ${
                editor?.isActive("italic")
                  ? "bg-marigold text-on-marigold border border-[#232721]"
                  : "text-muted-ink hover:text-ink hover:bg-black/5 dark:hover:bg-white/10"
              }`}
            >
              I
            </button>
            <button
              type="button"
              onClick={() => editor?.chain().focus().toggleBulletList().run()}
              aria-label="Bullet list"
              className={`w-8 h-8 rounded-[8px] flex items-center justify-center transition-colors ${
                editor?.isActive("bulletList")
                  ? "bg-marigold text-on-marigold border border-[#232721]"
                  : "text-muted-ink hover:text-ink hover:bg-black/5 dark:hover:bg-white/10"
              }`}
            >
              <SolarLinear.List className="w-4 h-4" />
            </button>
          </div>

          <div className="flex items-center gap-2.5">
            <span className="text-[11px] font-semibold text-muted-ink tabular-nums">
              {wordCount} {wordCount === 1 ? "word" : "words"}
            </span>
            <span className="text-[11px] font-bold text-muted-ink">
              {saveState === "saving"
                ? "Saving..."
                : saveState === "saved"
                ? "Saved ✓"
                : ""}
            </span>

            {/* Instant Free Voice-to-Text Toggle */}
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
              className={`inline-flex items-center gap-1.5 rounded-full border-[1.5px] px-3 py-1 text-[12px] font-bold transition-colors ${
                !speechSupported
                  ? "opacity-45 cursor-not-allowed border-[#232721]/20 text-muted-ink"
                  : isListening
                  ? "bg-[#C94A3E] text-white border-[#232721] shadow-sm"
                  : "bg-card-surface text-ink border-[#232721] dark:border-[#4A5247] hover:bg-marigold hover:text-on-marigold"
              }`}
            >
              {isListening && (
                <span className="w-2 h-2 rounded-full bg-white animate-ping" />
              )}
              <SolarDuotone.Mic className="w-3.5 h-3.5" />
              <span>{isListening ? "Listening..." : "Dictate"}</span>
            </button>
          </div>
        </div>

        {/* Live Interim Speech Preview or Friendly Mic Error */}
        {(isListening || speechError) && (
          <div className="rounded-[10px] bg-card-surface/85 border border-[#232721]/15 dark:border-white/10 px-3 py-2 text-[12px] flex items-center justify-between gap-2">
            {speechError ? (
              <span className="font-semibold text-[#C94A3E]">
                {speechError}
              </span>
            ) : (
              <span className="italic text-muted-ink truncate">
                {interimText || "Speak naturally — words appear as you talk..."}
              </span>
            )}
            {isListening && (
              <button
                type="button"
                onClick={stopDictation}
                className="text-[11px] font-bold text-[#C94A3E] shrink-0 hover:underline"
              >
                Stop
              </button>
            )}
          </div>
        )}

        {/* Spacious Plain Tiptap Diary Canvas */}
        <EditorContent editor={editor} />

        {/* 2. OPTIONAL PROMPT CARDS ADDED TO THIS PAGE */}
        {promptAnswers.length > 0 && (
          <div className="flex flex-col gap-3 pt-2 border-t border-dashed border-[#232721]/15 dark:border-white/10">
            {promptAnswers.map((item) => (
              <div
                key={item.id}
                className="relative rounded-[14px] bg-card-surface/90 dark:bg-[#171916] border-[1.5px] border-[#232721]/20 dark:border-[#333931] p-3.5 sm:p-4 flex flex-col gap-1.5 animate-[modeIn_180ms_ease-out]"
              >
                <div className="flex items-start justify-between gap-2">
                  <span className="text-[12.5px] font-bold text-forest dark:text-sage leading-snug">
                    {item.prompt}
                  </span>
                  <button
                    type="button"
                    onClick={() => handleRemovePrompt(item.id)}
                    aria-label="Remove prompt"
                    className="w-6 h-6 rounded-full flex items-center justify-center text-muted-ink hover:text-ink hover:bg-black/5 dark:hover:bg-white/10 shrink-0 transition-colors"
                  >
                    <SolarLinear.Close className="w-3.5 h-3.5" />
                  </button>
                </div>

                <AutoGrowPromptTextarea
                  value={item.answer}
                  autoFocus={newlyAddedPromptId === item.id}
                  onChange={(val) => handleChangePromptAnswer(item.id, val)}
                />
              </div>
            ))}
          </div>
        )}

        {/* "+ Add a prompt" Trigger + Smooth CSS Grid Picker */}
        <div className="pt-2 flex flex-col gap-2.5">
          <div className="flex items-center justify-between">
            <button
              type="button"
              onClick={() => setPromptPickerOpen((v) => !v)}
              className="inline-flex items-center gap-1.5 rounded-full border-[1.5px] border-[#232721]/30 dark:border-[#4A5247] bg-card-surface/80 px-3.5 py-1.5 text-xs font-medium text-ink hover:bg-marigold/30 transition-colors"
            >
              <SolarLinear.Plus
                className={`w-3.5 h-3.5 transition-transform duration-200 ${
                  promptPickerOpen ? "rotate-45" : "rotate-0"
                }`}
              />
              <span>Add a prompt</span>
            </button>
          </div>

          <div
            className={`grid transition-[grid-template-rows,opacity] duration-200 ease-out ${
              promptPickerOpen
                ? "grid-rows-[1fr] opacity-100"
                : "grid-rows-[0fr] opacity-0 pointer-events-none"
            }`}
          >
            <div className="overflow-hidden min-h-0">
              <div className="rounded-[14px] bg-card-surface/90 dark:bg-[#171916] border-[1.5px] border-[#232721]/20 dark:border-[#333931] p-3 grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                {DEEP_PROMPTS.map((p) => {
                  const alreadyAdded = addedPromptIds.has(p.id);
                  return (
                    <button
                      key={p.id}
                      type="button"
                      disabled={alreadyAdded}
                      onClick={() => handleAddPrompt(p)}
                      className={`rounded-[10px] px-3 py-2 text-left text-[12px] flex items-center justify-between gap-2 transition-colors ${
                        alreadyAdded
                          ? "bg-paper-bg/50 text-muted-ink/65 cursor-default"
                          : "bg-paper-bg/80 text-ink font-medium hover:bg-marigold/35"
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
        </div>
      </section>

      {/* 3. UP TO 4 DAY PHOTOS */}
      <div className="w-full max-w-[340px]">
        <DailyMediaRow
          showSelfie={false}
          showPhotos={true}
          displayDate={displayDate}
          selfieUrl={null}
          photos={photos}
          isUploadingSelfie={false}
          isUploadingPhoto={isUploadingPhoto}
          onUploadSelfie={async () => {}}
          onDeleteSelfie={async () => {}}
          onUploadPhotos={onUploadPhotos}
          onDeletePhoto={onDeletePhoto}
          onUpdatePhotoCaption={onUpdatePhotoCaption}
        />
      </div>
    </div>
  );
}
