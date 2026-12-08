import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { getDb } from "@/db";
import { userSettings } from "@/db/schema";
import { requireUserSession } from "@/lib/server-session";

export async function GET() {
  try {
    const session = await requireUserSession();
    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const db = await getDb();
    const rows = await db
      .select({
        pinHash: userSettings.pinHash,
        lockAutoMinutes: userSettings.lockAutoMinutes,
        lockRecoveryHash: userSettings.lockRecoveryHash,
      })
      .from(userSettings)
      .where(eq(userSettings.userId, session.user.id))
      .limit(1);

    const row = rows[0];
    return NextResponse.json({
      enabled: Boolean(row?.pinHash),
      auto_minutes: row?.lockAutoMinutes ?? 0,
      has_recovery: Boolean(row?.lockRecoveryHash),
    });
  } catch (error) {
    console.error("GET /api/lock/status failed:", error);
    return NextResponse.json(
      { error: "Failed to load lock status." },
      { status: 500 }
    );
  }
}
