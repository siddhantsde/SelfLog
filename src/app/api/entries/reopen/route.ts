import { NextResponse } from "next/server";
import { and, eq } from "drizzle-orm";
import { getDb } from "@/db";
import { journalEntries } from "@/db/schema";
import { isValidDateKey, requireUserSession } from "@/lib/server-session";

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
    await db
      .update(journalEntries)
      .set({
        isClosed: 0,
        closedAt: null,
        updatedAt: Date.now(),
      })
      .where(
        and(
          eq(journalEntries.userId, session.user.id),
          eq(journalEntries.entryDate, body.date)
        )
      );

    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("POST /api/entries/reopen failed:", error);
    return NextResponse.json(
      { error: "Failed to reopen page." },
      { status: 500 }
    );
  }
}
