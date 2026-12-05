import { NextResponse } from "next/server";
import { desc, eq } from "drizzle-orm";
import { getDb } from "@/db";
import { journalEntries } from "@/db/schema";
import { requireUserSession } from "@/lib/server-session";
import { askPastSelf, checkAiAccess, logAiUsage } from "@/lib/ai";

export async function POST(request: Request) {
  try {
    const session = await requireUserSession();
    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = (await request.json()) as { query?: string };
    const query = (body.query || "").trim();
    if (!query) {
      return NextResponse.json(
        { error: "Please enter a question or keyword." },
        { status: 400 }
      );
    }

    const db = await getDb();
    const allEntries = await db
      .select()
      .from(journalEntries)
      .where(eq(journalEntries.userId, session.user.id))
      .orderBy(desc(journalEntries.entryDate));

    // Step 1: Local keyword search (always works, even with Silent Paper)
    const terms = query
      .toLowerCase()
      .split(/\s+/)
      .filter((w) => w.length >= 2);

    const keywordMatches = allEntries
      .filter((e) => {
        const haystack = [
          e.chapterTitle || "",
          e.rawContent || "",
          e.cleanedContent || "",
          e.highlightLine || "",
          e.mood || "",
          e.activityTagsJson || "",
        ]
          .join(" ")
          .toLowerCase();
        if (haystack.includes(query.toLowerCase())) return true;
        return terms.some((t) => haystack.includes(t));
      })
      .slice(0, 6)
      .map((e) => {
        const bodyText = (e.cleanedContent || e.rawContent || e.highlightLine || "").trim();
        return {
          entry_date: e.entryDate,
          chapter_title: e.chapterTitle || e.entryDate,
          reason:
            bodyText.length > 110
              ? `${bodyText.slice(0, 107).trimEnd()}...`
              : bodyText || "Matched mood or tag",
        };
      });

    // Step 2: AI Memory Search (only non-Silent-Paper entries, respects global_silent_paper + rate limit)
    const access = await checkAiAccess(db, session.user.id, 0);
    if (!access.allowed) {
      return NextResponse.json({
        answer:
          access.reason === "silent_paper"
            ? "Silent Paper Mode is ON — AI analysis is paused. Here are direct keyword matches from your pages."
            : access.message,
        cited_entries: keywordMatches,
        keyword_matches: keywordMatches,
        ai_paused_reason: access.message,
      });
    }

    const nonSilentEntries = allEntries
      .filter(
        (e) =>
          e.silentPaper === 0 &&
          (Boolean(e.rawContent?.trim()) ||
            Boolean(e.cleanedContent?.trim()) ||
            Boolean(e.chapterTitle?.trim()) ||
            Boolean(e.highlightLine?.trim()))
      )
      .slice(0, 40)
      .map((e) => {
        const text = (e.cleanedContent || e.rawContent || "").trim();
        return {
          entry_date: e.entryDate,
          chapter_title: e.chapterTitle,
          mood: e.mood,
          highlight_line: e.highlightLine,
          snippet: text.length > 350 ? `${text.slice(0, 347)}...` : text,
        };
      });

    if (nonSilentEntries.length === 0) {
      return NextResponse.json({
        answer:
          "You don't have any searchable pages yet (or all pages are marked Silent Paper). Write your first entry on Today to ask your past self later.",
        cited_entries: [],
        keyword_matches: keywordMatches,
        ai_paused_reason: null,
      });
    }

    const aiResult = await askPastSelf(query, nonSilentEntries);
    await logAiUsage(db, session.user.id, "ask_past");

    return NextResponse.json({
      answer: aiResult.answer,
      cited_entries: aiResult.cited_entries,
      keyword_matches: keywordMatches,
      ai_paused_reason: null,
    });
  } catch (error) {
    console.error("POST /api/insights/ask failed:", error);
    const debugMsg =
      process.env.NODE_ENV === "development" && error instanceof Error
        ? ` (${error.message})`
        : "";
    return NextResponse.json(
      { error: `Could not search your past self right now.${debugMsg}` },
      { status: 500 }
    );
  }
}
