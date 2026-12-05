import { NextResponse } from "next/server";
import { and, asc, eq, gte, lte } from "drizzle-orm";
import { getDb } from "@/db";
import { habitLogs, habits, journalEntries } from "@/db/schema";
import { requireUserSession } from "@/lib/server-session";
import { isValidMonthKey } from "@/lib/date-utils";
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
    const monthParam = searchParams.get("month");
    const month = isValidMonthKey(monthParam)
      ? monthParam
      : new Date().toISOString().slice(0, 7);

    const monthStart = `${month}-01`;
    const monthEnd = `${month}-31`;

    const db = await getDb();

    const [monthRows, allUserRows, userHabits, monthHabitLogs] =
      await Promise.all([
        db
          .select()
          .from(journalEntries)
          .where(
            and(
              eq(journalEntries.userId, session.user.id),
              gte(journalEntries.entryDate, monthStart),
              lte(journalEntries.entryDate, monthEnd)
            )
          )
          .orderBy(asc(journalEntries.entryDate)),
        db
          .select()
          .from(journalEntries)
          .where(eq(journalEntries.userId, session.user.id)),
        db
          .select()
          .from(habits)
          .where(
            and(eq(habits.userId, session.user.id), eq(habits.isArchived, 0))
          ),
        db
          .select()
          .from(habitLogs)
          .where(
            and(
              eq(habitLogs.userId, session.user.id),
              gte(habitLogs.logDate, monthStart),
              lte(habitLogs.logDate, monthEnd),
              eq(habitLogs.isCompleted, 1)
            )
          ),
      ]);

    const totalPagesWritten = allUserRows.filter(isNonEmptyEntryRow).length;

    const habitMap = new Map(userHabits.map((h) => [h.id, h]));
    const completedHabitIdsByDate = new Map<string, Set<string>>();
    for (const log of monthHabitLogs) {
      if (!completedHabitIdsByDate.has(log.logDate)) {
        completedHabitIdsByDate.set(log.logDate, new Set());
      }
      completedHabitIdsByDate.get(log.logDate)!.add(log.habitId);
    }

    // Build map of entries by date, and also include dates that only have habit completions
    const entryByDate = new Map(monthRows.map((r) => [r.entryDate, r]));
    const allDates = new Set<string>([
      ...monthRows.filter(isNonEmptyEntryRow).map((r) => r.entryDate),
      ...completedHabitIdsByDate.keys(),
    ]);

    const entries = Array.from(allDates)
      .sort()
      .map((dateKey) => {
        const r = entryByDate.get(dateKey);
        const completedIds = completedHabitIdsByDate.get(dateKey) ?? new Set();
        const scheduled = userHabits.filter((h) =>
          isHabitScheduledForDate(h, dateKey)
        );
        const completedHabitNames = Array.from(completedIds)
          .map((id) => habitMap.get(id))
          .filter(Boolean)
          .map((h) => `${h!.emoji} ${h!.name}`);

        const photos = r ? parsePhotos(r.photoKeysJson, r.photoR2Key) : [];
        const text = r ? (r.cleanedContent || r.rawContent || "").trim() : "";
        const preview =
          text.length > 120 ? `${text.slice(0, 117).trimEnd()}...` : text;

        return {
          id: r?.id ?? `habit-${dateKey}`,
          entry_date: dateKey,
          chapter_title: r?.chapterTitle ?? null,
          mood: r?.mood ?? null,
          day_score: r?.dayScore ?? null,
          sleep_hours: r?.sleepHours ?? null,
          screen_time_min: r?.screenTimeMin ?? null,
          highlight_line: r?.highlightLine ?? null,
          selfie_url: r?.selfieR2Key ? `/api/media/${r.selfieR2Key}` : null,
          photo_url: photos[0]?.url ?? null,
          photos,
          audio_url: r?.audioR2Key ? `/api/media/${r.audioR2Key}` : null,
          has_audio: Boolean(r?.audioR2Key),
          audio_duration_sec: r?.audioDurationSec ?? null,
          is_closed: r?.isClosed ?? 0,
          silent_paper: r?.silentPaper ?? 0,
          preview,
          raw_content: r?.rawContent ?? null,
          cleaned_content: r?.cleanedContent ?? null,
          activity_tags: r ? parseTags(r.activityTagsJson) : [],
          habits_completed_count: completedIds.size,
          habits_total_count: scheduled.length,
          completed_habit_names: completedHabitNames,
        };
      });

    return NextResponse.json({
      month,
      total_pages_written: totalPagesWritten,
      entries,
    });
  } catch (error) {
    console.error("GET /api/book/calendar failed:", error);
    return NextResponse.json(
      { error: "Failed to load calendar." },
      { status: 500 }
    );
  }
}
