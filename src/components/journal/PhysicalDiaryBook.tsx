"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { useEditor, EditorContent } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import Highlight from "@tiptap/extension-highlight";
import Placeholder from "@tiptap/extension-placeholder";
import { SolarDuotone, SolarLinear } from "@/components/icons/SolarIcons";
import { SILKY_EASE } from "@/components/shell/PageTransition";

export interface DiaryPromptAnswer {
  id: string;
  prompt: string;
  answer: string;
}

export interface DiaryLocationWeather {
  city: string;
  region?: string;
  country: string;
  lat: number;
  lon: number;
  temp_c: number | null;
  temp_max_c: number | null;
  temp_min_c: number | null;
  weather_code: number;
  condition: string;
  icon_key: string;
}

export interface DiarySectionsData {
  grateful: string[];
  win: string;
  memories_today: string;
  font_style?: "handwriting" | "book" | "clean";
  prompt_answers?: DiaryPromptAnswer[];
  location_weather?: DiaryLocationWeather | null;
}

interface PhysicalDiaryBookProps {
  selectedDate: string;
  displayDate: string;
  chapterTitle: string;
  rawContent: string;
  cleanedContent: string | null;
  contentViewMode: "raw" | "cleaned";
  diarySections: DiarySectionsData;
  saveState: "idle" | "saving" | "saved";
  isCleaningUp: boolean;
  inspirationPrompt: string | null;
  onDismissPrompt: () => void;
  onChangeChapterTitle: (val: string) => void;
  onChangeRawContent: (val: string) => void;
  onChangeCleanedContent: (val: string) => void;
  onChangeContentViewMode: (mode: "raw" | "cleaned") => void;
  onChangeDiarySections: (next: DiarySectionsData) => void;
  onCleanUp: () => Promise<void>;
}

const FONT_OPTIONS: Array<{
  id: "handwriting" | "book" | "clean";
  label: string;
  editorClass: string;
  lineClass: string;
}> = [
  {
    id: "handwriting",
    label: "Handwriting",
    editorClass: "font-handwriting text-[18px] tracking-[0.01em]",
    lineClass: "font-handwriting text-[18px]",
  },
  {
    id: "book",
    label: "Book",
    editorClass: "font-headline text-[16.5px]",
    lineClass: "font-headline text-[16.5px]",
  },
  {
    id: "clean",
    label: "Clean",
    editorClass: "font-sans text-[15.5px]",
    lineClass: "font-sans text-[15.5px]",
  },
];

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

