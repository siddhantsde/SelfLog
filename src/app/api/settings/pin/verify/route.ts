import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { getDb } from "@/db";
import { userSettings } from "@/db/schema";
import { requireUserSession } from "@/lib/server-session";
import { isValidFourDigitPin, verifyPin } from "@/lib/pin-crypto";

const MAX_ATTEMPTS = 5;
const COOLDOWN_MS = 30_000;
const attemptTracker = new Map<
  string,
  { count: number; lockedUntil: number }
>();

export async function POST(request: Request) {
  try {
    const session = await requireUserSession();
    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const userId = session.user.id;
    const now = Date.now();
    const record = attemptTracker.get(userId);

    if (record && record.lockedUntil > now) {
      const retryAfterSec = Math.ceil((record.lockedUntil - now) / 1000);
      return NextResponse.json(
        {
          error: `Too many attempts. Try again in ${retryAfterSec}s.`,
          retryAfterSec,
        },
        { status: 429 }
      );
    }

    const body = (await request.json()) as { pin?: string };
    if (!isValidFourDigitPin(body.pin)) {
      return NextResponse.json(
        { error: "Enter a 4-digit PIN." },
        { status: 400 }
      );
    }

    const db = await getDb();
    const rows = await db
      .select({ pinHash: userSettings.pinHash })
      .from(userSettings)
      .where(eq(userSettings.userId, userId))
      .limit(1);

    const storedHash = rows[0]?.pinHash;
    if (!storedHash) {
      attemptTracker.delete(userId);
      return NextResponse.json({ ok: true });
    }

    const isMatch = await verifyPin(body.pin, storedHash);
    if (!isMatch) {
      const nextCount = (record?.count ?? 0) + 1;
      if (nextCount >= MAX_ATTEMPTS) {
        attemptTracker.set(userId, {
          count: 0,
          lockedUntil: now + COOLDOWN_MS,
        });
        return NextResponse.json(
          {
            error: "Too many attempts. Please wait 30 seconds.",
            retryAfterSec: 30,
          },
          { status: 429 }
        );
      }
      attemptTracker.set(userId, { count: nextCount, lockedUntil: 0 });
      return NextResponse.json(
        { error: "Incorrect PIN. Please try again." },
        { status: 403 }
      );
    }

    attemptTracker.delete(userId);
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("POST /api/settings/pin/verify failed:", error);
    return NextResponse.json(
      { error: "Could not verify PIN." },
      { status: 500 }
    );
  }
}
