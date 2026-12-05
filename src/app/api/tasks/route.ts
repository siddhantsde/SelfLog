import { NextResponse } from "next/server";
import { and, eq } from "drizzle-orm";
import { getDb } from "@/db";
import { tasks } from "@/db/schema";
import { isValidDateKey, requireUserSession } from "@/lib/server-session";

const ALLOWED_SLOTS = new Set(["morning", "afternoon", "evening", "anytime"]);

export async function POST(request: Request) {
  try {
    const session = await requireUserSession();
    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = (await request.json()) as {
      taskDate?: string;
      title?: string;
      timeSlot?: string;
      isTopThree?: number;
    };

    if (!isValidDateKey(body.taskDate)) {
      return NextResponse.json(
        { error: "Valid taskDate (YYYY-MM-DD) is required." },
        { status: 400 }
      );
    }

    const title = (body.title || "").trim();
    if (!title) {
      return NextResponse.json(
        { error: "Task title is required." },
        { status: 400 }
      );
    }

    const timeSlot =
      body.timeSlot && ALLOWED_SLOTS.has(body.timeSlot)
        ? body.timeSlot
        : "anytime";
    const wantTopThree = body.isTopThree === 1 ? 1 : 0;

    const db = await getDb();

    if (wantTopThree === 1) {
      const existingTop = await db
        .select({ id: tasks.id })
        .from(tasks)
        .where(
          and(
            eq(tasks.userId, session.user.id),
            eq(tasks.taskDate, body.taskDate),
            eq(tasks.isTopThree, 1)
          )
        );
      if (existingTop.length >= 3) {
        return NextResponse.json(
          { error: "You can pin up to 3 Top 3 tasks per day." },
          { status: 400 }
        );
      }
    }

    const now = Date.now();
    const id = crypto.randomUUID();
    await db.insert(tasks).values({
      id,
      userId: session.user.id,
      taskDate: body.taskDate,
      title,
      timeSlot,
      isTopThree: wantTopThree,
      isCompleted: 0,
      sortOrder: 0,
      createdAt: now,
      updatedAt: now,
    });

    const created = await db
      .select()
      .from(tasks)
      .where(and(eq(tasks.id, id), eq(tasks.userId, session.user.id)))
      .limit(1);

    return NextResponse.json({ ok: true, task: created[0] }, { status: 201 });
  } catch (error) {
    console.error("POST /api/tasks failed:", error);
    return NextResponse.json(
      { error: "Failed to create task." },
      { status: 500 }
    );
  }
}
