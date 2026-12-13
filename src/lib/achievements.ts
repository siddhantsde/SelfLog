import { and, eq, notInArray } from "drizzle-orm";
import type { DrizzleD1Database } from "drizzle-orm/d1";
import {
  journalEntries,
  schema,
  userAchievements,
  userSettings,
} from "@/db/schema";
import { addDaysToDateKey, parseDateKeyUTC } from "@/lib/date-utils";

export type AchievementCategory =
  | "first_steps"
  | "discipline"
  | "mastery"
  | "archive"
  | "secret";

export type AchievementRarity = "bronze" | "silver" | "gold" | "secret";

export interface AchievementDef {
  key: string;
  title: string;
  emoji?: string;
  category: AchievementCategory;
  rarity: AchievementRarity;
  description: string;
  target: number;
  is_secret: boolean;
  riddle: string | null;
}

export interface EvaluatedAchievement {
  key: string;
  title: string;
  category: AchievementCategory;
  rarity: AchievementRarity;
  description: string;
  target: number;
  current_progress: number;
  percent: number;
  unlocked: boolean;
  unlocked_at: number | null;
  is_secret: boolean;
  hint: string | null;
}

const VALID_EMOTIONS = new Set([
  "loved",
  "calm",
  "excited",
  "grateful",
  "confident",
  "tired",
  "anxious",
  "frustrated",
  "lonely",
  "sad",
  "overwhelmed",
  "confused",
]);