export function PhysicalDiaryBook({
  selectedDate,
  displayDate,
  chapterTitle,
  rawContent,
  cleanedContent,
  contentViewMode,
  diarySections,
  saveState,
  isCleaningUp,
  inspirationPrompt,
  onDismissPrompt,
  onChangeChapterTitle,
  onChangeRawContent,
  onChangeCleanedContent,
  onChangeContentViewMode,
  onChangeDiarySections,
  onCleanUp,
}: PhysicalDiaryBookProps) {
  const [isCollapsed, setIsCollapsed] = useState(true);

  useEffect(() => {
    if (typeof window !== "undefined" && window.innerWidth >= 768) {
      setIsCollapsed(false);
    }
  }, []);

  const isTidiedMode =
    contentViewMode === "cleaned" && cleanedContent !== null;
  const activeContent = isTidiedMode ? cleanedContent : rawContent;

  // Keep refs so onUpdate & sync effect always know current mode without stale closures
  const isTidiedModeRef = useRef(isTidiedMode);
  isTidiedModeRef.current = isTidiedMode;
  const onChangeRawRef = useRef(onChangeRawContent);
  onChangeRawRef.current = onChangeRawContent;
  const onChangeCleanedRef = useRef(onChangeCleanedContent);
  onChangeCleanedRef.current = onChangeCleanedContent;

  const lastSyncedDateRef = useRef<string>(selectedDate);
  const lastSyncedModeRef = useRef<"raw" | "cleaned">(contentViewMode);
  const lastEmittedHtmlRef = useRef<string>(normalizeInitialHtml(activeContent));

  const editor = useEditor({
    immediatelyRender: false,
    shouldRerenderOnTransaction: true,
    extensions: [
      StarterKit,
      Highlight.configure({ multicolor: false }),
      Placeholder.configure({
        placeholder:
          "Write freely about your day — whatever's on your mind or just speak about it and it will auto fill...",
      }),
    ],
    content: normalizeInitialHtml(activeContent),
    onUpdate: ({ editor: ed }) => {
      const html = ed.getHTML();
      const plain = stripHtmlToText(html);
      const nextVal = plain.length === 0 ? "" : html;
      lastEmittedHtmlRef.current = nextVal;
      if (isTidiedModeRef.current) {
        onChangeCleanedRef.current(nextVal);
      } else {
        onChangeRawRef.current(nextVal);
      }
    },
  });

  // Sync Tiptap content ONLY on date change, mode switch, or external update (hydration / voice / clean up)
  useEffect(() => {
    if (!editor) return;
    const normalized = normalizeInitialHtml(activeContent);
    const dateChanged = selectedDate !== lastSyncedDateRef.current;
    const modeChanged = contentViewMode !== lastSyncedModeRef.current;

    if (dateChanged || modeChanged) {
      lastSyncedDateRef.current = selectedDate;
      lastSyncedModeRef.current = contentViewMode;
      lastEmittedHtmlRef.current = normalized;
      editor.commands.setContent(normalized, { emitUpdate: false });
      return;
    }

    if (
      activeContent !== lastEmittedHtmlRef.current &&
      normalized !== lastEmittedHtmlRef.current
    ) {
      lastEmittedHtmlRef.current = normalized;
      editor.commands.setContent(normalized, { emitUpdate: false });
    }
  }, [selectedDate, contentViewMode, activeContent, editor]);

  const wordCount = useMemo(() => {
    const baseText = stripHtmlToText(activeContent);
    const extraText = [
      chapterTitle,
      ...(diarySections.grateful ?? []),
      diarySections.win ?? "",
      diarySections.memories_today ?? "",
    ]
      .join(" ")
      .trim();
    const combined = `${baseText} ${extraText}`.trim();
    if (!combined) return 0;
    return combined.split(/\s+/).filter(Boolean).length;
  }, [activeContent, chapterTitle, diarySections]);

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

  const hour = new Date().getHours();
  const isEvening = hour >= 18 || hour < 5;

  const gratefulLines = [
    diarySections.grateful?.[0] ?? "",
    diarySections.grateful?.[1] ?? "",
    diarySections.grateful?.[2] ?? "",
  ];

  const updateGratefulLine = (idx: number, val: string) => {
    const next = [...gratefulLines];
    next[idx] = val;
    onChangeDiarySections({
      ...diarySections,
      grateful: next,
    });
  };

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

  return (
    <div className="relative w-full">
      {/* Hardcover Linen Rim + Stacked Pages Frame */}
      <div className="diary-cover-linen rounded-[18px] p-2 sm:p-2.5 zine-border zine-shadow relative">
        {/* Woven Terracotta Bookmark Ribbon Tail at Top-Right */}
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

        {/* Inner Cream Stationery Page Sheet */}
        <div className="diary-page-sheet rounded-[12px] border-[1.5px] border-[#232721] dark:border-[#3A352E] relative overflow-visible">
          {/* Non-blocking Cotton Paper Grain Texture Overlay */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 z-10 rounded-[11px] overflow-hidden"
          >
            <svg className="w-full h-full opacity-[0.22] dark:opacity-[0.08] mix-blend-multiply dark:mix-blend-soft-light">
              <filter id="diary-cotton-grain">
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
                filter="url(#diary-cotton-grain)"
              />
            </svg>
          </div>

          {/* Classic Faint Rose/Pink Vertical Notebook Margin Rule */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute top-0 bottom-0 left-[26px] md:left-[44px] w-[1px] bg-[rgba(214,102,102,0.28)] dark:bg-[rgba(214,102,102,0.18)] z-10"
          />

          {/* 3D Metallic Twin-Wire Spiral Binding — Desktop Left Spine (smooth collapse animation) */}
          <AnimatePresence initial={false}>
            {!isCollapsed && (
              <motion.div
                key="desktop-spiral"
                aria-hidden="true"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.22, ease: SILKY_EASE }}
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
                        id={`wire-v-${idx}`}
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
                      stroke={`url(#wire-v-${idx})`}
                      strokeWidth="2.8"
                      strokeLinecap="round"
                    />
                    <path
                      d="M2 15.5C2 12.8 18 12.2 26 14.5"
                      stroke={`url(#wire-v-${idx})`}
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
              </motion.div>
            )}
          </AnimatePresence>

          {/* 3D Metallic Twin-Wire Spiral Binding — Mobile Top Edge (9 loops) */}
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
                    id={`wire-h-${idx}`}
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
                  stroke={`url(#wire-h-${idx})`}
                  strokeWidth="2.4"
                  strokeLinecap="round"
                />
                <path
                  d="M13 2C11 7 11 16 11.5 21"
                  stroke={`url(#wire-h-${idx})`}
                  strokeWidth="2.4"
                  strokeLinecap="round"
                />
              </svg>
            ))}
          </div>

          {/* Inner Page Content */}
          <div className="relative z-10 pl-[34px] md:pl-[56px] pr-4 md:pr-7 pt-6 md:pt-5 pb-6 flex flex-col gap-4">
            {/* Collapsible Diary Header (Static Sun/Moon icon, button always on same line as date) */}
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
                  <div className="flex items-center gap-1.5 text-[11px] font-semibold text-muted-ink whitespace-nowrap min-w-0">
                    <span className="inline-flex items-center gap-1 text-ink font-bold shrink-0">
                      <SolarLinear.Pen className="w-3.5 h-3.5 text-[#2D533E] dark:text-[#A8C98E]" />
                      {saveState === "saving"
                        ? "Writing..."
                        : saveState === "saved"
                        ? "Saved ✓"
                        : "My Diary"}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="tabular-nums shrink-0">{wordCount} words</span>
                    {isCollapsed && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="truncate opacity-75">
                          {chapterTitle.trim() || "Tap to open today's page"}
                        </span>
                      </>
                    )}
                  </div>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setIsCollapsed((c) => !c)}
                aria-expanded={!isCollapsed}
                className="inline-flex items-center gap-1 rounded-full bg-card-surface zine-border px-3 py-1 text-[11px] font-bold text-ink hover:bg-rail-butter transition-colors whitespace-nowrap shrink-0"
              >
                <span>{isCollapsed ? "Open Diary" : "Collapse"}</span>
                <SolarLinear.ChevronUp
                  className={`w-3.5 h-3.5 transition-transform duration-300 ${
                    isCollapsed ? "rotate-180" : "rotate-0"
                  }`}
                />
              </button>
            </header>

            {/* 1. Synchronized Collapsed Prompt Wrapper */}
            <div
              className={`grid transition-[grid-template-rows,opacity] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${
                isCollapsed
                  ? "grid-rows-[1fr] opacity-100"
                  : "grid-rows-[0fr] opacity-0 pointer-events-none"
              }`}
            >
              <div className="overflow-hidden min-h-0">
                <button
                  type="button"
                  onClick={() => setIsCollapsed(false)}
                  className="w-full text-left rounded-[12px] bg-card-surface/75 hover:bg-rail-butter/45 zine-dashed px-3.5 py-2.5 flex items-center justify-between gap-3 transition-colors group"
                >
                  <div className="flex flex-col gap-0.5 min-w-0">
                    <span className="font-headline text-[15px] font-bold text-ink">
                      Want to write about your day?
                    </span>
                    <span className="text-[11.5px] text-muted-ink leading-snug">
                      Open your diary to write freely, add gratitude, today&apos;s win &amp; memories.
                    </span>
                  </div>

                  <svg
                    width="34"
                    height="28"
                    viewBox="0 0 34 28"
                    fill="none"
                    aria-hidden="true"
                    className="shrink-0 text-[#2D533E] dark:text-[#A8C98E] group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-transform"
                  >
                    <path
                      d="M4 22C12 22 22 17 25 5"
                      stroke="currentColor"
                      strokeWidth="2"
                      strokeLinecap="round"
                      strokeDasharray="3 2.5"
                    />
                    <path
                      d="M19.5 8.5L25.3 4.2L29 10.3"
                      stroke="currentColor"
                      strokeWidth="2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  </svg>
                </button>
              </div>
            </div>

            {/* 2. Synchronized Open Diary Body Wrapper */}
            <div
              className={`grid transition-[grid-template-rows,opacity] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${
                isCollapsed
                  ? "grid-rows-[0fr] opacity-0 pointer-events-none"
                  : "grid-rows-[1fr] opacity-100"
              }`}
            >
              <div className="overflow-hidden min-h-0 flex flex-col gap-4">
                  {/* Page Title */}
                  <div className="flex flex-col gap-1.5">
                    <input
                      type="text"
                      value={chapterTitle}
                      onChange={(e) => onChangeChapterTitle(e.target.value)}
                      placeholder="Give today a title..."
                      className="w-full bg-transparent border-0 p-0 font-headline text-[24px] md:text-[28px] leading-[32px] font-bold tracking-[-0.015em] text-ink placeholder:text-muted-ink/45 focus:outline-none"
                    />
                    <svg
                      width="170"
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
                      <span className="font-handwriting text-[17px] leading-[22px] font-semibold text-ink">
                        Today&apos;s Question: &ldquo;{inspirationPrompt}&rdquo;
                      </span>
                      <button
                        type="button"
                        onClick={onDismissPrompt}
                        aria-label="Dismiss question"
                        className="text-muted-ink hover:text-ink shrink-0"
                      >
                        <SolarLinear.Close className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  )}

                  {cleanedContent !== null && (
                    <div className="flex items-center">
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
                          AI Tidied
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

                  {/* Sleek Single-Row Tiptap Formatting Toolbar + Compact Font Switcher */}
                  <div className="flex flex-wrap sm:flex-nowrap items-center justify-between gap-1.5 rounded-[8px] bg-paper-bg/65 dark:bg-[#25221D]/70 border-b border-[rgba(96,130,168,0.22)] dark:border-[rgba(235,226,208,0.14)] px-2 py-1">
                    <div className="flex items-center gap-0.5 flex-wrap sm:flex-nowrap">
                      {toolbarButtons.map((btn) => (
                        <button
                          key={btn.label}
                          type="button"
                          title={btn.label}
                          aria-label={btn.label}
                          aria-pressed={btn.active}
                          onMouseDown={(e) => e.preventDefault()}
                          onClick={btn.action}
                          className={`w-6 h-6 rounded-[6px] flex items-center justify-center transition-colors ${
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
                        className="w-[1px] h-3.5 bg-paper-grid mx-0.5"
                      />

                      <button
                        type="button"
                        title="Undo"
                        aria-label="Undo"
                        disabled={!editor?.can().undo()}
                        onMouseDown={(e) => e.preventDefault()}
                        onClick={() => editor?.chain().focus().undo().run()}
                        className="w-6 h-6 rounded-[6px] flex items-center justify-center text-ink hover:bg-rail-butter/70 disabled:opacity-35"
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
                        className="w-6 h-6 rounded-[6px] flex items-center justify-center text-ink hover:bg-rail-butter/70 disabled:opacity-35"
                      >
                        <SolarLinear.Redo className="w-3.5 h-3.5" />
                      </button>
                    </div>

                    <div className="inline-flex items-center rounded-full bg-card-surface/80 border border-[#232721]/20 dark:border-[#3A4036] p-0.5 gap-0.5 shrink-0">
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

                  {/* Section 1: Dear Diary (Editable in BOTH My Draft & AI Tidied Modes) */}
                  <div className="flex flex-col">
                    <div
                      className={`diary-tiptap ${activeFont.editorClass} text-ink`}
                    >
                      <EditorContent editor={editor} />
                    </div>
                  </div>

                  {/* Clean Up Button */}
                  {stripHtmlToText(rawContent).length > 0 && (
                    <div className="flex justify-end">
                      <button
                        type="button"
                        onClick={onCleanUp}
                        disabled={isCleaningUp}
                        className="inline-flex items-center gap-1.5 rounded-full zine-border zine-shadow-sm bg-marigold text-on-marigold px-3 py-1 text-[11px] font-bold hover:opacity-90 disabled:opacity-60"
                      >
                        {isCleaningUp ? (
                          <SolarLinear.Spinner className="w-3.5 h-3.5 animate-spin" />
                        ) : (
                          <SolarDuotone.Sparkles className="w-3.5 h-3.5" />
                        )}
                        <span>{isCleaningUp ? "Tidying..." : "Tidy Writing"}</span>
                      </button>
                    </div>
                  )}

                  {/* Section 2: Grateful For (3 Numbered 32px Ruled Lines) */}
                  <div className="pt-3 border-t border-[rgba(96,130,168,0.22)] dark:border-[rgba(235,226,208,0.14)] flex flex-col gap-1.5">
                    <div className="flex items-center gap-2">
                      <SolarDuotone.Heart className="w-5 h-5 text-[#D94D7A] shrink-0" />
                      <h3 className="text-[12px] font-bold uppercase tracking-wider text-ink">
                        I&apos;m Grateful For
                      </h3>
                    </div>

                    <div className="flex flex-col">
                      {[0, 1, 2].map((idx) => (
                        <div
                          key={idx}
                          className="diary-ruled-surface h-[32px] flex items-center gap-2"
                        >
                          <span className="text-[12px] font-bold text-muted-ink tabular-nums w-4 shrink-0 leading-[32px]">
                            {idx + 1}.
                          </span>
                          <input
                            type="text"
                            value={gratefulLines[idx]}
                            onChange={(e) => updateGratefulLine(idx, e.target.value)}
                            placeholder={
                              idx === 0
                                ? "One small thing that made today better..."
                                : idx === 1
                                ? "Someone or something you appreciated..."
                                : "A simple comfort from today..."
                            }
                            className={`w-full h-[32px] leading-[32px] bg-transparent border-0 p-0 text-ink placeholder:text-muted-ink/45 focus:outline-none ${activeFont.lineClass}`}
                          />
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Section 3 & 4: Today's Win & Memories from Today */}
                  <div className="pt-3 border-t border-[rgba(96,130,168,0.22)] dark:border-[rgba(235,226,208,0.14)] grid grid-cols-1 md:grid-cols-2 gap-5">
                    <div className="flex flex-col gap-1.5">
                      <div className="flex items-center gap-2">
                        <SolarDuotone.Star className="w-5 h-5 text-[#D99B16] shrink-0" />
                        <h3 className="text-[12px] font-bold uppercase tracking-wider text-ink">
                          Today&apos;s Win
                        </h3>
                      </div>
                      <textarea
                        rows={2}
                        value={diarySections.win ?? ""}
                        onChange={(e) =>
                          onChangeDiarySections({
                            ...diarySections,
                            win: e.target.value,
                          })
                        }
                        placeholder="Something you're proud of finishing or handling today..."
                        className={`diary-ruled-surface w-full bg-transparent border-0 p-0 text-ink placeholder:text-muted-ink/45 focus:outline-none resize-none ${activeFont.lineClass}`}
                      />
                    </div>

                    <div className="flex flex-col gap-1.5">
                      <div className="flex items-center gap-2">
                        <SolarDuotone.Bookmark className="w-5 h-5 text-[#EA6B3D] shrink-0" />
                        <h3 className="text-[12px] font-bold uppercase tracking-wider text-ink">
                          Memories from Today
                        </h3>
                      </div>
                      <textarea
                        rows={2}
                        value={diarySections.memories_today ?? ""}
                        onChange={(e) =>
                          onChangeDiarySections({
                            ...diarySections,
                            memories_today: e.target.value,
                          })
                        }
                        placeholder="A memory from today you don't want to forget..."
                        className={`diary-ruled-surface w-full bg-transparent border-0 p-0 text-ink placeholder:text-muted-ink/45 focus:outline-none resize-none ${activeFont.lineClass}`}
                      />
                    </div>
                  </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
