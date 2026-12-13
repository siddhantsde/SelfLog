import { NextResponse } from "next/server";
import { desc, eq } from "drizzle-orm";
import { getDb } from "@/db";
import {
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
  isNonEmptyEntryRow,
} from "@/lib/achievements";
import { parseJournalModules } from "@/lib/journal-modules";
import { stripHtmlToPlain } from "@/lib/book-entry-serializer";
import type {
  ActivityGraphDay,
  AnalyticsRange,
  CorrelationInsight,
  DailyTrendPoint,
  EnergyBreakdownItem,
  MoodBreakdownItem,
  NewMoodKey,
  RecapBucket,
  WeatherIconKey,
  WeatherStatItem,
} from "@/components/analytics/types";

const MOOD_ORDER: NewMoodKey[] = ["amazing", "good", "okay", "bad", "rough"];
const MOOD_LABEL: Record<NewMoodKey, string> = {
  rough: "Rough",
  bad: "Bad",
  okay: "Okay",
  good: "Good",
  amazing: "Amazing",
};
const MOOD_SCORE: Record<NewMoodKey, number> = {
  rough: 1,
  bad: 2,
  okay: 3,
  good: 4,
  amazing: 5,
};

const ENERGY_META: Array<{ level: 1 | 2 | 3 | 4 | 5; label: string }> = [
  { level: 5, label: "Fully charged" },
  { level: 4, label: "Energized" },
  { level: 3, label: "Steady" },
  { level: 2, label: "Low" },
  { level: 1, label: "Drained" },
];

const EMOTION_META: Array<{ id: string; label: string }> = [
  { id: "loved", label: "Loved" },
  { id: "calm", label: "Calm" },
  { id: "excited", label: "Excited" },
  { id: "grateful", label: "Grateful" },
  { id: "confident", label: "Confident" },
  { id: "tired", label: "Tired" },
  { id: "anxious", label: "Anxious" },
  { id: "frustrated", label: "Frustrated" },
  { id: "lonely", label: "Lonely" },
  { id: "sad", label: "Sad" },
  { id: "overwhelmed", label: "Overwhelmed" },
  { id: "confused", label: "Confused" },
];

const WEATHER_LABELS: Record<WeatherIconKey, string> = {
  clear: "Sunny",
  partly_cloudy: "Partly Cloudy",
  cloudy: "Cloudy",
  fog: "Foggy",
  drizzle: "Drizzle",
  rain: "Rainy",
  snow: "Snowy",
  storm: "Stormy",
};

function normalizeNewMood(val: string | null | undefined): NewMoodKey | null {
  if (!val) return null;
  const v = val.trim().toLowerCase();
  if (v === "amazing" || v === "great" || v === "radiant") return "amazing";
  if (v === "good" || v === "calm") return "good";
  if (v === "okay") return "okay";
  if (v === "bad" || v === "low" || v === "heavy") return "bad";
  if (v === "rough" || v === "tough" || v === "stressed") return "rough";
  return null;
}

function normalizeEnergy(val: string | number | null | undefined): 1 | 2 | 3 | 4 | 5 | null {
  if (val === null || val === undefined) return null;
  if (typeof val === "number") {
    if (val >= 1 && val <= 5) return Math.round(val) as 1 | 2 | 3 | 4 | 5;
    return null;
  }
  const s = String(val).trim().toLowerCase();
  if (s === "1" || s === "drained") return 1;
  if (s === "2" || s === "low") return 2;
  if (s === "3" || s === "steady") return 3;
  if (s === "4" || s === "high" || s === "energized") return 4;
  if (s === "5" || s === "charged" || s === "fully charged") return 5;
  return null;
}