export const ACHIEVEMENTS: AchievementDef[] = [
  // GROUP 1: first_steps (3 Bronze Starters)
  {
    key: "day_one",
    title: "Day One",
    category: "first_steps",
    rarity: "bronze",
    description: "Log your very first day in Selflog",
    target: 1,
    is_secret: false,
    riddle: null,
  },
  {
    key: "first_voice",
    title: "First Voice",
    category: "first_steps",
    rarity: "bronze",
    description: "Record your first Voice Journal note",
    target: 1,
    is_secret: false,
    riddle: null,
  },
  {
    key: "vault_sealed",
    title: "Vault Sealed",
    category: "first_steps",
    rarity: "bronze",
    description: "Protect your journal with a 4-digit App Lock PIN",
    target: 1,
    is_secret: false,
    riddle: null,
  },

  // GROUP 2: discipline (5 Long-Term Streak & Volume Badges)
  {
    key: "two_week_spark",
    title: "Two-Week Spark",
    category: "discipline",
    rarity: "bronze",
    description: "Hold a 14-day journaling streak",
    target: 14,
    is_secret: false,
    riddle: null,
  },
  {
    key: "monthly_ritual",
    title: "Monthly Ritual",
    category: "discipline",
    rarity: "silver",
    description: "Hold a 30-day journaling streak",
    target: 30,
    is_secret: false,
    riddle: null,
  },
  {
    key: "weekend_anchor",
    title: "Weekend Anchor",
    category: "discipline",
    rarity: "silver",
    description: "Log both Saturday and Sunday for 6 straight weekends",
    target: 6,
    is_secret: false,
    riddle: null,
  },
  {
    key: "season_keeper",
    title: "Season Keeper",
    category: "discipline",
    rarity: "gold",
    description: "Hold a 90-day journaling streak",
    target: 90,
    is_secret: false,
    riddle: null,
  },
  {
    key: "club_365",
    title: "The 365 Club",
    category: "discipline",
    rarity: "gold",
    description: "Log 365 total days across your life book",
    target: 365,
    is_secret: false,
    riddle: null,
  },

  // GROUP 3: mastery (6 Silver/Gold Journal Quests)
  {
    key: "full_battery_week",
    title: "Full Battery Week",
    category: "mastery",
    rarity: "silver",
    description: "Energized energy & 7.5h+ sleep for 7 straight days",
    target: 7,
    is_secret: false,
    riddle: null,
  },
  {
    key: "sleep_architect",
    title: "Sleep Architect",
    category: "mastery",
    rarity: "gold",
    description: "Hit 7.5+ hours of sleep on 30 separate days",
    target: 30,
    is_secret: false,
    riddle: null,
  },
  {
    key: "golden_run",
    title: "Golden Run",
    category: "mastery",
    rarity: "silver",
    description: "Rate your day 8/10 or higher for 7 straight days",
    target: 7,
    is_secret: false,
    riddle: null,
  },
  {
    key: "upward_spiral",
    title: "Upward Spiral",
    category: "mastery",
    rarity: "silver",
    description: "Beat the previous day's rating across 4 straight days",
    target: 4,
    is_secret: false,
    riddle: null,
  },
  {
    key: "emotional_range",
    title: "Emotional Range",
    category: "mastery",
    rarity: "silver",
    description: "Tag all 12 emotions at least once across your history",
    target: 12,
    is_secret: false,
    riddle: null,
  },
  {
    key: "prompt_collector",
    title: "Prompt Collector",
    category: "mastery",
    rarity: "silver",
    description: "Answer all 8 Deep Journal prompts at least once",
    target: 8,
    is_secret: false,
    riddle: null,
  },

  // GROUP 4: archive (6 Silver/Gold Collection Badges)
  {
    key: "voice_capsule",
    title: "Voice Capsule",
    category: "archive",
    rarity: "silver",
    description: "Save 30 total minutes across Voice Journals",
    target: 30,
    is_secret: false,
    riddle: null,
  },
  {
    key: "month_of_you",
    title: "Month of You",
    category: "archive",
    rarity: "silver",
    description: "Capture 30 Daily Selfies in your Life Book",
    target: 30,
    is_secret: false,
    riddle: null,
  },
  {
    key: "century_of_faces",
    title: "Century of Faces",
    category: "archive",
    rarity: "gold",
    description: "Capture 100 Daily Selfies across your journey",
    target: 100,
    is_secret: false,
    riddle: null,
  },
  {
    key: "photo_archive",
    title: "Photo Archive",
    category: "archive",
    rarity: "silver",
    description: "Save 60 total Day Photos in Deep Journal",
    target: 60,
    is_secret: false,
    riddle: null,
  },
  {
    key: "all_weather_soul",
    title: "All-Weather Soul",
    category: "archive",
    rarity: "silver",
    description: "Log days across 4 different weather conditions",
    target: 4,
    is_secret: false,
    riddle: null,
  },
  {
    key: "world_wanderer",
    title: "World Wanderer",
    category: "archive",
    rarity: "gold",
    description: "Journal from 3 different cities with Location & Weather",
    target: 3,
    is_secret: false,
    riddle: null,
  },

  // GROUP 5: secret (4 Hidden ??? Badges)
  {
    key: "plot_twist",
    title: "Plot Twist",
    category: "secret",
    rarity: "secret",
    description: "Bounce from a 1–3/10 day to a 9–10/10 day within 48 hours",
    target: 1,
    is_secret: true,
    riddle: "Turn a rough storm into a masterpiece within 48 hours.",
  },
  {
    key: "rainy_day_joy",
    title: "Rainy Day Joy",
    category: "secret",
    rarity: "secret",
    description: "Rate a rainy or stormy day 9–10/10 with an Amazing mood",
    target: 1,
    is_secret: true,
    riddle: "Find pure joy on a day the sky refuses to clear.",
  },
  {
    key: "midnight_ink",
    title: "Midnight Ink",
    category: "secret",
    rarity: "secret",
    description: "Write in Deep Journal between 12:00 AM and 3:30 AM on 3 nights",
    target: 3,
    is_secret: true,
    riddle: "Write when the rest of the world is asleep, three nights over.",
  },
  {
    key: "the_comeback",
    title: "The Comeback",
    category: "secret",
    rarity: "secret",
    description: "Return after 7+ quiet days and build a 7-day streak",
    target: 7,
    is_secret: true,
    riddle: "Disappear for a week, then return stronger for seven straight days.",
  },
];

export const ACHIEVEMENT_MAP = new Map(ACHIEVEMENTS.map((a) => [a.key, a]));
const VALID_BADGE_KEYS = ACHIEVEMENTS.map((a) => a.key);

