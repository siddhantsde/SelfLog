import { NextResponse } from "next/server";
import { and, eq } from "drizzle-orm";
import { getCloudflareContext } from "@opennextjs/cloudflare";
import { drizzle } from "drizzle-orm/d1";
import {
  habitLogs,
  habits,
  journalEntries,
  schema,
  userSettings,
} from "@/db/schema";
import { isValidDateKey, requireUserSession } from "@/lib/server-session";
import { checkAiAccess, extractVoiceDay, logAiUsage } from "@/lib/ai";
import {
  checkAndUnlockAchievements,
  checkPerfectHabitDay,
} from "@/lib/achievements";
import { parseJournalModules } from "@/lib/journal-modules";

const MAX_AUDIO_BYTES = 5 * 1024 * 1024;
const MAX_DURATION_SEC = 120;

export async function POST(request: Request) {
  try {
    const session = await requireUserSession();
    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const formData = await request.formData();
    const file = formData.get("file") ?? formData.get("audio");
    const dateVal = formData.get("entry_date") ?? formData.get("date");
    const durationRaw = formData.get("duration_sec");

    const entryDate = typeof dateVal === "string" ? dateVal : "";
    if (!isValidDateKey(entryDate)) {
      return NextResponse.json(
        { error: "Valid entry_date (YYYY-MM-DD) is required." },
        { status: 400 }
      );
    }

    if (!(file instanceof File)) {
      return NextResponse.json(
        { error: "Audio clip is required." },
        { status: 400 }
      );
    }

    if (file.size > MAX_AUDIO_BYTES) {
      return NextResponse.json(
        { error: "Audio clip must be 5MB or smaller." },
        { status: 400 }
      );
    }

    const durationSec = Math.max(
      0,
      Math.round(Number(durationRaw ?? 0) || 0)
    );
    if (durationSec > MAX_DURATION_SEC) {
      return NextResponse.json(
        { error: "Audio clip cannot exceed 120 seconds." },
        { status: 400 }
      );
    }

    const mime = (file.type || "audio/webm").toLowerCase();
    const ext = mime.includes("mp4") || mime.includes("m4a") ? "m4a" : "webm";

    const { env } = await getCloudflareContext({ async: true });
    const db = drizzle(env.DB, { schema });
    const key = `users/${session.user.id}/audio/${entryDate}-${crypto.randomUUID()}.${ext}`;

    // Ensure user_settings row exists for brand-new or migrated accounts
    const now = Date.now();
    await db
      .insert(userSettings)
      .values({ userId: session.user.id, createdAt: now, updatedAt: now })
      .onConflictDoNothing();

    const bytes = await file.arrayBuffer();
    await env.MEDIA_BUCKET.put(key, bytes, {
      httpMetadata: {
        contentType: mime.split(";")[0].trim() || "audio/webm",
      },
    });

    const [existingRows, settingsRows, userHabits] = await Promise.all([
      db
        .select()
        .from(journalEntries)
        .where(
          and(
            eq(journalEntries.userId, session.user.id),
            eq(journalEntries.entryDate, entryDate)
          )
        )
        .limit(1),
      db
        .select()
        .from(userSettings)
        .where(eq(userSettings.userId, session.user.id))
        .limit(1),
      db
        .select()
        .from(habits)
        .where(
          and(eq(habits.userId, session.user.id), eq(habits.isArchived, 0))
        ),
    ]);

    const existing = existingRows[0] ?? null;

    if (existing) {
      const oldAudioKey = existing.audioR2Key;
      await db
        .update(journalEntries)
        .set({
          audioR2Key: key,
          audioDurationSec: durationSec,
          updatedAt: now,
        })
        .where(
          and(
            eq(journalEntries.id, existing.id),
            eq(journalEntries.userId, session.user.id)
          )
        );
      if (oldAudioKey) {
        await env.MEDIA_BUCKET.delete(oldAudioKey).catch(() => {});
      }
    } else {
      await db.insert(journalEntries).values({
        id: crypto.randomUUID(),
        userId: session.user.id,
        entryDate,
        audioR2Key: key,
        audioDurationSec: durationSec,
        activityTagsJson: "[]",
        isClosed: 0,
        createdAt: now,
        updatedAt: now,
      });
    }

    const aiAccess = await checkAiAccess(db, session.user.id, 0);

    if (!aiAccess.allowed) {
      return NextResponse.json({
        ok: true,
        audio_url: `/api/media/${key}`,
        ai_paused_reason: aiAccess.message,
      });
    }

    const activeHabitNames = userHabits.map((h) => h.name);
    const enabledModules = parseJournalModules(
      settingsRows[0]?.journalModulesJson
    );

    let extracted;
    try {
      extracted = await extractVoiceDay(
        bytes,
        mime,
        activeHabitNames,
        enabledModules
      );
      await logAiUsage(db, session.user.id, "voice_transcribe");
    } catch (err) {
      console.error("voice-day gemini error:", err);
      return NextResponse.json({
        ok: true,
        audio_url: `/api/media/${key}`,
        ai_paused_reason:
          "Voice clip saved! AI summary is busy right now — try again in a moment.",
      });
    }

    if (!extracted.transcript || extracted.transcript.trim().length < 2) {
      return NextResponse.json({
        ok: true,
        empty_speech: true,
        audio_url: `/api/media/${key}`,
        filled_fields: [],
      });
    }

    const filledFields: string[] = [];
    const currentRaw = existing?.rawContent?.trim() || "";
    const storyChunk = extracted.story_summary || extracted.transcript;
    const nextRaw = storyChunk
      ? currentRaw
        ? `${currentRaw}\n\n${storyChunk}`
        : storyChunk
      : existing?.rawContent ?? null;
    if (storyChunk) filledFields.push("story");

    const nextTitle = existing?.chapterTitle?.trim()
      ? existing.chapterTitle
      : extracted.chapter_title;

    const nextMood = existing?.mood || extracted.mood;
    if (!existing?.mood && extracted.mood) filledFields.push("mood");

    const nextScore =
      existing?.dayScore !== null && existing?.dayScore !== undefined
        ? existing.dayScore
        : extracted.day_score;
    if (
      (existing?.dayScore === null || existing?.dayScore === undefined) &&
      extracted.day_score !== null
    ) {
      filledFields.push("day_score");
    }

    const nextSleep =
      existing?.sleepHours !== null && existing?.sleepHours !== undefined
        ? existing.sleepHours
        : extracted.sleep_hours;
    if (
      (existing?.sleepHours === null || existing?.sleepHours === undefined) &&
      extracted.sleep_hours !== null
    ) {
      filledFields.push("sleep");
    }

    const nextScreen =
      existing?.screenTimeMin !== null && existing?.screenTimeMin !== undefined
        ? existing.screenTimeMin
        : extracted.screen_time_min;
    if (
      (existing?.screenTimeMin === null ||
        existing?.screenTimeMin === undefined) &&
      extracted.screen_time_min !== null
    ) {
      filledFields.push("screen_time");
    }

    let existingEmotions: string[] = [];
    try {
      const p = existing?.emotionsJson ? JSON.parse(existing.emotionsJson) : [];
      if (Array.isArray(p)) existingEmotions = p;
    } catch {}
    const nextEmotions =
      existingEmotions.length > 0
        ? existingEmotions
        : extracted.emotions || [];
    if (existingEmotions.length === 0 && nextEmotions.length > 0) {
      filledFields.push("emotions");
    }

    let curSections: {
      grateful?: string[];
      win?: string;
      memories_today?: string;
      letting_go?: string;
      font_style?: string;
    } = {};
    try {
      if (existing?.diarySectionsJson) {
        curSections = JSON.parse(existing.diarySectionsJson);
      }
    } catch {}

    const curGrateful = Array.isArray(curSections.grateful)
      ? [0, 1, 2].map((i) =>
          typeof curSections.grateful?.[i] === "string"
            ? (curSections.grateful[i] as string)
            : ""
        )
      : ["", "", ""];
    const nextGrateful = [...curGrateful];
    let gratefulAdded = false;
    for (const item of extracted.diary_grateful) {
      const cleanItem = item.trim();
      if (!cleanItem) continue;
      if (nextGrateful.some((g) => g.toLowerCase() === cleanItem.toLowerCase())) {
        continue;
      }
      const emptyIdx = nextGrateful.findIndex((g) => !g.trim());
      if (emptyIdx !== -1) {
        nextGrateful[emptyIdx] = cleanItem;
        gratefulAdded = true;
      }
    }
    if (gratefulAdded) filledFields.push("grateful");

    const nextWin =
      curSections.win && curSections.win.trim()
        ? curSections.win
        : extracted.diary_win || "";
    if (!curSections.win?.trim() && extracted.diary_win) {
      filledFields.push("win");
    }

    const curMemories = curSections.memories_today || curSections.letting_go || "";
    const nextMemories =
      curMemories.trim().length > 0
        ? curMemories
        : extracted.diary_memories || "";
    if (!curMemories.trim() && extracted.diary_memories) {
      filledFields.push("memories_today");
    }

    const nextDiarySectionsJson = JSON.stringify({
      grateful: nextGrateful,
      win: nextWin,
      memories_today: nextMemories,
      font_style: curSections.font_style || "handwriting",
    });

    await db
      .update(journalEntries)
      .set({
        rawContent: nextRaw,
        chapterTitle: nextTitle,
        mood: nextMood,
        dayScore: nextScore,
        sleepHours: nextSleep,
        screenTimeMin: nextScreen,
        emotionsJson: JSON.stringify(nextEmotions),
        diarySectionsJson: nextDiarySectionsJson,
        updatedAt: Date.now(),
      })
      .where(
        and(
          eq(journalEntries.userId, session.user.id),
          eq(journalEntries.entryDate, entryDate)
        )
      );

    // Match & check off spoken habits
    const matchedHabitIds: string[] = [];
    const spokenLower = new Set(
      extracted.completed_habit_names.map((n) => n.toLowerCase().trim())
    );

    for (const h of userHabits) {
      if (spokenLower.has(h.name.toLowerCase().trim())) {
        matchedHabitIds.push(h.id);
        const existingLog = await db
          .select({ id: habitLogs.id })
          .from(habitLogs)
          .where(
            and(
              eq(habitLogs.userId, session.user.id),
              eq(habitLogs.habitId, h.id),
              eq(habitLogs.logDate, entryDate)
            )
          )
          .limit(1);
        if (existingLog.length > 0) {
          await db
            .update(habitLogs)
            .set({ isCompleted: 1 })
            .where(eq(habitLogs.id, existingLog[0].id));
        } else {
          await db.insert(habitLogs).values({
            id: crypto.randomUUID(),
            userId: session.user.id,
            habitId: h.id,
            logDate: entryDate,
            isCompleted: 1,
            createdAt: Date.now(),
          });
        }
      }
    }
    if (matchedHabitIds.length > 0) {
      filledFields.push("habits");
    }

    const isPerfect =
      matchedHabitIds.length > 0
        ? await checkPerfectHabitDay(db, session.user.id, entryDate)
        : false;

    const newlyUnlocked = await checkAndUnlockAchievements(
      db,
      session.user.id,
      entryDate,
      { perfectHabitDay: isPerfect }
    );

    const updatedRows = await db
      .select()
      .from(journalEntries)
      .where(
        and(
          eq(journalEntries.userId, session.user.id),
          eq(journalEntries.entryDate, entryDate)
        )
      )
      .limit(1);

    return NextResponse.json({
      ok: true,
      entry: updatedRows[0] ?? null,
      audio_url: `/api/media/${key}`,
      matched_habit_ids: matchedHabitIds,
      filled_fields: filledFields,
      newly_unlocked_badges: newlyUnlocked,
    });
  } catch (error) {
    console.error("POST /api/ai/voice-day failed:", error);
    const debugMsg =
      process.env.NODE_ENV === "development" && error instanceof Error
        ? ` (${error.message})`
        : "";
    return NextResponse.json(
      { error: `Failed to process voice check-in.${debugMsg}` },
      { status: 500 }
    );
  }
}
