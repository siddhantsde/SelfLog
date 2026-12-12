import { NextResponse } from "next/server";
import { desc, eq } from "drizzle-orm";
import { getDb } from "@/db";
import { journalEntries } from "@/db/schema";
import { requireUserSession } from "@/lib/server-session";
import { isNonEmptyEntryRow } from "@/lib/achievements";
import {
  parseDiarySections,
  parseTags,
  serializeBookEntry,
  stripHtmlToPlain,
} from "@/lib/book-entry-serializer";

function matchesMoodFilter(entryMood: string | null, filter: string): boolean {
  const m = (entryMood || "").toLowerCase();
  if (!filter || filter === "all") return true;
  if (filter === "great") return m === "great" || m === "radiant";
  if (filter === "good") return m === "good" || m === "calm";
  if (filter === "low") return m === "low" || m === "heavy";
  if (filter === "tough") return m === "tough" || m === "stressed";
  return m === filter;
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
    const favoritesOnly = searchParams.get("favorites") === "1";
    const q = (searchParams.get("q") || "").trim().toLowerCase();
    const limit = Math.min(
      100,
      Math.max(1, Number(searchParams.get("limit") || 30))
    );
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
      return isNonEmptyEntryRow(r);
    });

    const filtered = nonEmpty.filter((r) => {
      if (favoritesOnly && r.isFavorite !== 1) return false;
      if (!matchesMoodFilter(r.mood, moodFilter)) return false;
      if (tagFilter) {
        const tags = parseTags(r.activityTagsJson);
        if (!tags.some((t) => t.toLowerCase() === tagFilter.toLowerCase())) {
          return false;
        }
      }
      if (q) {
        const ds = parseDiarySections(r.diarySectionsJson);
        const haystack = [
          r.chapterTitle || "",
          stripHtmlToPlain(r.rawContent),
          stripHtmlToPlain(r.cleanedContent),
          r.highlightLine || "",
          ds.win,
          ds.memories_today,
          ...ds.grateful,
        ]
          .join(" ")
          .toLowerCase();
        if (!haystack.includes(q)) return false;
      }
      return true;
    });

    const pageRows = filtered.slice(offset, offset + limit);

    const entries = pageRows.map((r) =>
      serializeBookEntry({
        dateKey: r.entryDate,
        row: r,
        userHabits: [],
        habitMap: new Map(),
        completedIds: new Set(),
      })
    );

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
