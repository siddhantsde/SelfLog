import { NextResponse } from "next/server";
import { and, asc, eq, inArray, lt } from "drizzle-orm";
import { getDb } from "@/db";
import { journalEntries } from "@/db/schema";
import { isValidDateKey, requireUserSession } from "@/lib/server-session";
import {
  addDaysToDateKey,
  subtractMonthsFromDateKey,
} from "@/lib/date-utils";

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

    const candidates: Array<{ dateKey: string; label: string }> = [
      { dateKey: subtractMonthsFromDateKey(date, 12), label: "1 Year Ago" },
      { dateKey: subtractMonthsFromDateKey(date, 6), label: "6 Months Ago" },
      { dateKey: subtractMonthsFromDateKey(date, 1), label: "1 Month Ago" },
      { dateKey: addDaysToDateKey(date, -7), label: "7 Days Ago" },
    ];

    const db = await getDb();
    const candidateDates = candidates.map((c) => c.dateKey);

    const matchedRows = await db
      .select()
      .from(journalEntries)
      .where(
        and(
          eq(journalEntries.userId, session.user.id),
          inArray(journalEntries.entryDate, candidateDates)
        )
      );

    let chosen: { row: typeof journalEntries.$inferSelect; label: string } | null =
      null;

    for (const c of candidates) {
      const found = matchedRows.find(
        (r) =>
          r.entryDate === c.dateKey &&
          (Boolean(r.rawContent?.trim()) ||
            Boolean(r.cleanedContent?.trim()) ||
            Boolean(r.chapterTitle?.trim()) ||
            Boolean(r.highlightLine?.trim()) ||
            Boolean(r.photoR2Key) ||
            Boolean(r.audioR2Key))
      );
      if (found) {
        chosen = { row: found, label: c.label };
        break;
      }
    }

    if (!chosen) {
      const earlierRows = await db
        .select()
        .from(journalEntries)
        .where(
          and(
            eq(journalEntries.userId, session.user.id),
            lt(journalEntries.entryDate, date)
          )
        )
        .orderBy(asc(journalEntries.entryDate))
        .limit(10);

      const firstNonEmpty = earlierRows.find(
        (r) =>
          Boolean(r.rawContent?.trim()) ||
          Boolean(r.cleanedContent?.trim()) ||
          Boolean(r.chapterTitle?.trim()) ||
          Boolean(r.highlightLine?.trim()) ||
          Boolean(r.photoR2Key) ||
          Boolean(r.audioR2Key)
      );

      if (firstNonEmpty) {
        chosen = { row: firstNonEmpty, label: "From an Earlier Page" };
      }
    }

    if (!chosen) {
      return NextResponse.json({ memory: null });
    }

    const r = chosen.row;
    const text = (r.cleanedContent || r.rawContent || r.highlightLine || "").trim();
    const snippet =
      text.length > 160 ? `${text.slice(0, 157).trimEnd()}...` : text;

    let firstPhotoUrl: string | null = r.photoR2Key
      ? `/api/media/${r.photoR2Key}`
      : null;
    if (!firstPhotoUrl && r.photoKeysJson) {
      try {
        const parsed = JSON.parse(r.photoKeysJson);
        if (Array.isArray(parsed) && parsed[0]?.key) {
          firstPhotoUrl = `/api/media/${parsed[0].key}`;
        }
      } catch {
        // ignore
      }
    }

    return NextResponse.json({
      memory: {
        id: r.id,
        entry_date: r.entryDate,
        label: chosen.label,
        chapter_title: r.chapterTitle,
        snippet,
        selfie_url: r.selfieR2Key ? `/api/media/${r.selfieR2Key}` : null,
        photo_url: firstPhotoUrl || (r.selfieR2Key ? `/api/media/${r.selfieR2Key}` : null),
        audio_url: r.audioR2Key ? `/api/media/${r.audioR2Key}` : null,
        audio_duration_sec: r.audioDurationSec,
      },
    });
  } catch (error) {
    console.error("GET /api/book/on-this-day failed:", error);
    return NextResponse.json(
      { error: "Failed to load On This Day memory." },
      { status: 500 }
    );
  }
}
