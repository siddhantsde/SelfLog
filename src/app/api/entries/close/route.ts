import { NextResponse } from "next/server";
import { and, eq } from "drizzle-orm";
import { getDb } from "@/db";
import { journalEntries, tasks } from "@/db/schema";
import { isValidDateKey, requireUserSession } from "@/lib/server-session";
import { addDaysToDateKey } from "@/lib/date-utils";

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

    const entryDate = body.date;
    const tomorrow = addDaysToDateKey(entryDate, 1);
    const now = Date.now();
    const db = await getDb();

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
          isClosed: 1,
          closedAt: now,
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
        isClosed: 1,
        closedAt: now,
        activityTagsJson: "[]",
        silentPaper: 0,
        createdAt: now,
        updatedAt: now,
      });
    }

    const incompleteTasks = await db
      .select({ id: tasks.id })
      .from(tasks)
      .where(
        and(
          eq(tasks.userId, session.user.id),
          eq(tasks.taskDate, entryDate),
          eq(tasks.isCompleted, 0)
        )
      );

    if (incompleteTasks.length > 0) {
      await db
        .update(tasks)
        .set({
          taskDate: tomorrow,
          rolledOverFrom: entryDate,
          updatedAt: now,
        })
        .where(
          and(
            eq(tasks.userId, session.user.id),
            eq(tasks.taskDate, entryDate),
            eq(tasks.isCompleted, 0)
          )
        );
    }

    return NextResponse.json({
      ok: true,
      closedAt: now,
      rolledOverCount: incompleteTasks.length,
    });
  } catch (error) {
    console.error("POST /api/entries/close failed:", error);
    return NextResponse.json(
      { error: "Failed to close today's page." },
      { status: 500 }
    );
  }
}
