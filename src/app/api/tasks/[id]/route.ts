import { NextResponse } from "next/server";
import { and, eq } from "drizzle-orm";
import { getDb } from "@/db";
import { tasks } from "@/db/schema";
import { requireUserSession } from "@/lib/server-session";

const ALLOWED_SLOTS = new Set(["morning", "afternoon", "evening", "anytime"]);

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
      .from(tasks)
      .where(and(eq(tasks.id, id), eq(tasks.userId, session.user.id)))
      .limit(1);

    if (existing.length === 0) {
      return NextResponse.json({ error: "Task not found." }, { status: 404 });
    }

    const current = existing[0];
    const body = (await request.json()) as {
      title?: string;
      timeSlot?: string;
      isTopThree?: number;
      isCompleted?: number;
    };

    const nextTopThree =
      typeof body.isTopThree === "number"
        ? body.isTopThree === 1
          ? 1
          : 0
        : current.isTopThree;

    if (nextTopThree === 1 && current.isTopThree !== 1) {
      const topTasks = await db
        .select({ id: tasks.id })
        .from(tasks)
        .where(
          and(
            eq(tasks.userId, session.user.id),
            eq(tasks.taskDate, current.taskDate),
            eq(tasks.isTopThree, 1)
          )
        );
      if (topTasks.length >= 3) {
        return NextResponse.json(
          { error: "You can pin up to 3 Top 3 tasks per day." },
          { status: 400 }
        );
      }
    }

    const nextTitle =
      typeof body.title === "string" && body.title.trim()
        ? body.title.trim()
        : current.title;
    const nextSlot =
      body.timeSlot && ALLOWED_SLOTS.has(body.timeSlot)
        ? body.timeSlot
        : current.timeSlot;
    const nextCompleted =
      typeof body.isCompleted === "number"
        ? body.isCompleted === 1
          ? 1
          : 0
        : current.isCompleted;

    await db
      .update(tasks)
      .set({
        title: nextTitle,
        timeSlot: nextSlot,
        isTopThree: nextTopThree,
        isCompleted: nextCompleted,
        updatedAt: Date.now(),
      })
      .where(and(eq(tasks.id, id), eq(tasks.userId, session.user.id)));

    const updated = await db
      .select()
      .from(tasks)
      .where(and(eq(tasks.id, id), eq(tasks.userId, session.user.id)))
      .limit(1);

    return NextResponse.json({ ok: true, task: updated[0] });
  } catch (error) {
    console.error("PATCH /api/tasks/[id] failed:", error);
    return NextResponse.json(
      { error: "Failed to update task." },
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
      .delete(tasks)
      .where(and(eq(tasks.id, id), eq(tasks.userId, session.user.id)));

    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("DELETE /api/tasks/[id] failed:", error);
    return NextResponse.json(
      { error: "Failed to delete task." },
      { status: 500 }
    );
  }
}
