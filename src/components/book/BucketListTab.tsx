"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Check, Loader2 } from "lucide-react";
import { SolarDuotone, SolarLinear } from "@/components/icons/SolarIcons";
import { BucketListItem } from "./types";
import { compressImageToWebp } from "@/lib/image-compress";
import { formatDisplayDate, getLocalTodayKey } from "@/lib/date-utils";
import { SILKY_EASE } from "@/components/shell/PageTransition";

interface BucketListTabProps {
  onOpenPhoto: (url: string, caption: string) => void;
}

const CATEGORIES: Array<{
  id: BucketListItem["category"];
  label: string;
  bg: string;
  color: string;
  Icon: React.ComponentType<{ className?: string; style?: React.CSSProperties }>;
}> = [
  { id: "travel", label: "Travel", bg: "#E0F0FA", color: "#2B7CB3", Icon: SolarDuotone.Compass },
  { id: "goal", label: "Goals", bg: "#DCF5E0", color: "#2D8A5B", Icon: SolarDuotone.CheckSquare },
  { id: "experience", label: "Experiences", bg: "#FEF5CC", color: "#C48A10", Icon: SolarDuotone.Star },
  { id: "skill", label: "Skills", bg: "#ECE5FC", color: "#7B5EC4", Icon: SolarDuotone.Book },
  { id: "personal", label: "Personal", bg: "#FCE4EC", color: "#D94D7A", Icon: SolarDuotone.Heart },
];

const CAT_MAP = new Map(CATEGORIES.map((c) => [c.id, c]));

