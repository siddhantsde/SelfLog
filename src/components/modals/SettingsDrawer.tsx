"use client";

import React, { useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { useRouter } from "next/navigation";
import {
  X,
  Sun,
  Moon,
  Sparkles,
  Lock,
  EyeOff,
  Download,
  FileText,
  Printer,
  LogOut,
  LogIn,
  Smartphone,
  Share,
} from "lucide-react";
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
    toggleBlur,
    openAuthModal,
    canInstallPwa,
    promptInstallPwa,
  } = useAppContext();
  const { data: session } = useSession();

  // PIN UI state
  const [pinMode, setPinMode] = useState<"idle" | "set" | "change" | "remove">(
    "idle"
  );
  const [currentPin, setCurrentPin] = useState("");
  const [newPin, setNewPin] = useState("");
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

  const handlePinSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (pinBusy) return;
    setPinBusy(true);
    setPinStatus(null);
    try {
      const action = pinMode === "idle" ? "set" : pinMode;
      const res = await fetch("/api/settings/pin", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action,
          pin: newPin,
          currentPin,
        }),
      });
      const data = (await res.json()) as { ok?: boolean; error?: string };
      if (!res.ok) {
        setPinStatus(data.error || "Could not update PIN.");
        return;
      }
      await refreshCloudSettings();
      setPinMode("idle");
      setCurrentPin("");
      setNewPin("");
      setPinStatus(
        action === "remove" ? "PIN lock removed." : "4-digit PIN saved."
      );
      window.sessionStorage.setItem("selflog_pin_unlocked", "1");
    } catch {
      setPinStatus("Could not update PIN.");
    } finally {
      setPinBusy(false);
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
    { value: "auto", label: "Auto", icon: <Sparkles className="w-3.5 h-3.5" /> },
    { value: "day", label: "Day", icon: <Sun className="w-3.5 h-3.5" /> },
    { value: "night", label: "Night", icon: <Moon className="w-3.5 h-3.5" /> },
  ];

  return (
    <AnimatePresence>
      {isOpen && (
        <div
          className="fixed inset-0 z-50 flex justify-end bg-black/35 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-labelledby="settings-drawer-title"
        >
          <div className="flex-1" onClick={onClose} />
          <motion.aside
            initial={{ x: "100%" }}
            animate={{ x: 0 }}
            exit={{ x: "100%" }}
            transition={{ duration: 0.24, ease: [0.2, 0, 0, 1] }}
            className="w-full max-w-sm h-full bg-[var(--sl-sheet)] border-l-[1.25px] border-[var(--sl-border)] p-6 flex flex-col justify-between overflow-y-auto text-[var(--sl-ink)]"
          >
            <div className="flex flex-col gap-5">
              <div className="flex items-center justify-between">
                <div>
                  <span className="text-[11px] font-semibold uppercase tracking-wider text-[var(--sl-muted)]">
                    Preferences
                  </span>
                  <h2
                    id="settings-drawer-title"
                    className="font-display text-[28px] leading-[34px]"
                  >
                    Settings &amp; Privacy
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={onClose}
                  aria-label="Close settings"
                  className="w-9 h-9 rounded-full border-[1.25px] border-[var(--sl-border)] bg-[var(--sl-card)] flex items-center justify-center hover:opacity-80 transition-opacity"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {/* Appearance */}
              <section className="rounded-[20px] border-[1.25px] border-[var(--sl-border)] bg-[var(--sl-card)] p-4 flex flex-col gap-3">
                <span className="text-[14px] font-semibold">Appearance</span>
                <div className="grid grid-cols-3 gap-1.5 rounded-full border-[1.25px] border-[var(--sl-border)] bg-[var(--sl-sheet)] p-1">
                  {themeOptions.map((opt) => {
                    const active = themeMode === opt.value;
                    return (
                      <button
                        key={opt.value}
                        type="button"
                        onClick={() => setThemeMode(opt.value)}
                        className={`rounded-full py-1.5 px-2 text-[12px] font-semibold flex items-center justify-center gap-1.5 transition-colors ${
                          active
                            ? "bg-[var(--sl-cta)] text-[var(--sl-cta-text)] border-[1.25px] border-[var(--sl-border)]"
                            : "text-[var(--sl-muted)] hover:text-[var(--sl-ink)]"
                        }`}
                      >
                        {opt.icon}
                        <span>{opt.label}</span>
                      </button>
                    );
                  })}
                </div>

                {session?.user && (
                  <div className="flex items-center justify-between pt-1">
                    <label
                      htmlFor="night-start-hour"
                      className="text-[12px] text-[var(--sl-muted)]"
                    >
                      Night starts at
                    </label>
                    <select
                      id="night-start-hour"
                      value={cloudSettings.night_start_hour}
                      onChange={(e) =>
                        updateCloudSettings({
                          night_start_hour: Number(e.target.value),
                        })
                      }
                      className="rounded-full border-[1.25px] border-[var(--sl-border)] bg-[var(--sl-sheet)] px-3 py-1 text-[12px] font-semibold focus:outline-none"
                    >
                      {[17, 18, 19, 20, 21, 22, 23].map((h) => (
                        <option key={h} value={h}>
                          {h - 12}:00 PM
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                {session?.user && (
                  <button
                    type="button"
                    onClick={async () => {
                      await updateCloudSettings({ journal_setup_done: 0 });
                      onClose();
                      router.push("/journal");
                    }}
                    className="w-full rounded-full border-[1.25px] border-[var(--sl-border)] bg-[var(--sl-sheet)] px-3.5 py-2 text-[12px] font-semibold flex items-center justify-between hover:opacity-85"
                  >
                    <span>Customize Journal Modules</span>
                    <span className="text-[11px] text-[var(--sl-muted)]">Edit</span>
                  </button>
                )}
              </section>

              {/* Privacy & PIN Shield */}
              <section className="rounded-[20px] border-[1.25px] border-[var(--sl-border)] bg-[var(--sl-card)] p-4 flex flex-col gap-3">
                <span className="text-[14px] font-semibold">Privacy</span>

                {session?.user && (
                  <button
                    type="button"
                    onClick={() =>
                      updateCloudSettings({
                        global_silent_paper:
                          cloudSettings.global_silent_paper === 1 ? 0 : 1,
                      })
                    }
                    aria-pressed={cloudSettings.global_silent_paper === 1}
                    className="w-full rounded-[14px] border-[1.25px] border-[var(--sl-border)] bg-[var(--sl-sheet)] px-3.5 py-2.5 flex items-center justify-between text-left"
                  >
                    <div className="flex flex-col pr-2">
                      <span className="text-[13px] font-semibold">
                        Global Silent Paper
                      </span>
                      <span className="text-[11px] text-[var(--sl-muted)]">
                        100% private paper mode — zero AI processing
                      </span>
                    </div>
                    <span
                      className={`w-10 h-6 rounded-full border-[1.25px] border-[var(--sl-border)] p-0.5 flex items-center transition-colors shrink-0 ${
                        cloudSettings.global_silent_paper === 1
                          ? "bg-[#C5E3D3] justify-end"
                          : "bg-[var(--sl-card)] justify-start"
                      }`}
                    >
                      <span className="w-4 h-4 rounded-full bg-[#1F1D1B]" />
                    </span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    toggleBlur();
                  }}
                  className="w-full rounded-[14px] border-[1.25px] border-[var(--sl-border)] bg-[var(--sl-sheet)] px-3.5 py-2.5 flex items-center justify-between text-left hover:opacity-85 transition-opacity"
                >
                  <span className="flex items-center gap-2.5 text-[13px] font-medium">
                    <EyeOff className="w-4 h-4 text-[var(--sl-muted)]" />
                    Instant Blur Screen
                  </span>
                  <span className="text-[11px] font-semibold uppercase tracking-wider text-[var(--sl-muted)]">
                    Shift + L
                  </span>
                </button>

                {session?.user && (
                  <div className="rounded-[14px] border-[1.25px] border-[var(--sl-border)] bg-[var(--sl-sheet)] p-3 flex flex-col gap-2.5">
                    <div className="flex items-center justify-between">
                      <span className="flex items-center gap-2 text-[13px] font-medium">
                        <Lock className="w-4 h-4 text-[var(--sl-muted)]" />
                        4-Digit PIN Lock
                      </span>
                      {pinMode === "idle" && (
                        <div className="flex items-center gap-2">
                          {cloudSettings.has_pin ? (
                            <>
                              <button
                                type="button"
                                onClick={() => {
                                  setPinMode("change");
                                  setPinStatus(null);
                                }}
                                className="text-[11px] font-semibold underline"
                              >
                                Change
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setPinMode("remove");
                                  setPinStatus(null);
                                }}
                                className="text-[11px] font-semibold text-[#E88D67] underline"
                              >
                                Remove
                              </button>
                            </>
                          ) : (
                            <button
                              type="button"
                              onClick={() => {
                                setPinMode("set");
                                setPinStatus(null);
                              }}
                              className="rounded-full border border-[var(--sl-border)] bg-[var(--sl-card)] px-2.5 py-0.5 text-[11px] font-semibold"
                            >
                              Set PIN
                            </button>
                          )}
                        </div>
                      )}
                    </div>

                    {pinMode !== "idle" && (
                      <form
                        onSubmit={handlePinSubmit}
                        className="flex flex-col gap-2 pt-1"
                      >
                        {cloudSettings.has_pin && (
                          <input
                            type="password"
                            inputMode="numeric"
                            maxLength={4}
                            value={currentPin}
                            onChange={(e) =>
                              setCurrentPin(e.target.value.replace(/\D/g, ""))
                            }
                            placeholder="Current 4-digit PIN"
                            className="w-full rounded-[10px] border border-[var(--sl-border)] bg-[var(--sl-card)] px-3 py-1.5 text-[12px] tabular-nums focus:outline-none"
                          />
                        )}
                        {pinMode !== "remove" && (
                          <input
                            type="password"
                            inputMode="numeric"
                            maxLength={4}
                            value={newPin}
                            onChange={(e) =>
                              setNewPin(e.target.value.replace(/\D/g, ""))
                            }
                            placeholder="New 4-digit PIN"
                            className="w-full rounded-[10px] border border-[var(--sl-border)] bg-[var(--sl-card)] px-3 py-1.5 text-[12px] tabular-nums focus:outline-none"
                          />
                        )}
                        <div className="flex items-center justify-end gap-2">
                          <button
                            type="button"
                            onClick={() => {
                              setPinMode("idle");
                              setCurrentPin("");
                              setNewPin("");
                            }}
                            className="text-[11px] font-semibold text-[var(--sl-muted)]"
                          >
                            Cancel
                          </button>
                          <button
                            type="submit"
                            disabled={pinBusy}
                            className="rounded-full border border-[var(--sl-border)] bg-[var(--sl-cta)] text-[var(--sl-cta-text)] px-3 py-1 text-[11px] font-semibold"
                          >
                            {pinBusy
                              ? "Saving..."
                              : pinMode === "remove"
                              ? "Confirm Remove"
                              : "Save PIN"}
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
                <section className="rounded-[20px] border-[1.25px] border-[var(--sl-border)] bg-[var(--sl-card)] p-4 flex flex-col gap-2.5">
                  <span className="text-[14px] font-semibold">
                    Your Data &amp; Ownership
                  </span>

                  <button
                    type="button"
                    disabled={exportingType !== null}
                    onClick={() => handleDownloadExport("md")}
                    className="w-full rounded-full border-[1.25px] border-[var(--sl-border)] bg-[var(--sl-sheet)] px-3.5 py-2 flex items-center justify-between text-[12px] font-semibold hover:opacity-85 disabled:opacity-50"
                  >
                    <span className="flex items-center gap-2">
                      <FileText className="w-3.5 h-3.5" />
                      Download Markdown (.md)
                    </span>
                    <span className="text-[11px] text-[var(--sl-muted)]">
                      {exportingType === "md" ? "..." : "Book"}
                    </span>
                  </button>

                  <button
                    type="button"
                    disabled={exportingType !== null}
                    onClick={() => handleDownloadExport("json")}
                    className="w-full rounded-full border-[1.25px] border-[var(--sl-border)] bg-[var(--sl-sheet)] px-3.5 py-2 flex items-center justify-between text-[12px] font-semibold hover:opacity-85 disabled:opacity-50"
                  >
                    <span className="flex items-center gap-2">
                      <Download className="w-3.5 h-3.5" />
                      Download Backup (.json)
                    </span>
                    <span className="text-[11px] text-[var(--sl-muted)]">
                      {exportingType === "json" ? "..." : "Archive"}
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      router.push("/export/print");
                    }}
                    className="w-full rounded-full border-[1.25px] border-[var(--sl-border)] bg-[#FBE29D] text-[#1F1D1B] px-3.5 py-2 flex items-center justify-between text-[12px] font-semibold hover:opacity-90"
                  >
                    <span className="flex items-center gap-2">
                      <Printer className="w-3.5 h-3.5" />
                      Save Printable Book (PDF)
                    </span>
                    <span className="text-[11px]">Print</span>
                  </button>
                </section>
              )}

              {/* Add Selflog to Home Screen (PWA) */}
              {!pwaDismissed && (
                <section className="rounded-[20px] border-[1.25px] border-[var(--sl-border)] bg-[var(--sl-card)] p-4 flex flex-col gap-2">
                  <div className="flex items-center justify-between">
                    <span className="flex items-center gap-1.5 text-[13px] font-semibold">
                      <Smartphone className="w-4 h-4" />
                      Add Selflog to Home Screen
                    </span>
                    <button
                      type="button"
                      onClick={() => setPwaDismissed(true)}
                      aria-label="Dismiss install tip"
                      className="text-[11px] text-[var(--sl-muted)] hover:text-[var(--sl-ink)]"
                    >
                      Hide
                    </button>
                  </div>

                  {canInstallPwa ? (
                    <button
                      type="button"
                      onClick={promptInstallPwa}
                      className="w-full rounded-full border-[1.25px] border-[var(--sl-border)] bg-[#C5E3D3] text-[#1F1D1B] px-3.5 py-2 text-[12px] font-semibold hover:opacity-90"
                    >
                      Install App on Device
                    </button>
                  ) : (
                    <p className="text-[11px] leading-[17px] text-[var(--sl-muted)]">
                      On iPhone Safari: tap{" "}
                      <span className="inline-flex items-center gap-0.5 font-semibold text-[var(--sl-ink)]">
                        Share <Share className="w-3 h-3" />
                      </span>{" "}
                      → tap <strong>&ldquo;Add to Home Screen&rdquo;</strong>{" "}
                      for a full-screen private app.
                    </p>
                  )}
                </section>
              )}
            </div>

            {/* Account Footer */}
            <div className="pt-5 mt-5 border-t border-[var(--sl-border-subtle)]">
              {session?.user ? (
                <div className="flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <p className="text-[13px] font-semibold truncate">
                        {session.user.name || "Selflog Writer"}
                      </p>
                      <span className="rounded-full border border-[var(--sl-border)] bg-[#C5E3D3] text-[#1F1D1B] px-2 py-0.2 text-[10px] font-bold uppercase">
                        {cloudSettings.plan_tier}
                      </span>
                    </div>
                    <p className="text-[12px] text-[var(--sl-muted)] truncate">
                      {session.user.email}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={handleSignOut}
                    className="rounded-full border-[1.25px] border-[var(--sl-border)] bg-[var(--sl-card)] px-3.5 py-2 text-[12px] font-semibold flex items-center gap-1.5 hover:opacity-80 transition-opacity shrink-0"
                  >
                    <LogOut className="w-3.5 h-3.5" />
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
                  className="w-full rounded-full border-[1.25px] border-[var(--sl-border)] bg-[var(--sl-cta)] text-[var(--sl-cta-text)] px-4 py-2.5 text-[13px] font-semibold flex items-center justify-center gap-2 hover:opacity-90 transition-opacity"
                >
                  <LogIn className="w-4 h-4" />
                  Sign In to Save to Cloud
                </button>
              )}
            </div>
          </motion.aside>
        </div>
      )}
    </AnimatePresence>
  );
}
