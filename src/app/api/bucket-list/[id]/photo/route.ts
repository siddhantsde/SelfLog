import { NextResponse } from "next/server";
import { and, eq } from "drizzle-orm";
import { getDb } from "@/db";
import { getCloudflareContext } from "@opennextjs/cloudflare";
import { bucketListItems } from "@/db/schema";
import { requireUserSession } from "@/lib/server-session";

export async function POST(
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

    const formData = await request.formData();
    const file = formData.get("file");
    if (!(file instanceof File)) {
      return NextResponse.json(
        { error: "Image file is required." },
        { status: 400 }
      );
    }

    if (file.size > 12 * 1024 * 1024) {
      return NextResponse.json(
        { error: "Image is too large (max 12MB)." },
        { status: 400 }
      );
    }

    const { env } = await getCloudflareContext({ async: true });
    const bucket = env.MEDIA_BUCKET;
    const oldKey = existing[0].photoR2Key;
    if (oldKey) {
      try {
        await bucket.delete(oldKey);
      } catch {
        // ignore old cleanup failure
      }
    }

    const ext = file.type.includes("webp") ? "webp" : "jpg";
    const key = `users/${session.user.id}/bucket/${id}-${crypto.randomUUID()}.${ext}`;
    const bytes = await file.arrayBuffer();

    await bucket.put(key, bytes, {
      httpMetadata: {
        contentType: file.type || "image/jpeg",
      },
    });

    await db
      .update(bucketListItems)
      .set({
        photoR2Key: key,
        updatedAt: Date.now(),
      })
      .where(
        and(
          eq(bucketListItems.id, id),
          eq(bucketListItems.userId, session.user.id)
        )
      );

    return NextResponse.json({
      ok: true,
      photo_url: `/api/media/${key}`,
    });
  } catch (error) {
    console.error("POST /api/bucket-list/[id]/photo failed:", error);
    return NextResponse.json(
      { error: "Failed to upload memory photo." },
      { status: 500 }
    );
  }
}
