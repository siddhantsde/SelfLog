import type { habits, journalEntries } from "@/db/schema";
import { isHabitScheduledForDate } from "@/lib/achievements";

export type JournalRow = typeof journalEntries.$inferSelect;
export type HabitRow = typeof habits.$inferSelect;

export interface SerializedBookPhoto {
  key: string;
  url: string;
  caption: string;
}

export interface SerializedPromptAnswer {
  prompt: string;
  answer: string;
}

export interface SerializedLocationWeather {
  location?: string;
  weather_temp_c?: number | null;
  weather_condition?: string | null;
  weather_code?: number | null;
}

export interface SerializedDiarySections {
  grateful: string[];
  win: string;
  memories_today: string;
  font_style?: "handwriting" | "book" | "clean";
  prompt_answers?: Record<string, string>;
  location_weather?: SerializedLocationWeather;
}

export function parseTags(json: string | null | undefined): string[] {
  if (!json) return [];
  try {
    const parsed = JSON.parse(json);
    return Array.isArray(parsed)
      ? parsed.filter((t): t is string => typeof t === "string")
      : [];
  } catch {
    return [];
  }
}

export function parseEmotions(json: string | null | undefined): string[] {
  if (!json) return [];
  try {
    const parsed = JSON.parse(json);
    return Array.isArray(parsed)
      ? parsed.filter((e): e is string => typeof e === "string")
      : [];
  } catch {
    return [];
  }
}

export function parseDiarySections(
  json: string | null | undefined
): SerializedDiarySections {
  const empty: SerializedDiarySections = {
    grateful: ["", "", ""],
    win: "",
    memories_today: "",
  };
  if (!json) return empty;
  try {
    const parsed = JSON.parse(json) as Record<string, unknown>;
    const rawGrateful = Array.isArray(parsed.grateful) ? parsed.grateful : [];
    const grateful = [0, 1, 2].map((i) =>
      typeof rawGrateful[i] === "string" ? (rawGrateful[i] as string).trim() : ""
    );
    const memories =
      typeof parsed.memories_today === "string"
        ? parsed.memories_today
        : typeof parsed.letting_go === "string"
        ? parsed.letting_go
        : "";
    const font =
      parsed.font_style === "book" || parsed.font_style === "clean"
        ? parsed.font_style
        : "handwriting";

    let promptAnswers: Record<string, string> | undefined;
    if (
      parsed.prompt_answers &&
      typeof parsed.prompt_answers === "object" &&
      !Array.isArray(parsed.prompt_answers)
    ) {
      const cleaned: Record<string, string> = {};
      for (const [k, v] of Object.entries(
        parsed.prompt_answers as Record<string, unknown>
      )) {
        if (typeof v === "string" && v.trim()) {
          cleaned[k] = v.trim();
        }
      }
      if (Object.keys(cleaned).length > 0) {
        promptAnswers = cleaned;
      }
    }

    let locationWeather: SerializedLocationWeather | undefined;
    if (
      parsed.location_weather &&
      typeof parsed.location_weather === "object" &&
      !Array.isArray(parsed.location_weather)
    ) {
      const lw = parsed.location_weather as Record<string, unknown>;
      const loc = typeof lw.location === "string" ? lw.location.trim() : "";
      const tempC =
        typeof lw.weather_temp_c === "number" && Number.isFinite(lw.weather_temp_c)
          ? lw.weather_temp_c
          : null;
      const cond =
        typeof lw.weather_condition === "string"
          ? lw.weather_condition.trim()
          : null;
      const code =
        typeof lw.weather_code === "number" && Number.isFinite(lw.weather_code)
          ? lw.weather_code
          : null;
      if (loc || tempC !== null || cond) {
        locationWeather = {
          location: loc || undefined,
          weather_temp_c: tempC,
          weather_condition: cond,
          weather_code: code,
        };
      }
    }

    return {
      grateful,
      win: typeof parsed.win === "string" ? parsed.win : "",
      memories_today: memories,
      font_style: font,
      prompt_answers: promptAnswers,
      location_weather: locationWeather,
    };
  } catch {
    return empty;
  }
}

