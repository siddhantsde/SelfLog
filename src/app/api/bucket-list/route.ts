import { NextResponse } from "next/server";
import { asc, desc, eq } from "drizzle-orm";
import { getDb } from "@/db";
import { bucketListItems } from "@/db/schema";
import { requireUserSession } from "@/lib/server-session";

const VALID_CATEGORIES = new Set([
  "travel",
  "goal",
  "experience",
  "skill",
  "personal",
]);

function serializeBucketItem(row: typeof bucketListItems.$inferSelect) {
  return {
    id: row.id,
    title: row.title,
    category: row.category,
    emoji: row.emoji,
    is_completed: row.isCompleted,
    completed_date: row.completedDate,
    note: row.note,
    photo_url: row.photoR2Key ? `/api/media/${row.photoR2Key}` : null,
    sort_order: row.sortOrder,
    created_at: row.createdAt,
    updated_at: row.updatedAt,
  };
}

export async function GET() {
  try {
    const session = await requireUserSession();
    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const db = await getDb();
    const rows = await db
      .select()
      .from(bucketListItems)
      .where(eq(bucketListItems.userId, session.user.id))
      .orderBy(
        asc(bucketListItems.isCompleted),
        desc(bucketListItems.completedDate),
        desc(bucketListItems.createdAt)
      );

    return NextResponse.json({
      items: rows.map(serializeBucketItem),
    });
  } catch (error) {
    console.error("GET /api/bucket-list failed:", error);
    return NextResponse.json(
      { error: "Failed to load bucket list." },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  try {
    const session = await requireUserSession();
    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = (await request.json().catch(() => ({}))) as {
      title?: string;
      category?: string;
      emoji?: string;
      note?: string | null;
    };

    const title = typeof body.title === "string" ? body.title.trim() : "";
    if (!title) {
      return NextResponse.json(
        { error: "Dream title is required." },
        { status: 400 }
      );
    }

    const category =
      typeof body.category === "string" && VALID_CATEGORIES.has(body.category)
        ? body.category
        : "experience";
    const emoji =
      typeof body.emoji === "string" && body.emoji.trim()
        ? body.emoji.trim().slice(0, 8)
        : "✨";
    const note =
      typeof body.note === "string" && body.note.trim()
        ? body.note.trim()
        : null;

    const now = Date.now();
    const id = crypto.randomUUID();
    const db = await getDb();

    await db.insert(bucketListItems).values({
      id,
      userId: session.user.id,
      title,
      category,
      emoji,
      isCompleted: 0,
      completedDate: null,
      note,
      photoR2Key: null,
      sortOrder: 0,
      createdAt: now,
      updatedAt: now,
    });

    const created = await db
      .select()
      .from(bucketListItems)
      .where(eq(bucketListItems.id, id))
      .limit(1);

    return NextResponse.json({
      ok: true,
      item: created[0] ? serializeBucketItem(created[0]) : null,
    });
  } catch (error) {
    console.error("POST /api/bucket-list failed:", error);
    return NextResponse.json(
      { error: "Failed to add dream." },
      { status: 500 }
    );
  }
}
