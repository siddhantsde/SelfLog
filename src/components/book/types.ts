export interface BookEntryItem {
  id: string;
  entry_date: string;
  chapter_title: string | null;
  mood: string | null;
  highlight_line: string | null;
  photo_url: string | null;
  audio_url: string | null;
  has_audio: boolean;
  audio_duration_sec: number | null;
  is_closed: number;
  silent_paper: number;
  preview?: string;
  raw_content: string | null;
  cleaned_content: string | null;
  activity_tags: string[];
  completed_tasks_count: number;
}

export interface OnThisDayMemory {
  id: string;
  entry_date: string;
  label: string;
  chapter_title: string | null;
  snippet: string;
  photo_url: string | null;
  audio_url: string | null;
  audio_duration_sec: number | null;
}

export const MOOD_STYLES: Record<
  string,
  { label: string; bg: string; dot: string }
> = {
  radiant: { label: "Radiant", bg: "#FBE29D", dot: "#FBE29D" },
  calm: { label: "Calm", bg: "#C5E3D3", dot: "#C5E3D3" },
  okay: { label: "Okay", bg: "#DDD4EE", dot: "#DDD4EE" },
  heavy: { label: "Heavy", bg: "#E5E0D8", dot: "#E5E0D8" },
  stressed: { label: "Stressed", bg: "#F5C6C2", dot: "#F5C6C2" },
};
