"use client";

import React, { useEffect, useRef, useState } from "react";
import { SolarDuotone, SolarLinear } from "@/components/icons/SolarIcons";
import {
  MoodFaceSvg,
  QUICK_MOOD_OPTIONS,
  normalizeBookMood,
} from "@/components/book/MoodFaceSvg";
import {
  ENERGY_OPTIONS,
  EnergyBatteryIcon,
  normalizeEnergyLevel,
} from "@/components/journal/EnergyBatteryIcon";
import type { DiaryLocationWeather } from "@/components/journal/PhysicalDiaryBook";
import {
  BottomSaveBar,
  JournalSaveState,
} from "@/components/journal/BottomSaveBar";

const QUICK_EMOTIONS: Array<{
  id: string;
  label: string;
  color: string;
  tint: string;
  Icon: React.ComponentType<{ className?: string; style?: React.CSSProperties }>;
}> = [
  { id: "loved", label: "Loved", color: "#E05A7A", tint: "rgba(224,90,122,0.14)", Icon: SolarDuotone.Heart },
  { id: "calm", label: "Calm", color: "#4A9E96", tint: "rgba(74,158,150,0.14)", Icon: SolarDuotone.Leaf },
  { id: "excited", label: "Excited", color: "#E59A2B", tint: "rgba(229,154,43,0.15)", Icon: SolarDuotone.Bolt },
  { id: "grateful", label: "Grateful", color: "#D49B2A", tint: "rgba(212,155,42,0.15)", Icon: SolarDuotone.Sun },
  { id: "confident", label: "Confident", color: "#3E925B", tint: "rgba(62,146,91,0.14)", Icon: SolarDuotone.Crown },
  { id: "tired", label: "Tired", color: "#6E7BB8", tint: "rgba(110,123,184,0.15)", Icon: SolarDuotone.Sleeping },
  { id: "anxious", label: "Anxious", color: "#DF7A3B", tint: "rgba(223,122,59,0.15)", Icon: SolarDuotone.Pulse },
  { id: "frustrated", label: "Frustrated", color: "#D95548", tint: "rgba(217,85,72,0.14)", Icon: SolarDuotone.Fire },
  { id: "lonely", label: "Lonely", color: "#6584A6", tint: "rgba(101,132,166,0.15)", Icon: SolarDuotone.CloudRain },
  { id: "sad", label: "Sad", color: "#5489C7", tint: "rgba(84,137,199,0.15)", Icon: SolarDuotone.SadCircle },
  { id: "overwhelmed", label: "Overwhelmed", color: "#8B6BBF", tint: "rgba(139,107,191,0.15)", Icon: SolarDuotone.CloudStorm },
  { id: "confused", label: "Confused", color: "#B58C43", tint: "rgba(181,140,67,0.15)", Icon: SolarDuotone.QuestionCircle },
];

const LAST_CITY_STORAGE_KEY = "selflog_last_city";

interface CitySearchResult {
  id: string;
  name: string;
  region: string;
  country: string;
  lat: number;
  lon: number;
}

function getScoreLabel(score: number): string {
  if (score <= 2) return "Tough";
  if (score <= 4) return "Low";
  if (score <= 6) return "Steady";
  if (score <= 8) return "Great";
  return "Amazing";
}

