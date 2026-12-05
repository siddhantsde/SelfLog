import { NextResponse } from "next/server";
import { and, desc, eq, inArray } from "drizzle-orm";
import { getDb } from "@/db";
import { journalEntries, tasks } from "@/db/schema";
import { requireUserSession } from "@/lib/server-session";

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
    const moodFilter = (searchParams.get("mood") || "").trim().toLowerCase();
    const tagFilter = (searchParams.get("tag") || "").trim();
    const q = (searchParams.get("q") || "").trim().toLowerCase();
    const limit = Math.min(100, Math.max(1, Number(searchParams.get("limit") || 30)));
    const offset = Math.max(0, Number(searchParams.get("offset") || 0));

    const db = await getDb();
    const allRows = await db
      .select()
      .from(journalEntries)
      .where(eq(journalEntries.userId, session.user.id))
      .orderBy(desc(journalEntries.entryDate));

    const tagSet = new Set<string>();
    const nonEmpty = allRows.filter((r) => {
      const tags = parseTags(r.activityTagsJson);
      tags.forEach((t) => tagSet.add(t));
      return (
        Boolean(r.rawContent?.trim()) ||
        Boolean(r.cleanedContent?.trim()) ||
        Boolean(r.chapterTitle?.trim()) ||
        Boolean(r.highlightLine?.trim()) ||
        Boolean(r.photoR2Key) ||
        Boolean(r.audioR2Key) ||
        Boolean(r.mood) ||
        r.isClosed === 1
      );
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

    const completedTasksByDate = new Map<string, number>();
    if (dates.length > 0) {
      const completedTasks = await db
        .select({ taskDate: tasks.taskDate })
        .from(tasks)
        .where(
          and(
            eq(tasks.userId, session.user.id),
            eq(tasks.isCompleted, 1),
            inArray(tasks.taskDate, dates)
          )
        );
      for (const t of completedTasks) {
        completedTasksByDate.set(
          t.taskDate,
          (completedTasksByDate.get(t.taskDate) ?? 0) + 1
        );
      }
    }

    const entries = pageRows.map((r) => ({
      id: r.id,
      entry_date: r.entryDate,
      chapter_title: r.chapterTitle,
      raw_content: r.rawContent,
      cleaned_content: r.cleanedContent,
      highlight_line: r.highlightLine,
      mood: r.mood,
      activity_tags: parseTags(r.activityTagsJson),
      photo_url: r.photoR2Key ? `/api/media/${r.photoR2Key}` : null,
      audio_url: r.audioR2Key ? `/api/media/${r.audioR2Key}` : null,
      has_audio: Boolean(r.audioR2Key),
      audio_duration_sec: r.audioDurationSec,
      silent_paper: r.silentPaper,
      is_closed: r.isClosed,
      completed_tasks_count: completedTasksByDate.get(r.entryDate) ?? 0,
    }));

    return NextResponse.json({
      entries,
      total: filtered.length,
      hasMore: offset + limit < filtered.length,
      availableTags: Array.from(tagSet).sort(),
    });
  } catch (error) {
    console.error("GET /api/book/entries failed:", error);
    return NextResponse.json(
      { error: "Failed to load Life Book entries." },
      { status: 500 }
    );
  }
}
