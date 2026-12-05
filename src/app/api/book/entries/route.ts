import { NextResponse } from "next/server";
import { and, desc, eq, inArray } from "drizzle-orm";
import { getDb } from "@/db";
import { habitLogs, habits, journalEntries } from "@/db/schema";
import { requireUserSession } from "@/lib/server-session";
import {
  isHabitScheduledForDate,
  isNonEmptyEntryRow,
} from "@/lib/achievements";

function parseTags(json: string | null): string[] {
  if (!json) return [];
  try {
    const parsed = JSON.parse(json);
    return Array.isArray(parsed)
      ? parsed.filter((t) => typeof t === "string")
      : [];
  } catch {
    return [];
  }
}

function parsePhotos(
  json: string | null | undefined,
  legacyKey: string | null
): Array<{ key: string; url: string; caption: string }> {
  const list: Array<{ key: string; url: string; caption: string }> = [];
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

export async function GET(request: Request) {
  try {
    const session = await requireUserSession();
    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const moodFilter = (searchParams.get("mood") || "").trim().toLowerCase();
    const tagFilter = (searchParams.get("tag") || "").trim();
    const q = (searchParams.get("q") || "").trim().toLowerCase();
    const limit = Math.min(100, Math.max(1, Number(searchParams.get("limit") || 30)));
    const offset = Math.max(0, Number(searchParams.get("offset") || 0));

    const db = await getDb();
    const [allRows, userHabits] = await Promise.all([
      db
        .select()
        .from(journalEntries)
        .where(eq(journalEntries.userId, session.user.id))
        .orderBy(desc(journalEntries.entryDate)),
      db
        .select()
        .from(habits)
        .where(
          and(eq(habits.userId, session.user.id), eq(habits.isArchived, 0))
        ),
    ]);

    const tagSet = new Set<string>();
    const nonEmpty = allRows.filter((r) => {
      const tags = parseTags(r.activityTagsJson);
      tags.forEach((t) => tagSet.add(t));
      return isNonEmptyEntryRow(r);
    });

    const filtered = nonEmpty.filter((r) => {
      if (moodFilter && moodFilter !== "all") {
        if ((r.mood || "").toLowerCase() !== moodFilter) return false;
      }
      if (tagFilter) {
        const tags = parseTags(r.activityTagsJson);
        if (!tags.some((t) => t.toLowerCase() === tagFilter.toLowerCase())) {
          return false;
        }
      }
      if (q) {
        const haystack = [
          r.chapterTitle || "",
          r.rawContent || "",
          r.cleanedContent || "",
          r.highlightLine || "",
        ]
          .join(" ")
          .toLowerCase();
        if (!haystack.includes(q)) return false;
      }
      return true;
    });

    const pageRows = filtered.slice(offset, offset + limit);
    const dates = pageRows.map((r) => r.entryDate);

    const habitMap = new Map(userHabits.map((h) => [h.id, h]));
    const completedHabitIdsByDate = new Map<string, Set<string>>();

    if (dates.length > 0) {
      const logs = await db
        .select()
        .from(habitLogs)
        .where(
          and(
            eq(habitLogs.userId, session.user.id),
            eq(habitLogs.isCompleted, 1),
            inArray(habitLogs.logDate, dates)
          )
        );
      for (const l of logs) {
        if (!completedHabitIdsByDate.has(l.logDate)) {
          completedHabitIdsByDate.set(l.logDate, new Set());
        }
        completedHabitIdsByDate.get(l.logDate)!.add(l.habitId);
      }
    }

    const entries = pageRows.map((r) => {
      const photos = parsePhotos(r.photoKeysJson, r.photoR2Key);
      const completedIds = completedHabitIdsByDate.get(r.entryDate) ?? new Set();
      const scheduled = userHabits.filter((h) =>
        isHabitScheduledForDate(h, r.entryDate)
      );
      const completedHabitNames = Array.from(completedIds)
        .map((id) => habitMap.get(id))
        .filter(Boolean)
        .map((h) => `${h!.emoji} ${h!.name}`);

      return {
        id: r.id,
        entry_date: r.entryDate,
        chapter_title: r.chapterTitle,
        raw_content: r.rawContent,
        cleaned_content: r.cleanedContent,
        highlight_line: r.highlightLine,
        mood: r.mood,
        day_score: r.dayScore,
        sleep_hours: r.sleepHours,
        screen_time_min: r.screenTimeMin,
        activity_tags: parseTags(r.activityTagsJson),
        selfie_url: r.selfieR2Key ? `/api/media/${r.selfieR2Key}` : null,
        photo_url: photos[0]?.url ?? null,
        photos,
        audio_url: r.audioR2Key ? `/api/media/${r.audioR2Key}` : null,
        has_audio: Boolean(r.audioR2Key),
        audio_duration_sec: r.audioDurationSec,
        silent_paper: r.silentPaper,
        is_closed: r.isClosed,
        habits_completed_count: completedIds.size,
        habits_total_count: scheduled.length,
        completed_habit_names: completedHabitNames,
      };
    });

    return NextResponse.json({
      entries,
      total: filtered.length,
      hasMore: offset + limit < filtered.length,
      availableTags: Array.from(tagSet).sort(),
    });
  } catch (error) {
    console.error("GET /api/book/entries failed:", error);
    return NextResponse.json(
      { error: "Failed to load diary entries." },
      { status: 500 }
    );
  }
}
