import { NextResponse } from "next/server";
import { and, asc, eq } from "drizzle-orm";
import { getDb } from "@/db";
import { habits } from "@/db/schema";
import { requireUserSession } from "@/lib/server-session";

const VALID_FREQ = new Set(["daily", "weekdays", "custom"]);

export async function GET() {
  try {
    const session = await requireUserSession();
    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const db = await getDb();
    const rows = await db
      .select()
      .from(habits)
      .where(and(eq(habits.userId, session.user.id), eq(habits.isArchived, 0)))
      .orderBy(asc(habits.sortOrder), asc(habits.createdAt));

    return NextResponse.json({ habits: rows });
  } catch (error) {
    console.error("GET /api/habits failed:", error);
    return NextResponse.json(
      { error: "Failed to load habits." },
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

    const body = (await request.json()) as {
      name?: string;
      emoji?: string;
      color_tint?: string;
      frequency_type?: string;
      custom_days_json?: string;
    };

    const name = (body.name || "").trim();
    if (!name) {
      return NextResponse.json(
        { error: "Habit name is required." },
        { status: 400 }
      );
    }

    const frequencyType =
      body.frequency_type && VALID_FREQ.has(body.frequency_type)
        ? body.frequency_type
        : "daily";

    let customDaysJson = "[1,2,3,4,5,6,7]";
    if (body.custom_days_json) {
      try {
        const parsed = JSON.parse(body.custom_days_json);
        if (Array.isArray(parsed)) {
          customDaysJson = JSON.stringify(
            parsed.filter((d) => Number.isInteger(d) && d >= 1 && d <= 7)
          );
        }
      } catch {
        // keep default
      }
    }

    const db = await getDb();
    const now = Date.now();
    const id = crypto.randomUUID();

    await db.insert(habits).values({
      id,
      userId: session.user.id,
      name: name.slice(0, 60),
      emoji: (body.emoji || "✨").slice(0, 8),
      colorTint: body.color_tint || "#C5E3D3",
      frequencyType,
      customDaysJson,
      sortOrder: 0,
      isArchived: 0,
      createdAt: now,
      updatedAt: now,
    });

    const created = await db
      .select()
      .from(habits)
      .where(and(eq(habits.id, id), eq(habits.userId, session.user.id)))
      .limit(1);

    return NextResponse.json({ ok: true, habit: created[0] }, { status: 201 });
  } catch (error) {
    console.error("POST /api/habits failed:", error);
    return NextResponse.json(
      { error: "Failed to create habit." },
      { status: 500 }
    );
  }
}
