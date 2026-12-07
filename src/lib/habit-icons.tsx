"use client";

import React from "react";
import {
  Footprints,
  Dumbbell,
  Droplets,
  BookOpen,
  Brain,
  Moon,
  Sun,
  Utensils,
  Coffee,
  Smartphone,
  PenLine,
  Heart,
  Sparkles,
} from "lucide-react";

export interface HabitIconDef {
  id: string;
  label: string;
  color: string;
  Icon: React.ComponentType<{ className?: string; style?: React.CSSProperties }>;
}

export const HABIT_ICON_OPTIONS: HabitIconDef[] = [
  { id: "footprints", label: "Walk / Run", color: "#2D8A5B", Icon: Footprints },
  { id: "dumbbell", label: "Workout", color: "#EA6B3D", Icon: Dumbbell },
  { id: "droplets", label: "Hydrate", color: "#3A7BD5", Icon: Droplets },
  { id: "book-open", label: "Read", color: "#8C5E3C", Icon: BookOpen },
  { id: "brain", label: "Meditate", color: "#7B5EC4", Icon: Brain },
  { id: "moon", label: "Sleep", color: "#5269C9", Icon: Moon },
  { id: "sun", label: "Morning", color: "#D99B16", Icon: Sun },
  { id: "utensils", label: "Eat Well", color: "#2B9A66", Icon: Utensils },
  { id: "coffee", label: "Break", color: "#A4653A", Icon: Coffee },
  { id: "smartphone", label: "Screen Free", color: "#D94A4A", Icon: Smartphone },
  { id: "pen-line", label: "Write", color: "#2D533E", Icon: PenLine },
  { id: "heart", label: "Self-Care", color: "#D94D7A", Icon: Heart },
];

const LEGACY_EMOJI_TO_ICON: Record<string, string> = {
  "🏃": "footprints",
  "📚": "book-open",
  "🧘": "brain",
  "💧": "droplets",
  "💪": "dumbbell",
  "🥗": "utensils",
  "✍️": "pen-line",
  "📵": "smartphone",
  "🛏️": "moon",
  "✨": "sun",
};

const ICON_MAP = new Map(HABIT_ICON_OPTIONS.map((item) => [item.id, item]));

export function HabitIcon({
  value,
  className = "w-4 h-4",
}: {
  value: string | null | undefined;
  className?: string;
}) {
  const trimmed = value?.trim() ?? "";
  if (trimmed) {
    const def = ICON_MAP.get(trimmed);
    if (def) {
      const Icon = def.Icon;
      return <Icon className={className} style={{ color: def.color }} />;
    }
    // Render real emoji strings crisply centered at text-base
    if (/[^\u0000-\u007F]/.test(trimmed)) {
      return (
        <span className="text-base leading-none select-none flex items-center justify-center">
          {trimmed}
        </span>
      );
    }
    const legacyKey = LEGACY_EMOJI_TO_ICON[trimmed];
    if (legacyKey && ICON_MAP.has(legacyKey)) {
      const LegacyIcon = ICON_MAP.get(legacyKey)!.Icon;
      return (
        <LegacyIcon
          className={className}
          style={{ color: ICON_MAP.get(legacyKey)!.color }}
        />
      );
    }
  }
  return <Sparkles className={className} style={{ color: "#D99B16" }} />;
}
