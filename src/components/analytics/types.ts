import type { WeeklyLetterItem } from "@/components/insights/SundayLetterCard";
import type { JournalModuleKey } from "@/lib/journal-modules";

export type AnalyticsRange = "7" | "30" | "365" | "all";
export type AnalyticsTabId = "insights" | "trophies" | "reflections";
export type NewMoodKey = "rough" | "bad" | "okay" | "good" | "amazing";
export type WeatherIconKey =
  | "clear"
  | "partly_cloudy"
  | "cloudy"
  | "fog"
  | "drizzle"
  | "rain"
  | "snow"
  | "storm";

export interface StreakInfo {
  current_streak: number;
  best_streak: number;
  streak_freezes_available: number;
  freeze_used_yesterday: boolean;
  flame_tier: "spark" | "steady" | "blaze" | "golden";
}

export interface AchievementBadgeItem {
  key: string;
  title: string;
  category?: "first_steps" | "discipline" | "mastery" | "archive" | "secret";
  description: string;
  target: number;
  current_progress: number;
  percent?: number;
  unlocked: boolean;
  unlocked_at: number | null;
  rarity: "bronze" | "silver" | "gold" | "secret";
  is_secret: boolean;
  hint: string | null;
}

export interface AnalyticsKpis {
  avg_day_score: number | null;
  prev_avg_day_score: number | null;
  top_mood: NewMoodKey | null;
  top_mood_percent: number;
  avg_energy: number | null;
  avg_energy_label: string | null;
  avg_sleep_hours: number | null;
  days_logged: number;
  total_words: number;
}

export interface DailyTrendPoint {
  date: string;
  label: string;
  day_score: number | null;
  mood: NewMoodKey | null;
  mood_score: number | null;
  energy_level: number | null;
  sleep_hours: number | null;
  weather_condition: string | null;
  words: number;
}

export interface MoodBreakdownItem {
  mood: NewMoodKey;
  label: string;
  count: number;
  percent: number;
}

export interface EnergyBreakdownItem {
  level: 1 | 2 | 3 | 4 | 5;
  label: string;
  count: number;
  percent: number;
  avg_sleep_hours: number | null;
  avg_day_score: number | null;
}

export interface EmotionBalancePayload {
  light_count: number;
  heavy_count: number;
  light_percent: number;
  heavy_percent: number;
}

export interface EmotionRankItem {
  id: string;
  label: string;
  count: number;
  percent: number;
}

export interface WeatherStatItem {
  icon_key: WeatherIconKey;
  label: string;
  count: number;
  avg_temp_c: number | null;
  avg_day_score: number | null;
  top_mood: NewMoodKey | null;
}

export interface WeatherStatsPayload {
  conditions: WeatherStatItem[];
  most_visited_city: string | null;
  total_weather_days: number;
}

export interface CorrelationInsight {
  id: string;
  tone: "sage" | "gold" | "sky";
  title: string;
  detail: string;
}

export interface CorrelationsPayload {
  items: CorrelationInsight[];
  days_needed: number;
}

export interface ActivityGraphDay {
  date: string;
  activity_level: 0 | 1 | 2 | 3 | 4;
  rating_level: 0 | 1 | 2 | 3 | 4;
  mood_level: 0 | 1 | 2 | 3 | 4;
  energy_level: 0 | 1 | 2 | 3 | 4;
  day_score: number | null;
  mood: NewMoodKey | null;
  energy_raw: number | null;
  sleep_hours: number | null;
  weather_condition: string | null;
  weather_temp_c: number | null;
  words: number;
  has_photo: boolean;
  has_voice: boolean;
}

export interface RecapBucket {
  id: string;
  label: string;
  date_range: string;
  days_logged: number;
  total_days_in_period: number;
  avg_day_score: number | null;
  top_mood: NewMoodKey | null;
  avg_energy: number | null;
  avg_sleep_hours: number | null;
  top_emotions: string[];
  top_weather: {
    icon_key: WeatherIconKey;
    label: string;
    avg_temp_c: number | null;
  } | null;
  total_words: number;
  photos_count: number;
  voice_count: number;
  best_day: {
    date: string;
    day_score: number;
    mood: NewMoodKey | null;
  } | null;
  mood_counts: Record<NewMoodKey, number>;
}

export interface RecapsPayload {
  weekly: RecapBucket[];
  monthly: RecapBucket[];
  yearly: RecapBucket[];
}

export interface AnalyticsDashboardPayload {
  range: AnalyticsRange;
  enabled_modules: JournalModuleKey[];
  kpis: AnalyticsKpis;
  daily_series: DailyTrendPoint[];
  mood_breakdown: MoodBreakdownItem[];
  energy_breakdown: EnergyBreakdownItem[];
  top_emotions: EmotionRankItem[];
  emotion_balance: EmotionBalancePayload;
  weather_stats: WeatherStatsPayload;
  correlations: CorrelationsPayload;
  activity_graph_365d: ActivityGraphDay[];
  recaps: RecapsPayload;
  streak: StreakInfo;
  achievements: AchievementBadgeItem[];
  closest_next: AchievementBadgeItem[];
  latest_letter: WeeklyLetterItem | null;
  past_letters: WeeklyLetterItem[];
}
