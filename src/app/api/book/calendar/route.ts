import { NextResponse } from "next/server";
import { and, asc, eq, gte, inArray, lte } from "drizzle-orm";
import { getDb } from "@/db";
import { journalEntries, tasks } from "@/db/schema";
import { requireUserSession } from "@/lib/server-session";
import { isValidMonthKey } from "@/lib/date-utils";

function isNonEmptyEntry(e: {
  rawContent: string | null;
  cleanedContent: string | null;
  chapterTitle: string | null;
  highlightLine: string | null;
  photoR2Key: string | null;
  audioR2Key: string | null;
  mood: string | null;
  isClosed: number;
}): boolean {
  return (
    Boolean(e.rawContent?.trim()) ||
    Boolean(e.cleanedContent?.trim()) ||
    Boolean(e.chapterTitle?.trim()) ||
    Boolean(e.highlightLine?.trim()) ||
    Boolean(e.photoR2Key) ||
    Boolean(e.audioR2Key) ||
    Boolean(e.mood) ||
    e.isClosed === 1
  );
}

function parseTags(json: string | null): string[] {
  if (!json) return [];
  try {
    const parsed = JSON.parse(json);
    return Array.isArray(parsed) ? parsed.filter((t) => typeof t === "string") : [];
  } catch {
    return [];
  }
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

    const [monthRows, allUserRows] = await Promise.all([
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
        .select({
          rawContent: journalEntries.rawContent,
          cleanedContent: journalEntries.cleanedContent,
          chapterTitle: journalEntries.chapterTitle,
          highlightLine: journalEntries.highlightLine,
          photoR2Key: journalEntries.photoR2Key,
          audioR2Key: journalEntries.audioR2Key,
          mood: journalEntries.mood,
          isClosed: journalEntries.isClosed,
        })
        .from(journalEntries)
        .where(eq(journalEntries.userId, session.user.id)),
    ]);

    const totalPagesWritten = allUserRows.filter(isNonEmptyEntry).length;

    const nonEmptyMonthRows = monthRows.filter(isNonEmptyEntry);
    const entryDates = nonEmptyMonthRows.map((r) => r.entryDate);

    const completedTasksByDate = new Map<string, number>();
    if (entryDates.length > 0) {
      const completedTasks = await db
        .select({ taskDate: tasks.taskDate })
        .from(tasks)
        .where(
          and(
            eq(tasks.userId, session.user.id),
            eq(tasks.isCompleted, 1),
            inArray(tasks.taskDate, entryDates)
          )
        );
      for (const t of completedTasks) {
        completedTasksByDate.set(
          t.taskDate,
          (completedTasksByDate.get(t.taskDate) ?? 0) + 1
        );
      }
    }

    const entries = nonEmptyMonthRows.map((r) => {
      const text = (r.cleanedContent || r.rawContent || "").trim();
      const preview =
        text.length > 120 ? `${text.slice(0, 117).trimEnd()}...` : text;
      return {
        id: r.id,
        entry_date: r.entryDate,
        chapter_title: r.chapterTitle,
        mood: r.mood,
        highlight_line: r.highlightLine,
        photo_url: r.photoR2Key ? `/api/media/${r.photoR2Key}` : null,
        audio_url: r.audioR2Key ? `/api/media/${r.audioR2Key}` : null,
        has_audio: Boolean(r.audioR2Key),
        audio_duration_sec: r.audioDurationSec,
        is_closed: r.isClosed,
        silent_paper: r.silentPaper,
        preview,
        raw_content: r.rawContent,
        cleaned_content: r.cleanedContent,
        activity_tags: parseTags(r.activityTagsJson),
        completed_tasks_count: completedTasksByDate.get(r.entryDate) ?? 0,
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
      { error: "Failed to load Life Book calendar." },
      { status: 500 }
    );
  }
}