export function parsePhotos(
  json: string | null | undefined,
  legacyKey: string | null | undefined
): SerializedBookPhoto[] {
  const list: SerializedBookPhoto[] = [];
  if (json) {
    try {
      const parsed = JSON.parse(json);
      if (Array.isArray(parsed)) {
        for (const item of parsed) {
          if (item && typeof item.key === "string" && item.key) {
            list.push({
              key: item.key,
              url: `/api/media/${item.key}`,
              caption: typeof item.caption === "string" ? item.caption : "",
            });
          }
        }
      }
    } catch {
      // ignore
    }
  }
  if (list.length === 0 && legacyKey) {
    list.push({ key: legacyKey, url: `/api/media/${legacyKey}`, caption: "" });
  }
  return list;
}

export function stripHtmlToPlain(html: string | null | undefined): string {
  if (!html) return "";
  return html
    .replace(/<br\s*\/?>/gi, " ")
    .replace(/<\/(p|li|blockquote|div)>/gi, " ")
    .replace(/<[^>]+>/g, "")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/\s+/g, " ")
    .trim();
}

export function serializeBookEntry(params: {
  dateKey: string;
  row: JournalRow | undefined;
  userHabits: HabitRow[];
  habitMap: Map<string, HabitRow>;
  completedIds: Set<string>;
}) {
  const { dateKey, row: r, userHabits, habitMap, completedIds } = params;
  const scheduled = userHabits.filter((h) => isHabitScheduledForDate(h, dateKey));
  const completedHabitItems = Array.from(completedIds)
    .map((id) => habitMap.get(id))
    .filter((h): h is HabitRow => Boolean(h))
    .map((h) => ({ name: h.name, emoji: h.emoji }));

  const completedHabitNames = completedHabitItems.map(
    (h) => `${h.emoji} ${h.name}`
  );

  const photos = r ? parsePhotos(r.photoKeysJson, r.photoR2Key) : [];
  const plainText = r
    ? stripHtmlToPlain(r.cleanedContent || r.rawContent)
    : "";
  const preview =
    plainText.length > 130
      ? `${plainText.slice(0, 127).trimEnd()}...`
      : plainText;

  return {
    id: r?.id ?? `habit-${dateKey}`,
    entry_date: dateKey,
    chapter_title: r?.chapterTitle ?? null,
    mood: r?.mood ?? null,
    day_score: r?.dayScore ?? null,
    sleep_hours: r?.sleepHours ?? null,
    screen_time_min: r?.screenTimeMin ?? null,
    energy_level: r?.energyLevel ?? null,
    emotions: r ? parseEmotions(r.emotionsJson) : [],
    diary_sections: r
      ? parseDiarySections(r.diarySectionsJson)
      : { grateful: ["", "", ""], win: "", memories_today: "" },
    highlight_line: r?.highlightLine ?? null,
    selfie_url: r?.selfieR2Key ? `/api/media/${r.selfieR2Key}` : null,
    photo_url: photos[0]?.url ?? null,
    photos,
    audio_url: r?.audioR2Key ? `/api/media/${r.audioR2Key}` : null,
    has_audio: Boolean(r?.audioR2Key),
    audio_duration_sec: r?.audioDurationSec ?? null,
    is_favorite: r?.isFavorite ?? 0,
    is_closed: r?.isClosed ?? 0,
    silent_paper: r?.silentPaper ?? 0,
    preview,
    raw_content: r?.rawContent ?? null,
    cleaned_content: r?.cleanedContent ?? null,
    activity_tags: r ? parseTags(r.activityTagsJson) : [],
    habits_completed_count: completedIds.size,
    habits_total_count: scheduled.length,
    completed_habit_names: completedHabitNames,
    habits_completed: completedHabitItems,
  };
}
