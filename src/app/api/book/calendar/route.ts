import { NextResponse } from "next/server";
import { and, asc, eq, gte, lte } from "drizzle-orm";
import { getDb } from "@/db";
import { journalEntries } from "@/db/schema";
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

    const [monthRows, allUserRows] = await Promise.all([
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
    ]);

    const totalPagesWritten = allUserRows.filter(isNonEmptyEntryRow).length;

    const entries = monthRows
      .filter(isNonEmptyEntryRow)
      .map((row) =>
        serializeBookEntry({
          dateKey: row.entryDate,
          row,
          userHabits: [],
          habitMap: new Map(),
          completedIds: new Set(),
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
