import { NextResponse } from "next/server";
import { headers } from "next/headers";
import { eq, and } from "drizzle-orm";
import { getAuth } from "@/lib/auth";
import { getDb } from "@/db";
import { journalEntries } from "@/db/schema";

export async function POST(request: Request) {
  try {
    const auth = await getAuth();
    const session = await auth.api.getSession({
      headers: await headers(),
    });

    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = (await request.json()) as {
      content?: string;
      chapterTitle?: string;
      mood?: string;
      entryDate?: string;
    };

    const rawContent = (body.content || "").trim();
    if (!rawContent) {
      return NextResponse.json(
        { error: "Entry content is required." },
        { status: 400 }
      );
    }

    const entryDate =
      body.entryDate && /^\d{4}-\d{2}-\d{2}$/.test(body.entryDate)
        ? body.entryDate
        : new Date().toISOString().slice(0, 10);

    const db = await getDb();
    const now = Date.now();

    const existing = await db
      .select({ id: journalEntries.id })
      .from(journalEntries)
      .where(
        and(
          eq(journalEntries.userId, session.user.id),
          eq(journalEntries.entryDate, entryDate)
        )
      )
      .limit(1);

    if (existing.length > 0) {
      await db
        .update(journalEntries)
        .set({
          chapterTitle: body.chapterTitle || "A Quiet First Page",
          rawContent,
          mood: body.mood || "calm",
          updatedAt: now,
        })
        .where(
          and(
            eq(journalEntries.id, existing[0].id),
            eq(journalEntries.userId, session.user.id)
          )
        );
    } else {
      await db.insert(journalEntries).values({
        id: crypto.randomUUID(),
        userId: session.user.id,
        entryDate,
        chapterTitle: body.chapterTitle || "A Quiet First Page",
        rawContent,
        mood: body.mood || "calm",
        activityTagsJson: "[]",
        silentPaper: 0,
        isClosed: 0,
        createdAt: now,
        updatedAt: now,
      });
    }

    return NextResponse.json({ ok: true, entryDate });
  } catch (error) {
    console.error("Failed to save sandbox entry:", error);
    return NextResponse.json(
      { error: "Could not save your entry right now." },
      { status: 500 }
    );
  }
}