export function BucketListTab({ onOpenPhoto }: BucketListTabProps) {
  const [items, setItems] = useState<BucketListItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState<"all" | "todo" | "done">("all");
  const [catFilter, setCatFilter] = useState<string>("all");

  // Quick Add state
  const [newTitle, setNewTitle] = useState("");
  const [newCategory, setNewCategory] =
    useState<BucketListItem["category"]>("experience");
  const [isAdding, setIsAdding] = useState(false);

  // Celebratory memory drawer for a newly completed dream
  const [memoryDrawerId, setMemoryDrawerId] = useState<string | null>(null);
  const [memoryDate, setMemoryDate] = useState(getLocalTodayKey());
  const [memoryNote, setMemoryNote] = useState("");
  const [isSavingMemory, setIsSavingMemory] = useState(false);
  const [uploadingPhotoId, setUploadingPhotoId] = useState<string | null>(null);
  const photoInputRef = useRef<HTMLInputElement | null>(null);
  const targetPhotoItemRef = useRef<string | null>(null);

  const loadItems = async () => {
    try {
      const res = await fetch("/api/bucket-list");
      if (!res.ok) return;
      const data = (await res.json()) as { items?: BucketListItem[] };
      setItems(data.items ?? []);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadItems();
  }, []);

  const handleAddDream = async (e: React.FormEvent) => {
    e.preventDefault();
    const title = newTitle.trim();
    if (!title || isAdding) return;
    setIsAdding(true);
    try {
      const res = await fetch("/api/bucket-list", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title,
          category: newCategory,
          emoji: "✨",
        }),
      });
      const data = (await res.json()) as { item?: BucketListItem };
      if (res.ok && data.item) {
        setItems((prev) => [data.item!, ...prev]);
        setNewTitle("");
      }
    } finally {
      setIsAdding(false);
    }
  };

  const handleToggleDone = async (item: BucketListItem) => {
    const nextDone = item.is_completed === 1 ? 0 : 1;
    const today = getLocalTodayKey();
    setItems((prev) =>
      prev.map((it) =>
        it.id === item.id
          ? {
              ...it,
              is_completed: nextDone,
              completed_date: nextDone === 1 ? it.completed_date || today : null,
            }
          : it
      )
    );

    if (nextDone === 1) {
      setMemoryDrawerId(item.id);
      setMemoryDate(item.completed_date || today);
      setMemoryNote(item.note || "");
    } else if (memoryDrawerId === item.id) {
      setMemoryDrawerId(null);
    }

    await fetch(`/api/bucket-list/${encodeURIComponent(item.id)}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        is_completed: nextDone,
        completed_date: nextDone === 1 ? today : null,
      }),
    });
  };

  const handleSaveMemoryDetails = async (itemId: string) => {
    setIsSavingMemory(true);
    try {
      const res = await fetch(`/api/bucket-list/${encodeURIComponent(itemId)}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          completed_date: memoryDate,
          note: memoryNote,
        }),
      });
      const data = (await res.json()) as { item?: BucketListItem };
      if (res.ok && data.item) {
        setItems((prev) =>
          prev.map((it) => (it.id === itemId ? data.item! : it))
        );
      }
      setMemoryDrawerId(null);
    } finally {
      setIsSavingMemory(false);
    }
  };

  const handleUploadPhoto = async (
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    const itemId = targetPhotoItemRef.current;
    e.target.value = "";
    if (!file || !itemId) return;
    setUploadingPhotoId(itemId);
    try {
      const compressed = await compressImageToWebp(file, 1200);
      const fd = new FormData();
      fd.append("file", compressed);
      const res = await fetch(
        `/api/bucket-list/${encodeURIComponent(itemId)}/photo`,
        {
          method: "POST",
          body: fd,
        }
      );
      const data = (await res.json()) as { photo_url?: string };
      if (res.ok && data.photo_url) {
        setItems((prev) =>
          prev.map((it) =>
            it.id === itemId ? { ...it, photo_url: data.photo_url! } : it
          )
        );
      }
    } finally {
      setUploadingPhotoId(null);
    }
  };

  const handleDelete = async (id: string) => {
    setItems((prev) => prev.filter((it) => it.id !== id));
    await fetch(`/api/bucket-list/${encodeURIComponent(id)}`, {
      method: "DELETE",
    });
  };

  const doneCount = items.filter((i) => i.is_completed === 1).length;

  const filtered = useMemo(() => {
    return items.filter((it) => {
      if (statusFilter === "todo" && it.is_completed === 1) return false;
      if (statusFilter === "done" && it.is_completed === 0) return false;
      if (catFilter !== "all" && it.category !== catFilter) return false;
      return true;
    });
  }, [items, statusFilter, catFilter]);

  return (
    <div className="flex flex-col gap-5">
      <input
        ref={photoInputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={handleUploadPhoto}
      />

      {/* Top Header & Progress Bar */}
      <div className="rounded-[16px] bg-card-surface zine-border zine-shadow p-5 flex flex-col gap-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-col gap-0.5">
            <h2 className="font-headline text-[24px] sm:text-[26px] font-bold text-ink">
              My Bucket List
            </h2>
            <p className="text-[13px] text-muted-ink">
              Things I want to do, see, and feel in this life.
            </p>
          </div>

          <span className="inline-flex items-center gap-1.5 rounded-full bg-sage text-on-sage zine-border zine-shadow-sm px-3.5 py-1 text-[12px] font-bold tabular-nums">
            <SolarDuotone.Sparkles className="w-3.5 h-3.5" />
            {doneCount} of {items.length} dreams checked off
          </span>
        </div>

        {/* Quick Add Bar */}
        <form
          onSubmit={handleAddDream}
          className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 pt-1"
        >
          <select
            value={newCategory}
            onChange={(e) =>
              setNewCategory(e.target.value as BucketListItem["category"])
            }
            aria-label="Dream category"
            className="rounded-full bg-paper-bg zine-border px-3.5 py-2 text-[12px] font-bold text-ink focus:outline-none"
          >
            {CATEGORIES.map((c) => (
              <option key={c.id} value={c.id}>
                {c.label}
              </option>
            ))}
          </select>

          <input
            type="text"
            value={newTitle}
            onChange={(e) => setNewTitle(e.target.value)}
            placeholder="Watch the Northern Lights, Run a 10K, Learn guitar..."
            className="flex-1 rounded-full bg-paper-bg zine-border px-4 py-2 text-[13px] text-ink placeholder:text-muted-ink/60 focus:outline-none"
          />

          <motion.button
            whileTap={{ scale: 0.96 }}
            type="submit"
            disabled={!newTitle.trim() || isAdding}
            className="inline-flex items-center justify-center gap-1.5 rounded-full bg-forest text-on-forest zine-border zine-shadow-sm px-4 py-2 text-[12px] font-bold hover:opacity-95 disabled:opacity-50 shrink-0"
          >
            <SolarLinear.Plus className="w-4 h-4" />
            <span>{isAdding ? "Adding..." : "Add Dream"}</span>
          </motion.button>
        </form>

        {/* Filters */}
        <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-paper-grid">
          <div className="inline-flex items-center rounded-full bg-paper-bg zine-border p-0.5 gap-0.5">
            {(
              [
                { id: "all", label: "All" },
                { id: "todo", label: "To Do" },
                { id: "done", label: "Done ✓" },
              ] as const
            ).map((s) => (
              <button
                key={s.id}
                type="button"
                onClick={() => setStatusFilter(s.id)}
                className={`rounded-full px-3 py-1 text-[11px] font-bold transition-colors ${
                  statusFilter === s.id
                    ? "bg-marigold text-on-marigold border border-[#232721]"
                    : "text-muted-ink hover:text-ink"
                }`}
              >
                {s.label}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => setCatFilter("all")}
              className={`rounded-full zine-border px-2.5 py-1 text-[11px] font-bold transition-colors ${
                catFilter === "all"
                  ? "bg-sage text-on-sage"
                  : "bg-paper-bg text-muted-ink hover:text-ink"
              }`}
            >
              All Topics
            </button>
            {CATEGORIES.map((c) => (
              <button
                key={c.id}
                type="button"
                onClick={() => setCatFilter(c.id)}
                className={`rounded-full zine-border px-2.5 py-1 text-[11px] font-bold transition-colors ${
                  catFilter === c.id
                    ? "bg-sage text-on-sage"
                    : "bg-paper-bg text-muted-ink hover:text-ink"
                }`}
              >
                {c.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Dream Cards Grid */}
      {isLoading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="h-32 rounded-[14px] zine-border bg-card-surface animate-pulse" />
          <div className="h-32 rounded-[14px] zine-border bg-card-surface animate-pulse" />
        </div>
      ) : filtered.length === 0 ? (
        <div className="rounded-[16px] bg-card-surface zine-border zine-shadow p-8 text-center flex flex-col items-center gap-2">
          <SolarDuotone.Sparkles className="w-7 h-7 text-[#D99B16]" />
          <h3 className="font-headline text-[19px] font-bold text-ink">
            {items.length === 0
              ? "Your Bucket List is ready for your first dream"
              : "No dreams match this filter"}
          </h3>
          <p className="text-[13px] text-muted-ink max-w-md">
            Add something small or big above — and attach a photo memory when
            you make it happen!
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-start">
          {filtered.map((item) => {
            const cat = CAT_MAP.get(item.category) ?? CATEGORIES[2];
            const CatIcon = cat.Icon;
            const done = item.is_completed === 1;
            const isDrawerOpen = memoryDrawerId === item.id;

            return (
              <motion.article
                layout="position"
                key={item.id}
                transition={{ duration: 0.2, ease: SILKY_EASE }}
                className={`rounded-[16px] zine-border zine-shadow p-4 flex flex-col gap-3 transition-colors ${
                  done ? "bg-rail-mint/55" : "bg-card-surface"
                }`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-start gap-3 min-w-0 flex-1">
                    <motion.button
                      whileTap={{ scale: 0.85 }}
                      animate={done ? { scale: [1, 1.2, 1] } : { scale: 1 }}
                      transition={{ duration: 0.2, ease: SILKY_EASE }}
                      type="button"
                      onClick={() => handleToggleDone(item)}
                      aria-label={done ? "Mark as to do" : "Mark as done"}
                      className={`mt-0.5 w-6 h-6 rounded-[7px] zine-border flex items-center justify-center shrink-0 transition-colors ${
                        done
                          ? "bg-sage text-on-sage"
                          : "bg-paper-bg text-transparent hover:bg-rail-mint/50"
                      }`}
                    >
                      <Check className="w-3.5 h-3.5" strokeWidth={2.6} />
                    </motion.button>

                    <div className="flex flex-col gap-1 min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span
                          style={{ backgroundColor: cat.bg }}
                          className="inline-flex items-center gap-1 rounded-full border border-[#232721]/30 px-2 py-0.5 text-[10px] font-bold text-[#232721]"
                        >
                          <CatIcon
                            className="w-3 h-3"
                            style={{ color: cat.color }}
                          />
                          {cat.label}
                        </span>

                        {done && item.completed_date && (
                          <span className="rounded-full bg-card-surface border border-[#232721]/30 px-2 py-0.5 text-[10px] font-bold text-ink">
                            Done · {formatDisplayDate(item.completed_date)}
                          </span>
                        )}
                      </div>

                      <h3 className="font-headline text-[17px] font-bold text-ink leading-snug">
                        {item.title}
                      </h3>

                      {item.note && !isDrawerOpen && (
                        <p className="text-[12.5px] text-muted-ink leading-snug">
                          {item.note}
                        </p>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-1 shrink-0">
                    {done && (
                      <button
                        type="button"
                        onClick={() => {
                          if (isDrawerOpen) {
                            setMemoryDrawerId(null);
                          } else {
                            setMemoryDrawerId(item.id);
                            setMemoryDate(
                              item.completed_date || getLocalTodayKey()
                            );
                            setMemoryNote(item.note || "");
                          }
                        }}
                        className="rounded-full bg-card-surface zine-border px-2.5 py-1 text-[10.5px] font-bold text-ink hover:bg-rail-butter"
                      >
                        {isDrawerOpen ? "Close" : "Memory"}
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => handleDelete(item.id)}
                      aria-label="Delete dream"
                      className="w-7 h-7 rounded-full flex items-center justify-center text-muted-ink hover:text-[#D94A4A]"
                    >
                      <SolarLinear.Trash className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                {/* Polaroid Completion Photo */}
                {item.photo_url && (
                  <button
                    type="button"
                    onClick={() => onOpenPhoto(item.photo_url!, item.title)}
                    className="rounded-[10px] bg-card-surface zine-border p-1.5 pb-2.5 flex flex-col gap-1.5 group w-full max-w-[240px]"
                  >
                    <div className="aspect-[4/3] w-full rounded-[6px] overflow-hidden bg-paper-bg">
                      <img
                        src={item.photo_url}
                        alt={item.title}
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-200"
                      />
                    </div>
                    <span className="font-handwriting text-[14px] text-ink text-center truncate px-1">
                      {item.note || item.title}
                    </span>
                  </button>
                )}

                {/* Celebratory "Add a Memory?" Drawer */}
                <AnimatePresence initial={false}>
                  {isDrawerOpen && (
                    <motion.div
                      initial={{ opacity: 0, height: 0 }}
                      animate={{ opacity: 1, height: "auto" }}
                      exit={{ opacity: 0, height: 0 }}
                      transition={{ duration: 0.2, ease: SILKY_EASE }}
                      className="overflow-hidden"
                    >
                      <div className="pt-2.5 border-t border-paper-grid flex flex-col gap-2.5">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="text-[11.5px] font-bold text-ink">
                            Add a Memory?
                          </span>
                          <input
                            type="date"
                            value={memoryDate}
                            onChange={(e) => setMemoryDate(e.target.value)}
                            className="rounded-full bg-card-surface zine-border px-2.5 py-0.5 text-[11px] font-bold text-ink"
                          />
                        </div>

                        <input
                          type="text"
                          value={memoryNote}
                          onChange={(e) => setMemoryNote(e.target.value)}
                          placeholder="e.g., Did it with friends at sunrise!"
                          className="w-full rounded-[10px] bg-card-surface zine-border px-3 py-1.5 text-[12.5px] text-ink focus:outline-none"
                        />

                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <button
                            type="button"
                            disabled={uploadingPhotoId === item.id}
                            onClick={() => {
                              targetPhotoItemRef.current = item.id;
                              photoInputRef.current?.click();
                            }}
                            className="inline-flex items-center gap-1.5 rounded-full bg-card-surface zine-border px-3 py-1 text-[11px] font-bold text-ink hover:bg-rail-butter"
                          >
                            {uploadingPhotoId === item.id ? (
                              <Loader2 className="w-3.5 h-3.5 animate-spin" />
                            ) : (
                              <SolarLinear.Camera className="w-3.5 h-3.5" />
                            )}
                            <span>
                              {item.photo_url ? "Change Photo" : "Attach Photo"}
                            </span>
                          </button>

                          <button
                            type="button"
                            disabled={isSavingMemory}
                            onClick={() => handleSaveMemoryDetails(item.id)}
                            className="rounded-full bg-forest text-on-forest zine-border px-3.5 py-1 text-[11px] font-bold hover:opacity-90"
                          >
                            {isSavingMemory ? "Saving..." : "Save Memory"}
                          </button>
                        </div>
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </motion.article>
            );
          })}
        </div>
      )}
    </div>
  );
}
