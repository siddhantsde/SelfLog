import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { getCloudflareContext } from "@opennextjs/cloudflare";
import { getDb } from "@/db";
import { account, journalEntries, user, userSettings } from "@/db/schema";
import { requireUserSession } from "@/lib/server-session";
import { isNonEmptyEntryRow } from "@/lib/achievements";
import { stripHtmlToPlain } from "@/lib/book-entry-serializer";
import { parseDateKeyUTC } from "@/lib/date-utils";

const VALID_MASCOT_IDS = new Set([
  "nori-coffee",
  "nori-headphones",
  "nori-heart",
  "nori-cool",
  "pip-wizard",
  "pip-detective",
  "pip-thinking",
  "pip-rocket",
  "kuro-coffee",
  "kuro-laptop",
  "kuro-cool",
  "kuro-headphones",
  "mochi-heart",
  "mochi-coffee",
  "mochi-rocket",
]);

const VALID_GOALS = new Set([
  "clarity",
  "discipline",
  "memories",
  "sleep",
  "growth",
]);
const VALID_RHYTHMS = new Set(["morning", "night", "anytime"]);

function parseGoals(raw: string | null | undefined): string[] {
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((g): g is string => typeof g === "string" && VALID_GOALS.has(g))
      .slice(0, 3);
  } catch {
    return [];
  }
}

function computeBestStreak(dates: string[]): number {
  if (dates.length === 0) return 0;
  const sorted = Array.from(new Set(dates)).sort();
  let best = 1;
  let run = 1;
  for (let i = 1; i < sorted.length; i++) {
    const prevMs = parseDateKeyUTC(sorted[i - 1]).getTime();
    const curMs = parseDateKeyUTC(sorted[i]).getTime();
    if (curMs - prevMs === 86400000) {
      run += 1;
      if (run > best) best = run;
    } else {
      run = 1;
    }
  }
  return best;
}

export async function GET() {
  try {
    const session = await requireUserSession();
    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const db = await getDb();
    const [userRows, settingsRows, accountRows, entryRows] = await Promise.all([
      db.select().from(user).where(eq(user.id, session.user.id)).limit(1),
      db
        .select()
        .from(userSettings)
        .where(eq(userSettings.userId, session.user.id))
        .limit(1),
      db
        .select({ providerId: account.providerId })
        .from(account)
        .where(eq(account.userId, session.user.id)),
      db
        .select()
        .from(journalEntries)
        .where(eq(journalEntries.userId, session.user.id)),
    ]);

    const u = userRows[0];
    const s = settingsRows[0];
    const authProvider = accountRows.some((a) => a.providerId === "google")
      ? "google"
      : "email";

    const nonEmpty = entryRows.filter(isNonEmptyEntryRow);
    const totalPages = nonEmpty.length;
    let totalWords = 0;
    for (const r of nonEmpty) {
      const text = stripHtmlToPlain(r.cleanedContent || r.rawContent);
      if (text) totalWords += text.split(/\s+/).filter(Boolean).length;
    }
    const bestStreak = computeBestStreak(nonEmpty.map((r) => r.entryDate));

    const createdMs = u?.createdAt
      ? new Date(u.createdAt).getTime()
      : Date.now();
    const memberSince = new Date(createdMs).toLocaleDateString("en-US", {
      month: "short",
      year: "numeric",
    });

    return NextResponse.json({
      name: u?.name || session.user.name || "",
      email: u?.email || session.user.email || "",
      auth_provider: authProvider,
      avatar_url: s?.avatarR2Key ? `/api/media/${s.avatarR2Key}` : null,
      avatar_mascot: s?.avatarMascot ?? null,
      avatar_color: s?.avatarColor ?? "#2D533E",
      birthday: s?.birthday ?? null,
      focus_goals: parseGoals(s?.focusGoalsJson),
      journaling_rhythm: s?.journalingRhythm ?? "anytime",
      snapshot: {
        member_since: memberSince,
        total_pages: totalPages,
        total_words: totalWords,
        best_streak: bestStreak,
      },
    });
  } catch (error) {
    console.error("GET /api/profile failed:", error);
    return NextResponse.json(
      { error: "Failed to load profile." },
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

    const body = (await request.json().catch(() => ({}))) as {
      name?: string;
      avatar_color?: string;
      avatar_mascot?: string | null;
      birthday?: string | null;
      focus_goals?: string[];
      journaling_rhythm?: string;
    };

    const db = await getDb();
    const now = Date.now();

    if (typeof body.name === "string" && body.name.trim()) {
      await db
        .update(user)
        .set({ name: body.name.trim().slice(0, 60), updatedAt: new Date(now) })
        .where(eq(user.id, session.user.id));
    }

    const patch: Partial<typeof userSettings.$inferInsert> = { updatedAt: now };

    if (
      typeof body.avatar_color === "string" &&
      /^#[0-9A-Fa-f]{6}$/.test(body.avatar_color)
    ) {
      patch.avatarColor = body.avatar_color;
      // If user explicitly clears mascot when picking initial color
      if (body.avatar_mascot === null) {
        patch.avatarMascot = null;
      }
    }

    if (
      typeof body.avatar_mascot === "string" &&
      VALID_MASCOT_IDS.has(body.avatar_mascot)
    ) {
      patch.avatarMascot = body.avatar_mascot;
      // Selecting a mascot clears/deletes any old uploaded R2 avatar
      const existing = await db
        .select({ avatarR2Key: userSettings.avatarR2Key })
        .from(userSettings)
        .where(eq(userSettings.userId, session.user.id))
        .limit(1);
      const oldKey = existing[0]?.avatarR2Key;
      if (oldKey) {
        const { env } = await getCloudflareContext({ async: true });
        await env.MEDIA_BUCKET.delete(oldKey).catch(() => {});
        patch.avatarR2Key = null;
      }
    } else if (body.avatar_mascot === null) {
      patch.avatarMascot = null;
    }

    if (body.birthday === null || body.birthday === "") {
      patch.birthday = null;
    } else if (
      typeof body.birthday === "string" &&
      /^\d{4}-\d{2}-\d{2}$/.test(body.birthday)
    ) {
      patch.birthday = body.birthday;
    }

    if (Array.isArray(body.focus_goals)) {
      const clean = body.focus_goals
        .filter((g): g is string => typeof g === "string" && VALID_GOALS.has(g))
        .slice(0, 3);
      patch.focusGoalsJson = JSON.stringify(clean);
    }

    if (
      typeof body.journaling_rhythm === "string" &&
      VALID_RHYTHMS.has(body.journaling_rhythm)
    ) {
      patch.journalingRhythm = body.journaling_rhythm;
    }

    await db
      .update(userSettings)
      .set(patch)
      .where(eq(userSettings.userId, session.user.id));

    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("PATCH /api/profile failed:", error);
    return NextResponse.json(
      { error: "Failed to save profile." },
      { status: 500 }
    );
  }
}
