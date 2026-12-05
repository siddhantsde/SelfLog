import { NextResponse } from "next/server";
import { and, desc, eq, gte } from "drizzle-orm";
import { getDb } from "@/db";
import { journalEntries, tasks, userSettings, weeklyLetters } from "@/db/schema";
import { requireUserSession } from "@/lib/server-session";
import { addDaysToDateKey } from "@/lib/date-utils";

function isNonEmptyEntry(e: {
  rawContent: string | null;
  cleanedContent: string | null;
  chapterTitle: string | null;
  highlightLine: string | null;
  photoR2Key: string | null;
  audioR2Key: string | null;
  mood: string | null;
  isClosed: number;
}): boolean {
  return (
    Boolean(e.rawContent?.trim()) ||
    Boolean(e.cleanedContent?.trim()) ||
    Boolean(e.chapterTitle?.trim()) ||
    Boolean(e.highlightLine?.trim()) ||
    Boolean(e.photoR2Key) ||
    Boolean(e.audioR2Key) ||
    Boolean(e.mood) ||
    e.isClosed === 1
  );
}

function parseTags(json: string | null): string[] {
  if (!json) return [];
  try {
    const parsed = JSON.parse(json);
    return Array.isArray(parsed) ? parsed.filter((t) => typeof t === "string") : [];
  } catch {
    return [];
  }
}

export async function GET() {
  try {
    const session = await requireUserSession();
    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const today = new Date().toISOString().slice(0, 10);
    const thirtyDaysAgo = addDaysToDateKey(today, -29);
    const db = await getDb();

    const [allEntries, tasks30d, letters, settingsRows] = await Promise.all([
      db
        .select()
        .from(journalEntries)
        .where(eq(journalEntries.userId, session.user.id)),
      db
        .select({ isCompleted: tasks.isCompleted })
        .from(tasks)
        .where(
          and(
            eq(tasks.userId, session.user.id),
            gte(tasks.taskDate, thirtyDaysAgo)
          )
        ),
      db
        .select()
        .from(weeklyLetters)
        .where(eq(weeklyLetters.userId, session.user.id))
        .orderBy(desc(weeklyLetters.weekStartDate)),
      db
        .select({ globalSilentPaper: userSettings.globalSilentPaper })
        .from(userSettings)
        .where(eq(userSettings.userId, session.user.id))
        .limit(1),
    ]);

    const nonEmpty = allEntries.filter(isNonEmptyEntry);
    const totalPagesWritten = nonEmpty.length;

    const entries30d = nonEmpty.filter((e) => e.entryDate >= thirtyDaysAgo);
    const moodDistribution: Record<string, number> = {
      radiant: 0,
      calm: 0,
      okay: 0,
      heavy: 0,
      stressed: 0,
    };

    let moodLoggedCount = 0;
    let calmDaysCount = 0;
    for (const e of entries30d) {
      if (e.mood && e.mood in moodDistribution) {
        moodDistribution[e.mood] += 1;
        moodLoggedCount += 1;
        if (e.mood === "radiant" || e.mood === "calm") {
          calmDaysCount += 1;
        }
      }
    }

    const calmDaysPercent =
      moodLoggedCount > 0
        ? Math.round((calmDaysCount / moodLoggedCount) * 100)
        : 0;

    const tasksTotal30d = tasks30d.length;
    const tasksCompleted30d = tasks30d.filter((t) => t.isCompleted === 1).length;
    const tasksClosedPercent =
      tasksTotal30d > 0
        ? Math.round((tasksCompleted30d / tasksTotal30d) * 100)
        : 0;

    const tagCounts = new Map<string, number>();
    for (const e of nonEmpty) {
      for (const tag of parseTags(e.activityTagsJson)) {
        tagCounts.set(tag, (tagCounts.get(tag) ?? 0) + 1);
      }
    }
    const topThemes = Array.from(tagCounts.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 5)
      .map(([tag, count]) => ({ tag, count }));

    return NextResponse.json({
      total_pages_written: totalPagesWritten,
      calm_days_percent: calmDaysPercent,
      calm_days_count: calmDaysCount,
      mood_logged_30d: moodLoggedCount,
      mood_distribution: moodDistribution,
      tasks_closed_percent: tasksClosedPercent,
      tasks_completed_30d: tasksCompleted30d,
      tasks_total_30d: tasksTotal30d,
      top_themes: topThemes,
      latest_letter: letters[0] ?? null,
      letters,
      global_silent_paper: settingsRows[0]?.globalSilentPaper === 1,
    });
  } catch (error) {
    console.error("GET /api/insights/overview failed:", error);
    return NextResponse.json(
      { error: "Failed to load insights overview." },
      { status: 500 }
    );
  }
}