function energyLabelFromAvg(avg: number | null): string | null {
  if (avg === null) return null;
  const rounded = Math.min(5, Math.max(1, Math.round(avg))) as 1 | 2 | 3 | 4 | 5;
  return ENERGY_META.find((m) => m.level === rounded)?.label ?? "Steady";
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

interface ParsedLocationWeather {
  location: string | null;
  tempC: number | null;
  condition: string | null;
  iconKey: WeatherIconKey | null;
}

function resolveWeatherIconKey(
  code: number | null,
  condition: string | null
): WeatherIconKey | null {
  if (code !== null) {
    if (code === 0 || code === 1) return "clear";
    if (code === 2) return "partly_cloudy";
    if (code === 3) return "cloudy";
    if (code === 45 || code === 48) return "fog";
    if (code >= 51 && code <= 57) return "drizzle";
    if ((code >= 61 && code <= 67) || (code >= 80 && code <= 82)) return "rain";
    if ((code >= 71 && code <= 77) || code === 85 || code === 86) return "snow";
    if (code >= 95) return "storm";
  }
  if (!condition) return null;
  const c = condition.toLowerCase();
  if (c.includes("storm") || c.includes("thunder")) return "storm";
  if (c.includes("snow") || c.includes("sleet")) return "snow";
  if (c.includes("drizzle")) return "drizzle";
  if (c.includes("rain") || c.includes("shower")) return "rain";
  if (c.includes("fog") || c.includes("mist") || c.includes("haze")) return "fog";
  if (c.includes("partly")) return "partly_cloudy";
  if (c.includes("cloud") || c.includes("overcast")) return "cloudy";
  if (c.includes("clear") || c.includes("sun")) return "clear";
  return "partly_cloudy";
}

function parseDiaryExtras(jsonStr: string | null | undefined): {
  wordsExtra: string;
  weather: ParsedLocationWeather;
} {
  const empty: ParsedLocationWeather = {
    location: null,
    tempC: null,
    condition: null,
    iconKey: null,
  };
  if (!jsonStr) return { wordsExtra: "", weather: empty };
  try {
    const sec = JSON.parse(jsonStr) as Record<string, unknown>;
    const parts: string[] = [];
    if (Array.isArray(sec.grateful)) {
      for (const g of sec.grateful) {
        if (typeof g === "string" && g.trim()) parts.push(g.trim());
      }
    }
    if (typeof sec.win === "string" && sec.win.trim()) parts.push(sec.win.trim());
    if (typeof sec.memories_today === "string" && sec.memories_today.trim()) {
      parts.push(sec.memories_today.trim());
    }
    if (
      sec.prompt_answers &&
      typeof sec.prompt_answers === "object" &&
      !Array.isArray(sec.prompt_answers)
    ) {
      for (const v of Object.values(sec.prompt_answers as Record<string, unknown>)) {
        if (typeof v === "string" && v.trim()) parts.push(v.trim());
      }
    }

    let weather = empty;
    if (
      sec.location_weather &&
      typeof sec.location_weather === "object" &&
      !Array.isArray(sec.location_weather)
    ) {
      const lw = sec.location_weather as Record<string, unknown>;
      const loc =
        typeof lw.location === "string" && lw.location.trim()
          ? lw.location.trim()
          : null;
      const tempC =
        typeof lw.weather_temp_c === "number" && Number.isFinite(lw.weather_temp_c)
          ? lw.weather_temp_c
          : null;
      const condition =
        typeof lw.weather_condition === "string" && lw.weather_condition.trim()
          ? lw.weather_condition.trim()
          : null;
      const code =
        typeof lw.weather_code === "number" && Number.isFinite(lw.weather_code)
          ? lw.weather_code
          : null;
      const iconKey = resolveWeatherIconKey(code, condition);
      weather = { location: loc, tempC, condition, iconKey };
    }

    return { wordsExtra: parts.join(" "), weather };
  } catch {
    return { wordsExtra: "", weather: empty };
  }
}

function countEntryWords(entry: {
  cleanedContent: string | null;
  rawContent: string | null;
  diarySectionsJson: string;
}): number {
  const main = stripHtmlToPlain(entry.cleanedContent || entry.rawContent);
  const { wordsExtra } = parseDiaryExtras(entry.diarySectionsJson);
  const combined = `${main} ${wordsExtra}`.trim();
  return combined ? combined.split(/\s+/).filter(Boolean).length : 0;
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

function formatShortDate(dateKey: string): string {
  return parseDateKeyUTC(dateKey).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    timeZone: "UTC",
  });
}

function avgNums(nums: number[], decimals = 1): number | null {
  if (nums.length === 0) return null;
  const f = Math.pow(10, decimals);
  return Math.round((nums.reduce((a, b) => a + b, 0) / nums.length) * f) / f;
}

