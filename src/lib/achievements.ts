import { eq } from "drizzle-orm";
import type { DrizzleD1Database } from "drizzle-orm/d1";
import {
  habitLogs,
  habits,
  journalEntries,
  schema,
  userAchievements,
} from "@/db/schema";
import { addDaysToDateKey, parseDateKeyUTC } from "@/lib/date-utils";

export interface AchievementDef {
  key: string;
  title: string;
  emoji: string;
  description: string;
  target: number;
}

export const ACHIEVEMENTS: AchievementDef[] = [
  {
    key: "first_page",
    title: "First Page Written",
    emoji: "📖",
    description: "Logged your very first journal page",
    target: 1,
  },
  {
    key: "streak_3",
    title: "3-Day Discipline",
    emoji: "🔥",
    description: "Showed up 3 days in a row",
    target: 3,
  },
  {
    key: "streak_7",
    title: "7-Day Discipline Streak",
    emoji: "⚡",
    description: "7 consecutive days of reflection or habits",
    target: 7,
  },
  {
    key: "streak_30",
    title: "30-Day Life Architect",
    emoji: "🏆",
    description: "30 consecutive days of Selflog",
    target: 30,
  },
  {
    key: "selfie_first",
    title: "First Daily Selfie",
    emoji: "🤳",
    description: "Captured your first daily portrait",
    target: 1,
  },
  {
    key: "selfie_7",
    title: "7 Daily Selfies",
    emoji: "📸",
    description: "Saved 7 daily selfies in your Life Book",
    target: 7,
  },
  {
    key: "voice_first",
    title: "First Voice Dump",
    emoji: "🎙️",
    description: "Spoke your first day into Selflog",
    target: 1,
  },
  {
    key: "voice_5",
    title: "5 Voice Journals",
    emoji: "🎧",
    description: "Recorded 5 voice dumps",
    target: 5,
  },
  {
    key: "habits_perfect_day",
    title: "Perfect Habit Day",
    emoji: "✅",
    description: "Completed every scheduled habit in a day",
    target: 1,
  },
  {
    key: "pages_10",
    title: "10 Pages in Book",
    emoji: "📚",
    description: "Wrote 10 non-empty pages",
    target: 10,
  },
  {
    key: "pages_30",
    title: "30 Pages in Book",
    emoji: "🪶",
    description: "Wrote 30 non-empty pages",
    target: 30,
  },
];

export const ACHIEVEMENT_MAP = new Map(ACHIEVEMENTS.map((a) => [a.key, a]));

export function isHabitScheduledForDate(
  habit: { frequencyType: string; customDaysJson: string },
  dateKey: string
): boolean {
  if (habit.frequencyType === "daily") return true;
  const dt = parseDateKeyUTC(dateKey);
  const isoDay = dt.getUTCDay() === 0 ? 7 : dt.getUTCDay(); // 1=Mon..7=Sun
  if (habit.frequencyType === "weekdays") {
    return isoDay >= 1 && isoDay <= 5;
  }
  try {
    const days = JSON.parse(habit.customDaysJson);
    return Array.isArray(days) && days.includes(isoDay);
  } catch {
    return true;
  }
}

export function isNonEmptyEntryRow(e: {
  rawContent: string | null;
  cleanedContent: string | null;
  chapterTitle: string | null;
  highlightLine: string | null;
  photoR2Key: string | null;
  photoKeysJson: string | null;
  selfieR2Key: string | null;
  audioR2Key: string | null;
  mood: string | null;
  dayScore: number | null;
  sleepHours: number | null;
  screenTimeMin: number | null;
}): boolean {
  let hasPhotos = false;
  if (e.photoKeysJson && e.photoKeysJson !== "[]") {
    try {
      const arr = JSON.parse(e.photoKeysJson);
      hasPhotos = Array.isArray(arr) && arr.length > 0;
    } catch {
      hasPhotos = false;
    }
  }
  return (
    Boolean(e.rawContent?.trim()) ||
    Boolean(e.cleanedContent?.trim()) ||
    Boolean(e.chapterTitle?.trim()) ||
    Boolean(e.highlightLine?.trim()) ||
    Boolean(e.photoR2Key) ||
    hasPhotos ||
    Boolean(e.selfieR2Key) ||
    Boolean(e.audioR2Key) ||
    Boolean(e.mood) ||
    e.dayScore !== null ||
    e.sleepHours !== null ||
    e.screenTimeMin !== null
  );
}

