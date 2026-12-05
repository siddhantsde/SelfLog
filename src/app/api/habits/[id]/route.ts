import { NextResponse } from "next/server";
import { and, eq } from "drizzle-orm";
import { getDb } from "@/db";
import { habits } from "@/db/schema";
import { requireUserSession } from "@/lib/server-session";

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
      .from(habits)
      .where(and(eq(habits.id, id), eq(habits.userId, session.user.id)))
      .limit(1);

    if (existing.length === 0) {
      return NextResponse.json({ error: "Habit not found." }, { status: 404 });
    }

    const cur = existing[0];
    const body = (await request.json()) as {
      name?: string;
      emoji?: string;
      color_tint?: string;
      frequency_type?: string;
      custom_days_json?: string;
      is_archived?: number;
    };

    await db
      .update(habits)
      .set({
        name: body.name?.trim() ? body.name.trim().slice(0, 60) : cur.name,
        emoji: body.emoji?.slice(0, 8) || cur.emoji,
        colorTint: body.color_tint || cur.colorTint,
        frequencyType: body.frequency_type || cur.frequencyType,
        customDaysJson: body.custom_days_json || cur.customDaysJson,
        isArchived:
          typeof body.is_archived === "number"
            ? body.is_archived === 1
              ? 1
              : 0
            : cur.isArchived,
        updatedAt: Date.now(),
      })
      .where(and(eq(habits.id, id), eq(habits.userId, session.user.id)));

    const updated = await db
      .select()
      .from(habits)
      .where(and(eq(habits.id, id), eq(habits.userId, session.user.id)))
      .limit(1);

    return NextResponse.json({ ok: true, habit: updated[0] });
  } catch (error) {
    console.error("PATCH /api/habits/[id] failed:", error);
    return NextResponse.json(
      { error: "Failed to update habit." },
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

    await db
      .delete(habits)
      .where(and(eq(habits.id, id), eq(habits.userId, session.user.id)));

    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("DELETE /api/habits/[id] failed:", error);
    return NextResponse.json(
      { error: "Failed to delete habit." },
      { status: 500 }
    );
  }
}
