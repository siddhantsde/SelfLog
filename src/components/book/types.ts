export interface PhotoMemoryItem {
  key: string;
  url: string;
  caption: string;
}

export interface DiarySectionsPayload {
  grateful: string[];
  win: string;
  memories_today: string;
  font_style?: "handwriting" | "book" | "clean";
}

export interface CompletedHabitBadge {
  name: string;
  emoji: string;
}

export interface BookEntryItem {
  id: string;
  entry_date: string;
  chapter_title: string | null;
  mood: string | null;
  day_score: number | null;
  sleep_hours: number | null;
  screen_time_min: number | null;
  energy_level: string | null;
  emotions: string[];
  diary_sections: DiarySectionsPayload;
  highlight_line: string | null;
  selfie_url: string | null;
  photo_url: string | null;
  photos: PhotoMemoryItem[];
  audio_url: string | null;
  has_audio: boolean;
  audio_duration_sec: number | null;
  is_favorite: number;
  is_closed: number;
  silent_paper: number;
  preview?: string;
  raw_content: string | null;
  cleaned_content: string | null;
  activity_tags: string[];
  habits_completed_count: number;
  habits_total_count: number;
  completed_habit_names: string[];
  habits_completed: CompletedHabitBadge[];
}

export interface OnThisDayMemory {
  id: string;
  entry_date: string;
  label: string;
  chapter_title: string | null;
  snippet: string;
  selfie_url?: string | null;
  photo_url: string | null;
  audio_url: string | null;
  audio_duration_sec: number | null;
}

export interface SelfieVaultItem {
  entry_date: string;
  selfie_url: string;
  mood: string | null;
  day_score: number | null;
  sleep_hours: number | null;
}

export interface BucketListItem {
  id: string;
  title: string;
  category: "travel" | "goal" | "experience" | "skill" | "personal";
  emoji: string;
  is_completed: number;
  completed_date: string | null;
  note: string | null;
  photo_url: string | null;
  sort_order: number;
  created_at: number;
  updated_at: number;
}

export interface VoiceBoxItem {
  id: string;
  entry_date: string;
  chapter_title: string | null;
  mood: string | null;
  day_score: number | null;
  audio_url: string;
  audio_duration_sec: number;
  transcript_preview: string;
  raw_content: string | null;
  cleaned_content: string | null;
  selfie_url: string | null;
  is_favorite: number;
}

export const MOOD_STYLES: Record<
  string,
  { label: string; emoji: string; bg: string; dot: string }
> = {
  great: { label: "Great", emoji: "😄", bg: "#FEF3C7", dot: "#F5B82E" },
  good: { label: "Good", emoji: "😊", bg: "#DCF5E0", dot: "#43A06F" },
  okay: { label: "Okay", emoji: "🙂", bg: "#E0EEFC", dot: "#5496D8" },
  low: { label: "Low", emoji: "😔", bg: "#ECE5FC", dot: "#8E7CC3" },
  tough: { label: "Tough", emoji: "😣", bg: "#FCE2E2", dot: "#E0635A" },
  radiant: { label: "Great", emoji: "😄", bg: "#FEF3C7", dot: "#F5B82E" },
  calm: { label: "Good", emoji: "😌", bg: "#DCF5E0", dot: "#43A06F" },
  heavy: { label: "Low", emoji: "😔", bg: "#ECE5FC", dot: "#8E7CC3" },
  stressed: { label: "Tough", emoji: "😣", bg: "#FCE2E2", dot: "#E0635A" },
};
