export type JournalModuleKey =
  | "mood"
  | "day_score"
  | "sleep"
  | "screen_time"
  | "selfie"
  | "voice"
  | "story"
  | "photos"
  | "habits";

export interface JournalModuleDef {
  key: JournalModuleKey;
  label: string;
  description: string;
}

export const JOURNAL_MODULES: JournalModuleDef[] = [
  { key: "mood", label: "Daily Mood", description: "Quick emoji check-in" },
  { key: "day_score", label: "Day Score", description: "Rate your day 1–10" },
  { key: "sleep", label: "Sleep Hours", description: "Track rest & recovery" },
  { key: "screen_time", label: "Screen Time", description: "Keep phone hours honest" },
  { key: "selfie", label: "Daily Selfie", description: "Snap how you looked" },
  { key: "voice", label: "Voice Journal", description: "Talk & auto-fill day" },
  { key: "story", label: "Written Diary", description: "Optional text reflections" },
  { key: "photos", label: "Photo Memories", description: "Save up to 4 moments" },
  { key: "habits", label: "Custom Habits", description: "Daily discipline & streaks" },
];

export const ALL_MODULE_KEYS: JournalModuleKey[] = JOURNAL_MODULES.map((m) => m.key);

export const SIMPLE_MODULE_KEYS: JournalModuleKey[] = ["mood", "voice", "story"];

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
