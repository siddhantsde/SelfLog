export type JournalModuleKey =
  | "selfie"
  | "photos"
  | "mood"
  | "day_score"
  | "sleep"
  | "screen_time"
  | "energy"
  | "emotions"
  | "voice"
  | "story"
  | "habits";

export interface JournalModuleDef {
  key: JournalModuleKey;
  label: string;
  description: string;
}

export const JOURNAL_MODULES: JournalModuleDef[] = [
  { key: "selfie", label: "Daily Selfie", description: "Snap a quick photo of yourself" },
  { key: "photos", label: "Day Photos", description: "Add up to 4 memory photos" },
  { key: "mood", label: "Daily Mood", description: "How your day felt overall" },
  { key: "day_score", label: "Day Score", description: "Rate your day from 1 to 10" },
  { key: "sleep", label: "Sleep Hours", description: "How long you slept" },
  { key: "screen_time", label: "Screen Time", description: "Hours spent on your phone" },
  { key: "energy", label: "Energy Level", description: "How energized you felt" },
  { key: "emotions", label: "Emotions", description: "Pick the feelings you had" },
  { key: "voice", label: "Voice Journal", description: "Talk and auto-fill your day" },
  { key: "story", label: "Written Diary", description: "Write freely about your day" },
  { key: "habits", label: "Daily Habits", description: "Check off your daily goals" },
];

export const ALL_MODULE_KEYS: JournalModuleKey[] = JOURNAL_MODULES.map((m) => m.key);

export const SIMPLE_MODULE_KEYS: JournalModuleKey[] = [
  "mood",
  "energy",
  "voice",
  "story",
];

const VALID_MODULE_SET = new Set<string>(ALL_MODULE_KEYS);

export function parseJournalModules(json: string | null | undefined): JournalModuleKey[] {
  if (!json) return [...ALL_MODULE_KEYS];
  try {
    const parsed = JSON.parse(json);
    if (!Array.isArray(parsed)) return [...ALL_MODULE_KEYS];
    const valid = parsed.filter(
      (k): k is JournalModuleKey => typeof k === "string" && VALID_MODULE_SET.has(k)
    );
    return valid.length > 0 ? valid : [...SIMPLE_MODULE_KEYS];
  } catch {
    return [...ALL_MODULE_KEYS];
  }
}
