"use client";

import React, { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { motion } from "framer-motion";
import { AppShell } from "@/components/shell/AppShell";
import { useAppContext } from "@/components/providers/AppProviders";
import { authClient, useSession } from "@/lib/auth-client";
import { compressImageToWebp } from "@/lib/image-compress";
import { SolarDuotone, SolarLinear } from "@/components/icons/SolarIcons";
import { SILKY_EASE } from "@/components/shell/PageTransition";

interface ProfileResponse {
  name: string;
  email: string;
  auth_provider: "google" | "email";
  avatar_url: string | null;
  avatar_color: string;
  birthday: string | null;
  focus_goals: string[];
  journaling_rhythm: "morning" | "night" | "anytime";
  snapshot: {
    member_since: string;
    total_pages: number;
    total_words: number;
    best_streak: number;
  };
}

const AVATAR_SWATCHES = [
  "#2D533E",
  "#D97706",
  "#4A6CF7",
  "#D94D7A",
  "#7B5EC4",
  "#232721",
];

const FOCUS_GOAL_OPTIONS = [
  { id: "clarity", label: "Mental Clarity", Icon: SolarDuotone.Brain },
  { id: "discipline", label: "Daily Discipline", Icon: SolarDuotone.CheckSquare },
  { id: "memories", label: "Saving Memories", Icon: SolarDuotone.Bookmark },
  { id: "sleep", label: "Better Sleep", Icon: SolarDuotone.Moon },
  { id: "growth", label: "Self-Growth", Icon: SolarDuotone.Sparkles },
];

const RHYTHM_OPTIONS: Array<{
  id: "morning" | "night" | "anytime";
  label: string;
  sub: string;
  Icon: typeof SolarDuotone.Sun;
}> = [
  { id: "morning", label: "Morning", sub: "Start with clarity", Icon: SolarDuotone.Sun },
  { id: "night", label: "Night", sub: "Unwind before sleep", Icon: SolarDuotone.Moon },
  { id: "anytime", label: "Anytime", sub: "Whenever it flows", Icon: SolarDuotone.Clock },
];

export default function ProfilePage() {
  const router = useRouter();
  const { openAuthModal, refreshCloudSettings } = useAppContext();
  const { data: session, isPending: sessionPending } = useSession();

  const [isLoading, setIsLoading] = useState(true);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [authProvider, setAuthProvider] = useState<"google" | "email">("email");
  const [avatarUrl, setAvatarUrl] = useState<string | null>(null);
  const [avatarColor, setAvatarColor] = useState("#2D533E");
  const [birthday, setBirthday] = useState("");
  const [focusGoals, setFocusGoals] = useState<string[]>([]);
  const [rhythm, setRhythm] = useState<"morning" | "night" | "anytime">("anytime");
  const [snapshot, setSnapshot] = useState({
    member_since: "—",
    total_pages: 0,
    total_words: 0,
    best_streak: 0,
  });

  const [isSaving, setIsSaving] = useState(false);
  const [saveToast, setSaveToast] = useState<string | null>(null);
  const [isUploadingAvatar, setIsUploadingAvatar] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (sessionPending) return;
    if (!session?.user) {
      setIsLoading(false);
      return;
    }

    fetch("/api/profile")
      .then((res) => (res.ok ? (res.json() as Promise<ProfileResponse>) : null))
      .then((data) => {
        if (!data) return;
        setName(data.name || "");
        setEmail(data.email || "");
        setAuthProvider(data.auth_provider);
        setAvatarUrl(data.avatar_url);
        setAvatarColor(data.avatar_color || "#2D533E");
        setBirthday(data.birthday || "");
        setFocusGoals(data.focus_goals || []);
        setRhythm(data.journaling_rhythm || "anytime");
        setSnapshot(data.snapshot);
      })
      .finally(() => setIsLoading(false));
  }, [sessionPending, session?.user]);

  const toggleGoal = (goalId: string) => {
    setFocusGoals((prev) => {
      if (prev.includes(goalId)) return prev.filter((g) => g !== goalId);
      if (prev.length >= 3) return [...prev.slice(1), goalId];
      return [...prev, goalId];
    });
  };

  const handleUploadAvatar = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setIsUploadingAvatar(true);
    try {
      const compressed = await compressImageToWebp(file, 512);
      const fd = new FormData();
      fd.append("file", compressed);
      const res = await fetch("/api/profile/avatar", {
        method: "POST",
        body: fd,
      });
      const data = (await res.json()) as { avatar_url?: string };
      if (res.ok && data.avatar_url) {
        setAvatarUrl(data.avatar_url);
        await refreshCloudSettings();
      }
    } finally {
      setIsUploadingAvatar(false);
    }
  };

  const handleRemoveAvatar = async () => {
    setIsUploadingAvatar(true);
    try {
      const res = await fetch("/api/profile/avatar", { method: "DELETE" });
      if (res.ok) {
        setAvatarUrl(null);
        await refreshCloudSettings();
      }
    } finally {
      setIsUploadingAvatar(false);
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || isSaving) return;
    setIsSaving(true);
    setSaveToast(null);
    try {
      const res = await fetch("/api/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: name.trim(),
          avatar_color: avatarColor,
          birthday: birthday || null,
          focus_goals: focusGoals,
          journaling_rhythm: rhythm,
        }),
      });
      if (res.ok) {
        await refreshCloudSettings();
        setSaveToast("Saved ✓");
        setTimeout(() => setSaveToast(null), 2600);
      }
    } finally {
      setIsSaving(false);
    }
  };

  const handleSignOut = async () => {
    window.sessionStorage.removeItem("selflog_pin_unlocked");
    await authClient.signOut();
    router.push("/");
    router.refresh();
  };

  const initial = (name.trim()[0] || email.trim()[0] || "S").toUpperCase();

  return (
    <AppShell activeTab="home" title="PROFILE" bandVariant="home">
      <div className="max-w-[740px] mx-auto w-full flex flex-col gap-6">
        <header className="flex items-center justify-between gap-3">
          <div>
            <span className="text-[11px] font-bold uppercase tracking-widest text-muted-ink">
              Inside Cover
            </span>
            <h1 className="font-headline text-[28px] sm:text-[34px] leading-tight font-semibold text-ink">
              Your Profile
            </h1>
          </div>
          {saveToast && (
            <span className="rounded-full bg-sage text-on-sage zine-border px-3.5 py-1 text-[12px] font-bold">
              {saveToast}
            </span>
          )}
        </header>

        {!sessionPending && !session?.user ? (
          <section className="rounded-[16px] bg-card-surface zine-border zine-shadow p-8 text-center flex flex-col items-center gap-4">
            <SolarDuotone.User className="w-10 h-10 text-ink" />
            <h2 className="font-headline text-[22px] font-semibold text-ink">
              Sign in to view your profile
            </h2>
            <button
              type="button"
              onClick={() => openAuthModal()}
              className="rounded-full bg-forest text-on-forest zine-border zine-shadow-sm px-6 py-2.5 text-[13px] font-bold"
            >
              Sign In
            </button>
          </section>
        ) : isLoading ? (
          <div className="flex flex-col gap-5">
            <div className="h-48 rounded-[16px] zine-border bg-card-surface animate-pulse" />
            <div className="h-48 rounded-[16px] zine-border bg-card-surface animate-pulse" />
          </div>
        ) : (
          <form onSubmit={handleSave} className="flex flex-col gap-6">
            {/* SECTION A — IDENTITY */}
            <motion.section
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.22, ease: SILKY_EASE }}
              className="rounded-[16px] bg-card-surface zine-border zine-shadow p-5 sm:p-6 flex flex-col gap-5"
            >
              <div className="flex flex-col sm:flex-row sm:items-center gap-5">
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={handleUploadAvatar}
                />

                <div className="relative w-[88px] h-[88px] rounded-full zine-border zine-shadow-sm overflow-hidden shrink-0 flex items-center justify-center">
                  {avatarUrl ? (
                    <img
                      src={avatarUrl}
                      alt={name || "Profile avatar"}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <div
                      style={{ backgroundColor: avatarColor }}
                      className="w-full h-full flex items-center justify-center text-white font-headline text-[32px] font-semibold"
                    >
                      {initial}
                    </div>
                  )}
                </div>

                <div className="flex flex-col gap-2.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      disabled={isUploadingAvatar}
                      onClick={() => fileInputRef.current?.click()}
                      className="inline-flex items-center gap-1.5 rounded-full bg-paper-bg zine-border zine-shadow-sm px-3.5 py-1.5 text-[12px] font-bold text-ink hover:bg-rail-butter transition-colors"
                    >
                      <SolarLinear.Camera className="w-3.5 h-3.5" />
                      <span>
                        {isUploadingAvatar ? "Uploading..." : "Upload Photo"}
                      </span>
                    </button>

                    {avatarUrl && (
                      <button
                        type="button"
                        disabled={isUploadingAvatar}
                        onClick={handleRemoveAvatar}
                        className="rounded-full bg-paper-bg zine-border px-3 py-1.5 text-[12px] font-bold text-[#D94A4A] hover:opacity-85"
                      >
                        Remove
                      </button>
                    )}
                  </div>

                  {/* Fallback Initial Badge Color Swatches */}
                  <div className="flex items-center gap-2">
                    <span className="text-[11px] font-medium text-muted-ink">
                      Badge color:
                    </span>
                    {AVATAR_SWATCHES.map((hex) => (
                      <button
                        key={hex}
                        type="button"
                        onClick={() => setAvatarColor(hex)}
                        aria-label={`Select badge color ${hex}`}
                        style={{ backgroundColor: hex }}
                        className={`w-5 h-5 rounded-full border-[1.5px] border-[#232721] transition-transform ${
                          avatarColor === hex
                            ? "scale-125 ring-2 ring-[#F4CE65]"
                            : "opacity-80 hover:opacity-100"
                        }`}
                      />
                    ))}
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="flex flex-col gap-1.5">
                  <label
                    htmlFor="profile-name"
                    className="text-[12px] font-bold text-muted-ink"
                  >
                    Display Name
                  </label>
                  <input
                    id="profile-name"
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Your name"
                    className="w-full rounded-[10px] bg-paper-bg zine-border px-3.5 py-2 text-[14px] text-ink focus:outline-none"
                  />
                </div>

                <div className="flex flex-col gap-1.5">
                  <div className="flex items-center justify-between">
                    <label
                      htmlFor="profile-birthday"
                      className="text-[12px] font-bold text-muted-ink"
                    >
                      Birthday (Optional)
                    </label>
                    {birthday && (
                      <button
                        type="button"
                        onClick={() => setBirthday("")}
                        className="text-[11px] font-bold text-muted-ink hover:text-ink"
                      >
                        Clear
                      </button>
                    )}
                  </div>
                  <input
                    id="profile-birthday"
                    type="date"
                    value={birthday}
                    onChange={(e) => setBirthday(e.target.value)}
                    className="w-full rounded-[10px] bg-paper-bg zine-border px-3.5 py-2 text-[14px] text-ink tabular-nums focus:outline-none"
                  />
                </div>
              </div>
            </motion.section>

            {/* SECTION B — YOUR JOURNALING STYLE */}
            <motion.section
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.24, delay: 0.04, ease: SILKY_EASE }}
              className="rounded-[16px] bg-card-surface zine-border zine-shadow p-5 sm:p-6 flex flex-col gap-5"
            >
              <div className="flex flex-col gap-2">
                <div className="flex items-center justify-between">
                  <h2 className="font-headline text-[18px] font-semibold text-ink">
                    What I&apos;m Here For
                  </h2>
                  <span className="text-[11px] font-bold text-muted-ink">
                    Pick 1–3
                  </span>
                </div>

                <div className="flex flex-wrap gap-2">
                  {FOCUS_GOAL_OPTIONS.map((g) => {
                    const active = focusGoals.includes(g.id);
                    const Icon = g.Icon;
                    return (
                      <motion.button
                        key={g.id}
                        whileTap={{ scale: 0.96 }}
                        type="button"
                        onClick={() => toggleGoal(g.id)}
                        aria-pressed={active}
                        className={`inline-flex items-center gap-2 rounded-full zine-border px-3.5 py-2 text-[12.5px] font-bold transition-colors ${
                          active
                            ? "bg-marigold text-on-marigold zine-shadow-sm"
                            : "bg-paper-bg text-ink hover:bg-rail-butter/40"
                        }`}
                      >
                        <Icon className="w-4 h-4" />
                        <span>{g.label}</span>
                      </motion.button>
                    );
                  })}
                </div>
              </div>

              <div className="flex flex-col gap-2">
                <h2 className="font-headline text-[18px] font-semibold text-ink">
                  Journaling Rhythm
                </h2>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  {RHYTHM_OPTIONS.map((r) => {
                    const active = rhythm === r.id;
                    const Icon = r.Icon;
                    return (
                      <motion.button
                        key={r.id}
                        whileTap={{ scale: 0.97 }}
                        type="button"
                        onClick={() => setRhythm(r.id)}
                        aria-pressed={active}
                        className={`rounded-[12px] zine-border p-3.5 flex items-center gap-3 text-left transition-colors ${
                          active
                            ? "bg-rail-mint zine-shadow-sm"
                            : "bg-paper-bg/75 hover:bg-paper-bg"
                        }`}
                      >
                        <Icon className="w-5 h-5 shrink-0 text-ink" />
                        <div className="flex flex-col">
                          <span className="text-[13px] font-bold text-ink">
                            {r.label}
                          </span>
                          <span className="text-[11px] text-muted-ink">
                            {r.sub}
                          </span>
                        </div>
                      </motion.button>
                    );
                  })}
                </div>
              </div>

              <div className="flex justify-end pt-1">
                <motion.button
                  whileTap={{ scale: 0.97 }}
                  type="submit"
                  disabled={isSaving || !name.trim()}
                  className="rounded-full bg-forest text-on-forest zine-border zine-shadow-sm px-6 py-2.5 text-[13px] font-bold hover:opacity-95 disabled:opacity-50"
                >
                  {isSaving ? "Saving..." : "Save Changes"}
                </motion.button>
              </div>
            </motion.section>

            {/* SECTION C — YOUR LIFE BOOK SNAPSHOT & ACCOUNT FOOTER */}
            <motion.section
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.26, delay: 0.08, ease: SILKY_EASE }}
              className="rounded-[16px] bg-card-surface zine-border zine-shadow p-5 sm:p-6 flex flex-col gap-5"
            >
              <h2 className="font-headline text-[18px] font-semibold text-ink">
                Your Life Book Snapshot
              </h2>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div className="rounded-[12px] bg-paper-bg zine-border p-3.5 flex flex-col gap-0.5">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-muted-ink">
                    Member Since
                  </span>
                  <span className="font-headline text-[18px] font-semibold text-ink tabular-nums">
                    {snapshot.member_since}
                  </span>
                </div>
                <div className="rounded-[12px] bg-paper-bg zine-border p-3.5 flex flex-col gap-0.5">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-muted-ink">
                    Pages Written
                  </span>
                  <span className="font-headline text-[20px] font-semibold text-ink tabular-nums">
                    {snapshot.total_pages}
                  </span>
                </div>
                <div className="rounded-[12px] bg-paper-bg zine-border p-3.5 flex flex-col gap-0.5">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-muted-ink">
                    Total Words
                  </span>
                  <span className="font-headline text-[20px] font-semibold text-ink tabular-nums">
                    {snapshot.total_words.toLocaleString()}
                  </span>
                </div>
                <div className="rounded-[12px] bg-paper-bg zine-border p-3.5 flex flex-col gap-0.5">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-muted-ink">
                    Best Streak
                  </span>
                  <span className="font-headline text-[20px] font-semibold text-ink tabular-nums">
                    {snapshot.best_streak}d
                  </span>
                </div>
              </div>

              <footer className="pt-4 border-t border-paper-grid flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2.5 min-w-0">
                  <span className="rounded-full bg-rail-mint zine-border px-2.5 py-0.5 text-[11px] font-bold text-ink uppercase">
                    {authProvider}
                  </span>
                  <span className="text-[13px] font-medium text-muted-ink truncate">
                    {email}
                  </span>
                </div>

                <button
                  type="button"
                  onClick={handleSignOut}
                  className="inline-flex items-center gap-1.5 rounded-full bg-rail-blush zine-border zine-shadow-sm px-4 py-1.5 text-[12px] font-bold text-ink hover:opacity-85"
                >
                  <SolarLinear.LogOut className="w-3.5 h-3.5" />
                  <span>Sign Out</span>
                </button>
              </footer>
            </motion.section>
          </form>
        )}
      </div>
    </AppShell>
  );
}