export function isHabitScheduledForDate(
  habit: { frequencyType: string; customDaysJson: string },
  dateKey: string
): boolean {
  if (habit.frequencyType === "daily") return true;
  const dt = parseDateKeyUTC(dateKey);
  const isoDay = dt.getUTCDay() === 0 ? 7 : dt.getUTCDay();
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
  energyLevel?: string | null;
  emotionsJson?: string | null;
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
  let hasEmotions = false;
  if (e.emotionsJson && e.emotionsJson !== "[]") {
    try {
      const arr = JSON.parse(e.emotionsJson);
      hasEmotions = Array.isArray(arr) && arr.length > 0;
    } catch {
      hasEmotions = false;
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
    e.screenTimeMin !== null ||
    Boolean(e.energyLevel) ||
    hasEmotions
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

  let currentStreak = 0;
  let freezesLeft = freezesAvailable;
  let cursor = activeDates.has(todayKey)
    ? todayKey
    : addDaysToDateKey(todayKey, -1);

  if (!activeDates.has(cursor) && freezesLeft > 0) {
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

function normalizeMoodForBadges(val: string | null | undefined): string | null {
  if (!val) return null;
  const v = val.trim().toLowerCase();
  if (v === "great" || v === "radiant" || v === "amazing") return "amazing";
  if (v === "good" || v === "calm") return "good";
  if (v === "okay") return "okay";
  if (v === "low" || v === "heavy" || v === "bad") return "bad";
  if (v === "tough" || v === "stressed" || v === "rough") return "rough";
  return v;
}

function parseEnergyNum(val: string | number | null | undefined): number | null {
  if (val === null || val === undefined) return null;
  if (typeof val === "number") return val >= 1 && val <= 5 ? val : null;
  const s = String(val).trim().toLowerCase();
  if (s === "1" || s === "drained") return 1;
  if (s === "2" || s === "low") return 2;
  if (s === "3" || s === "steady") return 3;
  if (s === "4" || s === "high" || s === "energized") return 4;
  if (s === "5" || s === "charged" || s === "fully charged") return 5;
  return null;
}

function resolveWeatherIcon(
  code: number | null,
  condition: string | null,
  explicitKey: string | null
): string | null {
  if (explicitKey) return explicitKey;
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
  if (c.includes("fog") || c.includes("mist")) return "fog";
  if (c.includes("partly")) return "partly_cloudy";
  if (c.includes("cloud") || c.includes("overcast")) return "cloudy";
  if (c.includes("clear") || c.includes("sun")) return "clear";
  return null;
}

function maxConsecutiveDayRun(sortedDates: string[]): number {
  let maxRun = 0;
  let run = 0;
  let prev: string | null = null;
  for (const d of sortedDates) {
    if (prev && addDaysToDateKey(prev, 1) === d) {
      run++;
    } else {
      run = 1;
    }
    if (run > maxRun) maxRun = run;
    prev = d;
  }
  return maxRun;
}

function computeWeekendAnchorRun(activeDates: Set<string>): number {
  const saturdays: string[] = [];
  for (const d of activeDates) {
    if (parseDateKeyUTC(d).getUTCDay() === 6) {
      const sunday = addDaysToDateKey(d, 1);
      if (activeDates.has(sunday)) {
        saturdays.push(d);
      }
    }
  }
  saturdays.sort();
  let best = 0;
  let run = 0;
  let prevSat: string | null = null;
  for (const sat of saturdays) {
    if (prevSat && addDaysToDateKey(prevSat, 7) === sat) {
      run++;
    } else {
      run = 1;
    }
    if (run > best) best = run;
    prevSat = sat;
  }
  return best;
}

function computeComebackMaxStreak(sortedActiveDates: string[]): number {
  if (sortedActiveDates.length === 0) return 0;
  let bestAfterGap = 0;
  let runAfterGap = 0;
  let hadGap = false;
  let prev: string | null = null;

  for (const d of sortedActiveDates) {
    if (!prev) {
      prev = d;
      continue;
    }
    const diffDays = Math.round(
      (parseDateKeyUTC(d).getTime() - parseDateKeyUTC(prev).getTime()) /
        86400000
    );
    if (diffDays >= 8) {
      // 7+ unlogged calendar days in between
      hadGap = true;
      runAfterGap = 1;
    } else if (diffDays === 1) {
      if (hadGap) runAfterGap++;
    } else {
      if (hadGap) runAfterGap = 1;
    }
    if (hadGap && runAfterGap > bestAfterGap) {
      bestAfterGap = runAfterGap;
    }
    prev = d;
  }
  return Math.min(7, bestAfterGap);
}

export async function evaluateAndSyncAchievements(
  db: DrizzleD1Database<typeof schema>,
  userId: string,
  todayKey: string,
  options?: {
    preloadedEntries?: Array<typeof journalEntries.$inferSelect>;
    existingUnlockedRows?: Array<typeof userAchievements.$inferSelect>;
    pinHash?: string | null;
  }
): Promise<{
  achievements: EvaluatedAchievement[];
  closest_next: EvaluatedAchievement[];
  newly_unlocked: AchievementDef[];
}> {
  const [entries, existingBadges, settingsRows] = await Promise.all([
    options?.preloadedEntries
      ? Promise.resolve(options.preloadedEntries)
      : db
          .select()
          .from(journalEntries)
          .where(eq(journalEntries.userId, userId)),
    options?.existingUnlockedRows
      ? Promise.resolve(options.existingUnlockedRows)
      : db
          .select()
          .from(userAchievements)
          .where(eq(userAchievements.userId, userId)),
    options?.pinHash !== undefined
      ? Promise.resolve([{ pinHash: options.pinHash }])
      : db
          .select({ pinHash: userSettings.pinHash })
          .from(userSettings)
          .where(eq(userSettings.userId, userId))
          .limit(1),
  ]);

  // Prune any retired legacy badges so X / 24 count is 100% accurate
  const hasRetired = existingBadges.some(
    (b) => !ACHIEVEMENT_MAP.has(b.badgeKey)
  );
  if (hasRetired) {
    await db
      .delete(userAchievements)
      .where(
        and(
          eq(userAchievements.userId, userId),
          notInArray(userAchievements.badgeKey, VALID_BADGE_KEYS)
        )
      );
  }

  const unlockedMap = new Map<string, number>();
  for (const row of existingBadges) {
    if (ACHIEVEMENT_MAP.has(row.badgeKey)) {
      unlockedMap.set(row.badgeKey, row.unlockedAt);
    }
  }

  const nonEmptyEntries = entries.filter(isNonEmptyEntryRow);
  const activeDates = new Set<string>(nonEmptyEntries.map((e) => e.entryDate));
  const sortedActiveDates = Array.from(activeDates).sort();

  const { currentStreak, bestStreak } = calculateStreaks(
    activeDates,
    todayKey,
    1
  );
  const maxStreak = Math.max(currentStreak, bestStreak);

  const hasVoice = entries.some((e) => Boolean(e.audioR2Key));
  const hasPin = Boolean(settingsRows[0]?.pinHash);
  const totalAudioSeconds = entries.reduce(
    (sum, e) => sum + (e.audioDurationSec ?? 0),
    0
  );
  const selfieCount = entries.filter((e) => Boolean(e.selfieR2Key)).length;

  let totalDayPhotos = 0;
  const distinctEmotions = new Set<string>();
  const distinctPrompts = new Set<string>();
  const distinctWeatherIcons = new Set<string>();
  const distinctCities = new Set<string>();

  const fullBatteryDates: string[] = [];
  let sleep30Count = 0;
  const goldenRunDates: string[] = [];
  const ratedByDate = new Map<string, number>();
  let midnightInkCount = 0;
  let hasRainyDayJoy = false;

  for (const e of entries) {
    // Day photos
    let photosLen = 0;
    if (e.photoKeysJson) {
      try {
        const arr = JSON.parse(e.photoKeysJson);
        if (Array.isArray(arr)) photosLen = arr.length;
      } catch {
        photosLen = 0;
      }
    }
    if (photosLen === 0 && e.photoR2Key) photosLen = 1;
    totalDayPhotos += photosLen;

    // Emotions
    if (e.emotionsJson) {
      try {
        const arr = JSON.parse(e.emotionsJson);
        if (Array.isArray(arr)) {
          for (const item of arr) {
            if (typeof item === "string") {
              const norm = item.trim().toLowerCase();
              if (VALID_EMOTIONS.has(norm)) distinctEmotions.add(norm);
            }
          }
        }
      } catch {
        // ignore
      }
    }

    // Diary sections (prompts, weather, city, midnight_ink)
    let entryWeatherIcon: string | null = null;
    if (e.diarySectionsJson) {
      try {
        const sec = JSON.parse(e.diarySectionsJson) as Record<string, unknown>;
        if (sec.midnight_ink === true) {
          midnightInkCount++;
        }

        // prompt_answers: array [{id, prompt, answer}] OR object {[prompt]: answer}
        if (Array.isArray(sec.prompt_answers)) {
          for (const item of sec.prompt_answers) {
            if (
              item &&
              typeof item === "object" &&
              typeof (item as { answer?: unknown }).answer === "string" &&
              (item as { answer: string }).answer.trim().length > 0
            ) {
              const key =
                typeof (item as { id?: unknown }).id === "string"
                  ? (item as { id: string }).id
                  : typeof (item as { prompt?: unknown }).prompt === "string"
                  ? (item as { prompt: string }).prompt
                  : "";
              if (key) distinctPrompts.add(key.trim().toLowerCase());
            }
          }
        } else if (
          sec.prompt_answers &&
          typeof sec.prompt_answers === "object"
        ) {
          for (const [k, v] of Object.entries(
            sec.prompt_answers as Record<string, unknown>
          )) {
            if (typeof v === "string" && v.trim().length > 0) {
              distinctPrompts.add(k.trim().toLowerCase());
            }
          }
        }

        // location_weather
        if (
          sec.location_weather &&
          typeof sec.location_weather === "object" &&
          !Array.isArray(sec.location_weather)
        ) {
          const lw = sec.location_weather as Record<string, unknown>;
          const cityRaw =
            typeof lw.city === "string"
              ? lw.city
              : typeof lw.location === "string"
              ? lw.location
              : "";
          const cityNorm = cityRaw.trim().toLowerCase();
          if (cityNorm) distinctCities.add(cityNorm);

          const code =
            typeof lw.weather_code === "number" ? lw.weather_code : null;
          const cond =
            typeof lw.condition === "string"
              ? lw.condition
              : typeof lw.weather_condition === "string"
              ? lw.weather_condition
              : null;
          const explicitKey =
            typeof lw.icon_key === "string" ? lw.icon_key : null;
          entryWeatherIcon = resolveWeatherIcon(code, cond, explicitKey);
          if (entryWeatherIcon) distinctWeatherIcons.add(entryWeatherIcon);
        }
      } catch {
        // ignore
      }
    }

    const energyNum = parseEnergyNum(e.energyLevel);
    const sleepHrs = e.sleepHours ?? null;
    if (sleepHrs !== null && sleepHrs >= 7.5) {
      sleep30Count++;
      if (energyNum !== null && energyNum >= 4) {
        fullBatteryDates.push(e.entryDate);
      }
    }

    if (e.dayScore !== null && e.dayScore !== undefined) {
      ratedByDate.set(e.entryDate, e.dayScore);
      if (e.dayScore >= 8) {
        goldenRunDates.push(e.entryDate);
      }
      if (
        e.dayScore >= 9 &&
        normalizeMoodForBadges(e.mood) === "amazing" &&
        (entryWeatherIcon === "rain" ||
          entryWeatherIcon === "drizzle" ||
          entryWeatherIcon === "storm")
      ) {
        hasRainyDayJoy = true;
      }
    }
  }

  fullBatteryDates.sort();
  goldenRunDates.sort();

  // Upward Spiral: strictly increasing Day Rating across consecutive calendar days
  const sortedRatedDates = Array.from(ratedByDate.keys()).sort();
  let maxUpwardRun = sortedRatedDates.length > 0 ? 1 : 0;
  let curUpward = 1;
  for (let i = 1; i < sortedRatedDates.length; i++) {
    const prevDate = sortedRatedDates[i - 1];
    const curDate = sortedRatedDates[i];
    if (
      addDaysToDateKey(prevDate, 1) === curDate &&
      ratedByDate.get(curDate)! > ratedByDate.get(prevDate)!
    ) {
      curUpward++;
      if (curUpward > maxUpwardRun) maxUpwardRun = curUpward;
    } else {
      curUpward = 1;
    }
  }

  // Plot Twist: 1-3/10 -> 9-10/10 within 48 hours (1-2 calendar days)
  let hasPlotTwist = false;
  for (let i = 0; i < sortedRatedDates.length; i++) {
    const d1 = sortedRatedDates[i];
    const s1 = ratedByDate.get(d1)!;
    if (s1 > 3) continue;
    const next1 = ratedByDate.get(addDaysToDateKey(d1, 1));
    const next2 = ratedByDate.get(addDaysToDateKey(d1, 2));
    if ((next1 !== undefined && next1 >= 9) || (next2 !== undefined && next2 >= 9)) {
      hasPlotTwist = true;
      break;
    }
  }

  const progressMap: Record<string, number> = {
    day_one: Math.min(1, nonEmptyEntries.length),
    first_voice: hasVoice ? 1 : 0,
    vault_sealed: hasPin ? 1 : 0,
    two_week_spark: maxStreak,
    monthly_ritual: maxStreak,
    weekend_anchor: computeWeekendAnchorRun(activeDates),
    season_keeper: maxStreak,
    club_365: nonEmptyEntries.length,
    full_battery_week: maxConsecutiveDayRun(fullBatteryDates),
    sleep_architect: sleep30Count,
    golden_run: maxConsecutiveDayRun(goldenRunDates),
    upward_spiral: sortedRatedDates.length >= 2 ? maxUpwardRun : 0,
    emotional_range: distinctEmotions.size,
    prompt_collector: distinctPrompts.size,
    voice_capsule: Math.floor(totalAudioSeconds / 60),
    month_of_you: selfieCount,
    century_of_faces: selfieCount,
    photo_archive: totalDayPhotos,
    all_weather_soul: distinctWeatherIcons.size,
    world_wanderer: distinctCities.size,
    plot_twist: hasPlotTwist ? 1 : 0,
    rainy_day_joy: hasRainyDayJoy ? 1 : 0,
    midnight_ink: midnightInkCount,
    the_comeback: computeComebackMaxStreak(sortedActiveDates),
  };

  const newlyUnlocked: AchievementDef[] = [];
  const now = Date.now();

  for (const def of ACHIEVEMENTS) {
    const prog = progressMap[def.key] ?? 0;
    if (prog >= def.target && !unlockedMap.has(def.key)) {
      await db
        .insert(userAchievements)
        .values({
          id: crypto.randomUUID(),
          userId,
          badgeKey: def.key,
          unlockedAt: now,
        })
        .onConflictDoNothing();
      unlockedMap.set(def.key, now);
      newlyUnlocked.push(def);
    }
  }

  const evaluated: EvaluatedAchievement[] = ACHIEVEMENTS.map((def) => {
    const unlockedAt = unlockedMap.get(def.key) ?? null;
    const isUnlocked = unlockedAt !== null;
    const rawProg = progressMap[def.key] ?? 0;
    const clampedProg = isUnlocked ? def.target : Math.min(def.target, rawProg);
    const pct = Math.min(100, Math.round((clampedProg / def.target) * 100));
    return {
      key: def.key,
      title: def.title,
      category: def.category,
      rarity: def.rarity,
      description: def.description,
      target: def.target,
      current_progress: clampedProg,
      percent: pct,
      unlocked: isUnlocked,
      unlocked_at: unlockedAt,
      is_secret: def.is_secret,
      hint: def.riddle,
    };
  });

  const closestNext = evaluated
    .filter((a) => !a.unlocked && !a.is_secret && a.target > 0)
    .sort((a, b) => b.percent - a.percent)
    .slice(0, 2);

  return {
    achievements: evaluated,
    closest_next: closestNext,
    newly_unlocked: newlyUnlocked,
  };
}

export async function checkAndUnlockAchievements(
  db: DrizzleD1Database<typeof schema>,
  userId: string,
  todayKey: string
): Promise<AchievementDef[]> {
  const { newly_unlocked } = await evaluateAndSyncAchievements(
    db,
    userId,
    todayKey
  );
  return newly_unlocked;
}
