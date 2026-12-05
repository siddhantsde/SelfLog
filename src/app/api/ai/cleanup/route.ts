import { NextResponse } from "next/server";
import { and, eq } from "drizzle-orm";
import { getDb } from "@/db";
import { journalEntries } from "@/db/schema";
import { isValidDateKey, requireUserSession } from "@/lib/server-session";
import { checkAiAccess, cleanUpJournalText, logAiUsage } from "@/lib/ai";

export async function POST(request: Request) {
  try {
    const session = await requireUserSession();
    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = (await request.json()) as { date?: string };
    if (!isValidDateKey(body.date)) {
      return NextResponse.json(
        { error: "Valid date (YYYY-MM-DD) is required." },
        { status: 400 }
      );
    }

    const db = await getDb();
    const rows = await db
      .select()
      .from(journalEntries)
      .where(
        and(
          eq(journalEntries.userId, session.user.id),
          eq(journalEntries.entryDate, body.date)
        )
      )
      .limit(1);

    const entry = rows[0];
    if (!entry || !entry.rawContent?.trim()) {
      return NextResponse.json(
        { error: "Write or record a few words first before cleaning up." },
        { status: 400 }
      );
    }

    const access = await checkAiAccess(db, session.user.id, entry.silentPaper);
    if (!access.allowed) {
      return NextResponse.json(
        { error: access.message },
        { status: access.reason === "rate_limit" ? 429 : 403 }
      );
    }

    const needsTitle = !entry.chapterTitle?.trim();
    const result = await cleanUpJournalText(entry.rawContent, needsTitle);
    await logAiUsage(db, session.user.id, "clean_up");

    await db
      .update(journalEntries)
      .set({
        cleanedContent: result.cleaned_content,
        chapterTitle: needsTitle
          ? result.chapter_title || entry.chapterTitle
          : entry.chapterTitle,
        updatedAt: Date.now(),
      })
      .where(
        and(
          eq(journalEntries.id, entry.id),
          eq(journalEntries.userId, session.user.id)
        )
      );

    const updated = await db
      .select()
      .from(journalEntries)
      .where(
        and(
          eq(journalEntries.id, entry.id),
          eq(journalEntries.userId, session.user.id)
        )
      )
      .limit(1);

    return NextResponse.json({
      ok: true,
      entry: updated[0],
    });
  } catch (error) {
    console.error("POST /api/ai/cleanup failed:", error);
    const debugMsg =
      process.env.NODE_ENV === "development" && error instanceof Error
        ? ` (${error.message})`
        : "";
    return NextResponse.json(
      {
        error: `Could not tidy your entry right now. Please try again.${debugMsg}`,
      },
      { status: 500 }
    );
  }
}
