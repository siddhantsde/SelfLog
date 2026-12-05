import { and, count, eq } from "drizzle-orm";
import type { DrizzleD1Database } from "drizzle-orm/d1";
import { aiUsageLogs, schema, userSettings } from "@/db/schema";
import {
  arrayBufferToBase64,
  generateGeminiJson,
  sanitizeAudioMimeType,
} from "@/lib/gemini";

const DAILY_AI_LIMIT = 25;

export type AiActionType =
  | "voice_transcribe"
  | "clean_up"
  | "talk_tomorrow"
  | "ask_past"
  | "sunday_letter";

export async function checkAiAccess(
  db: DrizzleD1Database<typeof schema>,
  userId: string,
  entrySilentPaper = 0
): Promise<
  | { allowed: true }
  | { allowed: false; reason: "silent_paper" | "rate_limit"; message: string }
> {
  if (entrySilentPaper === 1) {
    return {
      allowed: false,
      reason: "silent_paper",
      message: "Silent Paper is ON — AI paused for this page.",
    };
  }

  const settings = await db
    .select({ globalSilentPaper: userSettings.globalSilentPaper })
    .from(userSettings)
    .where(eq(userSettings.userId, userId))
    .limit(1);

  if (settings[0]?.globalSilentPaper === 1) {
    return {
      allowed: false,
      reason: "silent_paper",
      message: "Silent Paper is ON globally — AI is paused.",
    };
  }

  const today = new Date().toISOString().slice(0, 10);
  const usage = await db
    .select({ total: count() })
    .from(aiUsageLogs)
    .where(
      and(eq(aiUsageLogs.userId, userId), eq(aiUsageLogs.usageDate, today))
    );

  const usedToday = Number(usage[0]?.total ?? 0);
  if (usedToday >= DAILY_AI_LIMIT) {
    return {
      allowed: false,
      reason: "rate_limit",
      message:
        "You've reached today's 25-request AI limit. Your writing and audio are still saved privately.",
    };
  }

  return { allowed: true };
}

export async function logAiUsage(
  db: DrizzleD1Database<typeof schema>,
  userId: string,
  actionType: AiActionType
): Promise<void> {
  const today = new Date().toISOString().slice(0, 10);
  await db.insert(aiUsageLogs).values({
    id: crypto.randomUUID(),
    userId,
    actionType,
    usageDate: today,
    createdAt: Date.now(),
  });
}

export interface VoiceDumpResult {
  transcript: string;
  chapter_title: string | null;
  highlight_suggestion: string | null;
  detected_mood: "radiant" | "calm" | "okay" | "heavy" | "stressed" | null;
}

const VALID_MOODS = new Set(["radiant", "calm", "okay", "heavy", "stressed"]);

export async function transcribeVoiceDump(
  audioBuffer: ArrayBuffer,
  mimeType: string
): Promise<VoiceDumpResult> {
  const base64Audio = arrayBufferToBase64(audioBuffer);
  const cleanMime = sanitizeAudioMimeType(mimeType);

  const parsed = await generateGeminiJson<VoiceDumpResult>([
    {
      inlineData: {
        mimeType: cleanMime,
        data: base64Audio,
      },
    },
    {
      text: `Listen to this private journal voice note and return ONLY valid JSON with this exact shape:
{
  "transcript": "accurate word-for-word transcription of what the user spoke, cleanly punctuated",
  "chapter_title": "short 3-6 word warm book-style chapter title capturing the day",
  "highlight_suggestion": "optional 1-line good moment if mentioned, else null",
  "detected_mood": "one of radiant|calm|okay|heavy|stressed if clearly implied, else null"
}
Rules: Never invent facts not spoken. Keep the speaker's authentic voice.`,
    },
  ]);

  return {
    transcript: (parsed.transcript || "").trim(),
    chapter_title: parsed.chapter_title?.trim() || null,
    highlight_suggestion: parsed.highlight_suggestion?.trim() || null,
    detected_mood:
      parsed.detected_mood && VALID_MOODS.has(parsed.detected_mood)
        ? parsed.detected_mood
        : null,
  };
}

export interface CleanupResult {
  cleaned_content: string;
  chapter_title: string | null;
}

