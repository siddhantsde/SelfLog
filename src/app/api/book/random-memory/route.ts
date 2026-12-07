import { NextResponse } from "next/server";
import { and, desc, eq } from "drizzle-orm";
import { getDb } from "@/db";
import { habitLogs, habits, journalEntries } from "@/db/schema";
import { requireUserSession } from "@/lib/server-session";
import {
  addDaysToDateKey,
  getLocalTodayKey,
  parseDateKeyUTC,
  shiftMonthKey,
} from "@/lib/date-utils";
import { isNonEmptyEntryRow } from "@/lib/achievements";
import { serializeBookEntry } from "@/lib/book-entry-serializer";

function shiftYear(dateKey: string, deltaYears: number): string {
  const [y, m, d] = dateKey.split("-").map(Number);
  const dt = new Date(Date.UTC(y + deltaYears, (m || 1) - 1, d || 1));
  const ny = dt.getUTCFullYear();
  const nm = String(dt.getUTCMonth() + 1).padStart(2, "0");
  const nd = String(dt.getUTCDate()).padStart(2, "0");
  return `${ny}-${nm}-${nd}`;
}

function shiftMonths(dateKey: string, deltaMonths: number): string {
  const [y, m, d] = dateKey.split("-").map(Number);
  const ym = shiftMonthKey(`${y}-${String(m).padStart(2, "0")}`, deltaMonths);
  return `${ym}-${String(d).padStart(2, "0")}`;
}

function getRelativeBadge(entryDate: string, todayKey: string): string {
  const entryMs = parseDateKeyUTC(entryDate).getTime();
  const todayMs = parseDateKeyUTC(todayKey).getTime();
  const diffDays = Math.round((todayMs - entryMs) / 86400000);
  if (diffDays === 365 || diffDays === 366) return "On this day · 1 year ago";
  if (diffDays >= 180 && diffDays <= 185) return "On this day · 6 months ago";
  if (diffDays >= 28 && diffDays <= 31) return "On this day · 1 month ago";
  if (diffDays === 7) return "On this day · 7 days ago";
  if (diffDays > 0 && diffDays <= 14) return `From ${diffDays} days ago`;
  return "Random memory";
}

export async function GET(request: Request) {
  try {
    const session = await requireUserSession();
    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const exclude = (searchParams.get("exclude") || "").trim();
    const todayParam = (searchParams.get("today") || "").trim();
    const mode = (searchParams.get("mode") || "").trim().toLowerCase();
    const todayKey = /^\d{4}-\d{2}-\d{2}$/.test(todayParam)
      ? todayParam
      : getLocalTodayKey();

    const db = await getDb();
    const [allRows, userHabits] = await Promise.all([
      db
        .select()
        .from(journalEntries)
        .where(eq(journalEntries.userId, session.user.id))
        .orderBy(desc(journalEntries.entryDate)),
      db
        .select()
        .from(habits)
        .where(
          and(eq(habits.userId, session.user.id), eq(habits.isArchived, 0))
        ),
    ]);

    const nonEmpty = allRows.filter(
      (r) => r.entryDate !== todayKey && isNonEmptyEntryRow(r)
    );
    if (nonEmpty.length === 0) {
      return NextResponse.json({
        entry: null,
        badge: null,
        has_anniversary: false,
      });
    }

    const anniversaryDates: Array<{ date: string; label: string }> = [
      { date: shiftYear(todayKey, -1), label: "On this day · 1 year ago" },
      { date: shiftMonths(todayKey, -6), label: "On this day · 6 months ago" },
      { date: shiftMonths(todayKey, -1), label: "On this day · 1 month ago" },
      { date: addDaysToDateKey(todayKey, -7), label: "On this day · 7 days ago" },
    ];

    const byDate = new Map(nonEmpty.map((r) => [r.entryDate, r]));
    const anniversaryHit = anniversaryDates.find((a) => byDate.has(a.date));

    let chosenRow = nonEmpty[0];
    let badge = "Random memory";

    if (mode !== "random" && anniversaryHit && anniversaryHit.date !== exclude) {
      chosenRow = byDate.get(anniversaryHit.date)!;
      badge = anniversaryHit.label;
    } else {
      const pool =
        nonEmpty.length > 1 && exclude
          ? nonEmpty.filter((r) => r.entryDate !== exclude)
          : nonEmpty;
      chosenRow = pool[Math.floor(Math.random() * pool.length)];
      badge = getRelativeBadge(chosenRow.entryDate, todayKey);
    }

    const logs = await db
      .select()
      .from(habitLogs)
      .where(
        and(
          eq(habitLogs.userId, session.user.id),
          eq(habitLogs.logDate, chosenRow.entryDate),
          eq(habitLogs.isCompleted, 1)
        )
      );

    const completedIds = new Set(logs.map((l) => l.habitId));
    const habitMap = new Map(userHabits.map((h) => [h.id, h]));

    const entry = serializeBookEntry({
      dateKey: chosenRow.entryDate,
      row: chosenRow,
      userHabits,
      habitMap,
      completedIds,
    });

    return NextResponse.json({
      entry,
      badge,
      has_anniversary: Boolean(anniversaryHit),
    });
  } catch (error) {
    console.error("GET /api/book/random-memory failed:", error);
    return NextResponse.json(
      { error: "Failed to load random memory." },
      { status: 500 }
    );
  }
}
