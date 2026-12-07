import { NextResponse } from "next/server";
import { and, desc, eq, isNotNull } from "drizzle-orm";
import { getDb } from "@/db";
import { journalEntries } from "@/db/schema";
import { requireUserSession } from "@/lib/server-session";
import { stripHtmlToPlain } from "@/lib/book-entry-serializer";

export async function GET() {
  try {
    const session = await requireUserSession();
    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const db = await getDb();
    const rows = await db
      .select()
      .from(journalEntries)
      .where(
        and(
          eq(journalEntries.userId, session.user.id),
          isNotNull(journalEntries.audioR2Key)
        )
      )
      .orderBy(desc(journalEntries.entryDate));

    const voices = rows
      .filter((r) => Boolean(r.audioR2Key))
      .map((r) => {
        const plain = stripHtmlToPlain(r.cleanedContent || r.rawContent);
        const preview =
          plain.length > 150 ? `${plain.slice(0, 147).trimEnd()}...` : plain;
        return {
          id: r.id,
          entry_date: r.entryDate,
          chapter_title: r.chapterTitle,
          mood: r.mood,
          day_score: r.dayScore,
          audio_url: `/api/media/${r.audioR2Key}`,
          audio_duration_sec: r.audioDurationSec ?? 0,
          transcript_preview: preview,
          raw_content: r.rawContent,
          cleaned_content: r.cleanedContent,
          selfie_url: r.selfieR2Key ? `/api/media/${r.selfieR2Key}` : null,
          is_favorite: r.isFavorite,
        };
      });

    return NextResponse.json({ voices });
  } catch (error) {
    console.error("GET /api/book/voices failed:", error);
    return NextResponse.json(
      { error: "Failed to load voice memories." },
      { status: 500 }
    );
  }
}
