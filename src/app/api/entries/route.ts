import { NextResponse } from "next/server";
import { and, asc, desc, eq, gte, lte } from "drizzle-orm";
import { getDb } from "@/db";
import { journalEntries, tasks, userSettings } from "@/db/schema";
import { isValidDateKey, requireUserSession } from "@/lib/server-session";
import {
  addDaysToDateKey,
  getWeekDatesForDateKey,
} from "@/lib/date-utils";

export async function GET(request: Request) {
  try {
    const session = await requireUserSession();
    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const dateParam = searchParams.get("date");
    const date = isValidDateKey(dateParam)
      ? dateParam
      : new Date().toISOString().slice(0, 10);

    const tomorrow = addDaysToDateKey(date, 1);
    const weekDates = getWeekDatesForDateKey(date);
    const weekStart = weekDates[0].dateKey;
    const weekEnd = weekDates[6].dateKey;

    const db = await getDb();

    const [entryRows, todayTasks, tomorrowTasks, weekEntryRows, settingsRows] =
      await Promise.all([
        db
          .select()
          .from(journalEntries)
          .where(
            and(
              eq(journalEntries.userId, session.user.id),
              eq(journalEntries.entryDate, date)
            )
          )
          .limit(1),
        db
          .select()
          .from(tasks)
          .where(
            and(
              eq(tasks.userId, session.user.id),
              eq(tasks.taskDate, date)
            )
          )
          .orderBy(desc(tasks.isTopThree), asc(tasks.sortOrder), asc(tasks.createdAt)),
        db
          .select()
          .from(tasks)
          .where(
            and(
              eq(tasks.userId, session.user.id),
              eq(tasks.taskDate, tomorrow)
            )
          )
          .orderBy(desc(tasks.isTopThree), asc(tasks.sortOrder), asc(tasks.createdAt)),
        db
          .select({
            entryDate: journalEntries.entryDate,
            rawContent: journalEntries.rawContent,
            chapterTitle: journalEntries.chapterTitle,
            highlightLine: journalEntries.highlightLine,
            photoR2Key: journalEntries.photoR2Key,
            audioR2Key: journalEntries.audioR2Key,
            mood: journalEntries.mood,
            isClosed: journalEntries.isClosed,
          })
          .from(journalEntries)
          .where(
            and(
              eq(journalEntries.userId, session.user.id),
              gte(journalEntries.entryDate, weekStart),
              lte(journalEntries.entryDate, weekEnd)
            )
          ),
        db
          .select({ globalSilentPaper: userSettings.globalSilentPaper })
          .from(userSettings)
          .where(eq(userSettings.userId, session.user.id))
          .limit(1),
      ]);

    const savedDates = weekEntryRows
      .filter(
        (r) =>
          Boolean(r.rawContent?.trim()) ||
          Boolean(r.chapterTitle?.trim()) ||
          Boolean(r.highlightLine?.trim()) ||
          Boolean(r.photoR2Key) ||
          Boolean(r.audioR2Key) ||
          Boolean(r.mood) ||
          r.isClosed === 1
      )
      .map((r) => r.entryDate);

    return NextResponse.json({
      entry: entryRows[0] ?? null,
      todayTasks,
      tomorrowTasks,
      savedDates,
      globalSilentPaper: settingsRows[0]?.globalSilentPaper === 1,
    });
  } catch (error) {
    console.error("GET /api/entries failed:", error);
    return NextResponse.json(
      { error: "Failed to load journal entry." },
      { status: 500 }
    );
  }
}

export async function PUT(request: Request) {
  try {
    const session = await requireUserSession();
    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = (await request.json()) as {
      entryDate?: string;
      chapterTitle?: string | null;
      rawContent?: string | null;
      highlightLine?: string | null;
      mood?: string | null;
      activityTagsJson?: string | null;
      silentPaper?: number;
    };

    if (!isValidDateKey(body.entryDate)) {
      return NextResponse.json(
        { error: "Valid entryDate (YYYY-MM-DD) is required." },
        { status: 400 }
      );
    }

    const db = await getDb();
    const now = Date.now();
    const entryDate = body.entryDate;

    const existing = await db
      .select()
      .from(journalEntries)
      .where(
        and(
          eq(journalEntries.userId, session.user.id),
          eq(journalEntries.entryDate, entryDate)
        )
      )
      .limit(1);

    const silentPaperVal = body.silentPaper === 1 ? 1 : 0;
    const tagsJson = body.activityTagsJson ?? "[]";

    if (existing.length > 0) {
      await db
        .update(journalEntries)
        .set({
          chapterTitle: body.chapterTitle ?? null,
          rawContent: body.rawContent ?? null,
          highlightLine: body.highlightLine ?? null,
          mood: body.mood ?? null,
          activityTagsJson: tagsJson,
          silentPaper: silentPaperVal,
          updatedAt: now,
        })
        .where(
          and(
            eq(journalEntries.id, existing[0].id),
            eq(journalEntries.userId, session.user.id)
          )
        );

      const updated = await db
        .select()
        .from(journalEntries)
        .where(
          and(
            eq(journalEntries.id, existing[0].id),
            eq(journalEntries.userId, session.user.id)
          )
        )
        .limit(1);

      return NextResponse.json({ ok: true, entry: updated[0] });
    } else {
      const id = crypto.randomUUID();
      await db.insert(journalEntries).values({
        id,
        userId: session.user.id,
        entryDate,
        chapterTitle: body.chapterTitle ?? null,
        rawContent: body.rawContent ?? null,
        highlightLine: body.highlightLine ?? null,
        mood: body.mood ?? null,
        activityTagsJson: tagsJson,
        silentPaper: silentPaperVal,
        isClosed: 0,
        createdAt: now,
        updatedAt: now,
      });

      const created = await db
        .select()
        .from(journalEntries)
        .where(
          and(
            eq(journalEntries.id, id),
            eq(journalEntries.userId, session.user.id)
          )
        )
        .limit(1);

      return NextResponse.json({ ok: true, entry: created[0] });
    }
  } catch (error) {
    console.error("PUT /api/entries failed:", error);
    return NextResponse.json(
      { error: "Failed to save journal entry." },
      { status: 500 }
    );
  }
}
