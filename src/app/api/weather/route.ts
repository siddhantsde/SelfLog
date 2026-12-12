import { NextResponse } from "next/server";
import { requireUserSession } from "@/lib/server-session";

type WeatherIconKey =
  | "clear"
  | "partly_cloudy"
  | "cloudy"
  | "fog"
  | "drizzle"
  | "rain"
  | "snow"
  | "storm";

function mapWmoCode(code: number): {
  condition: string;
  icon_key: WeatherIconKey;
} {
  if (code === 0) return { condition: "Clear sky", icon_key: "clear" };
  if (code === 1) return { condition: "Mainly clear", icon_key: "clear" };
  if (code === 2) return { condition: "Partly cloudy", icon_key: "partly_cloudy" };
  if (code === 3) return { condition: "Overcast", icon_key: "cloudy" };
  if (code === 45 || code === 48) return { condition: "Foggy", icon_key: "fog" };
  if (code >= 51 && code <= 57) return { condition: "Drizzle", icon_key: "drizzle" };
  if ((code >= 61 && code <= 67) || (code >= 80 && code <= 82)) {
    return { condition: "Rainy", icon_key: "rain" };
  }
  if ((code >= 71 && code <= 77) || code === 85 || code === 86) {
    return { condition: "Snowy", icon_key: "snow" };
  }
  if (code >= 95) return { condition: "Thunderstorm", icon_key: "storm" };
  return { condition: "Partly cloudy", icon_key: "partly_cloudy" };
}

function isWithinLast5Days(dateKey: string): boolean {
  const [y, m, d] = dateKey.split("-").map(Number);
  if (!y || !m || !d) return true;
  const target = Date.UTC(y, m - 1, d);
  const now = new Date();
  const todayUtc = Date.UTC(
    now.getUTCFullYear(),
    now.getUTCMonth(),
    now.getUTCDate()
  );
  const diffDays = (todayUtc - target) / 86400000;
  return diffDays <= 5 && diffDays >= -2;
}

export async function GET(request: Request) {
  try {
    const session = await requireUserSession();
    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const q = (searchParams.get("q") || "").trim();

    // Mode A: City Search
    if (q) {
      if (q.length < 2) {
        return NextResponse.json({ results: [] });
      }
      const geoUrl = `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(
        q
      )}&count=6&language=en&format=json`;
      const res = await fetch(geoUrl, { next: { revalidate: 3600 } });
      if (!res.ok) {
        return NextResponse.json({ results: [] });
      }
      const data = (await res.json()) as {
        results?: Array<{
          id?: number;
          name?: string;
          admin1?: string;
          country?: string;
          latitude?: number;
          longitude?: number;
        }>;
      };
      const results = (data.results ?? [])
        .filter(
          (r) =>
            typeof r.name === "string" &&
            typeof r.latitude === "number" &&
            typeof r.longitude === "number"
        )
        .map((r) => ({
          id: String(r.id ?? `${r.latitude},${r.longitude}`),
          name: r.name!,
          region: r.admin1 ?? "",
          country: r.country ?? "",
          lat: r.latitude!,
          lon: r.longitude!,
        }));
      return NextResponse.json({ results });
    }

    // Mode B: Day Weather
    const lat = Number(searchParams.get("lat"));
    const lon = Number(searchParams.get("lon"));
    const date = (searchParams.get("date") || "").trim();

    if (
      !Number.isFinite(lat) ||
      !Number.isFinite(lon) ||
      !/^\d{4}-\d{2}-\d{2}$/.test(date)
    ) {
      return NextResponse.json(
        { error: "Missing valid lat, lon, or date." },
        { status: 400 }
      );
    }

    const useForecast = isWithinLast5Days(date);
    const weatherUrl = useForecast
      ? `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&current=temperature_2m,weather_code&daily=weather_code,temperature_2m_max,temperature_2m_min&timezone=auto&start_date=${date}&end_date=${date}`
      : `https://archive-api.open-meteo.com/v1/archive?latitude=${lat}&longitude=${lon}&daily=weather_code,temperature_2m_max,temperature_2m_min&timezone=auto&start_date=${date}&end_date=${date}`;

    const wRes = await fetch(weatherUrl);
    if (!wRes.ok) {
      return NextResponse.json(
        { error: "Weather lookup unavailable." },
        { status: 502 }
      );
    }
    const wData = (await wRes.json()) as {
      current?: { temperature_2m?: number; weather_code?: number };
      daily?: {
        weather_code?: number[];
        temperature_2m_max?: number[];
        temperature_2m_min?: number[];
      };
    };

    const dailyCode = wData.daily?.weather_code?.[0];
    const currentCode = wData.current?.weather_code;
    const weatherCode =
      typeof currentCode === "number"
        ? currentCode
        : typeof dailyCode === "number"
        ? dailyCode
        : 2;

    const maxC = wData.daily?.temperature_2m_max?.[0];
    const minC = wData.daily?.temperature_2m_min?.[0];
    const curC = wData.current?.temperature_2m;

    const tempMaxC =
      typeof maxC === "number" ? Math.round(maxC) : typeof curC === "number" ? Math.round(curC) : null;
    const tempMinC =
      typeof minC === "number" ? Math.round(minC) : tempMaxC;
    const tempC =
      typeof curC === "number"
        ? Math.round(curC)
        : tempMaxC !== null && tempMinC !== null
        ? Math.round((tempMaxC + tempMinC) / 2)
        : tempMaxC;

    const mapped = mapWmoCode(weatherCode);
    return NextResponse.json({
      temp_c: tempC,
      temp_max_c: tempMaxC,
      temp_min_c: tempMinC,
      weather_code: weatherCode,
      condition: mapped.condition,
      icon_key: mapped.icon_key,
    });
  } catch (error) {
    console.error("GET /api/weather failed:", error);
    return NextResponse.json(
      { error: "Failed to fetch weather." },
      { status: 500 }
    );
  }
}
