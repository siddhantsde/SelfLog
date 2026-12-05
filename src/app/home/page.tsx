"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import {
  Flame,
  Shield,
  CheckSquare,
  Moon,
  Smartphone,
  PenLine,
  ArrowRight,
  Lock,
} from "lucide-react";
import { AppShell } from "@/components/shell/AppShell";
import { useAppContext } from "@/components/providers/AppProviders";
import { useSession } from "@/lib/auth-client";
import { formatDisplayDate, getLocalTodayKey } from "@/lib/date-utils";
import {
  staggerContainerVariants,
  staggerItemVariants,
} from "@/components/shell/PageTransition";

export default function HomePage() {
  const { cloudSettings, openAuthModal } = useAppContext();
  const { data: session, isPending: sessionPending } = useSession();
  const [todayLabel, setTodayLabel] = useState("Today");

  useEffect(() => {
    setTodayLabel(formatDisplayDate(getLocalTodayKey()));
  }, []);

  return (
    <AppShell
      activeTab="home"
      title="HOME"
      bandVariant="home"
      headerLeftExtra={
        <span className="text-[12px] font-medium text-[var(--sl-ink)] opacity-75">
          {todayLabel}
        </span>
      }
      headerRight={
        session?.user ? (
          <Link
            href="/journal"
            className="inline-flex items-center gap-2 rounded-full border-[1.25px] border-[#1F1D1B] bg-[#1F1D1B] text-[#FFFFFF] px-5 py-2 text-[13px] font-semibold hover:opacity-90"
          >
            <span>Open Today&apos;s Journal</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        ) : null
      }
    >
      {!sessionPending && !session?.user ? (
        <section className="rounded-[20px] border-[1.25px] border-[var(--sl-border)] bg-[var(--sl-card)] p-8 md:p-12 text-center flex flex-col items-center gap-4 max-w-lg mx-auto my-6">
          <div className="w-12 h-12 rounded-full border-[1.25px] border-[var(--sl-border)] bg-[#F7C59F] text-[#1F1D1B] flex items-center justify-center">
            <Lock className="w-5 h-5" />
          </div>
          <h2 className="font-display text-[28px] leading-[34px]">
            Welcome to Selflog
          </h2>
          <p className="text-[14px] leading-[21px] text-[var(--sl-muted)]">
            Sign in to track your daily discipline, streaks, habits, and private
            night journal.
          </p>
          <button
            type="button"
            onClick={() => openAuthModal()}
            className="mt-1 rounded-full border-[1.25px] border-[var(--sl-border)] bg-[var(--sl-cta)] text-[var(--sl-cta-text)] px-6 py-2.5 text-[13px] font-semibold hover:opacity-90"
          >
            Sign In to Continue
          </button>
        </section>
      ) : (
        <motion.div
          variants={staggerContainerVariants}
          initial="hidden"
          animate="visible"
          className="flex flex-col gap-6"
        >
          {/* Top Greeting & Streak Pulse */}
          <motion.section
            variants={staggerItemVariants}
            className="rounded-[20px] border-[1.25px] border-[var(--sl-border)] bg-[var(--sl-card)] p-6 md:p-8 flex flex-col md:flex-row md:items-center justify-between gap-5"
          >
            <div className="flex flex-col gap-1.5">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-[var(--sl-muted)]">
                Daily Overview • {todayLabel}
              </span>
              <h2 className="font-display text-[32px] md:text-[38px] leading-[38px] md:leading-[44px]">
                Good to see you{session?.user?.name ? `, ${session.user.name.split(" ")[0]}` : ""}.
              </h2>
              <p className="text-[14px] text-[var(--sl-muted)]">
                Build quiet consistency—one honest check-in at a time.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <div className="rounded-[16px] border-[1.25px] border-[var(--sl-border)] bg-[#FBE29D] text-[#1F1D1B] px-4 py-2.5 flex items-center gap-2.5">
                <Flame className="w-5 h-5 text-[#E88D67]" />
                <div className="flex flex-col">
                  <span className="text-[11px] font-semibold uppercase tracking-wider opacity-75">
                    Streak
                  </span>
                  <span className="text-[15px] font-bold tabular-nums">
                    Active
                  </span>
                </div>
              </div>

              <div className="rounded-[16px] border-[1.25px] border-[var(--sl-border)] bg-[#C5E3D3] text-[#1F1D1B] px-4 py-2.5 flex items-center gap-2.5">
                <Shield className="w-5 h-5" />
                <div className="flex flex-col">
                  <span className="text-[11px] font-semibold uppercase tracking-wider opacity-75">
                    Freezes
                  </span>
                  <span className="text-[15px] font-bold tabular-nums">
                    {cloudSettings.streak_freezes_available} left
                  </span>
                </div>
              </div>
            </div>
          </motion.section>

          {/* Quick Vitals & Habits Pulse */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            <motion.div
              variants={staggerItemVariants}
              className="rounded-[20px] border-[1.25px] border-[var(--sl-border)] bg-[var(--sl-card)] p-5 flex flex-col gap-3"
            >
              <div className="flex items-center justify-between">
                <span className="text-[13px] font-semibold flex items-center gap-2">
                  <CheckSquare className="w-4 h-4 text-[#E88D67]" />
                  Quick Habits
                </span>
                <span className="text-[11px] font-semibold text-[var(--sl-muted)]">
                  Step 2
                </span>
              </div>
              <p className="text-[13px] text-[var(--sl-muted)] leading-[20px]">
                Your daily custom habits and completion checkboxes will live
                right here for 1-tap check-offs.
              </p>
            </motion.div>

            <motion.div
              variants={staggerItemVariants}
              className="rounded-[20px] border-[1.25px] border-[var(--sl-border)] bg-[var(--sl-card)] p-5 flex flex-col gap-3"
            >
              <div className="flex items-center justify-between">
                <span className="text-[13px] font-semibold flex items-center gap-2">
                  <Moon className="w-4 h-4 text-[#E88D67]" />
                  Sleep &amp; Vitals
                </span>
                <span className="text-[11px] font-semibold text-[var(--sl-muted)]">
                  Pulse
                </span>
              </div>
              <p className="text-[13px] text-[var(--sl-muted)] leading-[20px]">
                Log your sleep hours, day score (1–10), and screen time inside
                your Journal check-in.
              </p>
            </motion.div>

            <motion.div
              variants={staggerItemVariants}
              className="rounded-[20px] border-[1.25px] border-[var(--sl-border)] bg-[var(--sl-card)] p-5 flex flex-col justify-between gap-4"
            >
              <div className="flex flex-col gap-1.5">
                <span className="text-[13px] font-semibold flex items-center gap-2">
                  <Smartphone className="w-4 h-4 text-[#E88D67]" />
                  Today&apos;s Check-In
                </span>
                <p className="text-[13px] text-[var(--sl-muted)] leading-[20px]">
                  Capture your mood, voice note, selfie, and daily story.
                </p>
              </div>
              <Link
                href="/journal"
                className="inline-flex items-center justify-center gap-2 rounded-full border-[1.25px] border-[var(--sl-border)] bg-[var(--sl-cta)] text-[var(--sl-cta-text)] px-4 py-2 text-[13px] font-semibold hover:opacity-90"
              >
                <PenLine className="w-4 h-4" />
                <span>Write Today&apos;s Journal</span>
              </Link>
            </motion.div>
          </div>
        </motion.div>
      )}
    </AppShell>
  );
}
