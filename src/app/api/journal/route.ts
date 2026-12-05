import { NextResponse } from "next/server";
import { and, asc, eq, gte, lte } from "drizzle-orm";
import { getDb } from "@/db";
import { habitLogs, habits, journalEntries, userSettings } from "@/db/schema";
import { isValidDateKey, requireUserSession } from "@/lib/server-session";
import { getWeekDatesForDateKey } from "@/lib/date-utils";
import {
  checkAndUnlockAchievements,
  isHabitScheduledForDate,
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

function serializeEntry(row: typeof journalEntries.$inferSelect) {
  let activityTags: string[] = [];
  try {
    const parsed = row.activityTagsJson ? JSON.parse(row.activityTagsJson) : [];
    if (Array.isArray(parsed)) activityTags = parsed;
  } catch {
    activityTags = [];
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

    const [entryRows, weekRows, userHabits, dayLogs, settingsRows] =
      await Promise.all([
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
          .select()
          .from(habits)
          .where(
            and(eq(habits.userId, session.user.id), eq(habits.isArchived, 0))
          )
          .orderBy(asc(habits.sortOrder), asc(habits.createdAt)),
        db
          .select()
          .from(habitLogs)
          .where(
            and(
              eq(habitLogs.userId, session.user.id),
              eq(habitLogs.logDate, date)
            )
          ),
        db
          .select({ globalSilentPaper: userSettings.globalSilentPaper })
          .from(userSettings)
          .where(eq(userSettings.userId, session.user.id))
          .limit(1),
      ]);

    const completedSet = new Set(
      dayLogs.filter((l) => l.isCompleted === 1).map((l) => l.habitId)
    );

    const scheduledHabits = userHabits
      .filter((h) => isHabitScheduledForDate(h, date))
      .map((h) => ({
        id: h.id,
        name: h.name,
        emoji: h.emoji,
        color_tint: h.colorTint,
        frequency_type: h.frequencyType,
        is_completed: completedSet.has(h.id) ? 1 : 0,
      }));

    const savedDates = weekRows
      .filter(isNonEmptyEntryRow)
      .map((r) => r.entryDate);

    return NextResponse.json({
      date,
      entry: entryRows[0] ? serializeEntry(entryRows[0]) : null,
      habits: scheduledHabits,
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
      highlight_line?: string | null;
      mood?: string | null;
      activity_tags_json?: string | null;
      day_score?: number | null;
      sleep_hours?: number | null;
      screen_time_min?: number | null;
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

    if (cur) {
      await db
        .update(journalEntries)
        .set({
          chapterTitle:
            body.chapter_title !== undefined
              ? body.chapter_title
              : cur.chapterTitle,
          rawContent:
            body.raw_content !== undefined ? body.raw_content : cur.rawContent,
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
        rawContent: body.raw_content ?? null,
        highlightLine: body.highlight_line ?? null,
        mood: body.mood ?? null,
        activityTagsJson: body.activity_tags_json ?? "[]",
        dayScore,
        sleepHours,
        screenTimeMin,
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
