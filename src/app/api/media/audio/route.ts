import { NextResponse } from "next/server";
import { and, eq } from "drizzle-orm";
import { getCloudflareContext } from "@opennextjs/cloudflare";
import { drizzle } from "drizzle-orm/d1";
import { journalEntries, schema } from "@/db/schema";
import { isValidDateKey, requireUserSession } from "@/lib/server-session";
import { checkAiAccess, logAiUsage, transcribeVoiceDump } from "@/lib/ai";

const MAX_AUDIO_BYTES = 5 * 1024 * 1024; // 5MB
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
        { error: "Audio file is required." },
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

    const bytes = await file.arrayBuffer();
    await env.MEDIA_BUCKET.put(key, bytes, {
      httpMetadata: {
        contentType: mime.split(";")[0].trim() || "audio/webm",
      },
    });

    const existingRows = await db
      .select()
      .from(journalEntries)
      .where(
        and(
          eq(journalEntries.userId, session.user.id),
          eq(journalEntries.entryDate, entryDate)
        )
      )
      .limit(1);

    const existing = existingRows[0] ?? null;
    const now = Date.now();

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
        silentPaper: 0,
        isClosed: 0,
        createdAt: now,
        updatedAt: now,
      });
    }

    const entrySilentPaper = existing?.silentPaper ?? 0;
    const aiAccess = await checkAiAccess(db, session.user.id, entrySilentPaper);

    let aiSkippedReason: string | null = null;
    if (aiAccess.allowed) {
      try {
        const result = await transcribeVoiceDump(bytes, mime);
        await logAiUsage(db, session.user.id, "voice_transcribe");

        const currentRaw = existing?.rawContent?.trim() || "";
        const nextRaw = result.transcript
          ? currentRaw
            ? `${currentRaw}\n\n${result.transcript}`
            : result.transcript
          : existing?.rawContent ?? null;

        const nextTitle = existing?.chapterTitle?.trim()
          ? existing.chapterTitle
          : result.chapter_title;

        const nextHighlight = existing?.highlightLine?.trim()
          ? existing.highlightLine
          : result.highlight_suggestion;

        const nextMood = existing?.mood || result.detected_mood;

        await db
          .update(journalEntries)
          .set({
            rawContent: nextRaw,
            chapterTitle: nextTitle,
            highlightLine: nextHighlight,
            mood: nextMood,
            updatedAt: Date.now(),
          })
          .where(
            and(
              eq(journalEntries.userId, session.user.id),
              eq(journalEntries.entryDate, entryDate)
            )
          );
      } catch (aiErr) {
        console.error("Gemini voice transcription failed:", aiErr);
        const debugMsg =
          process.env.NODE_ENV === "development" && aiErr instanceof Error
            ? ` (${aiErr.message})`
            : "";
        aiSkippedReason = `Audio saved privately, but transcription is unavailable right now.${debugMsg}`;
      }
    } else {
      aiSkippedReason = aiAccess.message;
    }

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
      audioUrl: `/api/media/${key}`,
      aiSkippedReason,
    });
  } catch (error) {
    console.error("POST /api/media/audio failed:", error);
    return NextResponse.json(
      { error: "Failed to save voice dump." },
      { status: 500 }
    );
  }
}

export async function DELETE(request: Request) {
  try {
    const session = await requireUserSession();
    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const entryDate = searchParams.get("date");
    if (!isValidDateKey(entryDate)) {
      return NextResponse.json(
        { error: "Valid date (YYYY-MM-DD) is required." },
        { status: 400 }
      );
    }

    const { env } = await getCloudflareContext({ async: true });
    const db = drizzle(env.DB, { schema });

    const existing = await db
      .select({
        id: journalEntries.id,
        audioR2Key: journalEntries.audioR2Key,
      })
      .from(journalEntries)
      .where(
        and(
          eq(journalEntries.userId, session.user.id),
          eq(journalEntries.entryDate, entryDate)
        )
      )
      .limit(1);

    if (existing.length > 0 && existing[0].audioR2Key) {
      const oldKey = existing[0].audioR2Key;
      await db
        .update(journalEntries)
        .set({
          audioR2Key: null,
          audioDurationSec: null,
          updatedAt: Date.now(),
        })
        .where(
          and(
            eq(journalEntries.id, existing[0].id),
            eq(journalEntries.userId, session.user.id)
          )
        );
      await env.MEDIA_BUCKET.delete(oldKey).catch(() => {});
    }

    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("DELETE /api/media/audio failed:", error);
    return NextResponse.json(
      { error: "Failed to remove audio clip." },
      { status: 500 }
    );
  }
}