export async function cleanUpJournalText(
  rawContent: string,
  needsChapterTitle: boolean
): Promise<CleanupResult> {
  const parsed = await generateGeminiJson<CleanupResult>([
    {
      text: `You are an empathetic editor for a private personal journal. Gently tidy the following raw journal entry into calm, well-punctuated, readable paragraphs in the user's OWN first-person voice.
Rules:
- Never sound robotic, clinical, or preachy.
- Never add fake facts, events, or details that were not in the raw text.
- Preserve the user's emotional tone and phrasing.
${
  needsChapterTitle
    ? '- Also suggest a short 3-6 word warm book-style "chapter_title".'
    : '- Set "chapter_title" to null.'
}

Return ONLY valid JSON:
{
  "cleaned_content": "...",
  "chapter_title": ${needsChapterTitle ? '"..."' : "null"}
}

Raw entry:
"""
${rawContent}
"""`,
    },
  ]);

  return {
    cleaned_content: (parsed.cleaned_content || rawContent).trim(),
    chapter_title: needsChapterTitle
      ? parsed.chapter_title?.trim() || null
      : null,
  };
}

export interface TalkTomorrowTask {
  title: string;
  time_slot: "morning" | "afternoon" | "evening" | "anytime";
  is_top_three: boolean;
}

export interface TalkTomorrowResult {
  tasks: TalkTomorrowTask[];
  overload_warning: string | null;
}

const VALID_SLOTS = new Set(["morning", "afternoon", "evening", "anytime"]);

export async function parseTalkTomorrow(
  input:
    | { kind: "audio"; audioBuffer: ArrayBuffer; mimeType: string }
    | { kind: "text"; text: string }
): Promise<TalkTomorrowResult> {
  const promptText = `Extract the user's planned tasks for tomorrow into clean, short action items.
Return ONLY valid JSON with this exact shape:
{
  "tasks": [
    {
      "title": "clean short action item",
      "time_slot": "morning" | "afternoon" | "evening" | "anytime",
      "is_top_three": true | false
    }
  ],
  "overload_warning": "short gentle 1-sentence note ONLY if more than 5 tasks were planned, else null"
}
Rules:
- Mark at most 3 of the most important tasks with "is_top_three": true.
- Infer "time_slot" from words like morning, 7am, lunch/afternoon, evening/night, otherwise "anytime".
- If more than 5 tasks are extracted, set "overload_warning" to a calm note like "Looks like a full day — consider pinning just your Top 3."`;

  const parts =
    input.kind === "audio"
      ? [
          {
            inlineData: {
              mimeType: sanitizeAudioMimeType(input.mimeType),
              data: arrayBufferToBase64(input.audioBuffer),
            },
          },
          { text: promptText },
        ]
      : [{ text: `${promptText}\n\nUser's plan:\n"""\n${input.text}\n"""` }];

  const parsed = await generateGeminiJson<TalkTomorrowResult>(parts);
  let topCount = 0;
  const tasks = (parsed.tasks || [])
    .filter((t) => Boolean(t?.title?.trim()))
    .map((t) => {
      const slot = VALID_SLOTS.has(t.time_slot) ? t.time_slot : "anytime";
      let isTop = Boolean(t.is_top_three);
      if (isTop) {
        if (topCount >= 3) isTop = false;
        else topCount++;
      }
      return {
        title: t.title.trim(),
        time_slot: slot,
        is_top_three: isTop,
      };
    });

  return {
    tasks,
    overload_warning:
      tasks.length > 5
        ? parsed.overload_warning?.trim() ||
          "Looks like a full day — consider pinning just your Top 3."
        : null,
  };
}

export interface PastSelfCitedEntry {
  entry_date: string;
  chapter_title: string;
  reason: string;
}

export interface AskPastSelfResult {
  answer: string;
  cited_entries: PastSelfCitedEntry[];
}

export interface PastEntryContext {
  entry_date: string;
  chapter_title: string | null;
  mood: string | null;
  highlight_line: string | null;
  snippet: string;
}

