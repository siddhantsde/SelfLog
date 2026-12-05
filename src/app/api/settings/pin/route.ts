import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { getDb } from "@/db";
import { userSettings } from "@/db/schema";
import { requireUserSession } from "@/lib/server-session";
import { hashPin, isValidFourDigitPin, verifyPin } from "@/lib/pin-crypto";

export async function POST(request: Request) {
  try {
    const session = await requireUserSession();
    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = (await request.json()) as {
      action?: "set" | "change" | "remove";
      pin?: string;
      currentPin?: string;
    };

    const action = body.action || "set";
    const db = await getDb();

    const rows = await db
      .select({ pinHash: userSettings.pinHash })
      .from(userSettings)
      .where(eq(userSettings.userId, session.user.id))
      .limit(1);

    const existingHash = rows[0]?.pinHash ?? null;

    if (existingHash) {
      if (!isValidFourDigitPin(body.currentPin)) {
        return NextResponse.json(
          { error: "Please enter your current 4-digit PIN." },
          { status: 400 }
        );
      }
      const validCurrent = await verifyPin(body.currentPin, existingHash);
      if (!validCurrent) {
        return NextResponse.json(
          { error: "Current PIN is incorrect." },
          { status: 403 }
        );
      }
    }

    if (action === "remove") {
      await db
        .update(userSettings)
        .set({ pinHash: null, updatedAt: Date.now() })
        .where(eq(userSettings.userId, session.user.id));

      return NextResponse.json({ ok: true, has_pin: false });
    }

    if (!isValidFourDigitPin(body.pin)) {
      return NextResponse.json(
        { error: "PIN must be exactly 4 digits." },
        { status: 400 }
      );
    }

    const newHash = await hashPin(body.pin);
    await db
      .update(userSettings)
      .set({ pinHash: newHash, updatedAt: Date.now() })
      .where(eq(userSettings.userId, session.user.id));

    return NextResponse.json({ ok: true, has_pin: true });
  } catch (error) {
    console.error("POST /api/settings/pin failed:", error);
    return NextResponse.json(
      { error: "Could not update PIN lock." },
      { status: 500 }
    );
  }
}
