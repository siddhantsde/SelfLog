import { NextResponse } from "next/server";
import { and, eq } from "drizzle-orm";
import { getDb } from "@/db";
import { journalEntries } from "@/db/schema";
import { requireUserSession } from "@/lib/server-session";

export async function POST(request: Request) {
  try {
    const session = await requireUserSession();
    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = (await request.json().catch(() => ({}))) as { date?: string };
    const dateKey = typeof body.date === "string" ? body.date.trim() : "";
    if (!/^\d{4}-\d{2}-\d{2}$/.test(dateKey)) {
      return NextResponse.json(
        { error: "Valid date (YYYY-MM-DD) is required." },
        { status: 400 }
      );
    }

    const db = await getDb();
    const existing = await db
      .select()
      .from(journalEntries)
      .where(
        and(
          eq(journalEntries.userId, session.user.id),
          eq(journalEntries.entryDate, dateKey)
        )
      )
      .limit(1);

    const now = Date.now();
    if (existing.length === 0) {
      await db.insert(journalEntries).values({
        id: crypto.randomUUID(),
        userId: session.user.id,
        entryDate: dateKey,
        isFavorite: 1,
        emotionsJson: "[]",
        diarySectionsJson: "{}",
        silentPaper: 0,
        isClosed: 0,
        createdAt: now,
        updatedAt: now,
      });
      return NextResponse.json({ ok: true, date: dateKey, is_favorite: 1 });
    }

    const nextFav = existing[0].isFavorite === 1 ? 0 : 1;
    await db
      .update(journalEntries)
      .set({ isFavorite: nextFav, updatedAt: now })
      .where(
        and(
          eq(journalEntries.id, existing[0].id),
          eq(journalEntries.userId, session.user.id)
        )
      );

    return NextResponse.json({ ok: true, date: dateKey, is_favorite: nextFav });
  } catch (error) {
    console.error("POST /api/journal/favorite failed:", error);
    return NextResponse.json(
      { error: "Failed to toggle favorite." },
      { status: 500 }
    );
  }
}
