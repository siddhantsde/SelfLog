import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { getDb } from "@/db";
import { userSettings } from "@/db/schema";
import { requireUserSession } from "@/lib/server-session";
import { hashWithSalt, normalizeRecoveryPhrase } from "@/lib/app-lock";

export async function POST(request: Request) {
  try {
    const session = await requireUserSession();
    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = (await request.json().catch(() => ({}))) as {
      recovery_phrase?: string;
    };

    const phrase = normalizeRecoveryPhrase(body.recovery_phrase);
    if (!phrase) {
      return NextResponse.json(
        { error: "Please enter your recovery word." },
        { status: 400 }
      );
    }

    const db = await getDb();
    const rows = await db
      .select({
        pinSalt: userSettings.pinSalt,
        lockRecoveryHash: userSettings.lockRecoveryHash,
      })
      .from(userSettings)
      .where(eq(userSettings.userId, session.user.id))
      .limit(1);

    const row = rows[0];
    if (!row?.lockRecoveryHash || !row.pinSalt) {
      return NextResponse.json(
        { error: "No recovery word is set for this account." },
        { status: 400 }
      );
    }

    const candidate = await hashWithSalt(phrase, row.pinSalt);
    if (candidate !== row.lockRecoveryHash) {
      return NextResponse.json(
        { error: "Recovery word did not match." },
        { status: 401 }
      );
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
    console.error("POST /api/lock/recover failed:", error);
    return NextResponse.json(
      { error: "Failed to recover App Lock." },
      { status: 500 }
    );
  }
}
