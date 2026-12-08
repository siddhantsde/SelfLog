import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { getCloudflareContext } from "@opennextjs/cloudflare";
import { getDb } from "@/db";
import { userSettings } from "@/db/schema";
import { requireUserSession } from "@/lib/server-session";

const MAX_AVATAR_BYTES = 3 * 1024 * 1024;

export async function POST(request: Request) {
  try {
    const session = await requireUserSession();
    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const formData = await request.formData();
    const file = formData.get("file");
    if (!(file instanceof File)) {
      return NextResponse.json(
        { error: "Image file is required." },
        { status: 400 }
      );
    }

    if (file.size > MAX_AVATAR_BYTES) {
      return NextResponse.json(
        { error: "Avatar image must be 3MB or smaller." },
        { status: 400 }
      );
    }

    const db = await getDb();
    const { env } = await getCloudflareContext({ async: true });
    const existing = await db
      .select({ avatarR2Key: userSettings.avatarR2Key })
      .from(userSettings)
      .where(eq(userSettings.userId, session.user.id))
      .limit(1);

    const oldKey = existing[0]?.avatarR2Key;
    if (oldKey) {
      await env.MEDIA_BUCKET.delete(oldKey).catch(() => {});
    }

    const ext = file.type.includes("webp")
      ? "webp"
      : file.type.includes("png")
      ? "png"
      : "jpg";
    const key = `users/${session.user.id}/avatar/${crypto.randomUUID()}.${ext}`;
    const bytes = await file.arrayBuffer();

    await env.MEDIA_BUCKET.put(key, bytes, {
      httpMetadata: {
        contentType: file.type || "image/jpeg",
      },
    });

    await db
      .update(userSettings)
      .set({ avatarR2Key: key, avatarMascot: null, updatedAt: Date.now() })
      .where(eq(userSettings.userId, session.user.id));

    return NextResponse.json({
      ok: true,
      avatar_url: `/api/media/${key}`,
    });
  } catch (error) {
    console.error("POST /api/profile/avatar failed:", error);
    return NextResponse.json(
      { error: "Failed to upload profile photo." },
      { status: 500 }
    );
  }
}

export async function DELETE() {
  try {
    const session = await requireUserSession();
    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const db = await getDb();
    const { env } = await getCloudflareContext({ async: true });
    const existing = await db
      .select({ avatarR2Key: userSettings.avatarR2Key })
      .from(userSettings)
      .where(eq(userSettings.userId, session.user.id))
      .limit(1);

    const oldKey = existing[0]?.avatarR2Key;
    if (oldKey) {
      await env.MEDIA_BUCKET.delete(oldKey).catch(() => {});
    }

    await db
      .update(userSettings)
      .set({ avatarR2Key: null, updatedAt: Date.now() })
      .where(eq(userSettings.userId, session.user.id));

    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("DELETE /api/profile/avatar failed:", error);
    return NextResponse.json(
      { error: "Failed to remove profile photo." },
      { status: 500 }
    );
  }
}
