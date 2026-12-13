"use client";

import React from "react";
import { SolarDuotone } from "@/components/icons/SolarIcons";
import type { NewMoodKey } from "./types";

export const NEW_MOOD_META: Record<
  NewMoodKey,
  { label: string; color: string }
> = {
  amazing: { label: "Amazing", color: "#5DBB46" },
  good: { label: "Good", color: "#9CD34E" },
  okay: { label: "Okay", color: "#F2C338" },
  bad: { label: "Bad", color: "#F59E3F" },
  rough: { label: "Rough", color: "#E66052" },
};

export const ANALYTICS_EMOTIONS: Record<
  string,
  {
    label: string;
    color: string;
    Icon: React.ComponentType<{ className?: string; style?: React.CSSProperties }>;
  }
> = {
  loved: { label: "Loved", color: "#E05A7A", Icon: SolarDuotone.Heart },
  calm: { label: "Calm", color: "#4A9E96", Icon: SolarDuotone.Leaf },
  excited: { label: "Excited", color: "#E59A2B", Icon: SolarDuotone.Bolt },
  grateful: { label: "Grateful", color: "#D49B2A", Icon: SolarDuotone.Sun },
  confident: { label: "Confident", color: "#3E925B", Icon: SolarDuotone.Crown },
  tired: { label: "Tired", color: "#6E7BB8", Icon: SolarDuotone.Sleeping },
  anxious: { label: "Anxious", color: "#DF7A3B", Icon: SolarDuotone.Pulse },
  frustrated: { label: "Frustrated", color: "#D95548", Icon: SolarDuotone.Fire },
  lonely: { label: "Lonely", color: "#6584A6", Icon: SolarDuotone.CloudRain },
  sad: { label: "Sad", color: "#5489C7", Icon: SolarDuotone.SadCircle },
  overwhelmed: { label: "Overwhelmed", color: "#8B6BBF", Icon: SolarDuotone.CloudStorm },
  confused: { label: "Confused", color: "#B58C43", Icon: SolarDuotone.QuestionCircle },
};

export function AnalyticsWeatherIcon({
  iconKey,
  className = "w-5 h-5",
}: {
  iconKey: string;
  className?: string;
}) {
  switch (iconKey) {
    case "clear":
      return <SolarDuotone.Sun className={`${className} text-[#E59A2B]`} />;
    case "partly_cloudy":
      return <SolarDuotone.CloudSun className={`${className} text-[#D49B2A]`} />;
    case "cloudy":
      return <SolarDuotone.Cloud className={`${className} text-[#6584A6]`} />;
    case "fog":
      return <SolarDuotone.Fog className={`${className} text-[#7A8494]`} />;
    case "drizzle":
      return <SolarDuotone.CloudWaterdrop className={`${className} text-[#5489C7]`} />;
    case "rain":
      return <SolarDuotone.CloudRain className={`${className} text-[#4A7EC7]`} />;
    case "snow":
      return <SolarDuotone.Snowflake className={`${className} text-[#5CA4D6]`} />;
    case "storm":
      return <SolarDuotone.CloudBolt className={`${className} text-[#8B6BBF]`} />;
    default:
      return <SolarDuotone.CloudSun className={`${className} text-[#D49B2A]`} />;
  }
}
