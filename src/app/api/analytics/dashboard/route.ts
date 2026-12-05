import { NextResponse } from "next/server";
import { and, asc, desc, eq } from "drizzle-orm";
import { getDb } from "@/db";
import {
  habitLogs,
  habits,
  journalEntries,
  userAchievements,
  userSettings,
  weeklyLetters,
} from "@/db/schema";
import { requireUserSession } from "@/lib/server-session";
import { addDaysToDateKey } from "@/lib/date-utils";
import {
  ACHIEVEMENTS,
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
    const rangeParam = Number(searchParams.get("range"));
    const rangeDays = rangeParam === 7 ? 7 : 30;

    const todayKey = new Date().toISOString().slice(0, 10);
    const rangeStart = addDaysToDateKey(todayKey, -(rangeDays - 1));
    const thirtyDaysStart = addDaysToDateKey(todayKey, -29);

    const db = await getDb();

    const [
      settingsRows,
      allEntries,
      userHabits,
      allHabitLogs,
      unlockedRows,
      letters,
    ] = await Promise.all([
      db
        .select()
        .from(userSettings)
        .where(eq(userSettings.userId, session.user.id))
        .limit(1),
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
        .where(eq(habitLogs.userId, session.user.id)),
      db
        .select()
        .from(userAchievements)
        .where(eq(userAchievements.userId, session.user.id)),
      db
        .select()
        .from(weeklyLetters)
        .where(eq(weeklyLetters.userId, session.user.id))
        .orderBy(desc(weeklyLetters.weekStartDate)),
    ]);

    const nonEmptyEntries = allEntries.filter(isNonEmptyEntryRow);
    const entryByDate = new Map(allEntries.map((e) => [e.entryDate, e]));

    // Active dates for streaks
    const activeDates = new Set<string>();
    for (const e of nonEmptyEntries) activeDates.add(e.entryDate);
    for (const l of allHabitLogs) {
      if (l.isCompleted === 1) activeDates.add(l.logDate);
    }

    const freezesAvailable = settingsRows[0]?.streakFreezesAvailable ?? 1;
    const { currentStreak, bestStreak } = calculateStreaks(
      activeDates,
      todayKey,
      freezesAvailable
    );

    // Habit logs lookup: habitId -> Set of completed dates
    const completedDatesByHabit = new Map<string, Set<string>>();
    for (const l of allHabitLogs) {
      if (l.isCompleted === 1) {
        if (!completedDatesByHabit.has(l.habitId)) {
          completedDatesByHabit.set(l.habitId, new Set());
        }
        completedDatesByHabit.get(l.habitId)!.add(l.logDate);
      }
    }

    // Build daily_series for requested range (7 or 30 days)
    const dailySeries: Array<{
      date: string;
      day_score: number | null;
      mood: string | null;
      sleep_hours: number | null;
      screen_time_min: number | null;
      habits_done: number;
      habits_total: number;
    }> = [];

    const moodDistribution: Record<string, number> = {
      radiant: 0,
      calm: 0,
      okay: 0,
      heavy: 0,
      stressed: 0,
    };

    let scoreSum = 0;
    let scoreCount = 0;
    let sleepSum = 0;
    let sleepCount = 0;
    let screenSum = 0;
    let screenCount = 0;
    let totalHabitsDone = 0;
    let totalHabitsScheduled = 0;
    let calmCount = 0;
    let moodLoggedCount = 0;

    for (let i = 0; i < rangeDays; i++) {
      const dateKey = addDaysToDateKey(rangeStart, i);
      const entry = entryByDate.get(dateKey);
      const scheduledHabits = userHabits.filter((h) =>
        isHabitScheduledForDate(h, dateKey)
      );
      const doneCount = scheduledHabits.filter((h) =>
        completedDatesByHabit.get(h.id)?.has(dateKey)
      ).length;

      totalHabitsDone += doneCount;
      totalHabitsScheduled += scheduledHabits.length;

      if (entry) {
        if (entry.dayScore !== null && entry.dayScore !== undefined) {
          scoreSum += entry.dayScore;
          scoreCount++;
        }
        if (entry.sleepHours !== null && entry.sleepHours !== undefined) {
          sleepSum += entry.sleepHours;
          sleepCount++;
        }
        if (entry.screenTimeMin !== null && entry.screenTimeMin !== undefined) {
          screenSum += entry.screenTimeMin;
          screenCount++;
        }
        if (entry.mood && entry.mood in moodDistribution) {
          moodDistribution[entry.mood] += 1;
          moodLoggedCount++;
          if (entry.mood === "radiant" || entry.mood === "calm") {
            calmCount++;
          }
        }
      }

      dailySeries.push({
        date: dateKey,
        day_score: entry?.dayScore ?? null,
        mood: entry?.mood ?? null,
        sleep_hours: entry?.sleepHours ?? null,
        screen_time_min: entry?.screenTimeMin ?? null,
        habits_done: doneCount,
        habits_total: scheduledHabits.length,
      });
    }

    // Per-habit stats over last 30 days
    const habitStats = userHabits.map((h) => {
      const doneSet = completedDatesByHabit.get(h.id) ?? new Set<string>();
      const days30: Array<{ date: string; done: boolean; scheduled: boolean }> =
        [];
      let scheduledCount = 0;
      let completedCount = 0;

      for (let i = 0; i < 30; i++) {
        const d = addDaysToDateKey(thirtyDaysStart, i);
        const scheduled = isHabitScheduledForDate(h, d);
        const done = doneSet.has(d);
        if (scheduled) {
          scheduledCount++;
          if (done) completedCount++;
        }
        days30.push({ date: d, done, scheduled });
      }

      const { currentStreak: habitStreak } = calculateStreaks(
        doneSet,
        todayKey,
        0
      );

      return {
        id: h.id,
        name: h.name,
        emoji: h.emoji,
        color_tint: h.colorTint,
        completion_rate_percent:
          scheduledCount > 0
            ? Math.round((completedCount / scheduledCount) * 100)
            : 0,
        current_streak: habitStreak,
        days_30: days30,
      };
    });

    // Achievements progress
    const unlockedMap = new Map(
      unlockedRows.map((r) => [r.badgeKey, r.unlockedAt])
    );
    const selfieCount = allEntries.filter((e) => Boolean(e.selfieR2Key)).length;
    const voiceCount = allEntries.filter((e) => Boolean(e.audioR2Key)).length;
    const maxStreak = Math.max(currentStreak, bestStreak);

    const progressForKey = (key: string): number => {
      switch (key) {
        case "first_page":
        case "pages_10":
        case "pages_30":
          return nonEmptyEntries.length;
        case "streak_3":
        case "streak_7":
        case "streak_30":
          return maxStreak;
        case "selfie_first":
        case "selfie_7":
          return selfieCount;
        case "voice_first":
        case "voice_5":
          return voiceCount;
        case "habits_perfect_day":
          return unlockedMap.has("habits_perfect_day") ? 1 : 0;
        default:
          return 0;
      }
    };

    const achievements = ACHIEVEMENTS.map((def) => {
      const unlockedAt = unlockedMap.get(def.key) ?? null;
      return {
        key: def.key,
        title: def.title,
        emoji: def.emoji,
        description: def.description,
        target: def.target,
        current_progress: Math.min(def.target, progressForKey(def.key)),
        unlocked: unlockedAt !== null,
        unlocked_at: unlockedAt,
      };
    });

    return NextResponse.json({
      range: rangeDays,
      journal_modules_json:
        settingsRows[0]?.journalModulesJson ?? JSON.stringify(ALL_MODULE_KEYS),
      global_silent_paper: settingsRows[0]?.globalSilentPaper === 1,
      summary: {
        current_streak: currentStreak,
        best_streak: bestStreak,
        total_pages: nonEmptyEntries.length,
        avg_day_score:
          scoreCount > 0 ? Math.round((scoreSum / scoreCount) * 10) / 10 : null,
        avg_sleep_hours:
          sleepCount > 0 ? Math.round((sleepSum / sleepCount) * 10) / 10 : null,
        avg_screen_time_min:
          screenCount > 0 ? Math.round(screenSum / screenCount) : null,
        overall_habit_rate_percent:
          totalHabitsScheduled > 0
            ? Math.round((totalHabitsDone / totalHabitsScheduled) * 100)
            : 0,
        calm_days_percent:
          moodLoggedCount > 0
            ? Math.round((calmCount / moodLoggedCount) * 100)
            : 0,
        streak_freezes_available: freezesAvailable,
      },
      daily_series: dailySeries,
      mood_distribution: moodDistribution,
      habit_stats: habitStats,
      achievements,
      latest_letter: letters[0] ?? null,
      past_letters: letters,
    });
  } catch (error) {
    console.error("GET /api/analytics/dashboard failed:", error);
    return NextResponse.json(
      { error: "Failed to load analytics dashboard." },
      { status: 500 }
    );
  }
}
