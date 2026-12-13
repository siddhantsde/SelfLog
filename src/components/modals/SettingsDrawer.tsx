"use client";

import React, { useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { useRouter } from "next/navigation";
import { SolarLinear } from "@/components/icons/SolarIcons";
import { useAppContext, ThemeMode } from "@/components/providers/AppProviders";
import { authClient, useSession } from "@/lib/auth-client";

interface SettingsDrawerProps {
  isOpen: boolean;
  onClose: () => void;
}

interface ExportPayload {
  exported_at: string;
  user: { name?: string | null; email?: string | null };
  journal_entries: Array<{
    entryDate: string;
    chapterTitle: string | null;
    rawContent: string | null;
    cleanedContent: string | null;
    highlightLine: string | null;
    mood: string | null;
    activityTagsJson: string | null;
    isClosed: number;
  }>;
  weekly_letters: Array<{
    weekStartDate: string;
    headline: string;
    narrativeBody: string;
    energyPattern: string | null;
  }>;
}

function triggerDownload(filename: string, content: string, mimeType: string) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

function buildMarkdownBook(data: ExportPayload): string {
  const lines: string[] = [
    `# Selflog — Private Life Book`,
    `Exported: ${data.exported_at.slice(0, 10)}`,
    ``,
    `---`,
    ``,
  ];

  for (const e of data.journal_entries) {
    let tags: string[] = [];
    try {
      tags = e.activityTagsJson ? JSON.parse(e.activityTagsJson) : [];
    } catch {
      tags = [];
    }
    lines.push(`## ${e.entryDate}${e.chapterTitle ? ` — ${e.chapterTitle}` : ""}`);
    const meta: string[] = [];
    if (e.mood) meta.push(`Mood: ${e.mood}`);
    if (tags.length > 0) meta.push(`Tags: ${tags.join(", ")}`);
    if (e.isClosed === 1) meta.push("Closed");
    if (meta.length > 0) lines.push(`*${meta.join(" • ")}*`);
    lines.push(``);
    const body = (e.cleanedContent || e.rawContent || "").trim();
    if (body) lines.push(body, ``);
    if (e.highlightLine) {
      lines.push(`> One good moment: ${e.highlightLine}`, ``);
    }
    lines.push(`---`, ``);
  }

  if (data.weekly_letters.length > 0) {
    lines.push(`# Sunday Life Letters`, ``);
    for (const l of data.weekly_letters) {
      lines.push(`## Week of ${l.weekStartDate} — ${l.headline}`, ``);
      lines.push(l.narrativeBody, ``);
      if (l.energyPattern) lines.push(`*Energy Pattern: ${l.energyPattern}*`, ``);
      lines.push(`---`, ``);
    }
  }

  return lines.join("\n");
}

export function SettingsDrawer({ isOpen, onClose }: SettingsDrawerProps) {
  const router = useRouter();
  const {
    themeMode,
    setThemeMode,
    cloudSettings,
    updateCloudSettings,
    refreshCloudSettings,
    openAuthModal,
    lockWithPin,
    canInstallPwa,
    promptInstallPwa,
  } = useAppContext();
  const { data: session } = useSession();

  // App Lock UI state
  const [pinMode, setPinMode] = useState<
    "idle" | "set" | "change" | "recovery" | "forgot" | "remove"
  >("idle");
  const [currentPin, setCurrentPin] = useState("");
  const [newPin, setNewPin] = useState("");
  const [confirmPin, setConfirmPin] = useState("");
  const [recoveryWord, setRecoveryWord] = useState("");
  const [setupAutoMinutes, setSetupAutoMinutes] = useState<number>(0);
  const [pinStatus, setPinStatus] = useState<string | null>(null);
  const [pinBusy, setPinBusy] = useState(false);

  // Export & PWA state
  const [exportingType, setExportingType] = useState<string | null>(null);
  const [pwaDismissed, setPwaDismissed] = useState(false);

  const handleSignOut = async () => {
    window.sessionStorage.removeItem("selflog_pin_unlocked");
    await authClient.signOut();
    onClose();
    router.push("/");
    router.refresh();
  };

  const resetPinForm = () => {
    setPinMode("idle");
    setCurrentPin("");
    setNewPin("");
    setConfirmPin("");
    setRecoveryWord("");
  };

  const handlePinSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (pinBusy) return;
    setPinBusy(true);
    setPinStatus(null);
    try {
      let res: Response;
      if (pinMode === "set") {
        if (newPin.length !== 4 || newPin !== confirmPin) {
          setPinStatus("Both 4-digit PINs must match.");
          setPinBusy(false);
          return;
        }
        res = await fetch("/api/lock/setup", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            pin: newPin,
            recovery_phrase: recoveryWord.trim() || undefined,
            auto_minutes: setupAutoMinutes,
          }),
        });
      } else if (pinMode === "change") {
        if (newPin.length !== 4 || newPin !== confirmPin) {
          setPinStatus("Both new 4-digit PINs must match.");
          setPinBusy(false);
          return;
        }
        res = await fetch("/api/lock/change", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            current_pin: currentPin,
            new_pin: newPin,
          }),
        });
      } else if (pinMode === "recovery") {
        res = await fetch("/api/lock/preferences", {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            recovery_phrase: recoveryWord.trim() || null,
          }),
        });
      } else if (pinMode === "forgot") {
        res = await fetch("/api/lock/recover", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ recovery_phrase: recoveryWord }),
        });
      } else {
        res = await fetch("/api/lock/disable", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ current_pin: currentPin }),
        });
      }

      const data = (await res.json()) as { ok?: boolean; error?: string };
      if (!res.ok) {
        setPinStatus(data.error || "Could not update App Lock.");
        return;
      }
      await refreshCloudSettings();
      const completedMode = pinMode;
      resetPinForm();
      setPinStatus(
        completedMode === "remove" || completedMode === "forgot"
          ? "App Lock turned off."
          : completedMode === "recovery"
          ? "Recovery word updated."
          : "App Lock saved."
      );
      window.sessionStorage.setItem("selflog_pin_unlocked", "1");
      window.sessionStorage.setItem(
        "selflog_pin_unlock_ts",
        String(Date.now())
      );
    } catch {
      setPinStatus("Could not update App Lock.");
    } finally {
      setPinBusy(false);
    }
  };

  const handleAutoMinutesChange = async (minutes: number) => {
    setPinStatus(null);
    const res = await fetch("/api/lock/preferences", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ auto_minutes: minutes }),
    });
    if (res.ok) {
      await refreshCloudSettings();
    }
  };

  const handleDownloadExport = async (format: "md" | "json") => {
    if (exportingType) return;
    setExportingType(format);
    try {
      const res = await fetch("/api/export");
      if (!res.ok) return;
      const data = (await res.json()) as ExportPayload;
      const today = new Date().toISOString().slice(0, 10);

      if (format === "json") {
        triggerDownload(
          `selflog-backup-${today}.json`,
          JSON.stringify(data, null, 2),
          "application/json"
        );
      } else {
        triggerDownload(
          `selflog-lifebook-${today}.md`,
          buildMarkdownBook(data),
          "text/markdown;charset=utf-8"
        );
      }
    } finally {
      setExportingType(null);
    }
  };

  const themeOptions: { value: ThemeMode; label: string; icon: React.ReactNode }[] = [
    { value: "day", label: "Light", icon: <SolarLinear.Sun className="w-3.5 h-3.5" /> },
    { value: "night", label: "Dark", icon: <SolarLinear.Moon className="w-3.5 h-3.5" /> },
  ];

  return (
    <AnimatePresence>
      {isOpen && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-stretch justify-end bg-black/35 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-labelledby="settings-drawer-title"
        >
          <div className="hidden sm:block flex-1" onClick={onClose} />
          <div className="sm:hidden fixed inset-0" onClick={onClose} />
          <motion.aside
            initial={{ opacity: 0.9, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 20 }}
            transition={{ duration: 0.2, ease: [0.2, 0, 0, 1] }}
            className="relative z-10 w-full max-h-[88vh] sm:max-h-full sm:max-w-sm sm:h-full graph-paper-bg rounded-t-[24px] rounded-b-none sm:rounded-none border-t-[1.5px] sm:border-t-0 sm:border-l-[1.5px] border-outline p-5 sm:p-6 pb-[max(1.25rem,env(safe-area-inset-bottom))] sm:pb-6 flex flex-col justify-between overflow-y-auto text-ink"
          >
            <div className="w-10 h-1 rounded-full bg-current opacity-20 mx-auto mb-3 sm:hidden shrink-0" />
            <div className="flex flex-col gap-5">
              <div className="flex items-center justify-between">
                <div>
                  <span className="text-[11px] font-bold uppercase tracking-wider text-muted-ink">
                    Preferences
                  </span>
                  <h2
                    id="settings-drawer-title"
                    className="font-headline text-[24px] leading-[30px] font-bold"
                  >
                    Settings &amp; Privacy
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={onClose}
                  aria-label="Close settings"
                  className="w-9 h-9 rounded-full zine-border zine-shadow-sm bg-card-surface flex items-center justify-center hover:opacity-85 transition-opacity"
                >
                  <SolarLinear.Close className="w-4 h-4" />
                </button>
              </div>

              {/* Appearance */}
              <section className="rounded-[14px] zine-border zine-shadow bg-card-surface p-4 flex flex-col gap-3">
                <span className="text-[14px] font-bold">Appearance</span>
                <div className="grid grid-cols-2 gap-1.5 rounded-full zine-border bg-paper-bg p-1">
                  {themeOptions.map((opt) => {
                    const active = themeMode === opt.value;
                    return (
                      <button
                        key={opt.value}
                        type="button"
                        onClick={() => setThemeMode(opt.value)}
                        className={`rounded-full py-1.5 px-2 text-[12px] font-bold flex items-center justify-center gap-1.5 transition-colors ${
                          active
                            ? "bg-marigold text-on-marigold zine-border zine-shadow-sm"
                            : "text-muted-ink hover:text-ink"
                        }`}
                      >
                        {opt.icon}
                        <span>{opt.label}</span>
                      </button>
                    );
                  })}
                </div>

                {session?.user && (
                  <button
                    type="button"
                    onClick={async () => {
                      await updateCloudSettings({ journal_setup_done: 0 });
                      onClose();
                      router.push("/journal");
                    }}
                    className="w-full rounded-full zine-border zine-shadow-sm bg-paper-bg px-3.5 py-2 text-[12px] font-bold flex items-center justify-between hover:opacity-85"
                  >
                    <span>Customize Journal Modules</span>
                    <span className="text-[11px] text-handwritten-ink">Edit</span>
                  </button>
                )}
              </section>

              {/* App Lock */}
              <section className="rounded-[14px] zine-border zine-shadow bg-card-surface p-4 flex flex-col gap-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[14px] font-bold">App Lock</span>
                  {cloudSettings.has_pin && (
                    <span className="rounded-full bg-[#E2F5EE] dark:bg-[#1E3B2B] text-[#2D533E] dark:text-[#6EE7B7] px-2.5 py-0.5 text-[11px] font-bold">
                      Locked with 4-digit PIN
                    </span>
                  )}
                </div>

                {session?.user && (
                  <div className="rounded-[10px] zine-border bg-paper-bg p-3 flex flex-col gap-3">
                    {!cloudSettings.has_pin && pinMode === "idle" && (
                      <div className="flex items-center justify-between gap-2">
                        <span className="flex items-center gap-2 text-[12.5px] text-muted-ink">
                          <SolarLinear.Lock className="w-4 h-4 shrink-0" />
                          Protect your journal with a 4-digit PIN
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            setPinMode("set");
                            setPinStatus(null);
                          }}
                          className="rounded-full zine-border bg-marigold text-on-marigold px-3 py-1 text-[11px] font-bold shrink-0"
                        >
                          Turn On App Lock
                        </button>
                      </div>
                    )}

                    {cloudSettings.has_pin && pinMode === "idle" && (
                      <div className="flex flex-col gap-2.5">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[12px] font-semibold text-muted-ink">
                            Auto-lock timer
                          </span>
                          <select
                            value={cloudSettings.lock_auto_minutes ?? 0}
                            onChange={(e) =>
                              handleAutoMinutesChange(Number(e.target.value))
                            }
                            aria-label="Auto-lock timer"
                            className="rounded-lg zine-border bg-card-surface px-2.5 py-1 text-[11.5px] font-semibold text-ink focus:outline-none"
                          >
                            <option value={0}>Every visit</option>
                            <option value={5}>After 5 min</option>
                            <option value={15}>After 15 min</option>
                            <option value={-1}>Manual only</option>
                          </select>
                        </div>

                        <div className="flex flex-wrap items-center gap-1.5 pt-1">
                          <button
                            type="button"
                            onClick={() => {
                              lockWithPin();
                              onClose();
                            }}
                            className="rounded-full zine-border bg-marigold text-on-marigold px-3 py-1 text-[11px] font-bold"
                          >
                            Lock Now
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setPinMode("change");
                              setPinStatus(null);
                            }}
                            className="rounded-full zine-border bg-card-surface px-2.5 py-1 text-[11px] font-bold"
                          >
                            Change PIN
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setPinMode("recovery");
                              setPinStatus(null);
                            }}
                            className="rounded-full zine-border bg-card-surface px-2.5 py-1 text-[11px] font-bold"
                          >
                            {cloudSettings.has_recovery
                              ? "Update Recovery Word"
                              : "Add Recovery Word"}
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setPinMode("forgot");
                              setPinStatus(null);
                            }}
                            className="text-[11px] font-bold text-[var(--accent)] underline px-1"
                          >
                            Forgot PIN?
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setPinMode("remove");
                              setPinStatus(null);
                            }}
                            className="text-[11px] font-bold text-[#B85038] underline px-1"
                          >
                            Turn Off Lock
                          </button>
                        </div>
                      </div>
                    )}

                    {pinMode !== "idle" && (
                      <form
                        onSubmit={handlePinSubmit}
                        className="flex flex-col gap-2"
                      >
                        {(pinMode === "change" || pinMode === "remove") && (
                          <input
                            type="password"
                            inputMode="numeric"
                            maxLength={4}
                            value={currentPin}
                            onChange={(e) =>
                              setCurrentPin(e.target.value.replace(/\D/g, ""))
                            }
                            placeholder="Current 4-digit PIN"
                            className="w-full rounded-[8px] zine-border bg-card-surface px-3 py-1.5 text-[12px] tabular-nums focus:outline-none"
                          />
                        )}

                        {(pinMode === "set" || pinMode === "change") && (
                          <>
                            <input
                              type="password"
                              inputMode="numeric"
                              maxLength={4}
                              value={newPin}
                              onChange={(e) =>
                                setNewPin(e.target.value.replace(/\D/g, ""))
                              }
                              placeholder={
                                pinMode === "set"
                                  ? "Enter 4-digit PIN"
                                  : "New 4-digit PIN"
                              }
                              className="w-full rounded-[8px] zine-border bg-card-surface px-3 py-1.5 text-[12px] tabular-nums focus:outline-none"
                            />
                            <input
                              type="password"
                              inputMode="numeric"
                              maxLength={4}
                              value={confirmPin}
                              onChange={(e) =>
                                setConfirmPin(e.target.value.replace(/\D/g, ""))
                              }
                              placeholder="Confirm 4-digit PIN"
                              className="w-full rounded-[8px] zine-border bg-card-surface px-3 py-1.5 text-[12px] tabular-nums focus:outline-none"
                            />
                          </>
                        )}

                        {(pinMode === "set" ||
                          pinMode === "recovery" ||
                          pinMode === "forgot") && (
                          <input
                            type="text"
                            value={recoveryWord}
                            onChange={(e) => setRecoveryWord(e.target.value)}
                            placeholder={
                              pinMode === "forgot"
                                ? "Enter your recovery word"
                                : "Optional recovery word (in case you forget)"
                            }
                            className="w-full rounded-[8px] zine-border bg-card-surface px-3 py-1.5 text-[12px] focus:outline-none"
                          />
                        )}

                        {pinMode === "set" && (
                          <div className="flex items-center justify-between gap-2 pt-0.5">
                            <span className="text-[11.5px] text-muted-ink">
                              Auto-lock timing
                            </span>
                            <select
                              value={setupAutoMinutes}
                              onChange={(e) =>
                                setSetupAutoMinutes(Number(e.target.value))
                              }
                              className="rounded-lg zine-border bg-card-surface px-2.5 py-1 text-[11.5px] font-semibold text-ink focus:outline-none"
                            >
                              <option value={0}>Every visit</option>
                              <option value={5}>After 5 min</option>
                              <option value={15}>After 15 min</option>
                              <option value={-1}>Manual only</option>
                            </select>
                          </div>
                        )}

                        {pinMode === "forgot" && !cloudSettings.has_recovery && (
                          <button
                            type="button"
                            onClick={async () => {
                              window.sessionStorage.removeItem(
                                "selflog_pin_unlocked"
                              );
                              await authClient.signOut();
                              window.location.href = "/?resetLock=1";
                            }}
                            className="w-full rounded-lg zine-border bg-card-surface py-1.5 text-[11.5px] font-bold text-ink hover:bg-marigold/20"
                          >
                            Sign Out &amp; Verify Account to Reset PIN
                          </button>
                        )}

                        <div className="flex items-center justify-end gap-2 pt-1">
                          <button
                            type="button"
                            onClick={resetPinForm}
                            className="text-[11px] font-bold text-muted-ink"
                          >
                            Cancel
                          </button>
                          <button
                            type="submit"
                            disabled={pinBusy}
                            className="rounded-full zine-border bg-forest text-on-forest px-3 py-1 text-[11px] font-bold"
                          >
                            {pinBusy
                              ? "Saving..."
                              : pinMode === "remove"
                              ? "Turn Off Lock"
                              : pinMode === "forgot"
                              ? "Reset PIN"
                              : "Save"}
                          </button>
                        </div>
                      </form>
                    )}

                    {pinStatus && (
                      <p className="text-[11px] font-medium text-[var(--sl-muted)]">
                        {pinStatus}
                      </p>
                    )}
                  </div>
                )}
              </section>

              {/* 1-Click Full Data Export */}
              {session?.user && (
                <section className="rounded-[14px] zine-border zine-shadow bg-card-surface p-4 flex flex-col gap-2.5">
                  <span className="text-[14px] font-bold">
                    Your Data &amp; Ownership
                  </span>

                  <button
                    type="button"
                    disabled={exportingType !== null}
                    onClick={() => handleDownloadExport("md")}
                    className="w-full rounded-full zine-border bg-paper-bg px-3.5 py-2 flex items-center justify-between text-[12px] font-bold hover:opacity-85 disabled:opacity-50"
                  >
                    <span className="flex items-center gap-2">
                      <SolarLinear.Document className="w-3.5 h-3.5" />
                      Download Markdown (.md)
                    </span>
                    <span className="text-[11px] text-muted-ink">
                      {exportingType === "md" ? "..." : "Book"}
                    </span>
                  </button>

                  <button
                    type="button"
                    disabled={exportingType !== null}
                    onClick={() => handleDownloadExport("json")}
                    className="w-full rounded-full zine-border bg-paper-bg px-3.5 py-2 flex items-center justify-between text-[12px] font-bold hover:opacity-85 disabled:opacity-50"
                  >
                    <span className="flex items-center gap-2">
                      <SolarLinear.Download className="w-3.5 h-3.5" />
                      Download Backup (.json)
                    </span>
                    <span className="text-[11px] text-muted-ink">
                      {exportingType === "json" ? "..." : "Archive"}
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      router.push("/export/print");
                    }}
                    className="w-full rounded-full zine-border zine-shadow-sm bg-marigold text-on-marigold px-3.5 py-2 flex items-center justify-between text-[12px] font-bold hover:opacity-90"
                  >
                    <span className="flex items-center gap-2">
                      <SolarLinear.Printer className="w-3.5 h-3.5" />
                      Save Printable Book (PDF)
                    </span>
                    <span className="text-[11px]">Print</span>
                  </button>
                </section>
              )}

              {/* Add Selflog to Home Screen (PWA) */}
              {!pwaDismissed && (
                <section className="rounded-[14px] zine-dashed bg-card-surface p-4 flex flex-col gap-2">
                  <div className="flex items-center justify-between">
                    <span className="flex items-center gap-1.5 text-[13px] font-bold">
                      <SolarLinear.Smartphone className="w-4 h-4" />
                      Add Selflog to Home Screen
                    </span>
                    <button
                      type="button"
                      onClick={() => setPwaDismissed(true)}
                      aria-label="Dismiss install tip"
                      className="text-[11px] text-muted-ink hover:text-ink"
                    >
                      Hide
                    </button>
                  </div>

                  {canInstallPwa ? (
                    <button
                      type="button"
                      onClick={promptInstallPwa}
                      className="w-full rounded-full zine-border zine-shadow-sm bg-sage text-on-sage px-3.5 py-2 text-[12px] font-bold hover:opacity-90"
                    >
                      Install App on Device
                    </button>
                  ) : (
                    <p className="text-[11px] leading-[17px] text-muted-ink">
                      On iPhone Safari: tap{" "}
                      <span className="inline-flex items-center gap-0.5 font-bold text-ink">
                        Share <SolarLinear.Share className="w-3 h-3" />
                      </span>{" "}
                      → tap <strong>&ldquo;Add to Home Screen&rdquo;</strong>{" "}
                      for a full-screen private app.
                    </p>
                  )}
                </section>
              )}
            </div>

            {/* Account Footer */}
            <div className="pt-5 mt-5 border-t border-paper-grid">
              {session?.user ? (
                <div className="flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <p className="text-[13px] font-bold truncate">
                        {session.user.name || "Selflog Writer"}
                      </p>
                      <span className="rounded-full zine-border bg-sage text-on-sage px-2 py-0.2 text-[10px] font-bold uppercase">
                        {cloudSettings.plan_tier}
                      </span>
                    </div>
                    <p className="text-[12px] text-muted-ink truncate">
                      {session.user.email}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={handleSignOut}
                    className="rounded-full zine-border zine-shadow-sm bg-card-surface px-3.5 py-2 text-[12px] font-bold flex items-center gap-1.5 hover:opacity-85 transition-opacity shrink-0"
                  >
                    <SolarLinear.LogOut className="w-3.5 h-3.5" />
                    Sign Out
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    openAuthModal();
                  }}
                  className="w-full rounded-full zine-border zine-shadow-sm bg-forest text-on-forest px-4 py-2.5 text-[13px] font-bold flex items-center justify-center gap-2 hover:opacity-95 transition-opacity"
                >
                  <SolarLinear.LogIn className="w-4 h-4" />
                  Sign In to Save to Cloud
                </button>
              )}

              <p className="text-[11px] text-muted-ink/70 text-center pt-3">
                Icons by Solar (480 Design)
              </p>
            </div>
          </motion.aside>
        </div>
      )}
    </AnimatePresence>
  );
}
