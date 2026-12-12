"use client";

import React, { useCallback, useEffect, useState } from "react";
import { motion } from "framer-motion";
import { SolarDuotone, SolarLinear } from "@/components/icons/SolarIcons";
import { signOut } from "@/lib/auth-client";
import { useAppContext } from "@/components/providers/AppProviders";
import { SILKY_EASE } from "@/components/shell/PageTransition";

interface PinLockShieldProps {
  hasPin: boolean;
  hasRecovery?: boolean;
  onUnlock: () => void;
}

export function PinLockShield({
  hasPin,
  hasRecovery = false,
  onUnlock,
}: PinLockShieldProps) {
  const { refreshCloudSettings } = useAppContext();
  const [digits, setDigits] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [shakeKey, setShakeKey] = useState(0);
  const [failedCount, setFailedCount] = useState(0);
  const [cooldownUntil, setCooldownUntil] = useState<number>(0);
  const [cooldownLeft, setCooldownLeft] = useState(0);

  const [recoveryOpen, setRecoveryOpen] = useState(false);
  const [recoveryWord, setRecoveryWord] = useState("");
  const [recoveryBusy, setRecoveryBusy] = useState(false);
  const [recoveryError, setRecoveryError] = useState<string | null>(null);

  useEffect(() => {
    if (!cooldownUntil) return;
    const update = () => {
      const left = Math.max(0, Math.ceil((cooldownUntil - Date.now()) / 1000));
      setCooldownLeft(left);
      if (left <= 0) {
        setCooldownUntil(0);
        setFailedCount(0);
        setError(null);
      }
    };
    update();
    const id = setInterval(update, 500);
    return () => clearInterval(id);
  }, [cooldownUntil]);

  const submitPin = useCallback(
    async (pin: string) => {
      if (cooldownUntil > Date.now()) return;
      setBusy(true);
      setError(null);
      try {
        const res = await fetch("/api/lock/verify", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ pin }),
        });
        if (!res.ok) {
          const nextFailed = failedCount + 1;
          setFailedCount(nextFailed);
          setDigits("");
          setShakeKey((k) => k + 1);
          if (nextFailed >= 5) {
            setCooldownUntil(Date.now() + 30_000);
            setError("Too many attempts. Wait 30 seconds.");
          } else {
            setError("Wrong PIN. Try again.");
          }
          return;
        }
        window.sessionStorage.setItem("selflog_pin_unlocked", "1");
        window.sessionStorage.setItem(
          "selflog_pin_unlock_ts",
          String(Date.now())
        );
        onUnlock();
      } catch {
        setError("Could not check your PIN right now.");
      } finally {
        setBusy(false);
      }
    },
    [cooldownUntil, failedCount, onUnlock]
  );

  const handlePressDigit = useCallback(
    (digit: string) => {
      if (busy || cooldownUntil > Date.now()) return;
      if (digits.length >= 4) return;
      const next = `${digits}${digit}`;
      setDigits(next);
      setError(null);
      if (next.length === 4) {
        submitPin(next);
      }
    },
    [busy, cooldownUntil, digits, submitPin]
  );

  const handleBackspace = useCallback(() => {
    if (busy || cooldownUntil > Date.now()) return;
    setDigits((prev) => prev.slice(0, -1));
  }, [busy, cooldownUntil]);

  useEffect(() => {
    if (!hasPin || recoveryOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (/^\d$/.test(e.key)) {
        e.preventDefault();
        handlePressDigit(e.key);
      } else if (e.key === "Backspace") {
        e.preventDefault();
        handleBackspace();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [hasPin, recoveryOpen, handlePressDigit, handleBackspace]);

  const handleUseRecoveryWord = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!recoveryWord.trim()) {
      setRecoveryError("Enter your recovery word.");
      return;
    }
    setRecoveryBusy(true);
    setRecoveryError(null);
    try {
      const res = await fetch("/api/lock/recover", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ recovery_phrase: recoveryWord }),
      });
      const json = (await res.json()) as { error?: string };
      if (!res.ok) {
        setRecoveryError(json.error || "Recovery word did not match.");
        return;
      }
      window.sessionStorage.setItem("selflog_pin_unlocked", "1");
      window.sessionStorage.setItem(
        "selflog_pin_unlock_ts",
        String(Date.now())
      );
      await refreshCloudSettings();
      onUnlock();
    } catch {
      setRecoveryError("Could not verify recovery word.");
    } finally {
      setRecoveryBusy(false);
    }
  };

  const handleSignOutAndReset = async () => {
    window.sessionStorage.removeItem("selflog_pin_unlocked");
    await signOut();
    window.location.href = "/?resetLock=1";
  };

  if (!hasPin) return null;

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.2 }}
      className="fixed inset-0 min-h-[100dvh] z-50 flex items-center justify-center bg-sheet-bg/98 backdrop-blur-sm p-6"
    >
      <motion.div
        key={shakeKey}
        initial={{ opacity: 0, scale: 0.96, y: 8 }}
        animate={
          shakeKey > 0
            ? {
                opacity: 1,
                scale: 1,
                y: 0,
                x: [-8, 8, -6, 6, -3, 3, 0],
              }
            : { opacity: 1, scale: 1, y: 0 }
        }
        transition={{ duration: 0.3, ease: SILKY_EASE }}
        className="w-full max-w-[360px] rounded-[24px] zine-border zine-shadow bg-card-surface p-7 flex flex-col items-center text-center gap-5"
      >
        <div className="w-12 h-12 rounded-2xl bg-marigold/30 border border-outline/40 flex items-center justify-center">
          <SolarDuotone.Lock className="w-6 h-6 text-ink" />
        </div>

        {!recoveryOpen ? (
          <>
            <div>
              <h2 className="font-headline text-[24px] leading-tight text-ink">
                Your space is locked
              </h2>
              <p className="text-[13px] text-muted-ink mt-1">
                Enter your 4-digit PIN to open your journal.
              </p>
            </div>

            <div className="flex items-center gap-3.5 my-1">
              {[0, 1, 2, 3].map((idx) => (
                <motion.span
                  key={idx}
                  animate={{
                    scale: idx < digits.length ? 1.15 : 1,
                  }}
                  transition={{ duration: 0.14 }}
                  className={`w-4 h-4 rounded-full border-[1.5px] border-outline transition-colors ${
                    idx < digits.length ? "bg-ink" : "bg-transparent"
                  }`}
                />
              ))}
            </div>

            {error && (
              <p className="text-[12.5px] font-semibold text-rose-600 dark:text-rose-400">
                {cooldownLeft > 0
                  ? `Too many attempts. Wait ${cooldownLeft}s.`
                  : error}
              </p>
            )}

            <div className="grid grid-cols-3 gap-2.5 w-full max-w-[248px]">
              {["1", "2", "3", "4", "5", "6", "7", "8", "9"].map((num) => (
                <button
                  key={num}
                  type="button"
                  disabled={busy || cooldownLeft > 0}
                  onClick={() => handlePressDigit(num)}
                  className="h-12 rounded-xl zine-border bg-paper-bg text-[18px] font-semibold tabular-nums text-ink hover:bg-marigold/40 active:scale-95 transition-all disabled:opacity-50"
                >
                  {num}
                </button>
              ))}
              <button
                type="button"
                onClick={handleSignOutAndReset}
                title="Sign out"
                className="h-12 rounded-xl zine-border bg-paper-bg text-muted-ink hover:text-ink flex items-center justify-center"
              >
                <SolarLinear.LogOut className="w-4 h-4" />
              </button>
              <button
                type="button"
                disabled={busy || cooldownLeft > 0}
                onClick={() => handlePressDigit("0")}
                className="h-12 rounded-xl zine-border bg-paper-bg text-[18px] font-semibold tabular-nums text-ink hover:bg-marigold/40 active:scale-95 transition-all disabled:opacity-50"
              >
                0
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={handleBackspace}
                aria-label="Delete digit"
                className="h-12 rounded-xl zine-border bg-paper-bg text-muted-ink hover:text-ink flex items-center justify-center"
              >
                <SolarLinear.Backspace className="w-4 h-4" />
              </button>
            </div>

            <div className="flex items-center justify-between w-full pt-1 text-[12px]">
              <button
                type="button"
                onClick={() => {
                  setRecoveryOpen(true);
                  setRecoveryError(null);
                }}
                className="font-semibold text-[var(--accent)] hover:underline"
              >
                Forgot PIN?
              </button>
              <span className="inline-flex items-center gap-1 text-muted-ink">
                <SolarLinear.EyeOff className="w-3.5 h-3.5" />
                Private
              </span>
            </div>
          </>
        ) : (
          <div className="w-full flex flex-col gap-4 text-left">
            <div className="flex items-center justify-between">
              <h2 className="font-headline text-[21px] text-ink">
                Reset your PIN
              </h2>
              <button
                type="button"
                onClick={() => setRecoveryOpen(false)}
                className="p-1 rounded-lg text-muted-ink hover:text-ink"
              >
                <SolarLinear.Close className="w-4 h-4" />
              </button>
            </div>

            {hasRecovery && (
              <form
                onSubmit={handleUseRecoveryWord}
                className="rounded-xl border border-outline/40 bg-paper-bg p-3.5 flex flex-col gap-2.5"
              >
                <p className="text-[12.5px] font-semibold text-ink">
                  1. Use your recovery word
                </p>
                <input
                  type="text"
                  value={recoveryWord}
                  onChange={(e) => setRecoveryWord(e.target.value)}
                  placeholder="Enter your recovery word"
                  className="w-full rounded-lg border border-outline/60 bg-card-surface px-3 py-2 text-[13px] text-ink focus:outline-none"
                />
                {recoveryError && (
                  <p className="text-[12px] text-rose-600 dark:text-rose-400">
                    {recoveryError}
                  </p>
                )}
                <button
                  type="submit"
                  disabled={recoveryBusy}
                  className="w-full py-2 rounded-lg bg-marigold text-on-marigold zine-border text-[12.5px] font-bold hover:opacity-90 disabled:opacity-60"
                >
                  {recoveryBusy ? "Checking..." : "Unlock & Clear PIN"}
                </button>
              </form>
            )}

            <div className="rounded-xl border border-outline/40 bg-paper-bg p-3.5 flex flex-col gap-2">
              <p className="text-[12.5px] font-semibold text-ink">
                {hasRecovery ? "2. " : ""}Sign out &amp; verify account
              </p>
              <p className="text-[12px] text-muted-ink">
                Sign out and log back in with Google or Email to clear your
                forgotten PIN.
              </p>
              <button
                type="button"
                onClick={handleSignOutAndReset}
                className="w-full py-2 rounded-lg border border-outline bg-card-surface text-[12.5px] font-semibold text-ink hover:bg-marigold/20"
              >
                Sign Out &amp; Verify Account
              </button>
            </div>
          </div>
        )}
      </motion.div>
    </motion.div>
  );
}
