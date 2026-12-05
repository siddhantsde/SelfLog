import { NextResponse } from "next/server";
import { asc, eq } from "drizzle-orm";
import { getDb } from "@/db";
import { journalEntries, tasks, weeklyLetters } from "@/db/schema";
import { requireUserSession } from "@/lib/server-session";

export async function GET() {
  try {
    const session = await requireUserSession();
    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const db = await getDb();
    const [entries, allTasks, letters] = await Promise.all([
      db
        .select()
        .from(journalEntries)
        .where(eq(journalEntries.userId, session.user.id))
        .orderBy(asc(journalEntries.entryDate)),
      db
        .select()
        .from(tasks)
        .where(eq(tasks.userId, session.user.id))
        .orderBy(asc(tasks.taskDate), asc(tasks.sortOrder)),
      db
        .select()
        .from(weeklyLetters)
        .where(eq(weeklyLetters.userId, session.user.id))
        .orderBy(asc(weeklyLetters.weekStartDate)),
    ]);

    return NextResponse.json({
      exported_at: new Date().toISOString(),
      user: {
        name: session.user.name,
        email: session.user.email,
      },
      journal_entries: entries,
      tasks: allTasks,
      weekly_letters: letters,
    });
  } catch (error) {
    console.error("GET /api/export failed:", error);
    return NextResponse.json(
      { error: "Failed to export your data." },
      { status: 500 }
    );
  }
}
