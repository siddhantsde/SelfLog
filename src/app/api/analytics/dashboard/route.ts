import { NextResponse } from "next/server";
import { and, asc, desc, eq } from "drizzle-orm";
import { getDb } from "@/db";
import {
  bucketListItems,
  habitLogs,
  habits,
  journalEntries,
  userAchievements,
  userSettings,
  weeklyLetters,
} from "@/db/schema";
import { isValidDateKey, requireUserSession } from "@/lib/server-session";
import { addDaysToDateKey, parseDateKeyUTC } from "@/lib/date-utils";
import {
  ACHIEVEMENTS,
  calculateStreaks,
  isHabitScheduledForDate,
  isNonEmptyEntryRow,
} from "@/lib/achievements";
import { ALL_MODULE_KEYS, parseJournalModules } from "@/lib/journal-modules";
import { stripHtmlToPlain } from "@/lib/book-entry-serializer";

type CanonicalMood = "great" | "good" | "okay" | "low" | "tough";

function normalizeMood(val: string | null | undefined): CanonicalMood | null {
  if (!val) return null;
  const v = val.toLowerCase();
  if (v === "great" || v === "radiant") return "great";
  if (v === "good" || v === "calm") return "good";
  if (v === "okay") return "okay";
  if (v === "low" || v === "heavy") return "low";
  if (v === "tough" || v === "stressed") return "tough";
  return null;
}

function parseJsonArray(raw: string | null | undefined): string[] {
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed)
      ? parsed.filter((x): x is string => typeof x === "string")
      : [];
  } catch {
    return [];
  }
}

function countEntryWords(entry: {
  cleanedContent: string | null;
  rawContent: string | null;
  diarySectionsJson: string;
}): number {
  let text = stripHtmlToPlain(entry.cleanedContent || entry.rawContent);
  if (entry.diarySectionsJson) {
    try {
      const sec = JSON.parse(entry.diarySectionsJson) as {
        grateful?: string[];
        win?: string;
        memories_today?: string;
      };
      const extra = [
        ...(Array.isArray(sec.grateful) ? sec.grateful : []),
        sec.win ?? "",
        sec.memories_today ?? "",
      ]
        .join(" ")
        .trim();
      if (extra) text = `${text} ${extra}`.trim();
    } catch {
      // ignore invalid json
    }
  }
  return text ? text.split(/\s+/).filter(Boolean).length : 0;
}

function countEntryPhotos(entry: {
  selfieR2Key: string | null;
  photoR2Key: string | null;
  photoKeysJson: string | null;
}): number {
  let count = entry.selfieR2Key ? 1 : 0;
  if (entry.photoKeysJson) {
    try {
      const arr = JSON.parse(entry.photoKeysJson);
      if (Array.isArray(arr) && arr.length > 0) {
        return count + arr.length;
      }
    } catch {
      // ignore
    }
  }
  if (entry.photoR2Key) count += 1;
  return count;
}

function firstEntryPhotoUrl(entry: {
  selfieR2Key: string | null;
  photoR2Key: string | null;
  photoKeysJson: string | null;
}): string | null {
  if (entry.selfieR2Key) return `/api/media/${entry.selfieR2Key}`;
  if (entry.photoKeysJson) {
    try {
      const arr = JSON.parse(entry.photoKeysJson) as Array<{ key?: string }>;
      if (Array.isArray(arr) && arr[0]?.key) {
        return `/api/media/${arr[0].key}`;
      }
    } catch {
      // ignore
    }
  }
  if (entry.photoR2Key) return `/api/media/${entry.photoR2Key}`;
  return null;
}

