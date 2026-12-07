import { NextResponse } from "next/server";
import { and, eq } from "drizzle-orm";
import { getDb } from "@/db";
import { getCloudflareContext } from "@opennextjs/cloudflare";
import { bucketListItems } from "@/db/schema";
import { requireUserSession } from "@/lib/server-session";
import { getLocalTodayKey } from "@/lib/date-utils";

const VALID_CATEGORIES = new Set([
  "travel",
  "goal",
  "experience",
  "skill",
  "personal",
]);

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const session = await requireUserSession();
    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { id } = await context.params;
    const db = await getDb();
    const existing = await db
      .select()
      .from(bucketListItems)
      .where(
        and(
          eq(bucketListItems.id, id),
          eq(bucketListItems.userId, session.user.id)
        )
      )
      .limit(1);

    if (existing.length === 0) {
      return NextResponse.json({ error: "Not found" }, { status: 404 });
    }

    const cur = existing[0];
    const body = (await request.json().catch(() => ({}))) as {
      title?: string;
      category?: string;
      emoji?: string;
      is_completed?: number | boolean;
      completed_date?: string | null;
      note?: string | null;
    };

    const nextCompleted =
      body.is_completed !== undefined
        ? body.is_completed === 1 || body.is_completed === true
          ? 1
          : 0
        : cur.isCompleted;

    let nextCompletedDate = cur.completedDate;
    if (body.completed_date !== undefined) {
      nextCompletedDate = body.completed_date || null;
    } else if (nextCompleted === 1 && !cur.completedDate) {
      nextCompletedDate = getLocalTodayKey();
    } else if (nextCompleted === 0) {
      nextCompletedDate = null;
    }

    const nextTitle =
      typeof body.title === "string" && body.title.trim()
        ? body.title.trim()
        : cur.title;

    const nextCategory =
      typeof body.category === "string" && VALID_CATEGORIES.has(body.category)
        ? body.category
        : cur.category;

    const nextEmoji =
      typeof body.emoji === "string" && body.emoji.trim()
        ? body.emoji.trim().slice(0, 8)
        : cur.emoji;

    const nextNote =
      body.note !== undefined
        ? typeof body.note === "string" && body.note.trim()
          ? body.note.trim()
          : null
        : cur.note;

    const now = Date.now();
    await db
      .update(bucketListItems)
      .set({
        title: nextTitle,
        category: nextCategory,
        emoji: nextEmoji,
        isCompleted: nextCompleted,
        completedDate: nextCompletedDate,
        note: nextNote,
        updatedAt: now,
      })
      .where(
        and(
          eq(bucketListItems.id, id),
          eq(bucketListItems.userId, session.user.id)
        )
      );

    return NextResponse.json({
      ok: true,
      item: {
        id: cur.id,
        title: nextTitle,
        category: nextCategory,
        emoji: nextEmoji,
        is_completed: nextCompleted,
        completed_date: nextCompletedDate,
        note: nextNote,
        photo_url: cur.photoR2Key ? `/api/media/${cur.photoR2Key}` : null,
        sort_order: cur.sortOrder,
        created_at: cur.createdAt,
        updated_at: now,
      },
    });
  } catch (error) {
    console.error("PATCH /api/bucket-list/[id] failed:", error);
    return NextResponse.json(
      { error: "Failed to update dream." },
      { status: 500 }
    );
  }
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const session = await requireUserSession();
    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { id } = await context.params;
    const db = await getDb();
    const existing = await db
      .select()
      .from(bucketListItems)
      .where(
        and(
          eq(bucketListItems.id, id),
          eq(bucketListItems.userId, session.user.id)
        )
      )
      .limit(1);

    if (existing.length === 0) {
      return NextResponse.json({ error: "Not found" }, { status: 404 });
    }

    const photoKey = existing[0].photoR2Key;
    if (photoKey) {
      try {
        const { env } = await getCloudflareContext({ async: true });
        await env.MEDIA_BUCKET.delete(photoKey);
      } catch (err) {
        console.warn("Failed to delete bucket list R2 photo:", err);
      }
    }

    await db
      .delete(bucketListItems)
      .where(
        and(
          eq(bucketListItems.id, id),
          eq(bucketListItems.userId, session.user.id)
        )
      );

    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("DELETE /api/bucket-list/[id] failed:", error);
    return NextResponse.json(
      { error: "Failed to delete dream." },
      { status: 500 }
    );
  }
}