function buildRecapBucket(
  id: string,
  label: string,
  dateRange: string,
  totalDaysInPeriod: number,
  entries: Array<{
    entryDate: string;
    dayScore: number | null;
    mood: NewMoodKey | null;
    energy: number | null;
    sleepHours: number | null;
    emotions: string[];
    weather: ParsedLocationWeather;
    words: number;
    photos: number;
    isNonEmpty: boolean;
  }>
): RecapBucket {
  const nonEmpty = entries.filter((e) => e.isNonEmpty);
  const moodCounts: Record<NewMoodKey, number> = {
    rough: 0,
    bad: 0,
    okay: 0,
    good: 0,
    amazing: 0,
  };
  const emotionCounts = new Map<string, number>();
  const weatherGroups = new Map<
    WeatherIconKey,
    { count: number; temps: number[] }
  >();

  const scores: number[] = [];
  const energies: number[] = [];
  const sleeps: number[] = [];
  let totalWords = 0;
  let photosCount = 0;
  let bestDay: RecapBucket["best_day"] = null;

  for (const e of nonEmpty) {
    if (e.dayScore !== null) {
      scores.push(e.dayScore);
      if (
        !bestDay ||
        e.dayScore > bestDay.day_score ||
        (e.dayScore === bestDay.day_score && e.entryDate > bestDay.date)
      ) {
        bestDay = {
          date: e.entryDate,
          day_score: e.dayScore,
          mood: e.mood,
        };
      }
    }
    if (e.mood) moodCounts[e.mood]++;
    if (e.energy !== null) energies.push(e.energy);
    if (e.sleepHours !== null) sleeps.push(e.sleepHours);
    for (const em of e.emotions) {
      emotionCounts.set(em, (emotionCounts.get(em) ?? 0) + 1);
    }
    if (e.weather.iconKey) {
      const g = weatherGroups.get(e.weather.iconKey) ?? { count: 0, temps: [] };
      g.count++;
      if (e.weather.tempC !== null) g.temps.push(e.weather.tempC);
      weatherGroups.set(e.weather.iconKey, g);
    }
    totalWords += e.words;
    photosCount += e.photos;
  }

  let topMood: NewMoodKey | null = null;
  let topMoodCount = 0;
  for (const m of MOOD_ORDER) {
    if (moodCounts[m] > topMoodCount) {
      topMoodCount = moodCounts[m];
      topMood = m;
    }
  }

  const topEmotions = Array.from(emotionCounts.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, 3)
    .map(([id]) => id);

  let topWeather: RecapBucket["top_weather"] = null;
  const sortedW = Array.from(weatherGroups.entries()).sort(
    (a, b) => b[1].count - a[1].count
  );
  if (sortedW.length > 0) {
    const [ik, g] = sortedW[0];
    topWeather = {
      icon_key: ik,
      label: WEATHER_LABELS[ik],
      avg_temp_c: avgNums(g.temps, 0),
    };
  }

  return {
    id,
    label,
    date_range: dateRange,
    days_logged: nonEmpty.length,
    total_days_in_period: totalDaysInPeriod,
    avg_day_score: avgNums(scores, 1),
    top_mood: topMood,
    avg_energy: avgNums(energies, 1),
    avg_sleep_hours: avgNums(sleeps, 1),
    top_emotions: topEmotions,
    top_weather: topWeather,
    total_words: totalWords,
    photos_count: photosCount,
    best_day: bestDay,
    mood_counts: moodCounts,
  };
}

