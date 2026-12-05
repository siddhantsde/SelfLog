import { NextResponse } from "next/server";
import { and, eq } from "drizzle-orm";
import { getCloudflareContext } from "@opennextjs/cloudflare";
import { drizzle } from "drizzle-orm/d1";
import { journalEntries, schema } from "@/db/schema";
import { isValidDateKey, requireUserSession } from "@/lib/server-session";
import { checkAndUnlockAchievements } from "@/lib/achievements";

const MAX_BYTES = 2 * 1024 * 1024;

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

    if (!(file instanceof File) || !file.type.startsWith("image/")) {
      return NextResponse.json(
        { error: "Valid image file is required." },
        { status: 400 }
      );
    }

    if (file.size > MAX_BYTES) {
      return NextResponse.json(
        { error: "Selfie must be 2MB or smaller." },
        { status: 400 }
      );
    }

    const { env } = await getCloudflareContext({ async: true });
    const db = drizzle(env.DB, { schema });
    const key = `users/${session.user.id}/selfies/${entryDate}-${crypto.randomUUID()}.webp`;

    const bytes = await file.arrayBuffer();
    await env.MEDIA_BUCKET.put(key, bytes, {
      httpMetadata: { contentType: file.type || "image/webp" },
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

    const now = Date.now();
    if (existing.length > 0) {
      const oldKey = existing[0].selfieR2Key;
      await db
        .update(journalEntries)
        .set({ selfieR2Key: key, updatedAt: now })
        .where(
          and(
            eq(journalEntries.id, existing[0].id),
            eq(journalEntries.userId, session.user.id)
          )
        );
      if (oldKey) {
        await env.MEDIA_BUCKET.delete(oldKey).catch(() => {});
      }
    } else {
      await db.insert(journalEntries).values({
        id: crypto.randomUUID(),
        userId: session.user.id,
        entryDate,
        selfieR2Key: key,
        activityTagsJson: "[]",
        silentPaper: 0,
        isClosed: 0,
        createdAt: now,
        updatedAt: now,
      });
    }

    const newlyUnlocked = await checkAndUnlockAchievements(
      db,
      session.user.id,
      entryDate
    );

    return NextResponse.json({
      ok: true,
      key,
      selfie_url: `/api/media/${key}`,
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
