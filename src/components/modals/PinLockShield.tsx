"use client";

import React, { useCallback, useEffect, useState } from "react";
import { motion } from "framer-motion";
import { Delete, EyeOff, Lock, LogOut } from "lucide-react";
import { authClient } from "@/lib/auth-client";
import { useRouter } from "next/navigation";

interface PinLockShieldProps {
  hasPin: boolean;
  onUnlock: () => void;
}

export function PinLockShield({ hasPin, onUnlock }: PinLockShieldProps) {
  const router = useRouter();
  const [digits, setDigits] = useState<string>("");
  const [error, setError] = useState<string | null>(null);
  const [isVerifying, setIsVerifying] = useState(false);

  const submitPin = useCallback(
    async (pinValue: string) => {
      if (isVerifying) return;
      setIsVerifying(true);
      setError(null);
      try {
        const res = await fetch("/api/settings/pin/verify", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ pin: pinValue }),
        });
        const data = (await res.json()) as { ok?: boolean; error?: string };
        if (!res.ok) {
          setError(data.error || "Incorrect PIN.");
          setDigits("");
          return;
        }
        window.sessionStorage.setItem("selflog_pin_unlocked", "1");
        onUnlock();
      } catch {
        setError("Could not verify PIN. Please try again.");
        setDigits("");
      } finally {
        setIsVerifying(false);
      }
    },
    [isVerifying, onUnlock]
  );

  const handleDigit = useCallback(
    (d: string) => {
      if (isVerifying || digits.length >= 4) return;
      const next = `${digits}${d}`;
      setDigits(next);
      setError(null);
      if (next.length === 4) {
        submitPin(next);
      }
    },
    [digits, isVerifying, submitPin]
  );

  const handleBackspace = useCallback(() => {
    if (isVerifying) return;
    setDigits((prev) => prev.slice(0, -1));
    setError(null);
  }, [isVerifying]);

  useEffect(() => {
    if (!hasPin) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key >= "0" && e.key <= "9") {
        e.preventDefault();
        handleDigit(e.key);
      } else if (e.key === "Backspace") {
        e.preventDefault();
        handleBackspace();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [hasPin, handleDigit, handleBackspace]);

  const handleSignOutReset = async () => {
    window.sessionStorage.removeItem("selflog_pin_unlocked");
    await authClient.signOut();
    onUnlock();
    router.push("/");
    router.refresh();
  };

  if (!hasPin) {
    return (
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        transition={{ duration: 0.2 }}
        onClick={onUnlock}
        className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-black/30 backdrop-blur-xl p-6 cursor-pointer"
      >
        <motion.div
          initial={{ opacity: 0, scale: 0.96, y: 8 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.96, y: 8 }}
          onClick={(e) => e.stopPropagation()}
          className="rounded-[14px] zine-border zine-shadow bg-card-surface px-8 py-7 text-center max-w-xs w-full flex flex-col items-center gap-4 text-ink cursor-default"
        >
          <div className="w-11 h-11 rounded-full zine-border bg-marigold text-on-marigold flex items-center justify-center">
            <EyeOff className="w-5 h-5" />
          </div>
          <div className="flex flex-col gap-1">
            <h2 className="font-headline text-[24px] leading-[30px] font-bold">
              Selflog Hidden
            </h2>
            <p className="text-[13px] text-muted-ink">
              Tap below to resume your private page.
            </p>
          </div>
          <button
            type="button"
            onClick={onUnlock}
            className="w-full rounded-full zine-border zine-shadow-sm bg-forest text-on-forest px-5 py-2.5 text-[13px] font-bold transition-opacity hover:opacity-95"
          >
            Tap to Resume
          </button>
        </motion.div>
      </motion.div>
    );
  }

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.2 }}
      className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-black/40 backdrop-blur-xl p-6"
    >
      <motion.div
        initial={{ opacity: 0, scale: 0.96, y: 8 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.96, y: 8 }}
        className="rounded-[14px] zine-border zine-shadow bg-card-surface px-7 py-7 text-center max-w-xs w-full flex flex-col items-center gap-5 text-ink"
      >
        <div className="w-11 h-11 rounded-full zine-border bg-sage text-on-sage flex items-center justify-center">
          <Lock className="w-5 h-5" />
        </div>

        <div className="flex flex-col gap-1">
          <h2 className="font-headline text-[24px] leading-[30px] font-bold">
            Enter Selflog PIN
          </h2>
          <p className="text-[12px] text-muted-ink">
            Your private Life Book is locked.
          </p>
        </div>

        {/* 4-Dot Indicator */}
        <div className="flex items-center justify-center gap-3.5 py-1">
          {[0, 1, 2, 3].map((idx) => {
            const filled = idx < digits.length;
            return (
              <span
                key={idx}
                className={`w-3.5 h-3.5 rounded-full zine-border transition-colors ${
                  filled ? "bg-forest" : "bg-paper-bg"
                }`}
              />
            );
          })}
        </div>

        {error && (
          <p className="text-[12px] font-bold text-[#B85038]">{error}</p>
        )}

        {/* Tactile Numeric Keypad */}
        <div className="grid grid-cols-3 gap-2.5 w-full max-w-[220px]">
          {["1", "2", "3", "4", "5", "6", "7", "8", "9"].map((num) => (
            <button
              key={num}
              type="button"
              disabled={isVerifying}
              onClick={() => handleDigit(num)}
              className="h-12 rounded-full zine-border zine-shadow-sm bg-paper-bg text-[16px] font-bold tabular-nums hover:opacity-85 active:scale-95 transition-all"
            >
              {num}
            </button>
          ))}
          <div />
          <button
            type="button"
            disabled={isVerifying}
            onClick={() => handleDigit("0")}
            className="h-12 rounded-full zine-border zine-shadow-sm bg-paper-bg text-[16px] font-bold tabular-nums hover:opacity-85 active:scale-95 transition-all"
          >
            0
          </button>
          <button
            type="button"
            disabled={isVerifying || digits.length === 0}
            onClick={handleBackspace}
            aria-label="Backspace"
            className="h-12 rounded-full zine-border zine-shadow-sm bg-paper-bg flex items-center justify-center hover:opacity-85 active:scale-95 transition-all disabled:opacity-40"
          >
            <Delete className="w-4 h-4" />
          </button>
        </div>

        <button
          type="button"
          onClick={handleSignOutReset}
          className="inline-flex items-center gap-1.5 text-[11px] font-medium text-muted-ink hover:text-ink underline underline-offset-4 pt-1"
        >
          <LogOut className="w-3 h-3" />
          Forgot PIN? Sign out to reset
        </button>
      </motion.div>
    </motion.div>
  );
}