export async function GET(request: Request) {
  try {
    const session = await requireUserSession();
    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const rawRange = searchParams.get("range");
    const rangeMode: AnalyticsRange =
      rawRange === "7" ||
      rawRange === "30" ||
      rawRange === "365" ||
      rawRange === "all"
        ? rawRange
        : rawRange === "year"
        ? "365"
        : rawRange === "month"
        ? "30"
        : "30";

    const todayParam = searchParams.get("today");
    const todayKey =
      todayParam && isValidDateKey(todayParam)
        ? todayParam
        : new Date().toISOString().slice(0, 10);
    const yesterdayKey = addDaysToDateKey(todayKey, -1);

    const db = await getDb();

    const [settingsRows, allEntries, unlockedRows, letters] = await Promise.all([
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
        .from(userAchievements)
        .where(eq(userAchievements.userId, session.user.id)),
      db
        .select()
        .from(weeklyLetters)
        .where(eq(weeklyLetters.userId, session.user.id))
        .orderBy(desc(weeklyLetters.weekStartDate)),
    ]);

    // Pre-parse every row once
    const parsedRows = allEntries.map((e) => {
      const mood = normalizeNewMood(e.mood);
      const energy = normalizeEnergy(e.energyLevel);
      const emotions = parseJsonArray(e.emotionsJson).map((x) =>
        x.trim().toLowerCase()
      );
      const { weather } = parseDiaryExtras(e.diarySectionsJson);
      const words = countEntryWords(e);
      const photos = countEntryPhotos(e);
      const hasPhoto = photos > 0;
      const hasVoice = Boolean(e.audioR2Key);
      const isNonEmpty = isNonEmptyEntryRow(e);
      return {
        raw: e,
        entryDate: e.entryDate,
        dayScore: e.dayScore ?? null,
        mood,
        energy,
        sleepHours: e.sleepHours ?? null,
        emotions,
        weather,
        words,
        photos,
        hasPhoto,
        hasVoice,
        isNonEmpty,
      };
    });

    const nonEmptyRows = parsedRows.filter((r) => r.isNonEmpty);
    const rowByDate = new Map(parsedRows.map((r) => [r.entryDate, r]));

    const activeDates = new Set<string>();
    for (const r of nonEmptyRows) activeDates.add(r.entryDate);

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

    // Determine range window
    let rangeStart = addDaysToDateKey(todayKey, -29);
    if (rangeMode === "7") {
      rangeStart = addDaysToDateKey(todayKey, -6);
    } else if (rangeMode === "365") {
      rangeStart = addDaysToDateKey(todayKey, -364);
    } else if (rangeMode === "all") {
      const sorted = Array.from(activeDates).sort();
      if (sorted.length > 0) rangeStart = sorted[0];
    }

    const startMs = parseDateKeyUTC(rangeStart).getTime();
    const endMs = parseDateKeyUTC(todayKey).getTime();
    const rangeDays = Math.min(
      730,
      Math.max(1, Math.round((endMs - startMs) / 86400000) + 1)
    );

    // Previous period for delta pill (only for 7, 30, 365)
    let prevAvgScore: number | null = null;
    if (rangeMode !== "all") {
      const prevEnd = addDaysToDateKey(rangeStart, -1);
      const prevStart = addDaysToDateKey(prevEnd, -(rangeDays - 1));
      const prevScores: number[] = [];
      for (let i = 0; i < rangeDays; i++) {
        const dKey = addDaysToDateKey(prevStart, i);
        const r = rowByDate.get(dKey);
        if (r && r.dayScore !== null) prevScores.push(r.dayScore);
      }
      prevAvgScore = avgNums(prevScores, 1);
    }

    const dailySeries: DailyTrendPoint[] = [];
    const rangeScores: number[] = [];
    const rangeEnergies: number[] = [];
    const rangeSleeps: number[] = [];
    const moodCounts: Record<NewMoodKey, number> = {
      rough: 0,
      bad: 0,
      okay: 0,
      good: 0,
      amazing: 0,
    };
    const energyCounts: Record<1 | 2 | 3 | 4 | 5, number> = {
      1: 0,
      2: 0,
      3: 0,
      4: 0,
      5: 0,
    };
    const emotionCounts = new Map<string, number>();
    const cityCounts = new Map<string, number>();
    const weatherAgg = new Map<
      WeatherIconKey,
      {
        count: number;
        temps: number[];
        scores: number[];
        moods: Record<NewMoodKey, number>;
      }
    >();

    let daysLoggedInRange = 0;
    let totalWordsInRange = 0;

    for (let i = 0; i < rangeDays; i++) {
      const dateKey = addDaysToDateKey(rangeStart, i);
      const r = rowByDate.get(dateKey);

      if (r && r.isNonEmpty) {
        daysLoggedInRange++;
        totalWordsInRange += r.words;
        if (r.dayScore !== null) rangeScores.push(r.dayScore);
        if (r.mood) moodCounts[r.mood]++;
        if (r.energy !== null) {
          rangeEnergies.push(r.energy);
          energyCounts[r.energy]++;
        }
        if (r.sleepHours !== null) rangeSleeps.push(r.sleepHours);
        for (const em of r.emotions) {
          emotionCounts.set(em, (emotionCounts.get(em) ?? 0) + 1);
        }
        if (r.weather.location) {
          cityCounts.set(
            r.weather.location,
            (cityCounts.get(r.weather.location) ?? 0) + 1
          );
        }
        if (r.weather.iconKey) {
          const wg = weatherAgg.get(r.weather.iconKey) ?? {
            count: 0,
            temps: [],
            scores: [],
            moods: { rough: 0, bad: 0, okay: 0, good: 0, amazing: 0 },
          };
          wg.count++;
          if (r.weather.tempC !== null) wg.temps.push(r.weather.tempC);
          if (r.dayScore !== null) wg.scores.push(r.dayScore);
          if (r.mood) wg.moods[r.mood]++;
          weatherAgg.set(r.weather.iconKey, wg);
        }
      }

      dailySeries.push({
        date: dateKey,
        label: formatShortDate(dateKey),
        day_score: r?.dayScore ?? null,
        mood: r?.mood ?? null,
        mood_score: r?.mood ? MOOD_SCORE[r.mood] : null,
        energy_level: r?.energy ?? null,
        sleep_hours: r?.sleepHours ?? null,
        weather_condition: r?.weather.condition ?? null,
        words: r?.words ?? 0,
      });
    }

    const totalMoodDays = Object.values(moodCounts).reduce((a, b) => a + b, 0);
    let topMood: NewMoodKey | null = null;
    let topMoodCount = 0;
    for (const m of MOOD_ORDER) {
      if (moodCounts[m] > topMoodCount) {
        topMoodCount = moodCounts[m];
        topMood = m;
      }
    }

    const avgEnergy = avgNums(rangeEnergies, 1);

    const kpis = {
      avg_day_score: avgNums(rangeScores, 1),
      prev_avg_day_score: prevAvgScore,
      top_mood: topMood,
      top_mood_percent:
        totalMoodDays > 0 ? Math.round((topMoodCount / totalMoodDays) * 100) : 0,
      avg_energy: avgEnergy,
      avg_energy_label: energyLabelFromAvg(avgEnergy),
      avg_sleep_hours: avgNums(rangeSleeps, 1),
      days_logged: daysLoggedInRange,
      total_words: totalWordsInRange,
    };

    const moodBreakdown: MoodBreakdownItem[] = MOOD_ORDER.map((m) => ({
      mood: m,
      label: MOOD_LABEL[m],
      count: moodCounts[m],
      percent:
        totalMoodDays > 0 ? Math.round((moodCounts[m] / totalMoodDays) * 100) : 0,
    }));

    const totalEnergyDays = Object.values(energyCounts).reduce(
      (a, b) => a + b,
      0
    );
    const energyBreakdown: EnergyBreakdownItem[] = ENERGY_META.map((em) => ({
      level: em.level,
      label: em.label,
      count: energyCounts[em.level],
      percent:
        totalEnergyDays > 0
          ? Math.round((energyCounts[em.level] / totalEnergyDays) * 100)
          : 0,
    }));

    const topEmotions = EMOTION_META.map((em) => {
      const cnt = emotionCounts.get(em.id) ?? 0;
      return {
        id: em.id,
        label: em.label,
        count: cnt,
        percent:
          daysLoggedInRange > 0 ? Math.round((cnt / daysLoggedInRange) * 100) : 0,
      };
    })
      .filter((x) => x.count > 0)
      .sort((a, b) => b.count - a.count);

    const weatherConditions: WeatherStatItem[] = Array.from(weatherAgg.entries())
      .map(([ik, wg]) => {
        let bestW: NewMoodKey | null = null;
        let bestWCnt = 0;
        for (const m of MOOD_ORDER) {
          if (wg.moods[m] > bestWCnt) {
            bestWCnt = wg.moods[m];
            bestW = m;
          }
        }
        return {
          icon_key: ik,
          label: WEATHER_LABELS[ik],
          count: wg.count,
          avg_temp_c: avgNums(wg.temps, 0),
          avg_day_score: avgNums(wg.scores, 1),
          top_mood: bestW,
        };
      })
      .sort((a, b) => b.count - a.count);

    let mostVisitedCity: string | null = null;
    let mostCityCnt = 0;
    for (const [city, cnt] of cityCounts.entries()) {
      if (cnt > mostCityCnt) {
        mostCityCnt = cnt;
        mostVisitedCity = city;
      }
    }

    const weatherStats = {
      conditions: weatherConditions,
      most_visited_city: mostVisitedCity,
      total_weather_days: weatherConditions.reduce((s, c) => s + c.count, 0),
    };

    // Smart Correlations ($0 AI cost — computed from full history)
    const correlationItems: CorrelationInsight[] = [];

    // 1. Sleep <-> Day Rating
    const goodSleepScores = nonEmptyRows
      .filter((r) => r.dayScore !== null && r.sleepHours !== null && r.sleepHours >= 7.5)
      .map((r) => r.dayScore!);
    const shortSleepScores = nonEmptyRows
      .filter((r) => r.dayScore !== null && r.sleepHours !== null && r.sleepHours < 6.5)
      .map((r) => r.dayScore!);
    if (
      goodSleepScores.length >= 2 &&
      shortSleepScores.length >= 2 &&
      goodSleepScores.length + shortSleepScores.length >= 4
    ) {
      const avgGood = avgNums(goodSleepScores, 1)!;
      const avgShort = avgNums(shortSleepScores, 1)!;
      const diff = Math.round((avgGood - avgShort) * 10) / 10;
      if (Math.abs(diff) >= 0.3) {
        correlationItems.push({
          id: "sleep_rating",
          tone: "sage",
          title:
            diff > 0
              ? `7.5h+ sleep boosts your day by +${diff} pts`
              : `Sleep shifts your day rating by ${diff} pts`,
          detail: `Days with 7.5+ hours of sleep average ${avgGood}/10 vs ${avgShort}/10 when under 6.5h.`,
        });
      }
    }

    // 2. Energy <-> Day Rating
    const highEnergyScores = nonEmptyRows
      .filter((r) => r.dayScore !== null && r.energy !== null && r.energy >= 4)
      .map((r) => r.dayScore!);
    const lowEnergyScores = nonEmptyRows
      .filter((r) => r.dayScore !== null && r.energy !== null && r.energy <= 2)
      .map((r) => r.dayScore!);
    if (highEnergyScores.length >= 2 && lowEnergyScores.length >= 2) {
      const avgHigh = avgNums(highEnergyScores, 1)!;
      const avgLow = avgNums(lowEnergyScores, 1)!;
      correlationItems.push({
        id: "energy_rating",
        tone: "gold",
        title: `High-energy days average ${avgHigh}/10`,
        detail: `Compared to ${avgLow}/10 on low or drained energy days.`,
      });
    }

    // 3. Weather <-> Day Rating (full history)
    const fullWeatherScores = new Map<WeatherIconKey, number[]>();
    for (const r of nonEmptyRows) {
      if (r.weather.iconKey && r.dayScore !== null) {
        const list = fullWeatherScores.get(r.weather.iconKey) ?? [];
        list.push(r.dayScore);
        fullWeatherScores.set(r.weather.iconKey, list);
      }
    }
    const qualifiedWeather = Array.from(fullWeatherScores.entries())
      .filter(([, arr]) => arr.length >= 2)
      .map(([ik, arr]) => ({ ik, avg: avgNums(arr, 1)! }))
      .sort((a, b) => b.avg - a.avg);
    if (qualifiedWeather.length >= 2) {
      const best = qualifiedWeather[0];
      const worst = qualifiedWeather[qualifiedWeather.length - 1];
      if (best.avg - worst.avg >= 0.4) {
        correlationItems.push({
          id: "weather_rating",
          tone: "sky",
          title: `${WEATHER_LABELS[best.ik]} days are your happiest (${best.avg}/10)`,
          detail: `Versus ${worst.avg}/10 on ${WEATHER_LABELS[worst.ik].toLowerCase()} days.`,
        });
      }
    }

    // 4. Peak Weekday or Emotion Booster
    const weekdayNames = [
      "Monday",
      "Tuesday",
      "Wednesday",
      "Thursday",
      "Friday",
      "Saturday",
      "Sunday",
    ];
    const weekdayBuckets: number[][] = [[], [], [], [], [], [], []];
    for (const r of nonEmptyRows) {
      if (r.dayScore === null) continue;
      const wd = parseDateKeyUTC(r.entryDate).getUTCDay();
      const idx = wd === 0 ? 6 : wd - 1;
      weekdayBuckets[idx].push(r.dayScore);
    }
    const qualifiedWeekdays = weekdayBuckets
      .map((arr, idx) => ({
        name: weekdayNames[idx],
        avg: arr.length >= 2 ? avgNums(arr, 1) : null,
      }))
      .filter((x): x is { name: string; avg: number } => x.avg !== null)
      .sort((a, b) => b.avg - a.avg);
    if (qualifiedWeekdays.length >= 2 && correlationItems.length < 4) {
      const topDay = qualifiedWeekdays[0];
      correlationItems.push({
        id: "peak_weekday",
        tone: "sage",
        title: `${topDay.name}s are your strongest day (${topDay.avg}/10)`,
        detail: `Your highest average day rating lands on ${topDay.name}s.`,
      });
    }

    const correlations = {
      items: correlationItems.slice(0, 4),
      days_needed: Math.max(0, 4 - nonEmptyRows.length),
    };

    // 365-Day Activity Graph (ending todayKey)
    const activityGraph365d: ActivityGraphDay[] = [];
    const graphStart = addDaysToDateKey(todayKey, -364);
    for (let i = 0; i < 365; i++) {
      const dKey = addDaysToDateKey(graphStart, i);
      const r = rowByDate.get(dKey);
      let activityLevel: 0 | 1 | 2 | 3 | 4 = 0;
      if (r && r.isNonEmpty) {
        const hasMedia = r.hasPhoto || r.hasVoice;
        const hasCheckIn =
          r.mood !== null || r.dayScore !== null || r.energy !== null || r.sleepHours !== null;
        if ((r.words >= 150 || (r.dayScore ?? 0) >= 8) && hasMedia && hasCheckIn) {
          activityLevel = 4;
        } else if (r.words >= 80 || (hasMedia && hasCheckIn)) {
          activityLevel = 3;
        } else if (r.words > 0 || hasMedia) {
          activityLevel = 2;
        } else {
          activityLevel = 1;
        }
      }

      let ratingLevel: 0 | 1 | 2 | 3 | 4 = 0;
      if (r?.dayScore !== null && r?.dayScore !== undefined) {
        if (r.dayScore <= 2) ratingLevel = 1;
        else if (r.dayScore <= 5) ratingLevel = 2;
        else if (r.dayScore <= 7) ratingLevel = 3;
        else ratingLevel = 4;
      }

      let moodLevel: 0 | 1 | 2 | 3 | 4 = 0;
      if (r?.mood) {
        if (r.mood === "rough" || r.mood === "bad") moodLevel = 1;
        else if (r.mood === "okay") moodLevel = 2;
        else if (r.mood === "good") moodLevel = 3;
        else moodLevel = 4;
      }

      let energyLevel: 0 | 1 | 2 | 3 | 4 = 0;
      if (r?.energy !== null && r?.energy !== undefined) {
        if (r.energy === 1) energyLevel = 1;
        else if (r.energy === 2 || r.energy === 3) energyLevel = 2;
        else if (r.energy === 4) energyLevel = 3;
        else energyLevel = 4;
      }

      activityGraph365d.push({
        date: dKey,
        activity_level: activityLevel,
        rating_level: ratingLevel,
        mood_level: moodLevel,
        energy_level: energyLevel,
        day_score: r?.dayScore ?? null,
        mood: r?.mood ?? null,
        energy_raw: r?.energy ?? null,
        sleep_hours: r?.sleepHours ?? null,
        weather_condition: r?.weather.condition ?? null,
        weather_temp_c: r?.weather.tempC ?? null,
        words: r?.words ?? 0,
        has_photo: r?.hasPhoto ?? false,
        has_voice: r?.hasVoice ?? false,
      });
    }

    // Pre-computed Recaps: Weekly (up to 12), Monthly (up to 12), Yearly
    const todayUtc = parseDateKeyUTC(todayKey);
    const utcDay = todayUtc.getUTCDay(); // 0=Sun..6=Sat
    const mondayOffset = utcDay === 0 ? -6 : 1 - utcDay;
    const currentWeekMonday = addDaysToDateKey(todayKey, mondayOffset);

    const weeklyRecaps: RecapBucket[] = [];
    for (let w = 0; w < 12; w++) {
      const wStart = addDaysToDateKey(currentWeekMonday, -w * 7);
      const wEnd = addDaysToDateKey(wStart, 6);
      const bucketRows: typeof parsedRows = [];
      for (let d = 0; d < 7; d++) {
        const row = rowByDate.get(addDaysToDateKey(wStart, d));
        if (row) bucketRows.push(row);
      }
      if (w === 0 || bucketRows.some((b) => b.isNonEmpty)) {
        const rangeLabel = `${formatShortDate(wStart)} – ${formatShortDate(wEnd)}`;
        weeklyRecaps.push(
          buildRecapBucket(
            `week-${wStart}`,
            w === 0 ? "This Week" : `Week of ${formatShortDate(wStart)}`,
            rangeLabel,
            7,
            bucketRows
          )
        );
      }
    }

    const monthKeysSet = new Set<string>([todayKey.slice(0, 7)]);
    for (const r of nonEmptyRows) monthKeysSet.add(r.entryDate.slice(0, 7));
    const sortedMonthKeys = Array.from(monthKeysSet).sort().reverse().slice(0, 12);

    const monthlyRecaps: RecapBucket[] = sortedMonthKeys.map((mk) => {
      const [y, m] = mk.split("-").map(Number);
      const daysInMonth = new Date(Date.UTC(y, m, 0)).getUTCDate();
      const monthRows = parsedRows.filter((r) => r.entryDate.startsWith(mk));
      const monthLabel = new Date(Date.UTC(y, m - 1, 1)).toLocaleDateString(
        "en-US",
        { month: "long", year: "numeric", timeZone: "UTC" }
      );
      return buildRecapBucket(
        `month-${mk}`,
        monthLabel,
        `${monthLabel.slice(0, 3)} 1 – ${daysInMonth}`,
        daysInMonth,
        monthRows
      );
    });

    const yearKeysSet = new Set<string>([todayKey.slice(0, 4)]);
    for (const r of nonEmptyRows) yearKeysSet.add(r.entryDate.slice(0, 4));
    const sortedYearKeys = Array.from(yearKeysSet).sort().reverse();

    const yearlyRecaps: RecapBucket[] = sortedYearKeys.map((yk) => {
      const yearNum = Number(yk);
      const isLeap =
        (yearNum % 4 === 0 && yearNum % 100 !== 0) || yearNum % 400 === 0;
      const daysInYear = isLeap ? 366 : 365;
      const yearRows = parsedRows.filter((r) => r.entryDate.startsWith(yk));
      return buildRecapBucket(
        `year-${yk}`,
        `${yk} in Review`,
        `Jan 1 – Dec 31, ${yk}`,
        daysInYear,
        yearRows
      );
    });

    // Preserved 24 Achievements (for Trophies tab)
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
    const allTimeWords = nonEmptyRows.reduce((sum, r) => sum + r.words, 0);
    const hasLongEntry = nonEmptyRows.some((r) => r.words >= 250);
    const hasSundayEntry = nonEmptyRows.some(
      (r) => parseDateKeyUTC(r.entryDate).getUTCDay() === 0
    );
    const hasLateEntry = nonEmptyRows.some((r) => {
      const h = new Date(r.raw.updatedAt).getHours();
      return h >= 0 && h < 5;
    });
    const hasFullPictureDay = nonEmptyRows.some(
      (r) =>
        Boolean(r.raw.rawContent?.trim() || r.raw.cleanedContent?.trim()) &&
        Boolean(r.mood || r.dayScore !== null) &&
        Boolean(r.raw.selfieR2Key)
    );
    const ratedAll = nonEmptyRows.filter((r) => r.dayScore !== null);
    const avgRatedAll =
      ratedAll.length >= 7
        ? ratedAll.reduce((s, r) => s + (r.dayScore ?? 0), 0) / ratedAll.length
        : 0;

    const progressForKey = (key: string): number => {
      switch (key) {
        case "first_page":
        case "pages_10":
        case "pages_30":
          return nonEmptyRows.length;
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
        case "golden_week":
          return avgRatedAll >= 8
            ? Math.min(7, ratedAll.length)
            : Math.min(6, ratedAll.length);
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
      golden_week: "silver",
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
        key: "full_picture",
        title: "Full Picture",
        description: "Log diary text, mood or rating, and a selfie in one day",
        target: 1,
        current_progress: hasFullPictureDay ? 1 : 0,
        unlocked: hasFullPictureDay,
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
        current_progress: Math.min(50, nonEmptyRows.length),
        unlocked: nonEmptyRows.length >= 50,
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
      kpis,
      daily_series: dailySeries,
      mood_breakdown: moodBreakdown,
      energy_breakdown: energyBreakdown,
      top_emotions: topEmotions,
      weather_stats: weatherStats,
      correlations,
      activity_graph_365d: activityGraph365d,
      recaps: {
        weekly: weeklyRecaps,
        monthly: monthlyRecaps,
        yearly: yearlyRecaps,
      },
      streak: {
        current_streak: currentStreak,
        best_streak: bestStreak,
        streak_freezes_available: freezesAvailable,
        freeze_used_yesterday: freezeUsedYesterday,
        flame_tier: flameTier,
      },
      achievements,
      closest_next: closestNext,
    });
  } catch (error) {
    console.error("GET /api/analytics/dashboard failed:", error);
    return NextResponse.json(
      { error: "Failed to load analytics dashboard." },
      { status: 500 }
    );
  }
}
