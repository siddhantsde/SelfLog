"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import { X, Lock, Mail, ArrowRight } from "lucide-react";
import { authClient } from "@/lib/auth-client";

interface AuthModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess?: (() => void) | null;
}

export function AuthModal({ isOpen, onClose, onSuccess }: AuthModalProps) {
  const router = useRouter();
  const [mode, setMode] = useState<"signin" | "signup">("signin");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);

  const handleGoogleSignIn = async () => {
    setError(null);
    setIsLoading(true);
    try {
      await authClient.signIn.social({
        provider: "google",
        callbackURL: "/today",
      });
    } catch {
      setError("Could not connect to Google sign-in. Please try again.");
      setIsLoading(false);
    }
  };

  const handleEmailSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setIsLoading(true);

    try {
      if (mode === "signup") {
        const res = await authClient.signUp.email({
          email: email.trim(),
          password,
          name: name.trim() || email.split("@")[0],
        });
        if (res.error) {
          setError(res.error.message || "Could not create your account.");
          setIsLoading(false);
          return;
        }
      } else {
        const res = await authClient.signIn.email({
          email: email.trim(),
          password,
        });
        if (res.error) {
          setError(res.error.message || "Invalid email or password.");
          setIsLoading(false);
          return;
        }
      }

      if (onSuccess) {
        onSuccess();
      } else {
        router.push("/today");
      }
      router.refresh();
      onClose();
    } catch {
      setError("Something went wrong. Please try again.");
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/35 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-labelledby="auth-modal-title"
        >
          <motion.div
            initial={{ opacity: 0, y: 12, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 8, scale: 0.98 }}
            transition={{ duration: 0.2, ease: [0.2, 0, 0, 1] }}
            className="w-full max-w-md rounded-[20px] border-[1.25px] border-[var(--sl-border)] bg-[var(--sl-card)] p-6 sm:p-7 text-[var(--sl-ink)]"
          >
            <div className="flex items-start justify-between gap-4 mb-5">
              <div>
                <span className="text-[11px] font-semibold uppercase tracking-wider text-[var(--sl-muted)]">
                  Private Life Book
                </span>
                <h2
                  id="auth-modal-title"
                  className="font-display text-[28px] leading-[34px] text-[var(--sl-ink)]"
                >
                  {mode === "signin"
                    ? "Open your Selflog"
                    : "Begin your Selflog"}
                </h2>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close sign in dialog"
                className="w-9 h-9 rounded-full border-[1.25px] border-[var(--sl-border)] bg-[var(--sl-sheet)] flex items-center justify-center text-[var(--sl-ink)] hover:opacity-80 transition-opacity"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <button
              type="button"
              onClick={handleGoogleSignIn}
              disabled={isLoading}
              className="w-full rounded-full border-[1.25px] border-[var(--sl-border)] bg-[#FBE29D] text-[#1F1D1B] px-5 py-3 text-[13px] font-semibold flex items-center justify-center gap-2.5 hover:opacity-90 transition-opacity disabled:opacity-60"
            >
              <svg
                className="w-4 h-4"
                viewBox="0 0 24 24"
                aria-hidden="true"
              >
                <path
                  fill="currentColor"
                  d="M21.35 11.1h-9.17v2.73h6.51c-.33 3.81-3.5 5.44-6.5 5.44C8.36 19.27 5 16.25 5 12c0-4.1 3.2-7.27 7.2-7.27c3.09 0 4.9 1.97 4.9 1.97L19 4.72S16.56 2 12.1 2C6.42 2 2.03 6.8 2.03 12c0 5.05 4.13 10 10.22 10c5.35 0 9.25-3.67 9.25-9.09c0-1.15-.15-1.81-.15-1.81Z"
                />
              </svg>
              Continue with Google
            </button>

            <div className="my-5 flex items-center gap-3">
              <div className="h-[1px] flex-1 bg-[var(--sl-border-subtle)]" />
              <span className="text-[11px] font-semibold uppercase tracking-wider text-[var(--sl-muted)]">
                or with email
              </span>
              <div className="h-[1px] flex-1 bg-[var(--sl-border-subtle)]" />
            </div>

            <form onSubmit={handleEmailSubmit} className="flex flex-col gap-3.5">
              {mode === "signup" && (
                <div className="flex flex-col gap-1">
                  <label
                    htmlFor="auth-name"
                    className="text-[12px] font-medium text-[var(--sl-muted)]"
                  >
                    Your name
                  </label>
                  <input
                    id="auth-name"
                    type="text"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Elena Vance"
                    className="w-full rounded-[12px] border-[1.25px] border-[var(--sl-border)] bg-[var(--sl-sheet)] px-3.5 py-2.5 text-[14px] text-[var(--sl-ink)] placeholder:text-[var(--sl-muted)] focus:outline-none"
                  />
                </div>
              )}

              <div className="flex flex-col gap-1">
                <label
                  htmlFor="auth-email"
                  className="text-[12px] font-medium text-[var(--sl-muted)]"
                >
                  Email address
                </label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-[var(--sl-muted)] absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    id="auth-email"
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@example.com"
                    className="w-full rounded-[12px] border-[1.25px] border-[var(--sl-border)] bg-[var(--sl-sheet)] pl-10 pr-3.5 py-2.5 text-[14px] text-[var(--sl-ink)] placeholder:text-[var(--sl-muted)] focus:outline-none"
                  />
                </div>
              </div>

              <div className="flex flex-col gap-1">
                <label
                  htmlFor="auth-password"
                  className="text-[12px] font-medium text-[var(--sl-muted)]"
                >
                  Password
                </label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-[var(--sl-muted)] absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    id="auth-password"
                    type="password"
                    required
                    minLength={8}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="At least 8 characters"
                    className="w-full rounded-[12px] border-[1.25px] border-[var(--sl-border)] bg-[var(--sl-sheet)] pl-10 pr-3.5 py-2.5 text-[14px] text-[var(--sl-ink)] placeholder:text-[var(--sl-muted)] focus:outline-none"
                  />
                </div>
              </div>

              {error && (
                <p className="rounded-[12px] border-[1.25px] border-[#E88D67] bg-[#F5C6C2]/30 px-3.5 py-2 text-[13px] text-[var(--sl-ink)]">
                  {error}
                </p>
              )}

              <button
                type="submit"
                disabled={isLoading}
                className="mt-1 w-full rounded-full border-[1.25px] border-[var(--sl-border)] bg-[var(--sl-cta)] text-[var(--sl-cta-text)] px-5 py-3 text-[13px] font-semibold flex items-center justify-center gap-2 hover:opacity-90 transition-opacity disabled:opacity-60"
              >
                <span>
                  {isLoading
                    ? "Opening your book..."
                    : mode === "signin"
                    ? "Sign In"
                    : "Create Private Book"}
                </span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </form>

            <div className="mt-4 text-center">
              <button
                type="button"
                onClick={() => {
                  setMode(mode === "signin" ? "signup" : "signin");
                  setError(null);
                }}
                className="text-[13px] text-[var(--sl-muted)] hover:text-[var(--sl-ink)] underline underline-offset-4"
              >
                {mode === "signin"
                  ? "New to Selflog? Create a private account"
                  : "Already have a Selflog? Sign in"}
              </button>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
