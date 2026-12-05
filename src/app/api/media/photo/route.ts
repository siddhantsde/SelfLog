import { NextResponse } from "next/server";
import { and, eq } from "drizzle-orm";
import { getCloudflareContext } from "@opennextjs/cloudflare";
import { drizzle } from "drizzle-orm/d1";
import { journalEntries, schema } from "@/db/schema";
import { isValidDateKey, requireUserSession } from "@/lib/server-session";

const MAX_PHOTO_BYTES = 2 * 1024 * 1024; // 2MB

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
        { error: "Image file is required." },
        { status: 400 }
      );
    }

    if (!file.type.startsWith("image/")) {
      return NextResponse.json(
        { error: "Only image files are allowed." },
        { status: 400 }
      );
    }

    if (file.size > MAX_PHOTO_BYTES) {
      return NextResponse.json(
        { error: "Photo must be 2MB or smaller." },
        { status: 400 }
      );
    }

    const { env } = await getCloudflareContext({ async: true });
    const db = drizzle(env.DB, { schema });
    const key = `users/${session.user.id}/photos/${entryDate}-${crypto.randomUUID()}.webp`;

    const bytes = await file.arrayBuffer();
    await env.MEDIA_BUCKET.put(key, bytes, {
      httpMetadata: {
        contentType: file.type || "image/webp",
      },
    });

    const existing = await db
      .select({
        id: journalEntries.id,
        photoR2Key: journalEntries.photoR2Key,
      })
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
      const oldKey = existing[0].photoR2Key;
      await db
        .update(journalEntries)
        .set({
          photoR2Key: key,
          updatedAt: now,
        })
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
        photoR2Key: key,
        activityTagsJson: "[]",
        silentPaper: 0,
        isClosed: 0,
        createdAt: now,
        updatedAt: now,
      });
    }

    return NextResponse.json({
      ok: true,
      key,
      url: `/api/media/${key}`,
    });
  } catch (error) {
    console.error("POST /api/media/photo failed:", error);
    return NextResponse.json(
      { error: "Failed to upload photo." },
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
        photoR2Key: journalEntries.photoR2Key,
      })
      .from(journalEntries)
      .where(
        and(
          eq(journalEntries.userId, session.user.id),
          eq(journalEntries.entryDate, entryDate)
        )
      )
      .limit(1);

    if (existing.length > 0 && existing[0].photoR2Key) {
      const oldKey = existing[0].photoR2Key;
      await db
        .update(journalEntries)
        .set({
          photoR2Key: null,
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
    console.error("DELETE /api/media/photo failed:", error);
    return NextResponse.json(
      { error: "Failed to remove photo." },
      { status: 500 }
    );
  }
}
