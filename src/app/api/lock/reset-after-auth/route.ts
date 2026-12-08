import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { getDb } from "@/db";
import { userSettings } from "@/db/schema";
import { requireUserSession } from "@/lib/server-session";

const FIVE_MINUTES_MS = 5 * 60 * 1000;

export async function POST() {
  try {
    const session = await requireUserSession();
    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const createdAtMs = new Date(session.session.createdAt).getTime();
    if (!Number.isFinite(createdAtMs) || Date.now() - createdAtMs > FIVE_MINUTES_MS) {
      return NextResponse.json(
        {
          error:
            "Please sign out and sign back in to verify your account before resetting your PIN.",
        },
        { status: 403 }
      );
    }

    const db = await getDb();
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
    console.error("POST /api/lock/reset-after-auth failed:", error);
    return NextResponse.json(
      { error: "Failed to reset App Lock." },
      { status: 500 }
    );
  }
}
