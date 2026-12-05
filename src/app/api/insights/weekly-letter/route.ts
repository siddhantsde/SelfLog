import { NextResponse } from "next/server";
import { and, asc, eq, gte, lte } from "drizzle-orm";
import { getDb } from "@/db";
import { journalEntries, tasks, weeklyLetters } from "@/db/schema";
import { requireUserSession } from "@/lib/server-session";
import { addDaysToDateKey, getWeekDatesForDateKey } from "@/lib/date-utils";
import { checkAiAccess, generateWeeklyLetter, logAiUsage } from "@/lib/ai";

function parseTags(json: string | null): string[] {
  if (!json) return [];
  try {
    const parsed = JSON.parse(json);
    return Array.isArray(parsed) ? parsed.filter((t) => typeof t === "string") : [];
  } catch {
    return [];
  }
}

export async function POST() {
  try {
    const session = await requireUserSession();
    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const db = await getDb();
    const access = await checkAiAccess(db, session.user.id, 0);
    if (!access.allowed) {
      return NextResponse.json(
        { error: access.message },
        { status: access.reason === "rate_limit" ? 429 : 403 }
      );
    }

    const today = new Date().toISOString().slice(0, 10);
    const sevenDaysAgo = addDaysToDateKey(today, -6);
    const weekDates = getWeekDatesForDateKey(today);
    const weekStartDate = weekDates[0].dateKey;

    const [weekEntries, weekTasks] = await Promise.all([
      db
        .select()
        .from(journalEntries)
        .where(
          and(
            eq(journalEntries.userId, session.user.id),
            eq(journalEntries.silentPaper, 0),
            gte(journalEntries.entryDate, sevenDaysAgo),
            lte(journalEntries.entryDate, today)
          )
        )
        .orderBy(asc(journalEntries.entryDate)),
      db
        .select({ isCompleted: tasks.isCompleted })
        .from(tasks)
        .where(
          and(
            eq(tasks.userId, session.user.id),
            gte(tasks.taskDate, sevenDaysAgo),
            lte(tasks.taskDate, today)
          )
        ),
    ]);

    const nonEmptyEntries = weekEntries.filter(
      (e) =>
        Boolean(e.rawContent?.trim()) ||
        Boolean(e.cleanedContent?.trim()) ||
        Boolean(e.chapterTitle?.trim()) ||
        Boolean(e.highlightLine?.trim()) ||
        Boolean(e.mood)
    );

    if (nonEmptyEntries.length === 0) {
      return NextResponse.json({
        empty: true,
        message:
          "Write or talk at least 1 page this week to receive your Sunday Life Letter.",
      });
    }

    const tasksTotal = weekTasks.length;
    const tasksCompleted = weekTasks.filter((t) => t.isCompleted === 1).length;

    const aiLetter = await generateWeeklyLetter({
      entries: nonEmptyEntries.map((e) => {
        const text = (e.cleanedContent || e.rawContent || "").trim();
        return {
          entry_date: e.entryDate,
          chapter_title: e.chapterTitle,
          mood: e.mood,
          tags: parseTags(e.activityTagsJson),
          highlight_line: e.highlightLine,
          snippet: text.length > 400 ? `${text.slice(0, 397)}...` : text,
        };
      }),
      tasksCompleted,
      tasksTotal,
    });

    await logAiUsage(db, session.user.id, "sunday_letter");

    const existingLetter = await db
      .select({ id: weeklyLetters.id })
      .from(weeklyLetters)
      .where(
        and(
          eq(weeklyLetters.userId, session.user.id),
          eq(weeklyLetters.weekStartDate, weekStartDate)
        )
      )
      .limit(1);

    const now = Date.now();
    let letterId: string;

    if (existingLetter.length > 0) {
      letterId = existingLetter[0].id;
      await db
        .update(weeklyLetters)
        .set({
          headline: aiLetter.headline,
          narrativeBody: aiLetter.narrative_body,
          bestDayDate: aiLetter.best_day_date,
          energyPattern: aiLetter.energy_pattern,
          tasksCompletedCount: tasksCompleted,
          pagesWrittenCount: nonEmptyEntries.length,
        })
        .where(
          and(
            eq(weeklyLetters.id, letterId),
            eq(weeklyLetters.userId, session.user.id)
          )
        );
    } else {
      letterId = crypto.randomUUID();
      await db.insert(weeklyLetters).values({
        id: letterId,
        userId: session.user.id,
        weekStartDate,
        headline: aiLetter.headline,
        narrativeBody: aiLetter.narrative_body,
        bestDayDate: aiLetter.best_day_date,
        energyPattern: aiLetter.energy_pattern,
        tasksCompletedCount: tasksCompleted,
        pagesWrittenCount: nonEmptyEntries.length,
        createdAt: now,
      });
    }

    const saved = await db
      .select()
      .from(weeklyLetters)
      .where(
        and(
          eq(weeklyLetters.id, letterId),
          eq(weeklyLetters.userId, session.user.id)
        )
      )
      .limit(1);

    return NextResponse.json({
      empty: false,
      letter: saved[0],
    });
  } catch (error) {
    console.error("POST /api/insights/weekly-letter failed:", error);
    const debugMsg =
      process.env.NODE_ENV === "development" && error instanceof Error
        ? ` (${error.message})`
        : "";
    return NextResponse.json(
      { error: `Could not generate your Sunday Life Letter.${debugMsg}` },
      { status: 500 }
    );
  }
}
