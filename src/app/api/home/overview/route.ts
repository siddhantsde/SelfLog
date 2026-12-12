import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { getDb } from "@/db";
import {
  journalEntries,
  userAchievements,
  userSettings,
} from "@/db/schema";
import { isValidDateKey, requireUserSession } from "@/lib/server-session";
import {
  ACHIEVEMENT_MAP,
  calculateStreaks,
  isNonEmptyEntryRow,
} from "@/lib/achievements";
import { ALL_MODULE_KEYS } from "@/lib/journal-modules";
import { addDaysToDateKey } from "@/lib/date-utils";
import { stripHtmlToPlain } from "@/lib/book-entry-serializer";

function countWords(text: string | null | undefined): number {
  const plain = stripHtmlToPlain(text);
  if (!plain) return 0;
  return plain.split(/\s+/).filter(Boolean).length;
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

    const [allEntries, settingsRows, unlockedRows] = await Promise.all([
      db
        .select()
        .from(journalEntries)
        .where(eq(journalEntries.userId, session.user.id)),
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

    const freezesAvailable = settingsRows[0]?.streakFreezesAvailable ?? 1;
    const { currentStreak, bestStreak } = calculateStreaks(
      activeDates,
      todayKey,
      freezesAvailable
    );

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

      let activityScore = 0;
      if (hasEntry || wordCount > 0 || hasVoice || hasPhoto) {
        const entryPts = hasEntry ? 30 : 0;
        const wordPts = Math.min(40, Math.round((wordCount / 80) * 40));
        const voicePts = hasVoice ? 15 : 0;
        const photoPts = hasPhoto ? 15 : 0;
        activityScore = Math.min(
          100,
          entryPts + wordPts + voicePts + photoPts
        );
      }

      return {
        date: dateKey,
        word_count: wordCount,
        has_entry: hasEntry,
        has_voice: hasVoice,
        audio_duration_sec: audioDurationSec,
        has_photo: hasPhoto,
        chapter_title: e?.chapterTitle ?? null,
        mood: e?.mood ?? null,
        day_score: e?.dayScore ?? null,
        sleep_hours: e?.sleepHours ?? null,
        screen_time_min: e?.screenTimeMin ?? null,
        activity_score: activityScore,
      };
    });

    const last7Series = usageSeries30d.slice(-7);
    const scoreVals7 = last7Series
      .map((d) => d.day_score)
      .filter((v): v is number => v !== null);
    const sleepVals7 = last7Series
      .map((d) => d.sleep_hours)
      .filter((v): v is number => v !== null);
    const screenVals7 = last7Series
      .map((d) => d.screen_time_min)
      .filter((v): v is number => v !== null);

    const last7dSummary = {
      avg_day_score:
        scoreVals7.length > 0
          ? Math.round(
              (scoreVals7.reduce((a, b) => a + b, 0) / scoreVals7.length) * 10
            ) / 10
          : null,
      avg_sleep_hours:
        sleepVals7.length > 0
          ? Math.round(
              (sleepVals7.reduce((a, b) => a + b, 0) / sleepVals7.length) * 10
            ) / 10
          : null,
      avg_screen_time_min:
        screenVals7.length > 0
          ? Math.round(
              screenVals7.reduce((a, b) => a + b, 0) / screenVals7.length
            )
          : null,
    };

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

    // Lifetime overall_stats
    const allScores = nonEmptyEntries
      .map((e) => e.dayScore)
      .filter((v): v is number => v !== null && v !== undefined);
    const allSleeps = nonEmptyEntries
      .map((e) => e.sleepHours)
      .filter((v): v is number => v !== null && v !== undefined);

    const overallStats = {
      total_days_logged: nonEmptyEntries.length,
      total_words: totalWords,
      avg_day_score:
        allScores.length > 0
          ? Math.round(
              (allScores.reduce((a, b) => a + b, 0) / allScores.length) * 10
            ) / 10
          : null,
      avg_sleep_hours:
        allSleeps.length > 0
          ? Math.round(
              (allSleeps.reduce((a, b) => a + b, 0) / allSleeps.length) * 10
            ) / 10
          : null,
      best_streak: bestStreak,
    };

    // 365-day GitHub-style contributions
    const contributions = Array.from({ length: 365 }, (_, idx) => {
      const dateKey = addDaysToDateKey(todayKey, idx - 364);
      const e = entryByDate.get(dateKey);
      if (!e || !isNonEmptyEntryRow(e)) {
        return {
          date: dateKey,
          count: 0,
          level: 0 as const,
          day_score: null,
          words: 0,
          has_voice: false,
          has_photo: false,
        };
      }

      const words = countWords(e.cleanedContent || e.rawContent);
      const hasVoice = Boolean(e.audioR2Key);
      const parsedPhotos = parsePhotosJson(e.photoKeysJson);
      const hasPhoto = Boolean(
        e.selfieR2Key || parsedPhotos.length > 0 || e.photoR2Key
      );
      const hasVitalsOrMood = Boolean(
        e.mood ||
          e.dayScore !== null ||
          e.sleepHours !== null ||
          e.screenTimeMin !== null
      );
      const hasDiaryOrMedia = words > 0 || hasVoice || hasPhoto;

      let level: 0 | 1 | 2 | 3 | 4 = 1;
      if (
        (hasDiaryOrMedia &&
          hasVitalsOrMood &&
          ((e.dayScore ?? 0) >= 8 || (words >= 200 && (hasVoice || hasPhoto))))
      ) {
        level = 4;
      } else if (
        (words > 0 || hasVoice) &&
        hasVitalsOrMood &&
        (hasPhoto || words >= 100)
      ) {
        level = 3;
      } else if (words >= 100) {
        level = 3;
      } else if (hasDiaryOrMedia) {
        level = 2;
      } else if (hasVitalsOrMood) {
        level = 1;
      }

      const count =
        level * 2 +
        (words > 0 ? Math.min(4, Math.ceil(words / 50)) : 0) +
        (hasVoice ? 1 : 0) +
        (hasPhoto ? 1 : 0);

      return {
        date: dateKey,
        count: Math.max(level, count),
        level,
        day_score: e.dayScore ?? null,
        words,
        has_voice: hasVoice,
        has_photo: hasPhoto,
      };
    });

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
      journal_modules_json:
        settingsRows[0]?.journalModulesJson ?? JSON.stringify(ALL_MODULE_KEYS),
      current_streak: currentStreak,
      best_streak: bestStreak,
      streak_freezes_available: freezesAvailable,
      total_pages_written: nonEmptyEntries.length,
      unlocked_badges: unlockedBadges,
      next_milestone: nextMilestone,
      usage_series_30d: usageSeries30d,
      last_7d_summary: last7dSummary,
      overall_stats: overallStats,
      contributions,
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