export async function GET(request: Request) {
  try {
    const session = await requireUserSession();
    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const rawRange = searchParams.get("range");
    const rangeMode: "month" | "year" | "all" =
      rawRange === "year" ? "year" : rawRange === "all" ? "all" : "month";

    const todayParam = searchParams.get("today");
    const todayKey =
      todayParam && isValidDateKey(todayParam)
        ? todayParam
        : new Date().toISOString().slice(0, 10);
    const yesterdayKey = addDaysToDateKey(todayKey, -1);

    const db = await getDb();

    const [
      settingsRows,
      allEntries,
      userHabits,
      allHabitLogs,
      unlockedRows,
      letters,
      bucketItems,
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
      db
        .select()
        .from(bucketListItems)
        .where(eq(bucketListItems.userId, session.user.id))
        .orderBy(desc(bucketListItems.updatedAt)),
    ]);

    const nonEmptyEntries = allEntries.filter(isNonEmptyEntryRow);
    const entryByDate = new Map(allEntries.map((e) => [e.entryDate, e]));

    const activeDates = new Set<string>();
    for (const e of nonEmptyEntries) activeDates.add(e.entryDate);
    for (const l of allHabitLogs) {
      if (l.isCompleted === 1) activeDates.add(l.logDate);
    }

    const settings = settingsRows[0];
    const enabledModules = parseJournalModules(settings?.journalModulesJson);
    const freezesAvailable = settings?.streakFreezesAvailable ?? 1;
    const freezeUsedYesterday = settings?.lastFreezeUsedDate === yesterdayKey;
    const { currentStreak, bestStreak } = calculateStreaks(
      activeDates,
      todayKey,
      freezesAvailable
    );

    const flameTier: "spark" | "steady" | "blaze" | "golden" =
      currentStreak >= 30
        ? "golden"
        : currentStreak >= 14
        ? "blaze"
        : currentStreak >= 5
        ? "steady"
        : "spark";

    // Compute range start date
    let rangeStart = addDaysToDateKey(todayKey, -29);
    if (rangeMode === "year") {
      rangeStart = `${todayKey.slice(0, 4)}-01-01`;
    } else if (rangeMode === "all") {
      const sortedDates = Array.from(activeDates).sort();
      if (sortedDates.length > 0) {
        rangeStart = sortedDates[0];
      }
    }

    const startMs = parseDateKeyUTC(rangeStart).getTime();
    const endMs = parseDateKeyUTC(todayKey).getTime();
    const rangeDays = Math.min(
      366,
      Math.max(1, Math.round((endMs - startMs) / 86400000) + 1)
    );
    const thirtyDaysStart = addDaysToDateKey(todayKey, -29);

    const completedDatesByHabit = new Map<string, Set<string>>();
    for (const l of allHabitLogs) {
      if (l.isCompleted === 1) {
        if (!completedDatesByHabit.has(l.habitId)) {
          completedDatesByHabit.set(l.habitId, new Set());
        }
        completedDatesByHabit.get(l.habitId)!.add(l.logDate);
      }
    }

    const dailySeries: Array<{
      date: string;
      day_score: number | null;
      mood: CanonicalMood | null;
      chapter_title: string | null;
      sleep_hours: number | null;
      screen_time_min: number | null;
      habits_done: number;
      habits_total: number;
      word_count: number;
    }> = [];

    let totalWordsInRange = 0;
    let totalVoiceSecInRange = 0;
    let daysCapturedInRange = 0;
    let photosPreservedInRange = 0;
    let habitsCrushedInRange = 0;
    let habitsScheduledInRange = 0;
    let scoreSumInRange = 0;
    let scoreCountInRange = 0;
    let calmOrGratefulInRange = 0;
    let lateWritesInRange = 0;

    for (let i = 0; i < rangeDays; i++) {
      const dateKey = addDaysToDateKey(rangeStart, i);
      const entry = entryByDate.get(dateKey);
      const scheduledHabits = userHabits.filter((h) =>
        isHabitScheduledForDate(h, dateKey)
      );
      const doneCount = scheduledHabits.filter((h) =>
        completedDatesByHabit.get(h.id)?.has(dateKey)
      ).length;

      habitsCrushedInRange += doneCount;
      habitsScheduledInRange += scheduledHabits.length;

      const canonMood = normalizeMood(entry?.mood);
      let wc = 0;

      if (entry) {
        if (isNonEmptyEntryRow(entry)) {
          daysCapturedInRange++;
        }
        wc = countEntryWords(entry);
        totalWordsInRange += wc;
        if (entry.audioDurationSec) {
          totalVoiceSecInRange += entry.audioDurationSec;
        }
        photosPreservedInRange += countEntryPhotos(entry);
        if (entry.dayScore !== null && entry.dayScore !== undefined) {
          scoreSumInRange += entry.dayScore;
          scoreCountInRange++;
        }
        const emotions = parseJsonArray(entry.emotionsJson);
        if (
          canonMood === "great" ||
          canonMood === "good" ||
          emotions.includes("calm") ||
          emotions.includes("grateful")
        ) {
          calmOrGratefulInRange++;
        }
        const updatedH = new Date(entry.updatedAt).getHours();
        if (updatedH >= 22 || updatedH < 4) {
          lateWritesInRange++;
        }
      }

      dailySeries.push({
        date: dateKey,
        day_score: entry?.dayScore ?? null,
        mood: canonMood,
        chapter_title: entry?.chapterTitle ?? null,
        sleep_hours: entry?.sleepHours ?? null,
        screen_time_min: entry?.screenTimeMin ?? null,
        habits_done: doneCount,
        habits_total: scheduledHabits.length,
        word_count: wc,
      });
    }

    // Dynamic Era Title & Subtitle
    const avgScoreRange =
      scoreCountInRange > 0 ? scoreSumInRange / scoreCountInRange : 0;
    const habitRateRange =
      habitsScheduledInRange > 0
        ? habitsCrushedInRange / habitsScheduledInRange
        : 0;

    let eraTitle = "Steady Builder";
    let eraSubtitle = "Showing up and stacking quiet, meaningful days.";

    // Check comeback first
    const sortedRatedRange = dailySeries.filter((d) => d.day_score !== null);
    let hasRecentComeback = false;
    for (let i = 1; i < sortedRatedRange.length; i++) {
      const prev = sortedRatedRange[i - 1].day_score!;
      const cur = sortedRatedRange[i].day_score!;
      if (cur - prev >= 4 && prev <= 5) {
        hasRecentComeback = true;
        break;
      }
    }

    if (daysCapturedInRange < 3) {
      eraTitle = "Fresh Chapter";
      eraSubtitle = "Every page you log brings your patterns into focus.";
    } else if (avgScoreRange >= 7.5 && habitRateRange >= 0.65) {
      eraTitle = "Locked-In Era";
      eraSubtitle = "High energy, strong habits, and days you're proud of.";
    } else if (
      avgScoreRange >= 7 &&
      calmOrGratefulInRange >= Math.ceil(daysCapturedInRange * 0.5)
    ) {
      eraTitle = "Quietly Thriving";
      eraSubtitle = "Grounded, grateful, and moving at a healthy pace.";
    } else if (hasRecentComeback) {
      eraTitle = "Comeback Season";
      eraSubtitle = "Turning tough stretches into genuine momentum.";
    } else if (lateWritesInRange >= Math.ceil(daysCapturedInRange * 0.5)) {
      eraTitle = "Night Owl Thinker";
      eraSubtitle = "Your clearest reflections show up when the world slows down.";
    }

    const lifeProof = {
      era_title: eraTitle,
      era_subtitle: eraSubtitle,
      total_words: totalWordsInRange,
      book_pages:
        totalWordsInRange > 0
          ? Math.max(1, Math.round(totalWordsInRange / 250))
          : 0,
      voice_minutes: Math.round((totalVoiceSecInRange / 60) * 10) / 10,
      days_captured: daysCapturedInRange,
      photos_preserved: photosPreservedInRange,
      habits_crushed: habitsCrushedInRange,
    };

    // 2. Best Day Formula (full history)
    const ratedEntries = nonEmptyEntries.filter((e) => e.dayScore !== null);
    let bestDays = ratedEntries.filter((e) => (e.dayScore ?? 0) >= 8);
    if (bestDays.length === 0 && ratedEntries.length >= 3) {
      const sortedByScore = [...ratedEntries].sort(
        (a, b) => (b.dayScore ?? 0) - (a.dayScore ?? 0)
      );
      bestDays = sortedByScore.slice(
        0,
        Math.max(1, Math.ceil(sortedByScore.length * 0.3))
      );
    }
    const roughDays = ratedEntries.filter((e) => (e.dayScore ?? 10) <= 5);

    const avgField = (
      list: typeof ratedEntries,
      pick: (e: (typeof ratedEntries)[number]) => number | null
    ): number | null => {
      const vals = list.map(pick).filter((v): v is number => v !== null);
      if (vals.length === 0) return null;
      return Math.round((vals.reduce((a, b) => a + b, 0) / vals.length) * 10) / 10;
    };

    // Top habit appearing on best days
    let topHabitOnBestDays: string | null = null;
    if (bestDays.length > 0 && userHabits.length > 0) {
      const bestDateSet = new Set(bestDays.map((d) => d.entryDate));
      let bestHabitCount = 0;
      for (const h of userHabits) {
        const doneSet = completedDatesByHabit.get(h.id);
        if (!doneSet) continue;
        let hits = 0;
        for (const d of bestDateSet) {
          if (doneSet.has(d)) hits++;
        }
        if (hits > bestHabitCount) {
          bestHabitCount = hits;
          topHabitOnBestDays = h.name;
        }
      }
    }

    const bestAvgScore = avgField(bestDays, (e) => e.dayScore) ?? 0;
    const bestSleepHours = avgField(bestDays, (e) => e.sleepHours);
    const bestScreenMin = avgField(bestDays, (e) => e.screenTimeMin);
    const roughAvgSleep = avgField(roughDays, (e) => e.sleepHours);
    const roughAvgScreenMin = avgField(roughDays, (e) => e.screenTimeMin);

    const bestDayFormula = {
      ready: ratedEntries.length >= 3 && bestDays.length > 0,
      days_needed: Math.max(0, 3 - ratedEntries.length),
      best_avg_score: bestAvgScore,
      best_sleep_hours: bestSleepHours,
      best_screen_hours:
        bestScreenMin !== null ? Math.round((bestScreenMin / 60) * 10) / 10 : null,
      top_habit_name: topHabitOnBestDays,
      rough_avg_sleep: roughAvgSleep,
      rough_avg_screen:
        roughAvgScreenMin !== null
          ? Math.round((roughAvgScreenMin / 60) * 10) / 10
          : null,
    };

    // 3. Time Reclaimed + Weekday Rhythm
    const curStart14 = addDaysToDateKey(todayKey, -13);
    const prevStart14 = addDaysToDateKey(todayKey, -27);
    const collectWindow = (startKey: string, days: number) => {
      let slSum = 0;
      let slCnt = 0;
      let scSum = 0;
      let scCnt = 0;
      for (let i = 0; i < days; i++) {
        const e = entryByDate.get(addDaysToDateKey(startKey, i));
        if (!e) continue;
        if (e.sleepHours !== null) {
          slSum += e.sleepHours;
          slCnt++;
        }
        if (e.screenTimeMin !== null) {
          scSum += e.screenTimeMin;
          scCnt++;
        }
      }
      return { slSum, slCnt, scSum, scCnt };
    };
    const curWin = collectWindow(curStart14, 14);
    const prevWin = collectWindow(prevStart14, 14);

    const curAvgScreenMin =
      curWin.scCnt > 0 ? Math.round(curWin.scSum / curWin.scCnt) : null;
    const prevAvgScreenMin =
      prevWin.scCnt > 0 ? Math.round(prevWin.scSum / prevWin.scCnt) : null;
    const curAvgSleep =
      curWin.slCnt > 0
        ? Math.round((curWin.slSum / curWin.slCnt) * 10) / 10
        : null;
    const prevAvgSleep =
      prevWin.slCnt > 0
        ? Math.round((prevWin.slSum / prevWin.slCnt) * 10) / 10
        : null;

    const hasComparison =
      (curAvgScreenMin !== null && prevAvgScreenMin !== null) ||
      (curAvgSleep !== null && prevAvgSleep !== null);

    const screenDeltaMinPerDay =
      curAvgScreenMin !== null && prevAvgScreenMin !== null
        ? prevAvgScreenMin - curAvgScreenMin
        : 0;
    const hoursWonBack =
      screenDeltaMinPerDay > 0
        ? Math.round(((screenDeltaMinPerDay * 14) / 60) * 10) / 10
        : 0;
    const sleepBankHours =
      curAvgSleep !== null && prevAvgSleep !== null
        ? Math.round((curAvgSleep - prevAvgSleep) * 14 * 10) / 10
        : 0;

    const timeReclaimed = {
      has_comparison: hasComparison,
      hours_won_back: hoursWonBack,
      screen_delta_min_per_day: screenDeltaMinPerDay,
      sleep_bank_hours: sleepBankHours,
      avg_sleep_hours: curAvgSleep,
      avg_screen_time_min: curAvgScreenMin,
    };

    // Weekday Rhythm (Mon..Sun across full history)
    const weekdayLabels = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
    const weekdayScores: number[][] = [[], [], [], [], [], [], []];
    for (const e of ratedEntries) {
      const utcDay = parseDateKeyUTC(e.entryDate).getUTCDay(); // 0=Sun..6=Sat
      const monIdx = utcDay === 0 ? 6 : utcDay - 1;
      weekdayScores[monIdx].push(e.dayScore!);
    }
    const rawWeekdays = weekdayLabels.map((day, idx) => {
      const list = weekdayScores[idx];
      const avg =
        list.length > 0
          ? Math.round((list.reduce((a, b) => a + b, 0) / list.length) * 10) /
            10
          : null;
      return { day, avg_score: avg, count: list.length };
    });
    const populatedWeekdays = rawWeekdays.filter((w) => w.avg_score !== null);
    const maxW =
      populatedWeekdays.length > 0
        ? Math.max(...populatedWeekdays.map((w) => w.avg_score!))
        : null;
    const minW =
      populatedWeekdays.length > 1
        ? Math.min(...populatedWeekdays.map((w) => w.avg_score!))
        : null;

    const weekdayRhythm = rawWeekdays.map((w) => ({
      ...w,
      is_peak: maxW !== null && w.avg_score === maxW,
      is_toughest: minW !== null && w.avg_score === minW && minW !== maxW,
    }));

    // 4. Hall of Fame (all-time personal records)
    let bestDayRecord: {
      date: string;
      day_score: number;
      mood: CanonicalMood | null;
      chapter_title: string | null;
      preview_photo_url: string | null;
    } | null = null;
    if (ratedEntries.length > 0) {
      const top = [...ratedEntries].sort((a, b) => {
        const diff = (b.dayScore ?? 0) - (a.dayScore ?? 0);
        if (diff !== 0) return diff;
        return b.entryDate.localeCompare(a.entryDate);
      })[0];
      bestDayRecord = {
        date: top.entryDate,
        day_score: top.dayScore!,
        mood: normalizeMood(top.mood),
        chapter_title: top.chapterTitle ?? null,
        preview_photo_url: firstEntryPhotoUrl(top),
      };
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

      const { currentStreak: habitStreak, bestStreak: habitBest } =
        calculateStreaks(doneSet, todayKey, 0);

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
        best_streak: habitBest,
        days_30: days30,
      };
    });

    const unstoppableHabit =
      habitStats.length > 0
        ? [...habitStats].sort((a, b) => {
            const diff = b.completion_rate_percent - a.completion_rate_percent;
            if (diff !== 0) return diff;
            return b.best_streak - a.best_streak;
          })[0]
        : null;

    // Biggest Plot Twist (within 1-2 days, jump >= 2)
    let biggestPlotTwist: {
      from_date: string;
      from_score: number;
      to_date: string;
      to_score: number;
      jump: number;
    } | null = null;
    const chronoRated = [...ratedEntries].sort((a, b) =>
      a.entryDate.localeCompare(b.entryDate)
    );
    for (let i = 0; i < chronoRated.length; i++) {
      for (let j = i + 1; j < chronoRated.length; j++) {
        const diffDays = Math.round(
          (parseDateKeyUTC(chronoRated[j].entryDate).getTime() -
            parseDateKeyUTC(chronoRated[i].entryDate).getTime()) /
            86400000
        );
        if (diffDays > 2) break;
        const jump =
          (chronoRated[j].dayScore ?? 0) - (chronoRated[i].dayScore ?? 0);
        if (
          jump >= 2 &&
          (!biggestPlotTwist || jump > biggestPlotTwist.jump)
        ) {
          biggestPlotTwist = {
            from_date: chronoRated[i].entryDate,
            from_score: chronoRated[i].dayScore!,
            to_date: chronoRated[j].entryDate,
            to_score: chronoRated[j].dayScore!,
            jump,
          };
        }
      }
    }

    const completedDreams = bucketItems.filter((b) => b.isCompleted === 1);
    const hallOfFame = {
      best_day: bestDayRecord,
      unstoppable_habit: unstoppableHabit
        ? {
            name: unstoppableHabit.name,
            emoji: unstoppableHabit.emoji,
            completion_rate: unstoppableHabit.completion_rate_percent,
            best_streak: Math.max(
              unstoppableHabit.current_streak,
              unstoppableHabit.best_streak
            ),
          }
        : null,
      biggest_plot_twist: biggestPlotTwist,
      dreams_lived: {
        completed_count: completedDreams.length,
        total_count: bucketItems.length,
        latest_title: completedDreams[0]?.title ?? null,
      },
    };

    // 91-day heatmap (13 weeks x 7 days)
    const heatmap90d: Array<{
      date: string;
      day_score: number | null;
      mood: CanonicalMood | null;
      has_entry: boolean;
      is_freeze: boolean;
    }> = [];
    const heatmapStart = addDaysToDateKey(todayKey, -90);
    for (let i = 0; i < 91; i++) {
      const dKey = addDaysToDateKey(heatmapStart, i);
      const e = entryByDate.get(dKey);
      const hasEntry = Boolean(
        (e && isNonEmptyEntryRow(e)) ||
          allHabitLogs.some((l) => l.logDate === dKey && l.isCompleted === 1)
      );
      heatmap90d.push({
        date: dKey,
        day_score: e?.dayScore ?? null,
        mood: normalizeMood(e?.mood),
        has_entry: hasEntry,
        is_freeze: settings?.lastFreezeUsedDate === dKey,
      });
    }

    // 24 Achievements
    const unlockedMap = new Map(
      unlockedRows.map((r) => [r.badgeKey, r.unlockedAt])
    );
    const selfieCount = allEntries.filter((e) => Boolean(e.selfieR2Key)).length;
    const voiceCount = allEntries.filter((e) => Boolean(e.audioR2Key)).length;
    const maxStreak = Math.max(currentStreak, bestStreak);
    const photoDaysCount = allEntries.filter(
      (e) => Boolean(e.photoR2Key) || parseJsonArray(e.photoKeysJson).length > 0
    ).length;
    const favoriteCount = allEntries.filter((e) => e.isFavorite === 1).length;
    const sleepSevenPlusCount = allEntries.filter(
      (e) => (e.sleepHours ?? 0) >= 7
    ).length;
    const highScoreDaysCount = allEntries.filter(
      (e) => (e.dayScore ?? 0) >= 8
    ).length;
    const allTimeWords = nonEmptyEntries.reduce(
      (sum, e) => sum + countEntryWords(e),
      0
    );
    const hasLongEntry = nonEmptyEntries.some(
      (e) => countEntryWords(e) >= 250
    );
    const hasSundayEntry = nonEmptyEntries.some(
      (e) => parseDateKeyUTC(e.entryDate).getUTCDay() === 0
    );
    const hasLateEntry = nonEmptyEntries.some((e) => {
      const h = new Date(e.updatedAt).getHours();
      return h >= 0 && h < 5;
    });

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

    const rarityMap: Record<string, "bronze" | "silver" | "gold"> = {
      first_page: "bronze",
      streak_3: "bronze",
      streak_7: "silver",
      streak_30: "gold",
      selfie_first: "bronze",
      selfie_7: "silver",
      voice_first: "bronze",
      voice_5: "silver",
      habits_perfect_day: "silver",
      pages_10: "silver",
      pages_30: "gold",
    };

    const coreBadges = ACHIEVEMENTS.map((def) => {
      const unlockedAt = unlockedMap.get(def.key) ?? null;
      return {
        key: def.key,
        title: def.title,
        description: def.description,
        target: def.target,
        current_progress: Math.min(def.target, progressForKey(def.key)),
        unlocked: unlockedAt !== null,
        unlocked_at: unlockedAt,
        rarity: rarityMap[def.key] ?? "bronze",
        is_secret: false,
        hint: null as string | null,
      };
    });

    const extraBadges: typeof coreBadges = [
      {
        key: "words_1000",
        title: "Thousand Words",
        description: "Wrote 1,000 total words across your diary",
        target: 1000,
        current_progress: Math.min(1000, allTimeWords),
        unlocked: allTimeWords >= 1000,
        unlocked_at: null,
        rarity: "bronze",
        is_secret: false,
        hint: null,
      },
      {
        key: "words_5000",
        title: "Chapter Keeper",
        description: "Wrote 5,000 total words in Selflog",
        target: 5000,
        current_progress: Math.min(5000, allTimeWords),
        unlocked: allTimeWords >= 5000,
        unlocked_at: null,
        rarity: "gold",
        is_secret: false,
        hint: null,
      },
      {
        key: "photos_3",
        title: "Memory Collector",
        description: "Saved day photos on 3 different days",
        target: 3,
        current_progress: Math.min(3, photoDaysCount),
        unlocked: photoDaysCount >= 3,
        unlocked_at: null,
        rarity: "bronze",
        is_secret: false,
        hint: null,
      },
      {
        key: "photos_10",
        title: "Visual Chronicler",
        description: "Saved day photos on 10 different days",
        target: 10,
        current_progress: Math.min(10, photoDaysCount),
        unlocked: photoDaysCount >= 10,
        unlocked_at: null,
        rarity: "silver",
        is_secret: false,
        hint: null,
      },
      {
        key: "sleep_7_streak",
        title: "Well Rested",
        description: "Logged 7+ hours of sleep on 5 days",
        target: 5,
        current_progress: Math.min(5, sleepSevenPlusCount),
        unlocked: sleepSevenPlusCount >= 5,
        unlocked_at: null,
        rarity: "silver",
        is_secret: false,
        hint: null,
      },
      {
        key: "great_days_5",
        title: "Golden Week",
        description: "Rated 5 days 8/10 or higher",
        target: 5,
        current_progress: Math.min(5, highScoreDaysCount),
        unlocked: highScoreDaysCount >= 5,
        unlocked_at: null,
        rarity: "silver",
        is_secret: false,
        hint: null,
      },
      {
        key: "favorites_3",
        title: "Keepsake Curator",
        description: "Starred 3 favorite memory days",
        target: 3,
        current_progress: Math.min(3, favoriteCount),
        unlocked: favoriteCount >= 3,
        unlocked_at: null,
        rarity: "bronze",
        is_secret: false,
        hint: null,
      },
      {
        key: "habits_3_created",
        title: "Routine Builder",
        description: "Track at least 3 daily habits",
        target: 3,
        current_progress: Math.min(3, userHabits.length),
        unlocked: userHabits.length >= 3,
        unlocked_at: null,
        rarity: "bronze",
        is_secret: false,
        hint: null,
      },
      {
        key: "letters_first",
        title: "Sunday Reader",
        description: "Generated your first Sunday Life Letter",
        target: 1,
        current_progress: Math.min(1, letters.length),
        unlocked: letters.length >= 1,
        unlocked_at: null,
        rarity: "silver",
        is_secret: false,
        hint: null,
      },
      {
        key: "pages_50",
        title: "Life Archivist",
        description: "Wrote 50 non-empty pages",
        target: 50,
        current_progress: Math.min(50, nonEmptyEntries.length),
        unlocked: nonEmptyEntries.length >= 50,
        unlocked_at: null,
        rarity: "gold",
        is_secret: false,
        hint: null,
      },
      {
        key: "secret_midnight",
        title: "Midnight Owl",
        description: "Saved a journal entry after midnight",
        target: 1,
        current_progress: hasLateEntry ? 1 : 0,
        unlocked: hasLateEntry,
        unlocked_at: null,
        rarity: "gold",
        is_secret: true,
        hint: "Some thoughts only show up after midnight.",
      },
      {
        key: "secret_deep_dive",
        title: "Deep Reflection",
        description: "Wrote 250+ words in a single day",
        target: 1,
        current_progress: hasLongEntry ? 1 : 0,
        unlocked: hasLongEntry,
        unlocked_at: null,
        rarity: "silver",
        is_secret: true,
        hint: "Pour your heart out on a single quiet page.",
      },
      {
        key: "secret_sunday_soul",
        title: "Sunday Ritual",
        description: "Logged a reflection on a Sunday",
        target: 1,
        current_progress: hasSundayEntry ? 1 : 0,
        unlocked: hasSundayEntry,
        unlocked_at: null,
        rarity: "bronze",
        is_secret: true,
        hint: "A quiet reflection at the end of the week.",
      },
    ];

    const achievements = [...coreBadges, ...extraBadges];
    const closestNext = achievements
      .filter((a) => !a.unlocked && !a.is_secret && a.target > 0)
      .sort(
        (a, b) =>
          b.current_progress / b.target - a.current_progress / a.target
      )
      .slice(0, 2);

    return NextResponse.json({
      range: rangeMode,
      enabled_modules: enabledModules,
      journal_modules_json:
        settings?.journalModulesJson ?? JSON.stringify(ALL_MODULE_KEYS),
      streak: {
        current_streak: currentStreak,
        best_streak: bestStreak,
        streak_freezes_available: freezesAvailable,
        freeze_used_yesterday: freezeUsedYesterday,
        flame_tier: flameTier,
      },
      life_proof: lifeProof,
      best_day_formula: bestDayFormula,
      time_reclaimed: timeReclaimed,
      weekday_rhythm: weekdayRhythm,
      hall_of_fame: hallOfFame,
      daily_series: dailySeries,
      heatmap_90d: heatmap90d,
      habit_stats: habitStats,
      achievements,
      closest_next: closestNext,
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
