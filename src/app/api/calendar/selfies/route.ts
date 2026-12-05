import { NextResponse } from "next/server";
import { and, desc, eq, isNotNull } from "drizzle-orm";
import { getDb } from "@/db";
import { journalEntries } from "@/db/schema";
import { requireUserSession } from "@/lib/server-session";

export async function GET(request: Request) {
  try {
    const session = await requireUserSession();
    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const limit = Math.min(180, Math.max(1, Number(searchParams.get("limit") || 60)));

    const db = await getDb();
    const rows = await db
      .select({
        entryDate: journalEntries.entryDate,
        selfieR2Key: journalEntries.selfieR2Key,
        mood: journalEntries.mood,
        dayScore: journalEntries.dayScore,
        sleepHours: journalEntries.sleepHours,
      })
      .from(journalEntries)
      .where(
        and(
          eq(journalEntries.userId, session.user.id),
          isNotNull(journalEntries.selfieR2Key)
        )
      )
      .orderBy(desc(journalEntries.entryDate))
      .limit(limit);

    const selfies = rows
      .filter((r) => Boolean(r.selfieR2Key))
      .map((r) => ({
        entry_date: r.entryDate,
        selfie_url: `/api/media/${r.selfieR2Key}`,
        mood: r.mood,
        day_score: r.dayScore,
        sleep_hours: r.sleepHours,
      }));

    return NextResponse.json({ selfies });
  } catch (error) {
    console.error("GET /api/calendar/selfies failed:", error);
    return NextResponse.json(
      { error: "Failed to load selfies." },
      { status: 500 }
    );
  }
}
