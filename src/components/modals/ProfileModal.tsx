"use client";

import React, { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { useAppContext } from "@/components/providers/AppProviders";
import { signOut, useSession } from "@/lib/auth-client";
import { compressImageToWebp } from "@/lib/image-compress";
import { SolarDuotone, SolarLinear } from "@/components/icons/SolarIcons";
import { SILKY_EASE } from "@/components/shell/PageTransition";
import {
  MASCOT_OPTIONS,
  MascotAvatar,
} from "@/components/profile/MascotAvatars";

interface ProfileData {
  name: string;
  email: string;
  auth_provider: "google" | "email";
  avatar_url: string | null;
  avatar_mascot: string | null;
  avatar_color: string;
  birthday: string | null;
  snapshot: {
    member_since: string;
    total_pages: number;
    total_words: number;
    best_streak: number;
  };
}

const AVATAR_SWATCHES = [
  "#2D533E",
  "#E88D67",
  "#4B6C94",
  "#8C5E8A",
  "#B8822D",
  "#525954",
];

type AvatarTab = "mascots" | "photo" | "color";

export function ProfileModal({
  isOpen,
  onClose,
}: {
  isOpen: boolean;
  onClose: () => void;
}) {
  const { refreshCloudSettings, resolvedTheme } = useAppContext();
  const { data: session, refetch } = useSession();
  const isNight = resolvedTheme === "night";
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [savedToast, setSavedToast] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [authProvider, setAuthProvider] = useState<"google" | "email">("email");
  const [avatarUrl, setAvatarUrl] = useState<string | null>(null);
  const [avatarMascot, setAvatarMascot] = useState<string | null>(null);
  const [avatarColor, setAvatarColor] = useState("#2D533E");
  const [birthday, setBirthday] = useState("");
  const [avatarTab, setAvatarTab] = useState<AvatarTab>("mascots");

  const [snapshot, setSnapshot] = useState({
    member_since: "—",
    total_pages: 0,
    total_words: 0,
    best_streak: 0,
  });

  // Lock background page scroll while modal is open
  useEffect(() => {
    if (!isOpen) return;
    const prevBodyOverflow = document.body.style.overflow;
    const prevHtmlOverflow = document.documentElement.style.overflow;
    document.body.style.overflow = "hidden";
    document.documentElement.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prevBodyOverflow;
      document.documentElement.style.overflow = prevHtmlOverflow;
    };
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    let active = true;
    setLoading(true);
    setErrorMsg(null);
    fetch("/api/profile", { cache: "no-store" })
      .then((res) =>
        res.ok ? (res.json() as Promise<ProfileData>) : Promise.reject()
      )
      .then((data) => {
        if (!active) return;
        setName(data.name || "");
        setEmail(data.email || "");
        setAuthProvider(data.auth_provider || "email");
        setAvatarUrl(data.avatar_url || null);
        setAvatarMascot(data.avatar_mascot || null);
        setAvatarColor(data.avatar_color || "#2D533E");
        setBirthday(data.birthday || "");
        setSnapshot(data.snapshot);
        if (data.avatar_url) {
          setAvatarTab("photo");
        } else if (!data.avatar_mascot && data.avatar_color) {
          setAvatarTab("mascots");
        } else {
          setAvatarTab("mascots");
        }
      })
      .catch(() => {
        if (active) setErrorMsg("Could not load your profile.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [isOpen, onClose]);

  const triggerSavedFeedback = () => {
    setSavedToast(true);
    setTimeout(() => setSavedToast(false), 2000);
  };

  const handleSaveDetails = async () => {
    if (!name.trim()) {
      setErrorMsg("Display name cannot be empty.");
      return;
    }
    setSaving(true);
    setErrorMsg(null);
    try {
      const res = await fetch("/api/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: name.trim(),
          avatar_color: avatarColor,
          birthday: birthday.trim() ? birthday.trim() : null,
        }),
      });
      if (!res.ok) throw new Error("Failed to save");
      await Promise.all([refetch(), refreshCloudSettings()]);
      triggerSavedFeedback();
    } catch {
      setErrorMsg("Could not save changes. Please try again.");
    } finally {
      setSaving(false);
    }
  };

  const handleSelectMascot = async (mascotId: string) => {
    const prevMascot = avatarMascot;
    const prevUrl = avatarUrl;
    setAvatarMascot(mascotId);
    setAvatarUrl(null);
    setErrorMsg(null);
    try {
      const res = await fetch("/api/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ avatar_mascot: mascotId }),
      });
      if (!res.ok) throw new Error("Failed to save mascot");
      await refreshCloudSettings();
      triggerSavedFeedback();
    } catch {
      setAvatarMascot(prevMascot);
      setAvatarUrl(prevUrl);
      setErrorMsg("Could not update mascot.");
    }
  };

  const handleSelectColor = async (color: string) => {
    setAvatarColor(color);
    setAvatarMascot(null);
    setErrorMsg(null);
    try {
      const res = await fetch("/api/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ avatar_color: color, avatar_mascot: null }),
      });
      if (!res.ok) throw new Error("Failed to update color");
      await refreshCloudSettings();
      triggerSavedFeedback();
    } catch {
      setErrorMsg("Could not update avatar color.");
    }
  };

  const handleAvatarUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setUploading(true);
    setErrorMsg(null);
    try {
      const compressed = await compressImageToWebp(file, "avatar");
      const form = new FormData();
      form.append("file", compressed);
      const res = await fetch("/api/profile/avatar", {
        method: "POST",
        body: form,
      });
      const json = (await res.json()) as {
        avatar_url?: string;
        error?: string;
      };
      if (!res.ok || !json.avatar_url) {
        throw new Error(json.error || "Upload failed");
      }
      setAvatarUrl(json.avatar_url);
      setAvatarMascot(null);
      await refreshCloudSettings();
      triggerSavedFeedback();
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : "Could not upload photo."
      );
    } finally {
      setUploading(false);
    }
  };

  const handleRemoveAvatar = async () => {
    setUploading(true);
    setErrorMsg(null);
    try {
      const res = await fetch("/api/profile/avatar", { method: "DELETE" });
      if (!res.ok) throw new Error("Remove failed");
      setAvatarUrl(null);
      await refreshCloudSettings();
    } catch {
      setErrorMsg("Could not remove photo.");
    } finally {
      setUploading(false);
    }
  };

  const handleSignOut = async () => {
    onClose();
    await signOut();
    window.location.href = "/";
  };

  const initial = (name || session?.user?.name || "S").charAt(0).toUpperCase();
  const avatarPreviewKey = avatarUrl
    ? `url:${avatarUrl}`
    : avatarMascot
    ? `mascot:${avatarMascot}`
    : `color:${avatarColor}:${initial}`;

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          key="profile-modal-backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.2, ease: SILKY_EASE }}
          onClick={onClose}
          data-lenis-prevent
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-3 sm:p-4 backdrop-blur-xs overflow-hidden"
        >
          <motion.div
            key="profile-modal-card"
            initial={{ opacity: 0, scale: 0.94, y: 14 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: 10 }}
            transition={{ duration: 0.26, ease: SILKY_EASE }}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-[500px] rounded-[22px] zine-border zine-shadow bg-card-surface text-ink overflow-hidden"
          >
            {/* Header */}
            <div className="flex items-center justify-between px-5 py-3 border-b border-paper-grid bg-paper-bg/65">
              <div className="flex items-center gap-2">
                <SolarDuotone.User className="w-5 h-5 text-forest dark:text-sage" />
                <h2 className="font-headline text-[19px] font-semibold tracking-[-0.02em] text-ink">
                  Your Profile
                </h2>
              </div>

              <div className="flex items-center gap-2">
                <AnimatePresence>
                  {savedToast && (
                    <motion.span
                      initial={{ opacity: 0, x: 6 }}
                      animate={{ opacity: 1, x: 0 }}
                      exit={{ opacity: 0 }}
                      className="rounded-full bg-sage text-on-sage zine-border px-2.5 py-0.5 text-[11px] font-bold"
                    >
                      Saved ✓
                    </motion.span>
                  )}
                </AnimatePresence>
                <motion.button
                  whileTap={{ scale: 0.9 }}
                  type="button"
                  onClick={onClose}
                  aria-label="Close profile"
                  className="w-8 h-8 rounded-full zine-border bg-card-surface text-muted-ink hover:text-ink flex items-center justify-center transition-colors"
                >
                  <SolarLinear.Close className="w-4 h-4" />
                </motion.button>
              </div>
            </div>

            {loading ? (
              <div className="p-5 space-y-3.5">
                <div className="h-20 w-20 mx-auto rounded-full bg-paper-bg animate-pulse" />
                <div className="h-[172px] rounded-[14px] bg-paper-bg animate-pulse" />
                <div className="h-16 rounded-[14px] bg-paper-bg animate-pulse" />
                <div className="h-14 rounded-[14px] bg-paper-bg animate-pulse" />
              </div>
            ) : (
              <div className="p-4 sm:p-5 space-y-3.5">
                {errorMsg && (
                  <div className="rounded-[12px] border border-rose-400/60 bg-rose-50 dark:bg-rose-950/40 px-3 py-2 text-[12px] font-medium text-rose-700 dark:text-rose-200">
                    {errorMsg}
                  </div>
                )}

                {/* Avatar Preview + 3-Tab Picker */}
                <div className="flex flex-col items-center gap-2.5">
                  <div
                    className="w-[72px] h-[72px] rounded-full zine-border zine-shadow-sm flex items-center justify-center overflow-hidden"
                    style={{
                      backgroundColor: avatarUrl
                        ? "transparent"
                        : avatarMascot
                        ? isNight
                          ? "#262320"
                          : "#F7F3EA"
                        : avatarColor,
                    }}
                  >
                    <AnimatePresence mode="wait" initial={false}>
                      <motion.div
                        key={avatarPreviewKey}
                        initial={{ opacity: 0, scale: 0.85 }}
                        animate={{ opacity: 1, scale: 1 }}
                        exit={{ opacity: 0, scale: 0.85 }}
                        transition={{ duration: 0.16, ease: SILKY_EASE }}
                        className="w-full h-full flex items-center justify-center"
                      >
                        {avatarUrl ? (
                          <img
                            src={avatarUrl}
                            alt={name || "Avatar"}
                            className="w-full h-full object-cover"
                          />
                        ) : avatarMascot ? (
                          <MascotAvatar mascotId={avatarMascot} size={58} />
                        ) : (
                          <span className="text-2xl font-bold text-white">
                            {initial}
                          </span>
                        )}
                      </motion.div>
                    </AnimatePresence>
                  </div>

                  {/* Animated Segmented 3-Tab Picker */}
                  <div className="inline-flex items-center p-1 rounded-full zine-border bg-paper-bg">
                    {(
                      [
                        { id: "mascots", label: "Mascots (15)" },
                        { id: "photo", label: "Upload Photo" },
                        { id: "color", label: "Initial Color" },
                      ] as const
                    ).map((tab) => {
                      const active = avatarTab === tab.id;
                      return (
                        <button
                          key={tab.id}
                          type="button"
                          onClick={() => setAvatarTab(tab.id)}
                          className={`relative px-3 py-1 rounded-full text-[11.5px] font-bold transition-colors ${
                            active
                              ? "text-on-marigold"
                              : "text-muted-ink hover:text-ink"
                          }`}
                        >
                          {active && (
                            <motion.span
                              layoutId="profileAvatarTabPill"
                              transition={{ duration: 0.22, ease: SILKY_EASE }}
                              className="absolute inset-0 rounded-full bg-marigold zine-border"
                            />
                          )}
                          <span className="relative z-10">{tab.label}</span>
                        </button>
                      );
                    })}
                  </div>

                  {/* Fixed-Height Picker Container (Zero Size Jump Between Tabs) */}
                  <div className="w-full h-[168px] rounded-[14px] zine-border bg-paper-bg/75 p-2.5 flex items-center justify-center overflow-hidden">
                    <AnimatePresence mode="wait" initial={false}>
                      {avatarTab === "mascots" && (
                        <motion.div
                          key="tab-mascots"
                          initial={{ opacity: 0, y: 6 }}
                          animate={{ opacity: 1, y: 0 }}
                          exit={{ opacity: 0, y: -6 }}
                          transition={{ duration: 0.18, ease: SILKY_EASE }}
                          className="w-full grid grid-cols-5 gap-1.5"
                        >
                          {MASCOT_OPTIONS.map((m) => {
                            const selected =
                              avatarMascot === m.id && !avatarUrl;
                            const Comp = m.Component;
                            return (
                              <motion.button
                                key={m.id}
                                whileHover={{ y: -2, scale: 1.04 }}
                                whileTap={{ scale: 0.93 }}
                                type="button"
                                onClick={() => handleSelectMascot(m.id)}
                                title={m.label}
                                className={`h-[46px] flex items-center justify-center rounded-[10px] border transition-colors ${
                                  selected
                                    ? "bg-marigold/35 border-[#232721] dark:border-[#EBE2D0] zine-shadow-sm"
                                    : "bg-card-surface/80 border-paper-grid hover:bg-card-surface"
                                }`}
                              >
                                <Comp size={36} />
                              </motion.button>
                            );
                          })}
                        </motion.div>
                      )}

                      {avatarTab === "photo" && (
                        <motion.div
                          key="tab-photo"
                          initial={{ opacity: 0, y: 6 }}
                          animate={{ opacity: 1, y: 0 }}
                          exit={{ opacity: 0, y: -6 }}
                          transition={{ duration: 0.18, ease: SILKY_EASE }}
                          className="flex flex-col items-center justify-center gap-2.5 text-center"
                        >
                          <input
                            ref={fileInputRef}
                            type="file"
                            accept="image/*"
                            onChange={handleAvatarUpload}
                            className="hidden"
                          />
                          <p className="text-[12px] text-muted-ink">
                            Upload a square photo — compressed automatically.
                          </p>
                          <div className="flex items-center gap-2.5">
                            <motion.button
                              whileTap={{ scale: 0.95 }}
                              type="button"
                              disabled={uploading}
                              onClick={() => fileInputRef.current?.click()}
                              className="inline-flex items-center gap-2 px-4 py-2 rounded-full zine-border zine-shadow-sm bg-marigold text-on-marigold text-[12px] font-bold hover:opacity-90 disabled:opacity-60"
                            >
                              <SolarLinear.Camera className="w-4 h-4" />
                              <span>
                                {uploading ? "Uploading..." : "Choose Photo"}
                              </span>
                            </motion.button>
                            {avatarUrl && (
                              <motion.button
                                whileTap={{ scale: 0.95 }}
                                type="button"
                                disabled={uploading}
                                onClick={handleRemoveAvatar}
                                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full zine-border bg-card-surface text-[12px] font-bold text-rose-600 dark:text-rose-300 hover:bg-rose-500/10"
                              >
                                <SolarLinear.Trash className="w-4 h-4" />
                                <span>Remove</span>
                              </motion.button>
                            )}
                          </div>
                        </motion.div>
                      )}

                      {avatarTab === "color" && (
                        <motion.div
                          key="tab-color"
                          initial={{ opacity: 0, y: 6 }}
                          animate={{ opacity: 1, y: 0 }}
                          exit={{ opacity: 0, y: -6 }}
                          transition={{ duration: 0.18, ease: SILKY_EASE }}
                          className="flex flex-col items-center justify-center gap-3"
                        >
                          <p className="text-[12px] text-muted-ink">
                            Pick a color for your initial badge
                          </p>
                          <div className="flex items-center gap-3">
                            {AVATAR_SWATCHES.map((swatch) => {
                              const selected =
                                !avatarUrl &&
                                !avatarMascot &&
                                avatarColor === swatch;
                              return (
                                <motion.button
                                  key={swatch}
                                  whileHover={{ scale: 1.12 }}
                                  whileTap={{ scale: 0.92 }}
                                  type="button"
                                  onClick={() => handleSelectColor(swatch)}
                                  aria-label={`Select color ${swatch}`}
                                  className={`w-8 h-8 rounded-full zine-border transition-transform ${
                                    selected
                                      ? "scale-110 ring-2 ring-marigold ring-offset-2 ring-offset-card-surface"
                                      : "opacity-90 hover:opacity-100"
                                  }`}
                                  style={{ backgroundColor: swatch }}
                                />
                              );
                            })}
                          </div>
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </div>
                </div>

                {/* Hairline Divider */}
                <div className="border-t border-paper-grid" />

                {/* Details Row: Display Name + Birthday + Save */}
                <div className="grid grid-cols-1 sm:grid-cols-[1fr_1fr_auto] items-end gap-2.5">
                  <div>
                    <label className="block text-[10.5px] font-bold uppercase tracking-wider text-muted-ink mb-1">
                      Display Name
                    </label>
                    <input
                      type="text"
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      maxLength={60}
                      placeholder="Your name"
                      className="w-full rounded-[10px] zine-border bg-paper-bg px-3 py-1.5 text-[13px] font-medium text-ink focus:outline-none focus:ring-2 focus:ring-marigold"
                    />
                  </div>
                  <div>
                    <label className="block text-[10.5px] font-bold uppercase tracking-wider text-muted-ink mb-1">
                      Birthday (Optional)
                    </label>
                    <input
                      type="date"
                      value={birthday}
                      onChange={(e) => setBirthday(e.target.value)}
                      className="w-full rounded-[10px] zine-border bg-paper-bg px-3 py-1.5 text-[13px] font-medium text-ink focus:outline-none focus:ring-2 focus:ring-marigold"
                    />
                  </div>
                  <motion.button
                    whileTap={{ scale: 0.95 }}
                    type="button"
                    disabled={saving}
                    onClick={handleSaveDetails}
                    className="h-[34px] px-4 rounded-[10px] zine-border zine-shadow-sm bg-forest text-on-forest text-[12.5px] font-bold hover:opacity-92 disabled:opacity-60 transition-opacity whitespace-nowrap"
                  >
                    {saving ? "Saving..." : "Save"}
                  </motion.button>
                </div>

                {/* Hairline Divider */}
                <div className="border-t border-paper-grid" />

                {/* Life Book Stats Strip (Compact 4-up) */}
                <div className="grid grid-cols-4 gap-2">
                  {[
                    { label: "Member Since", value: snapshot.member_since },
                    {
                      label: "Pages Written",
                      value: String(snapshot.total_pages),
                    },
                    {
                      label: "Total Words",
                      value: snapshot.total_words.toLocaleString(),
                    },
                    {
                      label: "Best Streak",
                      value: `${snapshot.best_streak}d`,
                    },
                  ].map((stat) => (
                    <div
                      key={stat.label}
                      className="rounded-[12px] zine-border bg-paper-bg px-2 py-2 text-center"
                    >
                      <p className="text-[13.5px] font-bold tabular-nums text-ink truncate">
                        {stat.value}
                      </p>
                      <p className="text-[10px] font-medium text-muted-ink truncate">
                        {stat.label}
                      </p>
                    </div>
                  ))}
                </div>

                {/* Hairline Divider */}
                <div className="border-t border-paper-grid" />

                {/* Bottom Account Row */}
                <div className="flex items-center justify-between gap-3">
                  <div className="min-w-0 flex items-center gap-2">
                    <span className="px-2 py-0.5 rounded-full zine-border bg-paper-bg text-[10px] font-bold uppercase tracking-wide text-muted-ink shrink-0">
                      {authProvider === "google" ? "Google" : "Email"}
                    </span>
                    <span className="text-[12.5px] font-medium text-ink truncate">
                      {email}
                    </span>
                  </div>
                  <motion.button
                    whileTap={{ scale: 0.95 }}
                    type="button"
                    onClick={handleSignOut}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full zine-border bg-rail-blush text-[#8C2D2D] dark:text-[#FCA5A5] text-[12px] font-bold hover:opacity-90 shrink-0"
                  >
                    <SolarLinear.LogOut className="w-3.5 h-3.5" />
                    <span>Sign Out</span>
                  </motion.button>
                </div>
              </div>
            )}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
