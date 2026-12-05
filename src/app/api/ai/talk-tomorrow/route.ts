import { NextResponse } from "next/server";
import { and, eq } from "drizzle-orm";
import { getDb } from "@/db";
import { tasks } from "@/db/schema";
import { isValidDateKey, requireUserSession } from "@/lib/server-session";
import { addDaysToDateKey } from "@/lib/date-utils";
import { checkAiAccess, logAiUsage, parseTalkTomorrow } from "@/lib/ai";

const MAX_AUDIO_BYTES = 5 * 1024 * 1024; // 5MB

export async function POST(request: Request) {
  try {
    const session = await requireUserSession();
    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const db = await getDb();
    const access = await checkAiAccess(db, session.user.id, 0);
    if (!access.allowed) {
      return NextResponse.json(
        { error: access.message },
        { status: access.reason === "rate_limit" ? 429 : 403 }
      );
    }

    const contentType = request.headers.get("content-type") || "";
    let targetDate = addDaysToDateKey(
      new Date().toISOString().slice(0, 10),
      1
    );
    let parsed;

    if (contentType.includes("multipart/form-data")) {
      const formData = await request.formData();
      const file = formData.get("file") ?? formData.get("audio");
      const targetVal = formData.get("target_date");
      if (typeof targetVal === "string" && isValidDateKey(targetVal)) {
        targetDate = targetVal;
      }

      if (!(file instanceof File)) {
        return NextResponse.json(
          { error: "Audio clip is required." },
          { status: 400 }
        );
      }
      if (file.size > MAX_AUDIO_BYTES) {
        return NextResponse.json(
          { error: "Audio clip must be 5MB or smaller." },
          { status: 400 }
        );
      }

      const buffer = await file.arrayBuffer();
      parsed = await parseTalkTomorrow({
        kind: "audio",
        audioBuffer: buffer,
        mimeType: file.type || "audio/webm",
      });
    } else {
      const body = (await request.json()) as {
        text?: string;
        target_date?: string;
      };
      if (isValidDateKey(body.target_date)) {
        targetDate = body.target_date;
      }
      const text = (body.text || "").trim();
      if (!text) {
        return NextResponse.json(
          { error: "Please speak or type your plan for tomorrow." },
          { status: 400 }
        );
      }
      parsed = await parseTalkTomorrow({ kind: "text", text });
    }

    await logAiUsage(db, session.user.id, "talk_tomorrow");

    if (parsed.tasks.length === 0) {
      return NextResponse.json(
        {
          error:
            "Could not find any clear tasks in that plan. Try naming 1–3 things for tomorrow.",
        },
        { status: 400 }
      );
    }

    // Respect existing Top 3 count on targetDate
    const existingTop = await db
      .select({ id: tasks.id })
      .from(tasks)
      .where(
        and(
          eq(tasks.userId, session.user.id),
          eq(tasks.taskDate, targetDate),
          eq(tasks.isTopThree, 1)
        )
      );

    let remainingTopSlots = Math.max(0, 3 - existingTop.length);
    const now = Date.now();
    const createdTasks = [];

    for (let i = 0; i < parsed.tasks.length; i++) {
      const item = parsed.tasks[i];
      let isTop = 0;
      if (item.is_top_three && remainingTopSlots > 0) {
        isTop = 1;
        remainingTopSlots--;
      }
      const id = crypto.randomUUID();
      const row = {
        id,
        userId: session.user.id,
        taskDate: targetDate,
        title: item.title,
        timeSlot: item.time_slot,
        isTopThree: isTop,
        isCompleted: 0,
        rolledOverFrom: null,
        sortOrder: i,
        createdAt: now + i,
        updatedAt: now + i,
      };
      await db.insert(tasks).values(row);
      createdTasks.push(row);
    }

    return NextResponse.json({
      ok: true,
      tasks: createdTasks,
      overloadWarning: parsed.overload_warning,
      targetDate,
    });
  } catch (error) {
    console.error("POST /api/ai/talk-tomorrow failed:", error);
    const debugMsg =
      process.env.NODE_ENV === "development" && error instanceof Error
        ? ` (${error.message})`
        : "";
    return NextResponse.json(
      { error: `Could not organize tomorrow's plan right now.${debugMsg}` },
      { status: 500 }
    );
  }
}
