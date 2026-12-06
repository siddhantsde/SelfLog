import { NextResponse } from "next/server";
import { and, eq } from "drizzle-orm";
import { getCloudflareContext } from "@opennextjs/cloudflare";
import { drizzle } from "drizzle-orm/d1";
import { journalEntries, schema } from "@/db/schema";
import { isValidDateKey, requireUserSession } from "@/lib/server-session";

const MAX_BYTES = 6 * 1024 * 1024;
const MAX_PHOTOS_PER_DAY = 4;
const ALLOWED_MIME_TYPES = new Set([
  "image/jpeg",
  "image/jpg",
  "image/png",
  "image/webp",
]);

interface StoredPhoto {
  key: string;
  caption?: string;
}

function parsePhotos(json: string | null | undefined, legacyKey: string | null): StoredPhoto[] {
  const list: StoredPhoto[] = [];
  if (json) {
    try {
      const parsed = JSON.parse(json);
      if (Array.isArray(parsed)) {
        for (const item of parsed) {
          if (item && typeof item.key === "string" && item.key) {
            list.push({
              key: item.key,
              caption: typeof item.caption === "string" ? item.caption : "",
            });
          }
        }
      }
    } catch {
      // ignore
    }
  }
  if (list.length === 0 && legacyKey) {
    list.push({ key: legacyKey, caption: "" });
  }
  return list;
}

function toResponsePhotos(list: StoredPhoto[]) {
  return list.map((p) => ({
    key: p.key,
    url: `/api/media/${p.key}`,
    caption: p.caption || "",
  }));
}

export async function POST(request: Request) {
  try {
    const session = await requireUserSession();
    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const formData = await request.formData();
    const file = formData.get("file");
    const dateVal = formData.get("date");
    const captionVal = formData.get("caption");
    const entryDate = typeof dateVal === "string" ? dateVal : "";
    const caption = typeof captionVal === "string" ? captionVal.trim().slice(0, 140) : "";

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
        { error: "Photo must be 6MB or smaller." },
        { status: 400 }
      );
    }

    const { env } = await getCloudflareContext({ async: true });
    const db = drizzle(env.DB, { schema });

    const existing = await db
      .select()
      .from(journalEntries)
      .where(
        and(
          eq(journalEntries.userId, session.user.id),
          eq(journalEntries.entryDate, entryDate)
        )
      )
      .limit(1);

    const cur = existing[0] ?? null;
    const currentPhotos = cur ? parsePhotos(cur.photoKeysJson, cur.photoR2Key) : [];

    if (currentPhotos.length >= MAX_PHOTOS_PER_DAY) {
      return NextResponse.json(
        { error: "You can save up to 4 photo memories per day." },
        { status: 400 }
      );
    }

    const ext = mime.includes("png") ? "png" : mime.includes("webp") ? "webp" : "jpg";
    const key = `users/${session.user.id}/photos/${entryDate}-${crypto.randomUUID()}.${ext}`;
    const bytes = await file.arrayBuffer();
    await env.MEDIA_BUCKET.put(key, bytes, {
      httpMetadata: { contentType: file.type || "image/jpeg" },
    });

    const nextPhotos = [...currentPhotos, { key, caption }];
    const now = Date.now();

    await db
      .insert(journalEntries)
      .values({
        id: crypto.randomUUID(),
        userId: session.user.id,
        entryDate,
        photoR2Key: key,
        photoKeysJson: JSON.stringify(nextPhotos),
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
          photoKeysJson: JSON.stringify(nextPhotos),
          photoR2Key: cur?.photoR2Key || key,
          updatedAt: now,
        },
      });

    return NextResponse.json({
      ok: true,
      photos: toResponsePhotos(nextPhotos),
    });
  } catch (error) {
    console.error("POST /api/media/photos failed:", error);
    return NextResponse.json(
      { error: "Failed to upload photo memory." },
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
      date?: string;
      key?: string;
      caption?: string;
    };

    if (!isValidDateKey(body.date) || !body.key) {
      return NextResponse.json(
        { error: "date and key are required." },
        { status: 400 }
      );
    }

    const db = (await getCloudflareContext({ async: true })).env.DB;
    const orm = drizzle(db, { schema });

    const existing = await orm
      .select()
      .from(journalEntries)
      .where(
        and(
          eq(journalEntries.userId, session.user.id),
          eq(journalEntries.entryDate, body.date)
        )
      )
      .limit(1);

    if (existing.length === 0) {
      return NextResponse.json({ error: "Entry not found." }, { status: 404 });
    }

    const cur = existing[0];
    const photos = parsePhotos(cur.photoKeysJson, cur.photoR2Key).map((p) =>
      p.key === body.key
        ? { ...p, caption: (body.caption || "").trim().slice(0, 140) }
        : p
    );

    await orm
      .update(journalEntries)
      .set({
        photoKeysJson: JSON.stringify(photos),
        updatedAt: Date.now(),
      })
      .where(
        and(
          eq(journalEntries.id, cur.id),
          eq(journalEntries.userId, session.user.id)
        )
      );

    return NextResponse.json({
      ok: true,
      photos: toResponsePhotos(photos),
    });
  } catch (error) {
    console.error("PATCH /api/media/photos failed:", error);
    return NextResponse.json(
      { error: "Failed to update photo caption." },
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
    const targetKey = searchParams.get("key");

    if (!isValidDateKey(entryDate) || !targetKey) {
      return NextResponse.json(
        { error: "date and key are required." },
        { status: 400 }
      );
    }

    if (!targetKey.startsWith(`users/${session.user.id}/`)) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const { env } = await getCloudflareContext({ async: true });
    const db = drizzle(env.DB, { schema });

    const existing = await db
      .select()
      .from(journalEntries)
      .where(
        and(
          eq(journalEntries.userId, session.user.id),
          eq(journalEntries.entryDate, entryDate)
        )
      )
      .limit(1);

    if (existing.length > 0) {
      const cur = existing[0];
      const nextPhotos = parsePhotos(cur.photoKeysJson, cur.photoR2Key).filter(
        (p) => p.key !== targetKey
      );
      await db
        .update(journalEntries)
        .set({
          photoKeysJson: JSON.stringify(nextPhotos),
          photoR2Key: nextPhotos[0]?.key ?? null,
          updatedAt: Date.now(),
        })
        .where(
          and(
            eq(journalEntries.id, cur.id),
            eq(journalEntries.userId, session.user.id)
          )
        );
      await env.MEDIA_BUCKET.delete(targetKey).catch(() => {});

      return NextResponse.json({
        ok: true,
        photos: toResponsePhotos(nextPhotos),
      });
    }

    return NextResponse.json({ ok: true, photos: [] });
  } catch (error) {
    console.error("DELETE /api/media/photos failed:", error);
    return NextResponse.json(
      { error: "Failed to remove photo." },
      { status: 500 }
    );
  }
}
