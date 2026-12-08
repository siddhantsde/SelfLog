import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { getDb } from "@/db";
import { userSettings } from "@/db/schema";
import { requireUserSession } from "@/lib/server-session";
import { isValidFourDigitPin, verifyStoredPin } from "@/lib/app-lock";

export async function POST(request: Request) {
  try {
    const session = await requireUserSession();
    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = (await request.json().catch(() => ({}))) as { pin?: string };
    if (!isValidFourDigitPin(body.pin)) {
      return NextResponse.json(
        { error: "PIN must be 4 digits." },
        { status: 400 }
      );
    }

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
    if (!row?.pinHash) {
      return NextResponse.json({ ok: true, valid: true });
    }

    const valid = await verifyStoredPin(body.pin, row.pinHash, row.pinSalt);
    if (!valid) {
      return NextResponse.json(
        { ok: false, valid: false, error: "Incorrect PIN." },
        { status: 401 }
      );
    }

    return NextResponse.json({ ok: true, valid: true });
  } catch (error) {
    console.error("POST /api/lock/verify failed:", error);
    return NextResponse.json(
      { error: "Failed to verify PIN." },
      { status: 500 }
    );
  }
}
