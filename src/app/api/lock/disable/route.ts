import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { getDb } from "@/db";
import { userSettings } from "@/db/schema";
import { requireUserSession } from "@/lib/server-session";
import { verifyStoredPin } from "@/lib/app-lock";

export async function POST(request: Request) {
  try {
    const session = await requireUserSession();
    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = (await request.json().catch(() => ({}))) as {
      current_pin?: string;
    };

    const db = await getDb();
    const rows = await db
      .select({
        pinHash: userSettings.pinHash,
        pinSalt: userSettings.pinSalt,
      })
      .from(userSettings)
      .where(eq(userSettings.userId, session.user.id))
      .limit(1);

    const row = rows[0];
    if (row?.pinHash) {
      const valid = await verifyStoredPin(
        body.current_pin ?? "",
        row.pinHash,
        row.pinSalt
      );
      if (!valid) {
        return NextResponse.json(
          { error: "Current PIN is incorrect." },
          { status: 401 }
        );
      }
    }

    await db
      .update(userSettings)
      .set({
        pinHash: null,
        pinSalt: null,
        lockRecoveryHash: null,
        updatedAt: Date.now(),
      })
      .where(eq(userSettings.userId, session.user.id));

    return NextResponse.json({ ok: true, enabled: false });
  } catch (error) {
    console.error("POST /api/lock/disable failed:", error);
    return NextResponse.json(
      { error: "Failed to turn off App Lock." },
      { status: 500 }
    );
  }
}
