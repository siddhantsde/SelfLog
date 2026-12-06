import { NextResponse } from "next/server";
import { and, eq } from "drizzle-orm";
import { getCloudflareContext } from "@opennextjs/cloudflare";
import { drizzle } from "drizzle-orm/d1";
import { journalEntries, schema } from "@/db/schema";
import { isValidDateKey, requireUserSession } from "@/lib/server-session";
import { checkAndUnlockAchievements } from "@/lib/achievements";

const MAX_BYTES = 6 * 1024 * 1024;
const ALLOWED_MIME_TYPES = new Set([
  "image/jpeg",
  "image/jpg",
  "image/png",
  "image/webp",
]);

export async function POST(request: Request) {
  try {
    const session = await requireUserSession();
    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const formData = await request.formData();
    const file = formData.get("file");
    const dateVal = formData.get("date");
    const entryDate = typeof dateVal === "string" ? dateVal : "";

    if (!isValidDateKey(entryDate)) {
      return NextResponse.json(
        { error: "Valid date (YYYY-MM-DD) is required." },
        { status: 400 }
      );
    }

    if (!(file instanceof File)) {
      return NextResponse.json(
        { error: "Please upload a JPEG, PNG, or WebP image." },
        { status: 400 }
      );
    }

    const mime = (file.type || "").toLowerCase();
    if (!ALLOWED_MIME_TYPES.has(mime) && !mime.startsWith("image/")) {
      return NextResponse.json(
        { error: "Please upload a JPEG, PNG, or WebP image." },
        { status: 400 }
      );
    }

    if (file.size > MAX_BYTES) {
      return NextResponse.json(
        { error: "Selfie must be 6MB or smaller." },
        { status: 400 }
      );
    }

    const { env } = await getCloudflareContext({ async: true });
    const db = drizzle(env.DB, { schema });
    const ext = mime.includes("png") ? "png" : mime.includes("webp") ? "webp" : "jpg";
    const key = `users/${session.user.id}/selfies/${entryDate}-${crypto.randomUUID()}.${ext}`;

    const bytes = await file.arrayBuffer();
    await env.MEDIA_BUCKET.put(key, bytes, {
      httpMetadata: { contentType: file.type || "image/jpeg" },
    });

    const existing = await db
      .select({ id: journalEntries.id, selfieR2Key: journalEntries.selfieR2Key })
      .from(journalEntries)
      .where(
        and(
          eq(journalEntries.userId, session.user.id),
          eq(journalEntries.entryDate, entryDate)
        )
      )
      .limit(1);

    const oldKey = existing[0]?.selfieR2Key ?? null;
    const now = Date.now();

    await db
      .insert(journalEntries)
      .values({
        id: crypto.randomUUID(),
        userId: session.user.id,
        entryDate,
        selfieR2Key: key,
        activityTagsJson: "[]",
        emotionsJson: "[]",
        silentPaper: 0,
        isClosed: 0,
        createdAt: now,
        updatedAt: now,
      })
      .onConflictDoUpdate({
        target: [journalEntries.userId, journalEntries.entryDate],
        set: {
          selfieR2Key: key,
          updatedAt: now,
        },
      });

    if (oldKey && oldKey !== key) {
      await env.MEDIA_BUCKET.delete(oldKey).catch(() => {});
    }

    const newlyUnlocked = await checkAndUnlockAchievements(
      db,
      session.user.id,
      entryDate
    );

    return NextResponse.json({
      ok: true,
      key,
      selfie_url: `/api/media/${key}?t=${now}`,
      newly_unlocked_badges: newlyUnlocked,
    });
  } catch (error) {
    console.error("POST /api/media/selfie failed:", error);
    return NextResponse.json(
      { error: "Failed to upload selfie." },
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
      .select({ id: journalEntries.id, selfieR2Key: journalEntries.selfieR2Key })
      .from(journalEntries)
      .where(
        and(
          eq(journalEntries.userId, session.user.id),
          eq(journalEntries.entryDate, entryDate)
        )
      )
      .limit(1);

    if (existing.length > 0 && existing[0].selfieR2Key) {
      const oldKey = existing[0].selfieR2Key;
      await db
        .update(journalEntries)
        .set({ selfieR2Key: null, updatedAt: Date.now() })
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
    console.error("DELETE /api/media/selfie failed:", error);
    return NextResponse.json(
      { error: "Failed to remove selfie." },
      { status: 500 }
    );
  }
}
