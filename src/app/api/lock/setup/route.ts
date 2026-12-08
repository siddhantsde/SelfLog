import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { getDb } from "@/db";
import { userSettings } from "@/db/schema";
import { requireUserSession } from "@/lib/server-session";
import {
  generateSaltHex,
  hashWithSalt,
  isValidFourDigitPin,
  normalizeAutoMinutes,
  normalizeRecoveryPhrase,
} from "@/lib/app-lock";

export async function POST(request: Request) {
  try {
    const session = await requireUserSession();
    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = (await request.json().catch(() => ({}))) as {
      pin?: string;
      recovery_phrase?: string;
      auto_minutes?: number;
    };

    if (!isValidFourDigitPin(body.pin)) {
      return NextResponse.json(
        { error: "PIN must be exactly 4 digits." },
        { status: 400 }
      );
    }

    const salt = generateSaltHex(16);
    const pinHash = await hashWithSalt(body.pin, salt);
    const autoMinutes = normalizeAutoMinutes(body.auto_minutes);
    const phrase = normalizeRecoveryPhrase(body.recovery_phrase);
    const recoveryHash = phrase ? await hashWithSalt(phrase, salt) : null;

    const db = await getDb();
    await db
      .update(userSettings)
      .set({
        pinHash,
        pinSalt: salt,
        lockAutoMinutes: autoMinutes,
        lockRecoveryHash: recoveryHash,
        updatedAt: Date.now(),
      })
      .where(eq(userSettings.userId, session.user.id));

    return NextResponse.json({
      ok: true,
      enabled: true,
      auto_minutes: autoMinutes,
      has_recovery: Boolean(recoveryHash),
    });
  } catch (error) {
    console.error("POST /api/lock/setup failed:", error);
    return NextResponse.json(
      { error: "Failed to set up App Lock." },
      { status: 500 }
    );
  }
}