export async function askPastSelf(
  query: string,
  entries: PastEntryContext[]
): Promise<AskPastSelfResult> {
  const serializedEntries = entries
    .map(
      (e) =>
        `[${e.entry_date}] Title: "${e.chapter_title || "Untitled"}" | Mood: ${
          e.mood || "unset"
        }${e.highlight_line ? ` | Highlight: "${e.highlight_line}"` : ""}\n${
          e.snippet
        }`
    )
    .join("\n---\n");

  const parsed = await generateGeminiJson<AskPastSelfResult>([
    {
      text: `You are helping a user reflect on their own private Life Book entries.
Answer their question warmly and concisely (2-4 sentences) grounded ONLY in the real past entries provided below.
Rules:
- NEVER invent memories, dates, or events that are not in the entries.
- If nothing in the entries matches, say so gently and honestly.
- Cite only entry dates that actually appear below.

Return ONLY valid JSON:
{
  "answer": "warm, concise 2-4 sentence answer grounded ONLY in the user's real past entries",
  "cited_entries": [
    {
      "entry_date": "YYYY-MM-DD",
      "chapter_title": "title",
      "reason": "short 1-line quote or context from that day"
    }
  ]
}

User question: "${query}"

Past entries (newest first):
${serializedEntries || "(No non-private entries available)"}`,
    },
  ]);

  const validDates = new Set(entries.map((e) => e.entry_date));
  const cited = (parsed.cited_entries || [])
    .filter((c) => c?.entry_date && validDates.has(c.entry_date))
    .slice(0, 4)
    .map((c) => ({
      entry_date: c.entry_date,
      chapter_title: (c.chapter_title || c.entry_date).trim(),
      reason: (c.reason || "").trim(),
    }));

  return {
    answer:
      (parsed.answer || "").trim() ||
      "I couldn't find a clear match in your recent pages yet.",
    cited_entries: cited,
  };
}

export interface WeeklyLetterResult {
  headline: string;
  narrative_body: string;
  best_day_date: string | null;
  energy_pattern: string;
}

export async function generateWeeklyLetter(params: {
  entries: Array<{
    entry_date: string;
    chapter_title: string | null;
    mood: string | null;
    tags: string[];
    highlight_line: string | null;
    snippet: string;
  }>;
  tasksCompleted: number;
  tasksTotal: number;
}): Promise<WeeklyLetterResult> {
  const serialized = params.entries
    .map(
      (e) =>
        `[${e.entry_date}] Title: "${e.chapter_title || "Untitled"}" | Mood: ${
          e.mood || "unset"
        } | Tags: ${e.tags.join(", ") || "none"}${
          e.highlight_line ? ` | Highlight: "${e.highlight_line}"` : ""
        }\n${e.snippet}`
    )
    .join("\n---\n");

  const parsed = await generateGeminiJson<WeeklyLetterResult>([
    {
      text: `You are writing a warm, calm "Sunday Life Letter" summarizing the user's past week in their private journal.
Write like a thoughtful, unhurried editorial letter—never robotic, clinical, or preachy. Ground every detail ONLY in the entries and stats below.

Return ONLY valid JSON:
{
  "headline": "warm 4-7 word serif editorial headline (e.g., 'A Steady Week of Quiet Wins')",
  "narrative_body": "a warm, calm 4-5 sentence personal reflection covering their biggest win, best mood day, any subtle energy pattern/trigger noticed, and gentle encouragement for next week",
  "best_day_date": "YYYY-MM-DD from the entries below, or null",
  "energy_pattern": "one crisp 1-sentence pattern observation (e.g., 'Your mood lifted on days you went for a walk and finished your Top 3')"
}

Week stats: ${params.entries.length} pages written, ${params.tasksCompleted} of ${params.tasksTotal} tasks completed.

Entries:
${serialized}`,
    },
  ]);

  const validDates = new Set(params.entries.map((e) => e.entry_date));
  return {
    headline: (parsed.headline || "Your Week in Quiet Review").trim(),
    narrative_body: (parsed.narrative_body || "").trim(),
    best_day_date:
      parsed.best_day_date && validDates.has(parsed.best_day_date)
        ? parsed.best_day_date
        : null,
    energy_pattern: (
      parsed.energy_pattern ||
      "Small, unhurried moments anchored your week."
    ).trim(),
  };
}
