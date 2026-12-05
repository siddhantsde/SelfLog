import { NextResponse } from "next/server";
import { and, eq } from "drizzle-orm";
import { getDb } from "@/db";
import { habitLogs, habits } from "@/db/schema";
import { isValidDateKey, requireUserSession } from "@/lib/server-session";
import {
  checkAndUnlockAchievements,
  checkPerfectHabitDay,
} from "@/lib/achievements";

export async function POST(request: Request) {
  try {
    const session = await requireUserSession();
    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = (await request.json()) as {
      habit_id?: string;
      log_date?: string;
    };

    if (!body.habit_id || !isValidDateKey(body.log_date)) {
      return NextResponse.json(
        { error: "habit_id and valid log_date (YYYY-MM-DD) are required." },
        { status: 400 }
      );
    }

    const db = await getDb();

    const habitRow = await db
      .select({ id: habits.id })
      .from(habits)
      .where(
        and(eq(habits.id, body.habit_id), eq(habits.userId, session.user.id))
      )
      .limit(1);

    if (habitRow.length === 0) {
      return NextResponse.json({ error: "Habit not found." }, { status: 404 });
    }

    const existingLog = await db
      .select()
      .from(habitLogs)
      .where(
        and(
          eq(habitLogs.userId, session.user.id),
          eq(habitLogs.habitId, body.habit_id),
          eq(habitLogs.logDate, body.log_date)
        )
      )
      .limit(1);

    let nextCompleted = 1;
    if (existingLog.length > 0) {
      nextCompleted = existingLog[0].isCompleted === 1 ? 0 : 1;
      await db
        .update(habitLogs)
        .set({ isCompleted: nextCompleted })
        .where(
          and(
            eq(habitLogs.id, existingLog[0].id),
            eq(habitLogs.userId, session.user.id)
          )
        );
    } else {
      await db.insert(habitLogs).values({
        id: crypto.randomUUID(),
        userId: session.user.id,
        habitId: body.habit_id,
        logDate: body.log_date,
        isCompleted: 1,
        createdAt: Date.now(),
      });
    }

    const isPerfect =
      nextCompleted === 1
        ? await checkPerfectHabitDay(db, session.user.id, body.log_date)
        : false;

    const newlyUnlocked = await checkAndUnlockAchievements(
      db,
      session.user.id,
      body.log_date,
      { perfectHabitDay: isPerfect }
    );

    return NextResponse.json({
      ok: true,
      is_completed: nextCompleted,
      newly_unlocked_badges: newlyUnlocked,
    });
  } catch (error) {
    console.error("POST /api/habits/toggle failed:", error);
    return NextResponse.json(
      { error: "Failed to toggle habit." },
      { status: 500 }
    );
  }
}
