import { NextResponse } from "next/server";
import { and, asc, eq } from "drizzle-orm";
import { getDb } from "@/db";
import {
  habitLogs,
  habits,
  journalEntries,
  userAchievements,
  userSettings,
} from "@/db/schema";
import { isValidDateKey, requireUserSession } from "@/lib/server-session";
import {
  ACHIEVEMENT_MAP,
  calculateStreaks,
  isHabitScheduledForDate,
  isNonEmptyEntryRow,
} from "@/lib/achievements";
import { ALL_MODULE_KEYS } from "@/lib/journal-modules";

export async function GET(request: Request) {
  try {
    const session = await requireUserSession();
    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const dateParam = searchParams.get("date");
    const todayKey = isValidDateKey(dateParam)
      ? dateParam
      : new Date().toISOString().slice(0, 10);

    const db = await getDb();

    const [
      allEntries,
      userHabits,
      todayLogs,
      allCompletedLogs,
      settingsRows,
      unlockedRows,
    ] = await Promise.all([
      db
        .select()
        .from(journalEntries)
        .where(eq(journalEntries.userId, session.user.id)),
      db
        .select()
        .from(habits)
        .where(
          and(eq(habits.userId, session.user.id), eq(habits.isArchived, 0))
        )
        .orderBy(asc(habits.sortOrder), asc(habits.createdAt)),
      db
        .select()
        .from(habitLogs)
        .where(
          and(
            eq(habitLogs.userId, session.user.id),
            eq(habitLogs.logDate, todayKey)
          )
        ),
      db
        .select({ logDate: habitLogs.logDate, isCompleted: habitLogs.isCompleted })
        .from(habitLogs)
        .where(eq(habitLogs.userId, session.user.id)),
      db
        .select()
        .from(userSettings)
        .where(eq(userSettings.userId, session.user.id))
        .limit(1),
      db
        .select()
        .from(userAchievements)
        .where(eq(userAchievements.userId, session.user.id)),
    ]);

    const nonEmptyEntries = allEntries.filter(isNonEmptyEntryRow);
    const todayEntryRow =
      allEntries.find((e) => e.entryDate === todayKey) ?? null;

    const activeDates = new Set<string>();
    for (const e of nonEmptyEntries) activeDates.add(e.entryDate);
    for (const l of allCompletedLogs) {
      if (l.isCompleted === 1) activeDates.add(l.logDate);
    }

    const freezesAvailable = settingsRows[0]?.streakFreezesAvailable ?? 1;
    const { currentStreak, bestStreak } = calculateStreaks(
      activeDates,
      todayKey,
      freezesAvailable
    );

    const completedMap = new Set(
      todayLogs.filter((l) => l.isCompleted === 1).map((l) => l.habitId)
    );

    const todayHabits = userHabits
      .filter((h) => isHabitScheduledForDate(h, todayKey))
      .map((h) => ({
        id: h.id,
        name: h.name,
        emoji: h.emoji,
        color_tint: h.colorTint,
        frequency_type: h.frequencyType,
        is_completed: completedMap.has(h.id) ? 1 : 0,
      }));

    const unlockedBadges = unlockedRows
      .map((r) => {
        const def = ACHIEVEMENT_MAP.get(r.badgeKey);
        return def
          ? {
              key: def.key,
              title: def.title,
              emoji: def.emoji,
              description: def.description,
              unlocked_at: r.unlockedAt,
            }
          : null;
      })
      .filter(Boolean);

    const unlockedKeys = new Set(unlockedRows.map((r) => r.badgeKey));
    const nextMilestone = !unlockedKeys.has("first_page")
      ? {
          title: "First Page Written",
          emoji: "📖",
          current: nonEmptyEntries.length,
          target: 1,
        }
      : !unlockedKeys.has("streak_3")
      ? {
          title: "3-Day Discipline Streak",
          emoji: "🔥",
          current: Math.min(3, currentStreak),
          target: 3,
        }
      : !unlockedKeys.has("streak_7")
      ? {
          title: "7-Day Discipline Streak",
          emoji: "⚡",
          current: Math.min(7, currentStreak),
          target: 7,
        }
      : !unlockedKeys.has("pages_10")
      ? {
          title: "10 Pages in Life Book",
          emoji: "📚",
          current: Math.min(10, nonEmptyEntries.length),
          target: 10,
        }
      : {
          title: "30-Day Life Architect",
          emoji: "🏆",
          current: Math.min(30, currentStreak),
          target: 30,
        };

    return NextResponse.json({
      entry: todayEntryRow
        ? {
            id: todayEntryRow.id,
            entry_date: todayEntryRow.entryDate,
            mood: todayEntryRow.mood,
            day_score: todayEntryRow.dayScore,
            sleep_hours: todayEntryRow.sleepHours,
            screen_time_min: todayEntryRow.screenTimeMin,
            selfie_url: todayEntryRow.selfieR2Key
              ? `/api/media/${todayEntryRow.selfieR2Key}`
              : null,
            chapter_title: todayEntryRow.chapterTitle,
            has_story: Boolean(
              todayEntryRow.rawContent?.trim() ||
                todayEntryRow.cleanedContent?.trim()
            ),
          }
        : null,
      habits: todayHabits,
      journal_modules_json:
        settingsRows[0]?.journalModulesJson ?? JSON.stringify(ALL_MODULE_KEYS),
      current_streak: currentStreak,
      best_streak: bestStreak,
      streak_freezes_available: freezesAvailable,
      total_pages_written: nonEmptyEntries.length,
      unlocked_badges: unlockedBadges,
      next_milestone: nextMilestone,
    });
  } catch (error) {
    console.error("GET /api/home/overview failed:", error);
    return NextResponse.json(
      { error: "Failed to load home overview." },
      { status: 500 }
    );
  }
}
