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
import { addDaysToDateKey } from "@/lib/date-utils";

function countWords(text: string | null | undefined): number {
  if (!text) return 0;
  const trimmed = text.trim();
  if (!trimmed) return 0;
  return trimmed.split(/\s+/).length;
}

function parsePhotosJson(
  raw: string | null | undefined
): Array<{ key: string; caption?: string }> {
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (p): p is { key: string; caption?: string } =>
        Boolean(p && typeof p.key === "string" && p.key.length > 0)
    );
  } catch {
    return [];
  }
}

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

    const totalWords = allEntries.reduce((sum, e) => {
      return sum + countWords(e.cleanedContent || e.rawContent);
    }, 0);

    const totalVoiceClips = allEntries.filter((e) =>
      Boolean(e.audioR2Key)
    ).length;

    const entryByDate = new Map(allEntries.map((e) => [e.entryDate, e]));
    const habitsDoneByDate = new Map<string, number>();
    for (const l of allCompletedLogs) {
      if (l.isCompleted === 1) {
        habitsDoneByDate.set(
          l.logDate,
          (habitsDoneByDate.get(l.logDate) ?? 0) + 1
        );
      }
    }

    const usageSeries30d = Array.from({ length: 30 }, (_, idx) => {
      const dateKey = addDaysToDateKey(todayKey, idx - 29);
      const e = entryByDate.get(dateKey);
      const hasEntry = e ? isNonEmptyEntryRow(e) : false;
      const wordCount = e ? countWords(e.cleanedContent || e.rawContent) : 0;
      const hasVoice = Boolean(e?.audioR2Key);
      const audioDurationSec = e?.audioDurationSec ?? 0;
      const parsedPhotos = e ? parsePhotosJson(e.photoKeysJson) : [];
      const hasPhoto = Boolean(
        e?.selfieR2Key || parsedPhotos.length > 0 || e?.photoR2Key
      );
      const habitsDone = habitsDoneByDate.get(dateKey) ?? 0;

      let activityScore = 0;
      if (hasEntry || wordCount > 0 || hasVoice || hasPhoto || habitsDone > 0) {
        const entryPts = hasEntry ? 25 : 0;
        const wordPts = Math.min(35, Math.round((wordCount / 80) * 35));
        const voicePts = hasVoice ? 15 : 0;
        const photoPts = hasPhoto ? 10 : 0;
        const habitPts = Math.min(15, habitsDone * 5);
        activityScore = Math.min(
          100,
          entryPts + wordPts + voicePts + photoPts + habitPts
        );
      }

      return {
        date: dateKey,
        word_count: wordCount,
        has_entry: hasEntry,
        has_voice: hasVoice,
        audio_duration_sec: audioDurationSec,
        has_photo: hasPhoto,
        habits_done: habitsDone,
        chapter_title: e?.chapterTitle ?? null,
        mood: e?.mood ?? null,
        activity_score: activityScore,
      };
    });

    const recentPolaroids = [...allEntries]
      .sort((a, b) => b.entryDate.localeCompare(a.entryDate))
      .map((e) => {
        const parsedPhotos = parsePhotosJson(e.photoKeysJson);
        const key = e.selfieR2Key || parsedPhotos[0]?.key || e.photoR2Key;
        if (!key) return null;
        return {
          date: e.entryDate,
          image_url: `/api/media/${key}`,
          caption:
            parsedPhotos[0]?.caption || e.chapterTitle || e.entryDate,
          mood: e.mood ?? null,
        };
      })
      .filter((item): item is NonNullable<typeof item> => item !== null)
      .slice(0, 4);

    const todayHasEntry = todayEntryRow
      ? isNonEmptyEntryRow(todayEntryRow)
      : false;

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
      usage_series_30d: usageSeries30d,
      lifetime_stats: {
        total_pages: nonEmptyEntries.length,
        total_words: totalWords,
        total_voice_clips: totalVoiceClips,
        current_streak: currentStreak,
        best_streak: bestStreak,
        streak_freezes_available: freezesAvailable,
      },
      recent_polaroids: recentPolaroids,
      today_has_entry: todayHasEntry,
      today_chapter_title: todayEntryRow?.chapterTitle ?? null,
    });
  } catch (error) {
    console.error("GET /api/home/overview failed:", error);
    return NextResponse.json(
      { error: "Failed to load home overview." },
      { status: 500 }
    );
  }
}
