import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { getDb } from "@/db";
import { userSettings } from "@/db/schema";
import { requireUserSession } from "@/lib/server-session";
import { ALL_MODULE_KEYS, parseJournalModules } from "@/lib/journal-modules";

const VALID_THEMES = new Set(["auto", "day", "night"]);
const DEFAULT_MODULES_JSON = JSON.stringify(ALL_MODULE_KEYS);

export async function GET() {
  try {
    const session = await requireUserSession();
    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const db = await getDb();
    let rows = await db
      .select()
      .from(userSettings)
      .where(eq(userSettings.userId, session.user.id))
      .limit(1);

    if (rows.length === 0) {
      const now = Date.now();
      await db
        .insert(userSettings)
        .values({
          userId: session.user.id,
          planTier: "free",
          subscriptionStatus: "inactive",
          themeMode: "auto",
          nightStartHour: 19,
          globalSilentPaper: 0,
          timezone: "UTC",
          journalSetupDone: 0,
          journalModulesJson: DEFAULT_MODULES_JSON,
          streakFreezesAvailable: 1,
          createdAt: now,
          updatedAt: now,
        })
        .onConflictDoNothing();

      rows = await db
        .select()
        .from(userSettings)
        .where(eq(userSettings.userId, session.user.id))
        .limit(1);
    }

    const row = rows[0];
    let modulesJson = row?.journalModulesJson ?? DEFAULT_MODULES_JSON;
    if (row) {
      try {
        const parsed = JSON.parse(modulesJson);
        if (
          Array.isArray(parsed) &&
          !parsed.includes("energy") &&
          (modulesJson ===
            '["mood","day_score","sleep","screen_time","selfie","voice","story","photos","habits"]' ||
            parsed.length >= 9)
        ) {
          const upgraded = Array.from(new Set([...parsed, "energy", "emotions"]));
          modulesJson = JSON.stringify(upgraded);
          await db
            .update(userSettings)
            .set({ journalModulesJson: modulesJson, updatedAt: Date.now() })
            .where(eq(userSettings.userId, session.user.id));
        }
      } catch {
        modulesJson = DEFAULT_MODULES_JSON;
      }
    }

    return NextResponse.json({
      plan_tier: row?.planTier ?? "free",
      theme_mode: row?.themeMode ?? "auto",
      night_start_hour: row?.nightStartHour ?? 19,
      global_silent_paper: row?.globalSilentPaper ?? 0,
      timezone: row?.timezone ?? "UTC",
      has_pin: Boolean(row?.pinHash),
      journal_setup_done: row?.journalSetupDone ?? 0,
      journal_modules_json: modulesJson,
      streak_freezes_available: row?.streakFreezesAvailable ?? 1,
      avatar_url: row?.avatarR2Key ? `/api/media/${row.avatarR2Key}` : null,
      avatar_color: row?.avatarColor ?? "#2D533E",
    });
  } catch (error) {
    console.error("GET /api/settings failed:", error);
    return NextResponse.json(
      { error: "Failed to load settings." },
      { status: 500 }
    );
  }
}

export async function PATCH(request: Request) {
  try {
    const session = await requireUserSession();
    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = (await request.json()) as {
      theme_mode?: string;
      night_start_hour?: number;
      global_silent_paper?: number;
      timezone?: string;
      journal_setup_done?: number;
      journal_modules_json?: string;
    };

    const db = await getDb();
    const existing = await db
      .select()
      .from(userSettings)
      .where(eq(userSettings.userId, session.user.id))
      .limit(1);

    const current = existing[0];
    const nextTheme =
      body.theme_mode && VALID_THEMES.has(body.theme_mode)
        ? body.theme_mode
        : current?.themeMode ?? "auto";

    const nextHour =
      typeof body.night_start_hour === "number" &&
      Number.isInteger(body.night_start_hour) &&
      body.night_start_hour >= 17 &&
      body.night_start_hour <= 23
        ? body.night_start_hour
        : current?.nightStartHour ?? 19;

    const nextSilent =
      typeof body.global_silent_paper === "number"
        ? body.global_silent_paper === 1
          ? 1
          : 0
        : current?.globalSilentPaper ?? 0;

    const nextTz =
      typeof body.timezone === "string" && body.timezone.trim()
        ? body.timezone.trim().slice(0, 64)
        : current?.timezone ?? "UTC";

    const nextSetupDone =
      typeof body.journal_setup_done === "number"
        ? body.journal_setup_done === 1
          ? 1
          : 0
        : current?.journalSetupDone ?? 0;

    let nextModulesJson = current?.journalModulesJson ?? DEFAULT_MODULES_JSON;
    if (typeof body.journal_modules_json === "string") {
      const sanitized = parseJournalModules(body.journal_modules_json);
      nextModulesJson = JSON.stringify(sanitized);
    }

    const now = Date.now();
    if (current) {
      await db
        .update(userSettings)
        .set({
          themeMode: nextTheme,
          nightStartHour: nextHour,
          globalSilentPaper: nextSilent,
          timezone: nextTz,
          journalSetupDone: nextSetupDone,
          journalModulesJson: nextModulesJson,
          updatedAt: now,
        })
        .where(eq(userSettings.userId, session.user.id));
    } else {
      await db.insert(userSettings).values({
        userId: session.user.id,
        planTier: "free",
        subscriptionStatus: "inactive",
        themeMode: nextTheme,
        nightStartHour: nextHour,
        globalSilentPaper: nextSilent,
        timezone: nextTz,
        journalSetupDone: nextSetupDone,
        journalModulesJson: nextModulesJson,
        streakFreezesAvailable: 1,
        createdAt: now,
        updatedAt: now,
      });
    }

    return NextResponse.json({
      ok: true,
      plan_tier: current?.planTier ?? "free",
      theme_mode: nextTheme,
      night_start_hour: nextHour,
      global_silent_paper: nextSilent,
      timezone: nextTz,
      has_pin: Boolean(current?.pinHash),
      journal_setup_done: nextSetupDone,
      journal_modules_json: nextModulesJson,
      streak_freezes_available: current?.streakFreezesAvailable ?? 1,
    });
  } catch (error) {
    console.error("PATCH /api/settings failed:", error);
    return NextResponse.json(
      { error: "Failed to save settings." },
      { status: 500 }
    );
  }
}
