import { NextResponse } from "next/server";
import { and, asc, eq, gte, lte } from "drizzle-orm";
import { getDb } from "@/db";
import { habitLogs, habits, journalEntries } from "@/db/schema";
import { requireUserSession } from "@/lib/server-session";
import { getLocalMonthKey, isValidMonthKey } from "@/lib/date-utils";
import { isNonEmptyEntryRow } from "@/lib/achievements";
import { serializeBookEntry } from "@/lib/book-entry-serializer";

export async function GET(request: Request) {
  try {
    const session = await requireUserSession();
    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const monthParam = searchParams.get("month");
    const month = isValidMonthKey(monthParam)
      ? monthParam
      : getLocalMonthKey();

    const monthStart = `${month}-01`;
    const monthEnd = `${month}-31`;

    const db = await getDb();

    const [monthRows, allUserRows, userHabits, monthHabitLogs] =
      await Promise.all([
        db
          .select()
          .from(journalEntries)
          .where(
            and(
              eq(journalEntries.userId, session.user.id),
              gte(journalEntries.entryDate, monthStart),
              lte(journalEntries.entryDate, monthEnd)
            )
          )
          .orderBy(asc(journalEntries.entryDate)),
        db
          .select()
          .from(journalEntries)
          .where(eq(journalEntries.userId, session.user.id)),
        db
          .select()
          .from(habits)
          .where(
            and(eq(habits.userId, session.user.id), eq(habits.isArchived, 0))
          ),
        db
          .select()
          .from(habitLogs)
          .where(
            and(
              eq(habitLogs.userId, session.user.id),
              gte(habitLogs.logDate, monthStart),
              lte(habitLogs.logDate, monthEnd),
              eq(habitLogs.isCompleted, 1)
            )
          ),
      ]);

    const totalPagesWritten = allUserRows.filter(isNonEmptyEntryRow).length;

    const habitMap = new Map(userHabits.map((h) => [h.id, h]));
    const completedHabitIdsByDate = new Map<string, Set<string>>();
    for (const log of monthHabitLogs) {
      if (!completedHabitIdsByDate.has(log.logDate)) {
        completedHabitIdsByDate.set(log.logDate, new Set());
      }
      completedHabitIdsByDate.get(log.logDate)!.add(log.habitId);
    }

    const entryByDate = new Map(monthRows.map((r) => [r.entryDate, r]));
    const allDates = new Set<string>([
      ...monthRows.filter(isNonEmptyEntryRow).map((r) => r.entryDate),
      ...completedHabitIdsByDate.keys(),
    ]);

    const entries = Array.from(allDates)
      .sort()
      .map((dateKey) =>
        serializeBookEntry({
          dateKey,
          row: entryByDate.get(dateKey),
          userHabits,
          habitMap,
          completedIds: completedHabitIdsByDate.get(dateKey) ?? new Set(),
        })
      );

    return NextResponse.json({
      month,
      total_pages_written: totalPagesWritten,
      entries,
    });
  } catch (error) {
    console.error("GET /api/book/calendar failed:", error);
    return NextResponse.json(
      { error: "Failed to load calendar." },
      { status: 500 }
    );
  }
}