export function calculateStreaks(
  activeDates: Set<string>,
  todayKey: string,
  freezesAvailable = 0
): { currentStreak: number; bestStreak: number } {
  if (activeDates.size === 0) {
    return { currentStreak: 0, bestStreak: 0 };
  }

  // Current streak backwards from today (or yesterday if today not logged yet)
  let currentStreak = 0;
  let freezesLeft = freezesAvailable;
  let cursor = activeDates.has(todayKey)
    ? todayKey
    : addDaysToDateKey(todayKey, -1);

  if (!activeDates.has(cursor) && freezesLeft > 0) {
    // Allow 1 freeze gap for yesterday if day before yesterday was active
    const twoDaysAgo = addDaysToDateKey(todayKey, -2);
    if (activeDates.has(twoDaysAgo)) {
      freezesLeft--;
      cursor = twoDaysAgo;
    }
  }

  while (true) {
    if (activeDates.has(cursor)) {
      currentStreak++;
      cursor = addDaysToDateKey(cursor, -1);
    } else if (freezesLeft > 0 && currentStreak > 0) {
      const prev = addDaysToDateKey(cursor, -1);
      if (activeDates.has(prev)) {
        freezesLeft--;
        cursor = prev;
      } else {
        break;
      }
    } else {
      break;
    }
  }

  // Best streak across sorted dates
  const sorted = Array.from(activeDates).sort();
  let bestStreak = 0;
  let run = 0;
  let prevDate: string | null = null;

  for (const d of sorted) {
    if (prevDate && addDaysToDateKey(prevDate, 1) === d) {
      run++;
    } else {
      run = 1;
    }
    if (run > bestStreak) bestStreak = run;
    prevDate = d;
  }

  return { currentStreak, bestStreak: Math.max(bestStreak, currentStreak) };
}

export async function checkAndUnlockAchievements(
  db: DrizzleD1Database<typeof schema>,
  userId: string,
  todayKey: string,
  options?: { perfectHabitDay?: boolean }
): Promise<AchievementDef[]> {
  const [entries, completedHabitLogs, existingBadges] = await Promise.all([
    db
      .select()
      .from(journalEntries)
      .where(eq(journalEntries.userId, userId)),
    db
      .select({ logDate: habitLogs.logDate, isCompleted: habitLogs.isCompleted })
      .from(habitLogs)
      .where(eq(habitLogs.userId, userId)),
    db
      .select({ badgeKey: userAchievements.badgeKey })
      .from(userAchievements)
      .where(eq(userAchievements.userId, userId)),
  ]);

  const unlockedSet = new Set(existingBadges.map((b) => b.badgeKey));
  const nonEmptyEntries = entries.filter(isNonEmptyEntryRow);
  const pagesCount = nonEmptyEntries.length;
  const selfieCount = entries.filter((e) => Boolean(e.selfieR2Key)).length;
  const voiceCount = entries.filter((e) => Boolean(e.audioR2Key)).length;

  const activeDates = new Set<string>();
  for (const e of nonEmptyEntries) activeDates.add(e.entryDate);
  for (const l of completedHabitLogs) {
    if (l.isCompleted === 1) activeDates.add(l.logDate);
  }

  const { currentStreak, bestStreak } = calculateStreaks(activeDates, todayKey, 1);
  const maxStreak = Math.max(currentStreak, bestStreak);

  const earnedKeys: string[] = [];
  if (pagesCount >= 1) earnedKeys.push("first_page");
  if (pagesCount >= 10) earnedKeys.push("pages_10");
  if (pagesCount >= 30) earnedKeys.push("pages_30");
  if (maxStreak >= 3) earnedKeys.push("streak_3");
  if (maxStreak >= 7) earnedKeys.push("streak_7");
  if (maxStreak >= 30) earnedKeys.push("streak_30");
  if (selfieCount >= 1) earnedKeys.push("selfie_first");
  if (selfieCount >= 7) earnedKeys.push("selfie_7");
  if (voiceCount >= 1) earnedKeys.push("voice_first");
  if (voiceCount >= 5) earnedKeys.push("voice_5");
  if (options?.perfectHabitDay) earnedKeys.push("habits_perfect_day");

  const newlyUnlocked: AchievementDef[] = [];
  const now = Date.now();

  for (const key of earnedKeys) {
    if (!unlockedSet.has(key)) {
      const def = ACHIEVEMENT_MAP.get(key);
      if (!def) continue;
      await db
        .insert(userAchievements)
        .values({
          id: crypto.randomUUID(),
          userId,
          badgeKey: key,
          unlockedAt: now,
        })
        .onConflictDoNothing();
      unlockedSet.add(key);
      newlyUnlocked.push(def);
    }
  }

  return newlyUnlocked;
}

export async function checkPerfectHabitDay(
  db: DrizzleD1Database<typeof schema>,
  userId: string,
  dateKey: string
): Promise<boolean> {
  const [userHabits, logs] = await Promise.all([
    db.select().from(habits).where(eq(habits.userId, userId)),
    db
      .select()
      .from(habitLogs)
      .where(eq(habitLogs.userId, userId)),
  ]);

  const scheduled = userHabits.filter(
    (h) => h.isArchived === 0 && isHabitScheduledForDate(h, dateKey)
  );
  if (scheduled.length === 0) return false;

  const completedToday = new Set(
    logs
      .filter((l) => l.logDate === dateKey && l.isCompleted === 1)
      .map((l) => l.habitId)
  );

  return scheduled.every((h) => completedToday.has(h.id));
}
