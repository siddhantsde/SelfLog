import type { WeeklyLetterItem } from "@/components/insights/SundayLetterCard";
import type { JournalModuleKey } from "@/lib/journal-modules";

export type AnalyticsRange = "month" | "year" | "all";
export type AnalyticsTabId = "life" | "trophies" | "reflections";
export type CanonicalMood = "great" | "good" | "okay" | "low" | "tough";

export interface StreakInfo {
  current_streak: number;
  best_streak: number;
  streak_freezes_available: number;
  freeze_used_yesterday: boolean;
  flame_tier: "spark" | "steady" | "blaze" | "golden";
}

export interface LifeProofData {
  era_title: string;
  era_subtitle: string;
  total_words: number;
  book_pages: number;
  voice_minutes: number;
  days_captured: number;
  photos_preserved: number;
  habits_crushed: number;
}

export interface BestDayFormulaData {
  ready: boolean;
  days_needed: number;
  best_avg_score: number;
  best_sleep_hours: number | null;
  best_screen_hours: number | null;
  top_habit_name: string | null;
  rough_avg_sleep: number | null;
  rough_avg_screen: number | null;
}

export interface TimeReclaimedData {
  has_comparison: boolean;
  hours_won_back: number;
  screen_delta_min_per_day: number;
  sleep_bank_hours: number;
  avg_sleep_hours: number | null;
  avg_screen_time_min: number | null;
}

export interface WeekdayRhythmItem {
  day: string;
  avg_score: number | null;
  count: number;
  is_peak: boolean;
  is_toughest: boolean;
}

export interface HallOfFameData {
  best_day: {
    date: string;
    day_score: number;
    mood: CanonicalMood | null;
    chapter_title: string | null;
    preview_photo_url: string | null;
  } | null;
  unstoppable_habit: {
    name: string;
    emoji: string;
    completion_rate: number;
    best_streak: number;
  } | null;
  biggest_plot_twist: {
    from_date: string;
    from_score: number;
    to_date: string;
    to_score: number;
    jump: number;
  } | null;
  dreams_lived: {
    completed_count: number;
    total_count: number;
    latest_title: string | null;
  };
}

export interface DailySeriesPoint {
  date: string;
  day_score: number | null;
  mood: CanonicalMood | null;
  chapter_title: string | null;
  sleep_hours: number | null;
  screen_time_min: number | null;
  habits_done: number;
  habits_total: number;
  word_count: number;
}

export interface HeatmapPixel {
  date: string;
  day_score: number | null;
  mood: CanonicalMood | null;
  has_entry: boolean;
  is_freeze: boolean;
}

export interface HabitStatItem {
  id: string;
  name: string;
  emoji: string;
  color_tint: string;
  completion_rate_percent: number;
  current_streak: number;
  best_streak: number;
}

export interface AchievementBadgeItem {
  key: string;
  title: string;
  description: string;
  target: number;
  current_progress: number;
  unlocked: boolean;
  unlocked_at: number | null;
  rarity: "bronze" | "silver" | "gold";
  is_secret: boolean;
  hint: string | null;
}

export interface AnalyticsDashboardPayload {
  range: AnalyticsRange;
  enabled_modules: JournalModuleKey[];
  journal_modules_json: string;
  streak: StreakInfo;
  life_proof: LifeProofData;
  best_day_formula: BestDayFormulaData;
  time_reclaimed: TimeReclaimedData;
  weekday_rhythm: WeekdayRhythmItem[];
  hall_of_fame: HallOfFameData;
  daily_series: DailySeriesPoint[];
  heatmap_90d: HeatmapPixel[];
  habit_stats: HabitStatItem[];
  achievements: AchievementBadgeItem[];
  closest_next: AchievementBadgeItem[];
  latest_letter: WeeklyLetterItem | null;
  past_letters: WeeklyLetterItem[];
}
