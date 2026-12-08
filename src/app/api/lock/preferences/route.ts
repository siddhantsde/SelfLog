import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { getDb } from "@/db";
import { userSettings } from "@/db/schema";
import { requireUserSession } from "@/lib/server-session";
import {
  generateSaltHex,
  hashWithSalt,
  normalizeAutoMinutes,
  normalizeRecoveryPhrase,
} from "@/lib/app-lock";

export async function PATCH(request: Request) {
  try {
    const session = await requireUserSession();
    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = (await request.json().catch(() => ({}))) as {
      auto_minutes?: number;
      recovery_phrase?: string | null;
    };

    const db = await getDb();
    const rows = await db
      .select({
        pinSalt: userSettings.pinSalt,
      })
      .from(userSettings)
      .where(eq(userSettings.userId, session.user.id))
      .limit(1);

    const patch: Partial<typeof userSettings.$inferInsert> = {
      updatedAt: Date.now(),
    };

    if (typeof body.auto_minutes === "number") {
      patch.lockAutoMinutes = normalizeAutoMinutes(body.auto_minutes);
    }

    if (body.recovery_phrase !== undefined) {
      const phrase = normalizeRecoveryPhrase(body.recovery_phrase);
      if (!phrase) {
        patch.lockRecoveryHash = null;
      } else {
        const salt = rows[0]?.pinSalt || generateSaltHex(16);
        if (!rows[0]?.pinSalt) patch.pinSalt = salt;
        patch.lockRecoveryHash = await hashWithSalt(phrase, salt);
      }
    }

    await db
      .update(userSettings)
      .set(patch)
      .where(eq(userSettings.userId, session.user.id));

    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("PATCH /api/lock/preferences failed:", error);
    return NextResponse.json(
      { error: "Failed to save lock preferences." },
      { status: 500 }
    );
  }
}
