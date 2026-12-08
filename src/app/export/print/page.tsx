"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { SolarLinear } from "@/components/icons/SolarIcons";
import { formatDisplayDate } from "@/lib/date-utils";

interface ExportData {
  exported_at: string;
  user: { name?: string | null; email?: string | null };
  journal_entries: Array<{
    id: string;
    entryDate: string;
    chapterTitle: string | null;
    rawContent: string | null;
    cleanedContent: string | null;
    highlightLine: string | null;
    mood: string | null;
    activityTagsJson: string | null;
  }>;
  weekly_letters: Array<{
    id: string;
    weekStartDate: string;
    headline: string;
    narrativeBody: string;
    energyPattern: string | null;
  }>;
}

export default function PrintableBookPage() {
  const [data, setData] = useState<ExportData | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetch("/api/export")
      .then(async (res) => {
        if (!res.ok) throw new Error("Sign in to print your Life Book.");
        return (await res.json()) as ExportData;
      })
      .then((json) => {
        setData(json);
      })
      .catch((err) => {
        setError(err instanceof Error ? err.message : "Failed to load book.");
      });
  }, []);

  return (
    <div className="min-h-screen bg-[#FDFBF7] text-[#1F1D1B]">
      {/* Screen-only toolbar */}
      <div className="print:hidden sticky top-0 z-20 bg-[#F7C59F] border-b-[1.25px] border-[#1F1D1B] px-6 py-3 flex items-center justify-between gap-4">
        <Link
          href="/home"
          className="inline-flex items-center gap-1.5 rounded-full border-[1.25px] border-[#1F1D1B] bg-[#FFFFFF] px-4 py-1.5 text-[12px] font-semibold"
        >
          <SolarLinear.ArrowLeft className="w-3.5 h-3.5" />
          Back to Home
        </Link>

        <button
          type="button"
          onClick={() => window.print()}
          disabled={!data}
          className="inline-flex items-center gap-1.5 rounded-full border-[1.25px] border-[#1F1D1B] bg-[#1F1D1B] text-[#FFFFFF] px-5 py-1.5 text-[12px] font-semibold disabled:opacity-50"
        >
          <SolarLinear.Printer className="w-3.5 h-3.5" />
          Print / Save PDF
        </button>
      </div>

      {error ? (
        <div className="max-w-xl mx-auto p-12 text-center">
          <p className="text-[14px] text-[#6F6A64]">{error}</p>
        </div>
      ) : !data ? (
        <div className="max-w-xl mx-auto p-12 text-center">
          <p className="text-[14px] text-[#6F6A64]">
            Typesetting your Life Book...
          </p>
        </div>
      ) : (
        <article className="max-w-[680px] mx-auto px-8 py-12 print:py-4 flex flex-col gap-10">
          {/* Book Title Page */}
          <header className="py-12 border-b-[1.25px] border-[#1F1D1B] text-center flex flex-col gap-3 print:break-after-page">
            <span className="text-[11px] font-semibold uppercase tracking-[0.2em] text-[#6F6A64]">
              Private Life Book
            </span>
            <h1 className="font-display text-[48px] leading-[54px]">
              Selflog
            </h1>
            <p className="text-[14px] text-[#6F6A64]">
              {data.user.name || data.user.email || "Personal Edition"} •{" "}
              {data.journal_entries.length}{" "}
              {data.journal_entries.length === 1 ? "page" : "pages"}
            </p>
          </header>

          {/* Daily Pages */}
          {data.journal_entries.map((entry) => {
            const text = (entry.cleanedContent || entry.rawContent || "").trim();
            if (
              !text &&
              !entry.chapterTitle &&
              !entry.highlightLine &&
              !entry.mood
            ) {
              return null;
            }
            let tags: string[] = [];
            try {
              tags = entry.activityTagsJson
                ? JSON.parse(entry.activityTagsJson)
                : [];
            } catch {
              tags = [];
            }

            return (
              <section
                key={entry.id}
                className="pb-8 border-b border-[#CBC5C2] flex flex-col gap-3 print:break-inside-avoid"
              >
                <div className="flex items-center justify-between text-[11px] font-semibold uppercase tracking-wider text-[#6F6A64]">
                  <span>{formatDisplayDate(entry.entryDate)}</span>
                  <span>
                    {[entry.mood, ...tags].filter(Boolean).join(" • ")}
                  </span>
                </div>

                <h2 className="font-display text-[30px] leading-[36px]">
                  {entry.chapterTitle || formatDisplayDate(entry.entryDate)}
                </h2>

                {text && (
                  <p className="text-[14px] leading-[23px] whitespace-pre-wrap">
                    {text}
                  </p>
                )}

                {entry.highlightLine && (
                  <blockquote className="mt-1 pl-3 border-l-2 border-[#1F1D1B] text-[13px] italic text-[#6F6A64]">
                    &ldquo;{entry.highlightLine}&rdquo;
                  </blockquote>
                )}
              </section>
            );
          })}

          {/* Weekly Letters */}
          {data.weekly_letters.length > 0 && (
            <section className="pt-6 flex flex-col gap-8 print:break-before-page">
              <h2 className="font-display text-[34px] leading-[40px] border-b-[1.25px] border-[#1F1D1B] pb-3">
                Sunday Life Letters
              </h2>
              {data.weekly_letters.map((letter) => (
                <div
                  key={letter.id}
                  className="pb-6 border-b border-[#CBC5C2] flex flex-col gap-2.5 print:break-inside-avoid"
                >
                  <span className="text-[11px] font-semibold uppercase tracking-wider text-[#6F6A64]">
                    Week of {letter.weekStartDate}
                  </span>
                  <h3 className="font-display text-[26px] leading-[32px]">
                    {letter.headline}
                  </h3>
                  <p className="text-[14px] leading-[22px] whitespace-pre-wrap">
                    {letter.narrativeBody}
                  </p>
                  {letter.energyPattern && (
                    <p className="text-[12px] italic text-[#6F6A64]">
                      Energy Pattern: {letter.energyPattern}
                    </p>
                  )}
                </div>
              ))}
            </section>
          )}
        </article>
      )}
    </div>
  );
}
