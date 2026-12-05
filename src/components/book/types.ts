export interface PhotoMemoryItem {
  key: string;
  url: string;
  caption: string;
}

export interface BookEntryItem {
  id: string;
  entry_date: string;
  chapter_title: string | null;
  mood: string | null;
  day_score: number | null;
  sleep_hours: number | null;
  screen_time_min: number | null;
  highlight_line: string | null;
  selfie_url: string | null;
  photo_url: string | null;
  photos: PhotoMemoryItem[];
  audio_url: string | null;
  has_audio: boolean;
  audio_duration_sec: number | null;
  is_closed: number;
  silent_paper: number;
  preview?: string;
  raw_content: string | null;
  cleaned_content: string | null;
  activity_tags: string[];
  habits_completed_count: number;
  habits_total_count: number;
  completed_habit_names: string[];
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

export const MOOD_STYLES: Record<
  string,
  { label: string; emoji: string; bg: string; dot: string }
> = {
  radiant: { label: "Radiant", emoji: "😄", bg: "#FBE29D", dot: "#FBE29D" },
  calm: { label: "Calm", emoji: "😌", bg: "#C5E3D3", dot: "#C5E3D3" },
  okay: { label: "Okay", emoji: "🙂", bg: "#DDD4EE", dot: "#DDD4EE" },
  heavy: { label: "Heavy", emoji: "😔", bg: "#E5E0D8", dot: "#E5E0D8" },
  stressed: { label: "Stressed", emoji: "😣", bg: "#F5C6C2", dot: "#F5C6C2" },
};
