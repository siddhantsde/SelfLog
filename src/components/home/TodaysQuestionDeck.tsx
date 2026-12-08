"use client";

import React, { useState } from "react";
import Link from "next/link";
import { AnimatePresence, motion } from "framer-motion";
import { SolarLinear } from "@/components/icons/SolarIcons";
import { SILKY_EASE } from "@/components/shell/PageTransition";
import { useAmbientAudio } from "@/components/providers/AmbientAudioProvider";

const EVERYDAY_QUESTIONS = [
  "What made you smile today?",
  "What's been on your mind the most today?",
  "What's one small thing you got done today?",
  "Did anything annoy or stress you out today?",
  "What are you looking forward to tomorrow?",
  "Who was nice to you today?",
  "What's one thing you want to let go of tonight?",
  "How is your energy feeling right now?",
  "What was the best part of your day?",
  "What did you spend too much time worrying about?",
  "What's one good thing you ate or drank today?",
  "If you could redo one hour today, which would it be?",
  "What helped you feel calm today?",
  "Is there someone you've been meaning to text or call?",
  "What's something you're proud of yourself for this week?",
  "What did you learn or notice today?",
  "What do you need most tonight—rest, quiet, or a fresh plan?",
  "What small habit felt easiest today?",
  "What felt heavy today, and why?",
  "What's one simple thing you're thankful for right now?",
  "What would make tomorrow feel like a good day?",
  "When did you feel most like yourself today?",
  "What's one distraction you can skip tomorrow?",
  "Summarize today in one honest sentence.",
];

export function TodaysQuestionDeck() {
  const { playCardFlip } = useAmbientAudio();
  const [index, setIndex] = useState(0);

  const currentQuestion = EVERYDAY_QUESTIONS[index % EVERYDAY_QUESTIONS.length];

  const handleNext = () => {
    playCardFlip();
    setIndex((prev) => (prev + 1) % EVERYDAY_QUESTIONS.length);
  };

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-col px-0.5">
        <h2 className="font-headline text-[21px] leading-[26px] font-bold text-ink">
          Today&apos;s Question
        </h2>
        <span className="text-[12px] font-medium text-muted-ink">
          Not sure what to write? Try this.
        </span>
      </div>

      {/* Tactile Stacked-Paper Deck */}
      <div className="relative pt-1 pb-2">
        <div
          className="absolute inset-x-3 top-3 bottom-0 rounded-[14px] bg-rail-butter zine-border rotate-[2deg]"
          aria-hidden="true"
        />
        <div
          className="absolute inset-x-1.5 top-2 bottom-1 rounded-[14px] bg-sage zine-border -rotate-[1.5deg]"
          aria-hidden="true"
        />

        <AnimatePresence mode="wait">
          <motion.article
            key={index}
            initial={{ opacity: 0, x: 16, rotate: 1.5 }}
            animate={{ opacity: 1, x: 0, rotate: 0 }}
            exit={{ opacity: 0, x: -18, rotate: -2 }}
            transition={{ duration: 0.22, ease: SILKY_EASE }}
            className="relative rounded-[14px] bg-card-surface zine-border zine-shadow p-5 md:p-6 flex flex-col justify-between gap-5 min-h-[214px]"
          >
            <div className="flex items-center justify-between text-[11px] font-bold text-muted-ink tabular-nums">
              <span className="rounded-full bg-rail-butter zine-border px-2.5 py-0.5 text-ink">
                Question {(index % EVERYDAY_QUESTIONS.length) + 1} of{" "}
                {EVERYDAY_QUESTIONS.length}
              </span>
            </div>

            <p className="font-headline text-[22px] leading-[29px] font-bold text-ink text-balance">
              {currentQuestion}
            </p>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-paper-grid">
              <button
                type="button"
                onClick={handleNext}
                className="inline-flex items-center gap-1.5 rounded-full bg-paper-bg zine-border zine-shadow-sm px-3.5 py-2 text-[12px] font-bold text-ink hover:bg-rail-butter active:translate-x-[1px] active:translate-y-[1px] active:shadow-none transition-all"
              >
                <SolarLinear.Refresh className="w-3.5 h-3.5" />
                <span>Next Question</span>
              </button>

              <Link
                href={`/journal?prompt=${encodeURIComponent(currentQuestion)}`}
                className="inline-flex items-center gap-1.5 rounded-full bg-forest text-on-forest zine-border zine-shadow-sm px-4 py-2 text-[12px] font-bold active:translate-x-[1px] active:translate-y-[1px] active:shadow-none transition-transform"
              >
                <span>Write Answer</span>
                <SolarLinear.ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>
          </motion.article>
        </AnimatePresence>
      </div>
    </div>
  );
}
