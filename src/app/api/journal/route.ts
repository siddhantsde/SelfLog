import { NextResponse } from "next/server";
import { and, eq, gte, lte } from "drizzle-orm";
import { getDb } from "@/db";
import { journalEntries, userSettings } from "@/db/schema";
import { isValidDateKey, requireUserSession } from "@/lib/server-session";
import { getWeekDatesForDateKey } from "@/lib/date-utils";
import {
  checkAndUnlockAchievements,
  isNonEmptyEntryRow,
} from "@/lib/achievements";

function parsePhotoList(json: string | null | undefined, legacyKey: string | null) {
  const list: Array<{ key: string; url: string; caption?: string }> = [];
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

function parseDiarySections(raw: string | null | undefined) {
  const empty = {
    grateful: ["", "", ""],
    win: "",
    memories_today: "",
    font_style: "handwriting" as "handwriting" | "book" | "clean",
    prompt_answers: [] as Array<{ id: string; prompt: string; answer: string }>,
    location_weather: null as Record<string, unknown> | null,
    midnight_ink: false,
  };
  if (!raw) return empty;
  try {
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    const rawGrateful = Array.isArray(parsed.grateful) ? parsed.grateful : [];
    const g = [0, 1, 2].map((i) =>
      typeof rawGrateful[i] === "string" ? (rawGrateful[i] as string) : ""
    );
    const font =
      parsed.font_style === "book" || parsed.font_style === "clean"
        ? parsed.font_style
        : "handwriting";
    const memoriesToday =
      typeof parsed.memories_today === "string"
        ? parsed.memories_today
        : typeof parsed.letting_go === "string"
        ? parsed.letting_go
        : "";
    const promptAnswers = Array.isArray(parsed.prompt_answers)
      ? parsed.prompt_answers
          .filter(
            (item): item is { id: string; prompt: string; answer: string } =>
              Boolean(
                item &&
                  typeof item === "object" &&
                  typeof (item as { id?: unknown }).id === "string" &&
                  typeof (item as { prompt?: unknown }).prompt === "string" &&
                  typeof (item as { answer?: unknown }).answer === "string"
              )
          )
          .slice(0, 12)
      : [];
    const rawLoc = parsed.location_weather;
    const locationWeather =
      rawLoc &&
      typeof rawLoc === "object" &&
      typeof (rawLoc as { city?: unknown }).city === "string"
        ? (rawLoc as Record<string, unknown>)
        : null;
    return {
      grateful: g,
      win: typeof parsed.win === "string" ? parsed.win : "",
      memories_today: memoriesToday,
      font_style: font,
      prompt_answers: promptAnswers,
      location_weather: locationWeather,
      midnight_ink: parsed.midnight_ink === true,
    };
  } catch {
    return empty;
  }
}

function sanitizeDiaryHtml(input: string | null | undefined): string | null {
  if (input === null || input === undefined) return null;
  // Strip script/style blocks and allow only safe formatting tags without attributes
  const withoutScripts = input
    .replace(/<script[\s\S]*?>[\s\S]*?<\/script>/gi, "")
    .replace(/<style[\s\S]*?>[\s\S]*?<\/style>/gi, "");
  return withoutScripts.replace(
    /<(\/?)([a-zA-Z0-9]+)(?:\s[^>]*)?>/g,
    (match, slash: string, tag: string) => {
      const lower = tag.toLowerCase();
      const allowed = new Set([
        "b",
        "strong",
        "i",
        "em",
        "u",
        "mark",
        "ul",
        "ol",
        "li",
        "blockquote",
        "p",
        "br",
        "div",
      ]);
      if (!allowed.has(lower)) return "";
      if (lower === "br") return "<br>";
      return `<${slash}${lower}>`;
    }
  );
}

function serializeEntry(row: typeof journalEntries.$inferSelect) {
  let activityTags: string[] = [];
  try {
    const parsed = row.activityTagsJson ? JSON.parse(row.activityTagsJson) : [];
    if (Array.isArray(parsed)) activityTags = parsed;
  } catch {
    activityTags = [];
  }
  let emotions: string[] = [];
  try {
    const parsed = row.emotionsJson ? JSON.parse(row.emotionsJson) : [];
    if (Array.isArray(parsed)) {
      emotions = parsed.filter((e): e is string => typeof e === "string");
    }
  } catch {
    emotions = [];
  }
  return {
    id: row.id,
    entry_date: row.entryDate,
    chapter_title: row.chapterTitle,
    raw_content: row.rawContent,
    cleaned_content: row.cleanedContent,
    highlight_line: row.highlightLine,
    mood: row.mood,
    activity_tags: activityTags,
    day_score: row.dayScore,
    sleep_hours: row.sleepHours,
    screen_time_min: row.screenTimeMin,
    energy_level: row.energyLevel ?? null,
    emotions,
    diary_sections: parseDiarySections(row.diarySectionsJson),
    selfie_url: row.selfieR2Key ? `/api/media/${row.selfieR2Key}` : null,
    photos: parsePhotoList(row.photoKeysJson, row.photoR2Key),
    audio_url: row.audioR2Key ? `/api/media/${row.audioR2Key}` : null,
    audio_duration_sec: row.audioDurationSec,
    silent_paper: row.silentPaper,
  };
}

export async function GET(request: Request) {
  try {
    const session = await requireUserSession();
    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const dateParam = searchParams.get("date");
    const date = isValidDateKey(dateParam)
      ? dateParam
      : new Date().toISOString().slice(0, 10);

    const weekDates = getWeekDatesForDateKey(date);
    const weekStart = weekDates[0].dateKey;
    const weekEnd = weekDates[6].dateKey;

    const db = await getDb();

    const [entryRows, weekRows, settingsRows] = await Promise.all([
      db
        .select()
        .from(journalEntries)
        .where(
          and(
            eq(journalEntries.userId, session.user.id),
            eq(journalEntries.entryDate, date)
          )
        )
        .limit(1),
      db
        .select()
        .from(journalEntries)
        .where(
          and(
            eq(journalEntries.userId, session.user.id),
            gte(journalEntries.entryDate, weekStart),
            lte(journalEntries.entryDate, weekEnd)
          )
        ),
      db
        .select({ globalSilentPaper: userSettings.globalSilentPaper })
        .from(userSettings)
        .where(eq(userSettings.userId, session.user.id))
        .limit(1),
    ]);

    const savedDates = weekRows
      .filter(isNonEmptyEntryRow)
      .map((r) => r.entryDate);

    return NextResponse.json({
      date,
      entry: entryRows[0] ? serializeEntry(entryRows[0]) : null,
      savedDates,
      globalSilentPaper: settingsRows[0]?.globalSilentPaper === 1,
    });
  } catch (error) {
    console.error("GET /api/journal failed:", error);
    return NextResponse.json(
      { error: "Failed to load journal entry." },
      { status: 500 }
    );
  }
}

export async function PUT(request: Request) {
  try {
    const session = await requireUserSession();
    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = (await request.json()) as {
      entry_date?: string;
      chapter_title?: string | null;
      raw_content?: string | null;
      cleaned_content?: string | null;
      highlight_line?: string | null;
      mood?: string | null;
      activity_tags_json?: string | null;
      day_score?: number | null;
      sleep_hours?: number | null;
      screen_time_min?: number | null;
      energy_level?: string | null;
      emotions?: string[];
      emotions_json?: string;
      diary_sections?: {
        grateful?: string[];
        win?: string;
        memories_today?: string;
        letting_go?: string;
        font_style?: "handwriting" | "book" | "clean";
      };
      is_midnight_ink?: boolean;
      silent_paper?: number;
    };

    if (!isValidDateKey(body.entry_date)) {
      return NextResponse.json(
        { error: "Valid entry_date (YYYY-MM-DD) is required." },
        { status: 400 }
      );
    }

    const entryDate = body.entry_date;
    const db = await getDb();
    const now = Date.now();

    const existing = await db
      .select()
      .from(journalEntries)
      .where(
        and(
          eq(journalEntries.userId, session.user.id),
          eq(journalEntries.entryDate, entryDate)
        )
      )
      .limit(1);

    const cur = existing[0] ?? null;

    const dayScore =
      body.day_score === null
        ? null
        : typeof body.day_score === "number" &&
          body.day_score >= 1 &&
          body.day_score <= 10
        ? Math.round(body.day_score)
        : cur?.dayScore ?? null;

    const sleepHours =
      body.sleep_hours === null
        ? null
        : typeof body.sleep_hours === "number" &&
          body.sleep_hours >= 0 &&
          body.sleep_hours <= 24
        ? Math.round(body.sleep_hours * 2) / 2
        : cur?.sleepHours ?? null;

    const screenTimeMin =
      body.screen_time_min === null
        ? null
        : typeof body.screen_time_min === "number" &&
          body.screen_time_min >= 0 &&
          body.screen_time_min <= 1440
        ? Math.round(body.screen_time_min)
        : cur?.screenTimeMin ?? null;

    const silentPaper =
      typeof body.silent_paper === "number"
        ? body.silent_paper === 1
          ? 1
          : 0
        : cur?.silentPaper ?? 0;

    const VALID_ENERGY = new Set(["1", "2", "3", "4", "5", "drained", "low", "steady", "high", "charged"]);
    const rawEnergy =
      typeof body.energy_level === "number"
        ? String(Math.round(body.energy_level))
        : typeof body.energy_level === "string"
        ? body.energy_level.trim().toLowerCase()
        : null;
    const energyLevel =
      body.energy_level === null
        ? null
        : rawEnergy && VALID_ENERGY.has(rawEnergy)
        ? rawEnergy
        : cur?.energyLevel ?? null;

    let emotionsJson = cur?.emotionsJson ?? "[]";
    if (Array.isArray(body.emotions)) {
      const clean = body.emotions.filter((e): e is string => typeof e === "string");
      emotionsJson = JSON.stringify(clean);
    } else if (typeof body.emotions_json === "string") {
      emotionsJson = body.emotions_json;
    }

    let diarySectionsJson = cur?.diarySectionsJson ?? "{}";
    const curSections = parseDiarySections(cur?.diarySectionsJson);
    if (body.diary_sections && typeof body.diary_sections === "object") {
      const normalized = parseDiarySections(JSON.stringify(body.diary_sections));
      if (curSections.midnight_ink || body.is_midnight_ink === true) {
        normalized.midnight_ink = true;
      }
      diarySectionsJson = JSON.stringify(normalized);
    } else if (body.is_midnight_ink === true && !curSections.midnight_ink) {
      curSections.midnight_ink = true;
      diarySectionsJson = JSON.stringify(curSections);
    }

    const sanitizedRaw =
      body.raw_content !== undefined
        ? sanitizeDiaryHtml(body.raw_content)
        : undefined;

    const sanitizedCleaned =
      body.cleaned_content !== undefined
        ? sanitizeDiaryHtml(body.cleaned_content)
        : undefined;

    if (cur) {
      await db
        .update(journalEntries)
        .set({
          chapterTitle:
            body.chapter_title !== undefined
              ? body.chapter_title
              : cur.chapterTitle,
          rawContent:
            sanitizedRaw !== undefined ? sanitizedRaw : cur.rawContent,
          cleanedContent:
            sanitizedCleaned !== undefined
              ? sanitizedCleaned
              : cur.cleanedContent,
          highlightLine:
            body.highlight_line !== undefined
              ? body.highlight_line
              : cur.highlightLine,
          mood: body.mood !== undefined ? body.mood : cur.mood,
          activityTagsJson:
            body.activity_tags_json !== undefined
              ? body.activity_tags_json
              : cur.activityTagsJson,
          dayScore,
          sleepHours,
          screenTimeMin,
          energyLevel,
          emotionsJson,
          diarySectionsJson,
          silentPaper,
          updatedAt: now,
        })
        .where(
          and(
            eq(journalEntries.id, cur.id),
            eq(journalEntries.userId, session.user.id)
          )
        );
    } else {
      await db.insert(journalEntries).values({
        id: crypto.randomUUID(),
        userId: session.user.id,
        entryDate,
        chapterTitle: body.chapter_title ?? null,
        rawContent: sanitizedRaw ?? null,
        cleanedContent: sanitizedCleaned ?? null,
        highlightLine: body.highlight_line ?? null,
        mood: body.mood ?? null,
        activityTagsJson: body.activity_tags_json ?? "[]",
        dayScore,
        sleepHours,
        screenTimeMin,
        energyLevel,
        emotionsJson,
        diarySectionsJson,
        silentPaper,
        isClosed: 0,
        createdAt: now,
        updatedAt: now,
      });
    }

    const updatedRows = await db
      .select()
      .from(journalEntries)
      .where(
        and(
          eq(journalEntries.userId, session.user.id),
          eq(journalEntries.entryDate, entryDate)
        )
      )
      .limit(1);

    const newlyUnlocked = await checkAndUnlockAchievements(
      db,
      session.user.id,
      entryDate
    );

    return NextResponse.json({
      ok: true,
      entry: updatedRows[0] ? serializeEntry(updatedRows[0]) : null,
      newly_unlocked_badges: newlyUnlocked,
    });
  } catch (error) {
    console.error("PUT /api/journal failed:", error);
    return NextResponse.json(
      { error: "Failed to save journal entry." },
      { status: 500 }
    );
  }
}