function WeatherConditionIcon({
  iconKey,
  className = "w-[34px] h-[34px]",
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

function getWeatherSurfaceClass(iconKey: string): string {
  if (iconKey === "clear" || iconKey === "partly_cloudy") {
    return "bg-[#FBF3DC] dark:bg-[#292418]";
  }
  if (iconKey === "cloudy" || iconKey === "rain" || iconKey === "drizzle") {
    return "bg-[#EAF3FA] dark:bg-[#1A242E]";
  }
  return "bg-[#EEF1F6] dark:bg-[#1F2329]";
}

interface QuickJournalViewProps {
  selectedDate: string;
  displayDate: string;
  mood: string | null;
  emotions: string[];
  dayScore: number | null;
  energyLevel: string | null;
  sleepHours: number | null;
  selfieUrl: string | null;
  locationWeather: DiaryLocationWeather | null;
  isUploadingSelfie: boolean;
  saveState: JournalSaveState;
  lastSavedAt: string | null;
  onSaveNow: () => void;
  onChangeMood: (next: string | null) => void;
  onToggleEmotion: (emotionId: string) => void;
  onChangeDayScore: (next: number) => void;
  onChangeEnergy: (next: string | null) => void;
  onCommitSleep: (next: number) => void;
  onChangeLocationWeather: (next: DiaryLocationWeather | null) => void;
  onUploadSelfie: (file: File) => Promise<void>;
  onDeleteSelfie: () => Promise<void>;
}

export function QuickJournalView({
  selectedDate,
  displayDate,
  mood,
  emotions,
  dayScore,
  energyLevel,
  sleepHours,
  selfieUrl,
  locationWeather,
  isUploadingSelfie,
  saveState,
  lastSavedAt,
  onSaveNow,
  onChangeMood,
  onToggleEmotion,
  onChangeDayScore,
  onChangeEnergy,
  onCommitSleep,
  onChangeLocationWeather,
  onUploadSelfie,
  onDeleteSelfie,
}: QuickJournalViewProps) {
  const activeMood = normalizeBookMood(mood);
  const activeEnergy = normalizeEnergyLevel(energyLevel);

  // Day rating 1-10 pointer drag state
  const ratingTrackRef = useRef<HTMLDivElement | null>(null);
  const [draftScore, setDraftScore] = useState<number | null>(dayScore);
  const isDraggingScoreRef = useRef(false);

  useEffect(() => {
    setDraftScore(dayScore);
  }, [dayScore]);

  // Sleep slider draft state
  const [draftSleep, setDraftSleep] = useState<number>(sleepHours ?? 7);
  const sleepDebounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    setDraftSleep(sleepHours ?? 7);
  }, [sleepHours]);

  // Selfie input & lightbox
  const selfieInputRef = useRef<HTMLInputElement | null>(null);
  const [selfieLightboxOpen, setSelfieLightboxOpen] = useState(false);

  // Location & Weather search state
  const [cityQuery, setCityQuery] = useState("");
  const [cityResults, setCityResults] = useState<CitySearchResult[]>([]);
  const [isSearchingCity, setIsSearchingCity] = useState(false);
  const [isLoadingWeather, setIsLoadingWeather] = useState(false);
  const [lastCity, setLastCity] = useState<CitySearchResult | null>(null);

  useEffect(() => {
    if (typeof window === "undefined") return;
    try {
      const raw = window.localStorage.getItem(LAST_CITY_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as CitySearchResult;
        if (parsed && typeof parsed.name === "string" && typeof parsed.lat === "number") {
          setLastCity(parsed);
        }
      }
    } catch {
      // ignore
    }
  }, []);

  useEffect(() => {
    const trimmed = cityQuery.trim();
    if (trimmed.length < 2) {
      setCityResults([]);
      setIsSearchingCity(false);
      return;
    }
    setIsSearchingCity(true);
    const timer = setTimeout(async () => {
      try {
        const res = await fetch(
          `/api/weather?q=${encodeURIComponent(trimmed)}`
        );
        if (res.ok) {
          const data = (await res.json()) as { results?: CitySearchResult[] };
          setCityResults(data.results ?? []);
        }
      } catch {
        setCityResults([]);
      } finally {
        setIsSearchingCity(false);
      }
    }, 250);
    return () => clearTimeout(timer);
  }, [cityQuery]);

  const handleSelectCity = async (city: CitySearchResult) => {
    setCityQuery("");
    setCityResults([]);
    setIsLoadingWeather(true);
    if (typeof window !== "undefined") {
      try {
        window.localStorage.setItem(LAST_CITY_STORAGE_KEY, JSON.stringify(city));
        setLastCity(city);
      } catch {
        // ignore
      }
    }
    try {
      const res = await fetch(
        `/api/weather?lat=${city.lat}&lon=${city.lon}&date=${encodeURIComponent(
          selectedDate
        )}`
      );
      if (res.ok) {
        const w = (await res.json()) as {
          temp_c: number | null;
          temp_max_c: number | null;
          temp_min_c: number | null;
          weather_code: number;
          condition: string;
          icon_key: string;
        };
        onChangeLocationWeather({
          city: city.name,
          region: city.region || undefined,
          country: city.country,
          lat: city.lat,
          lon: city.lon,
          temp_c: w.temp_c,
          temp_max_c: w.temp_max_c,
          temp_min_c: w.temp_min_c,
          weather_code: w.weather_code,
          condition: w.condition,
          icon_key: w.icon_key,
        });
      }
    } catch {
      // ignore
    } finally {
      setIsLoadingWeather(false);
    }
  };

  const scoreFromClientX = (clientX: number): number => {
    const el = ratingTrackRef.current;
    if (!el) return draftScore ?? 5;
    const rect = el.getBoundingClientRect();
    const ratio = Math.max(0, Math.min(0.9999, (clientX - rect.left) / rect.width));
    return Math.min(10, Math.max(1, Math.floor(ratio * 10) + 1));
  };

  const handleScorePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    isDraggingScoreRef.current = true;
    setDraftScore(scoreFromClientX(e.clientX));
  };

  const handleScorePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!isDraggingScoreRef.current) return;
    setDraftScore(scoreFromClientX(e.clientX));
  };

  const handleScorePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!isDraggingScoreRef.current) return;
    isDraggingScoreRef.current = false;
    const finalScore = scoreFromClientX(e.clientX);
    setDraftScore(finalScore);
    onChangeDayScore(finalScore);
  };

  const commitSleepDebounced = (val: number) => {
    if (sleepDebounceRef.current) clearTimeout(sleepDebounceRef.current);
    sleepDebounceRef.current = setTimeout(() => {
      onCommitSleep(val);
    }, 280);
  };

  const sleepPct = Math.min(100, Math.max(0, (draftSleep / 12) * 100));
  const sleepFillColor =
    draftSleep >= 7 ? "#4A90E2" : draftSleep >= 5 ? "#E5B822" : "#E0635A";

  return (
    <div className="w-full flex flex-col gap-4 animate-[modeIn_180ms_ease-out]">
      {/* ROW 1: MOOD (Left) + ENERGY LEVEL (Right) */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-stretch">
        {/* 1. MOOD */}
        <section className="rounded-[16px] bg-card-surface zine-border zine-shadow p-4 sm:p-5 flex flex-col justify-between">
          <div className="flex items-center justify-between mb-3">
            <div className="flex items-center gap-2">
              <SolarDuotone.Smile className="w-5 h-5 text-[#E59A2B] shrink-0" />
              <h2 className="font-headline text-[16px] font-semibold text-ink">
                Mood
              </h2>
            </div>
            <span className="text-xs opacity-60 font-medium">
              {activeMood
                ? QUICK_MOOD_OPTIONS.find((m) => m.canonical === activeMood)?.label
                : "Tap one"}
            </span>
          </div>

          <div className="grid grid-cols-5 gap-1.5">
            {QUICK_MOOD_OPTIONS.map((opt) => {
              const selected = activeMood === opt.canonical;
              return (
                <button
                  key={opt.value}
                  type="button"
                  aria-pressed={selected}
                  onClick={() =>
                    onChangeMood(selected ? null : opt.canonical)
                  }
                  style={selected ? { backgroundColor: opt.bg } : undefined}
                  className={`group rounded-[14px] py-2.5 px-1 flex flex-col items-center justify-center gap-1.5 border-[1.5px] transition-all duration-150 ${
                    selected
                      ? "scale-[1.07] border-[#232721] dark:border-[#E2BE5C] dark:!bg-white/10 zine-shadow-sm opacity-100"
                      : "border-transparent bg-paper-bg/60 opacity-80 hover:opacity-100 hover:-translate-y-0.5"
                  }`}
                >
                  <MoodFaceSvg
                    mood={opt.canonical}
                    className="w-8 h-8 sm:w-9 sm:h-9"
                  />
                  <span
                    className={`text-[10.5px] sm:text-[11.5px] leading-none ${
                      selected
                        ? "font-bold text-[#232721] dark:text-ink"
                        : "font-semibold text-muted-ink"
                    }`}
                  >
                    {opt.label}
                  </span>
                </button>
              );
            })}
          </div>
        </section>

        {/* 2. ENERGY LEVEL */}
        <section className="rounded-[16px] bg-card-surface zine-border zine-shadow p-4 sm:p-5 flex flex-col justify-between">
          <div className="flex items-center justify-between mb-3">
            <div className="flex items-center gap-2">
              <SolarDuotone.BatteryCharge className="w-5 h-5 text-[#3E925B] dark:text-[#7BA870] shrink-0" />
              <h2 className="font-headline text-[16px] font-semibold text-ink">
                Energy Level
              </h2>
            </div>
            <span className="text-xs opacity-60 font-medium">
              {activeEnergy
                ? ENERGY_OPTIONS.find((e) => e.value === activeEnergy)?.label
                : "Tap one"}
            </span>
          </div>

          <div className="grid grid-cols-5 gap-1.5">
            {ENERGY_OPTIONS.map((opt) => {
              const selected = activeEnergy === opt.value;
              return (
                <button
                  key={opt.value}
                  type="button"
                  aria-pressed={selected}
                  onClick={() =>
                    onChangeEnergy(selected ? null : String(opt.value))
                  }
                  className={`rounded-[14px] py-2 px-1 flex flex-col items-center justify-center gap-1.5 border-[1.5px] transition-all duration-150 ${
                    selected
                      ? "scale-[1.06] bg-marigold/25 dark:bg-[#E2BE5C]/15 border-[#232721] dark:border-[#E2BE5C] zine-shadow-sm opacity-100"
                      : "border-transparent bg-paper-bg/60 opacity-75 hover:opacity-100 hover:-translate-y-0.5"
                  }`}
                >
                  <EnergyBatteryIcon
                    level={opt.value}
                    className="w-7 h-9"
                  />
                  <span
                    className={`text-[10px] sm:text-[11px] text-center leading-tight ${
                      selected
                        ? "font-bold text-ink"
                        : "font-semibold text-muted-ink"
                    }`}
                  >
                    {opt.label}
                  </span>
                </button>
              );
            })}
          </div>
        </section>
      </div>

      {/* ROW 2: DAY RATING (Left) + SLEEP DURATION (Right) */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-stretch">
        {/* 3. DAY RATING */}
        <section className="rounded-[16px] bg-card-surface zine-border zine-shadow p-4 sm:p-5 flex flex-col justify-between">
          <div className="flex items-center justify-between mb-3">
            <div className="flex items-center gap-2">
              <SolarDuotone.Star className="w-5 h-5 text-[#2D533E] dark:text-[#7BA870] shrink-0" />
              <h2 className="font-headline text-[16px] font-semibold text-ink">
                Day Rating
              </h2>
            </div>

            {draftScore !== null ? (
              <span className="rounded-full bg-[#DDEBD8] dark:bg-[#243627] text-[#264634] dark:text-[#A9CFA0] px-2.5 py-0.5 text-[12px] font-bold tabular-nums">
                {draftScore} / 10 · {getScoreLabel(draftScore)}
              </span>
            ) : (
              <span className="text-xs opacity-60 font-medium">
                Tap or slide
              </span>
            )}
          </div>

          <div
            ref={ratingTrackRef}
            onPointerDown={handleScorePointerDown}
            onPointerMove={handleScorePointerMove}
            onPointerUp={handleScorePointerUp}
            onPointerCancel={handleScorePointerUp}
            role="slider"
            aria-label="Day rating from 1 to 10"
            aria-valuemin={1}
            aria-valuemax={10}
            aria-valuenow={draftScore ?? undefined}
            className="grid grid-cols-10 gap-1 p-1 rounded-[14px] bg-[#F2EFE7] dark:bg-[#171A16] border border-[#232721]/12 dark:border-[#333931] touch-none select-none cursor-pointer"
          >
            {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((num) => {
              const isFilled = draftScore !== null && num < draftScore;
              const isCurrent = draftScore === num;
              return (
                <div
                  key={num}
                  className={`h-9 rounded-[9px] flex items-center justify-center text-[12.5px] tabular-nums transition-all duration-100 ${
                    isCurrent
                      ? "scale-[1.04] font-bold bg-[#2D533E] text-[#FFFDF9] dark:bg-[#5B8F63] dark:text-[#0F1410] shadow-xs"
                      : isFilled
                      ? "font-semibold bg-[#DDEBD8] text-[#264634] dark:bg-[#243627] dark:text-[#A9CFA0]"
                      : "font-medium text-[#232721]/55 dark:text-[#F1EFE9]/45 hover:bg-black/5 dark:hover:bg-white/5"
                  }`}
                >
                  {num}
                </div>
              );
            })}
          </div>

          <div className="text-[11px] opacity-55 mt-1.5 flex justify-between font-medium">
            <span>1 · Tough</span>
            <span>5 · Steady</span>
            <span>10 · Amazing</span>
          </div>
        </section>

        {/* 4. SLEEP DURATION */}
        <section className="rounded-[16px] bg-card-surface zine-border zine-shadow p-4 sm:p-5 flex flex-col justify-between gap-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <SolarDuotone.Moon className="w-5 h-5 text-[#5B7CFA] shrink-0" />
              <h2 className="font-headline text-[16px] font-semibold text-ink">
                Sleep Duration
              </h2>
            </div>
            <span className="font-headline text-[19px] font-bold text-ink tabular-nums whitespace-nowrap shrink-0">
              {draftSleep} hrs
            </span>
          </div>

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              aria-label="Decrease sleep"
              onClick={() => {
                const next = Math.max(0, draftSleep - 0.5);
                setDraftSleep(next);
                onCommitSleep(next);
              }}
              className="w-7 h-7 rounded-full zine-border bg-paper-bg flex items-center justify-center shrink-0 hover:bg-rail-sky"
            >
              <SolarLinear.Minus className="w-4 h-4" />
            </button>

            <div className="relative flex-1 flex items-center h-7">
              <div className="absolute inset-x-0 h-3 rounded-full zine-border bg-paper-bg overflow-hidden pointer-events-none">
                <div
                  style={{
                    width: `${sleepPct}%`,
                    backgroundColor: sleepFillColor,
                  }}
                  className="h-full transition-colors duration-150"
                />
              </div>
              <input
                type="range"
                min={0}
                max={12}
                step={0.5}
                value={Math.min(12, draftSleep)}
                onChange={(e) => {
                  const val = Number(e.target.value);
                  setDraftSleep(val);
                  commitSleepDebounced(val);
                }}
                onPointerUp={() => onCommitSleep(draftSleep)}
                onTouchEnd={() => onCommitSleep(draftSleep)}
                onBlur={() => onCommitSleep(draftSleep)}
                aria-label="Sleep hours"
                className="zine-slider relative z-10 w-full h-7"
              />
            </div>

            <button
              type="button"
              aria-label="Increase sleep"
              onClick={() => {
                const next = Math.min(12, draftSleep + 0.5);
                setDraftSleep(next);
                onCommitSleep(next);
              }}
              className="w-7 h-7 rounded-full zine-border bg-paper-bg flex items-center justify-center shrink-0 hover:bg-rail-sky"
            >
              <SolarLinear.Plus className="w-4 h-4" />
            </button>
          </div>

          <div className="flex justify-between w-full px-[38px] text-[11px] font-bold text-muted-ink tabular-nums">
            <span>0h</span>
            <span>4h</span>
            <span>8h</span>
            <span>12h</span>
          </div>
        </section>
      </div>

      {/* ROW 3: FULL-WIDTH EMOTIONS */}
      <section className="w-full rounded-[16px] bg-card-surface zine-border zine-shadow p-4 sm:p-5">
        <div className="flex items-center justify-between mb-3">
          <div className="flex items-center gap-2">
            <SolarDuotone.Heart className="w-5 h-5 text-[#E05A7A] shrink-0" />
            <h2 className="font-headline text-[16px] font-semibold text-ink">
              Emotions
            </h2>
          </div>
          <span className="text-xs opacity-60 font-medium">
            Pick as many as you felt
          </span>
        </div>

        <div className="flex flex-wrap gap-2">
          {QUICK_EMOTIONS.map((em) => {
            const selected = emotions.includes(em.id);
            const Icon = em.Icon;
            return (
              <button
                key={em.id}
                type="button"
                aria-pressed={selected}
                onClick={() => onToggleEmotion(em.id)}
                style={selected ? { backgroundColor: em.tint } : undefined}
                className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-[12.5px] font-semibold border-[1.5px] transition-all duration-150 active:scale-95 ${
                  selected
                    ? "border-[#232721] dark:border-[#E2BE5C] text-ink zine-shadow-sm"
                    : "bg-paper-bg text-muted-ink border-[#232721]/15 dark:border-[#333931] hover:text-ink hover:border-[#232721]/35"
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" style={{ color: em.color }} />
                <span>{em.label}</span>
              </button>
            );
          })}
        </div>
      </section>

      {/* ROW 4: LOCATION & WEATHER (Left) + COMPACT DAILY SELFIE (Right) */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-stretch">
        {/* 6. GLOBAL LOCATION & DAY WEATHER */}
        <section className="rounded-[16px] bg-card-surface zine-border zine-shadow p-4 sm:p-5 flex flex-col justify-between">
          <div className="flex items-center justify-between mb-2.5">
            <div className="flex items-center gap-2">
              <SolarDuotone.MapPoint className="w-5 h-5 text-[#E05A7A] shrink-0" />
              <h2 className="font-headline text-[16px] font-semibold text-ink">
                Location &amp; Weather
              </h2>
            </div>

            {locationWeather ? (
              <button
                type="button"
                onClick={() => onChangeLocationWeather(null)}
                className="text-xs font-semibold text-muted-ink hover:text-ink transition-colors"
              >
                Change ×
              </button>
            ) : (
              <span className="text-xs opacity-60 font-medium">Optional</span>
            )}
          </div>

          {isLoadingWeather ? (
            <div className="h-[68px] rounded-[12px] bg-paper-bg/70 zine-border flex items-center justify-center gap-2 text-xs font-semibold text-muted-ink">
              <SolarLinear.Spinner className="w-4 h-4 animate-spin" />
              <span>Checking sky for {displayDate}...</span>
            </div>
          ) : locationWeather ? (
            <div
              className={`rounded-[14px] border-[1.5px] border-[#232721] dark:border-[#333931] px-4 py-3 flex items-center justify-between gap-3 ${getWeatherSurfaceClass(
                locationWeather.icon_key
              )}`}
            >
              <div className="flex items-center gap-3 min-w-0">
                <WeatherConditionIcon
                  iconKey={locationWeather.icon_key}
                  className="w-[34px] h-[34px] shrink-0"
                />
                <div className="min-w-0">
                  <p className="text-[14px] font-bold text-ink truncate">
                    {locationWeather.city}
                    {locationWeather.country ? `, ${locationWeather.country}` : ""}
                  </p>
                  <p className="text-[12px] font-medium text-muted-ink">
                    {locationWeather.condition}
                  </p>
                </div>
              </div>

              <div className="text-right shrink-0 tabular-nums">
                <p className="font-headline text-[22px] font-bold text-ink leading-tight">
                  {locationWeather.temp_c !== null
                    ? `${locationWeather.temp_c}°C`
                    : "—"}
                </p>
                {locationWeather.temp_max_c !== null &&
                  locationWeather.temp_min_c !== null && (
                    <p className="text-[11px] font-semibold text-muted-ink">
                      H: {locationWeather.temp_max_c}° · L:{" "}
                      {locationWeather.temp_min_c}°
                    </p>
                  )}
              </div>
            </div>
          ) : (
            <div className="relative flex flex-col gap-2">
              <div className="flex items-center gap-2 rounded-[12px] bg-paper-bg zine-border px-3 py-2">
                <SolarLinear.Search className="w-4 h-4 text-muted-ink shrink-0" />
                <input
                  type="text"
                  value={cityQuery}
                  onChange={(e) => setCityQuery(e.target.value)}
                  placeholder="Search any city in the world..."
                  className="flex-1 bg-transparent text-[13px] text-ink placeholder:text-muted-ink/65 focus:outline-none"
                />
                {isSearchingCity && (
                  <SolarLinear.Spinner className="w-4 h-4 animate-spin text-muted-ink shrink-0" />
                )}
              </div>

              {cityResults.length > 0 && (
                <div className="rounded-[12px] bg-card-surface zine-border zine-shadow-sm overflow-hidden divide-y divide-paper-grid">
                  {cityResults.map((c) => (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => handleSelectCity(c)}
                      className="w-full px-3.5 py-2 text-left text-[12.5px] hover:bg-marigold/25 flex items-center justify-between gap-2 transition-colors"
                    >
                      <span className="font-semibold text-ink truncate">
                        {c.name}
                        {c.region ? `, ${c.region}` : ""}
                        {c.country ? `, ${c.country}` : ""}
                      </span>
                      <span className="text-[11px] text-muted-ink shrink-0">
                        Select
                      </span>
                    </button>
                  ))}
                </div>
              )}

              {lastCity && cityQuery.trim().length < 2 && (
                <div className="flex items-center gap-2">
                  <span className="text-[11px] text-muted-ink">Recent:</span>
                  <button
                    type="button"
                    onClick={() => handleSelectCity(lastCity)}
                    className="inline-flex items-center gap-1 rounded-full bg-paper-bg zine-border px-2.5 py-0.5 text-[11.5px] font-semibold text-ink hover:bg-marigold/30 transition-colors"
                  >
                    <SolarDuotone.MapPoint className="w-3 h-3 text-[#E05A7A]" />
                    <span>
                      {lastCity.name}
                      {lastCity.country ? `, ${lastCity.country}` : ""}
                    </span>
                  </button>
                </div>
              )}
            </div>
          )}
        </section>

        {/* 7. COMPACT HORIZONTAL DAILY SELFIE CARD */}
        <section className="rounded-[16px] bg-card-surface border-[1.5px] border-[#232721] dark:border-[#333931] zine-shadow p-3.5 sm:p-4 flex items-center gap-4">
          <input
            ref={selfieInputRef}
            type="file"
            accept="image/*"
            capture="user"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              e.target.value = "";
              if (f) onUploadSelfie(f);
            }}
          />

          {/* Left Square Frame */}
          <div className="shrink-0 w-[104px] h-[104px] sm:w-[116px] sm:h-[116px] aspect-square rounded-[12px] overflow-hidden border-[1.5px] border-[#232721]/25 dark:border-[#333931] bg-[#F5F2EA] dark:bg-[#161915]">
            {isUploadingSelfie ? (
              <div className="w-full h-full flex items-center justify-center">
                <SolarLinear.Spinner className="w-6 h-6 animate-spin text-[#E05A7A]" />
              </div>
            ) : selfieUrl ? (
              <button
                type="button"
                onClick={() => setSelfieLightboxOpen(true)}
                aria-label="View daily selfie"
                className="w-full h-full block group"
              >
                <img
                  src={selfieUrl}
                  alt={`Daily selfie for ${displayDate}`}
                  loading="lazy"
                  decoding="async"
                  className="object-cover w-full h-full group-hover:scale-[1.03] transition-transform duration-200"
                />
              </button>
            ) : (
              <button
                type="button"
                onClick={() => selfieInputRef.current?.click()}
                aria-label="Upload daily selfie"
                className="w-full h-full flex flex-col items-center justify-center gap-1 hover:bg-rail-blush/35 transition-colors cursor-pointer"
              >
                <SolarDuotone.Camera className="w-7 h-7 text-[#E05A7A]" />
              </button>
            )}
          </div>

          {/* Right Compact Controls */}
          <div className="flex-1 min-w-0 flex flex-col justify-center gap-2">
            <div className="flex items-center gap-1.5">
              <SolarDuotone.Camera className="w-[18px] h-[18px] text-[#E05A7A] shrink-0" />
              <h2 className="font-semibold text-sm text-ink">Daily Selfie</h2>
            </div>

            <p className="text-xs opacity-65 leading-snug">
              {selfieUrl
                ? "Captured for today"
                : "Snap one photo of yourself today"}
            </p>

            <div className="flex flex-wrap items-center gap-2">
              {selfieUrl ? (
                <>
                  <button
                    type="button"
                    onClick={() => selfieInputRef.current?.click()}
                    className="rounded-full zine-border bg-paper-bg px-3 py-1 text-[11.5px] font-bold text-ink hover:bg-marigold/30 transition-colors"
                  >
                    Replace
                  </button>
                  <button
                    type="button"
                    onClick={onDeleteSelfie}
                    className="text-[11.5px] font-semibold text-muted-ink hover:text-[#C94A3E] transition-colors"
                  >
                    Remove
                  </button>
                </>
              ) : (
                <button
                  type="button"
                  onClick={() => selfieInputRef.current?.click()}
                  className="rounded-full zine-border bg-marigold text-on-marigold px-3.5 py-1 text-[11.5px] font-bold hover:opacity-90 transition-opacity"
                >
                  Upload Selfie
                </button>
              )}
            </div>
          </div>
        </section>
      </div>

      {/* Bottom Reassuring Save Bar */}
      <BottomSaveBar
        saveState={saveState}
        lastSavedAt={lastSavedAt}
        onSaveNow={onSaveNow}
      />

      {/* Selfie Lightbox */}
      {selfieLightboxOpen && selfieUrl && (
        <div
          onClick={() => setSelfieLightboxOpen(false)}
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-label="Selfie preview"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-[14px] zine-border zine-shadow bg-card-surface p-4 flex flex-col gap-3 text-ink"
          >
            <div className="flex items-center justify-between">
              <span className="text-[13px] font-bold">
                Daily Selfie · {displayDate}
              </span>
              <button
                type="button"
                onClick={() => setSelfieLightboxOpen(false)}
                aria-label="Close"
                className="w-8 h-8 rounded-full zine-border bg-paper-bg flex items-center justify-center"
              >
                <SolarLinear.Close className="w-4 h-4" />
              </button>
            </div>
            <div className="rounded-[10px] zine-border overflow-hidden bg-paper-bg max-h-[65vh] flex items-center justify-center">
              <img
                src={selfieUrl}
                alt={`Daily selfie for ${displayDate}`}
                className="max-h-[65vh] w-auto object-contain"
              />
            </div>
            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => {
                  setSelfieLightboxOpen(false);
                  selfieInputRef.current?.click();
                }}
                className="rounded-full zine-border bg-paper-bg px-4 py-2 text-[12px] font-bold hover:bg-rail-butter"
              >
                Change Photo
              </button>
              <button
                type="button"
                onClick={async () => {
                  setSelfieLightboxOpen(false);
                  await onDeleteSelfie();
                }}
                className="rounded-full zine-border bg-rail-blush text-ink px-4 py-2 text-[12px] font-bold"
              >
                Delete
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
