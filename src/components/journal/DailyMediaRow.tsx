"use client";

import React, { useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { SolarDuotone, SolarLinear } from "@/components/icons/SolarIcons";
import { SILKY_EASE } from "@/components/shell/PageTransition";

export interface PhotoMemoryItem {
  key: string;
  url: string;
  caption?: string;
}

interface DailyMediaRowProps {
  showSelfie: boolean;
  showPhotos: boolean;
  displayDate: string;
  selfieUrl: string | null;
  photos: PhotoMemoryItem[];
  isUploadingSelfie: boolean;
  isUploadingPhoto: boolean;
  onUploadSelfie: (file: File) => Promise<void> | void;
  onDeleteSelfie: () => Promise<void> | void;
  onUploadPhotos: (files: FileList | File[]) => Promise<void> | void;
  onDeletePhoto: (key: string) => Promise<void> | void;
  onUpdatePhotoCaption: (key: string, caption: string) => Promise<void> | void;
}

function isMobileOrTouchDevice(): boolean {
  if (typeof window === "undefined") return false;
  return (
    window.matchMedia("(pointer: coarse)").matches || window.innerWidth < 768
  );
}

export function DailyMediaRow({
  showSelfie,
  showPhotos,
  displayDate,
  selfieUrl,
  photos,
  isUploadingSelfie,
  isUploadingPhoto,
  onUploadSelfie,
  onDeleteSelfie,
  onUploadPhotos,
  onDeletePhoto,
  onUpdatePhotoCaption,
}: DailyMediaRowProps) {
  const selfieCameraInputRef = useRef<HTMLInputElement | null>(null);
  const selfieGalleryInputRef = useRef<HTMLInputElement | null>(null);
  const photosInputRef = useRef<HTMLInputElement | null>(null);

  const [mobileSelfieChoiceOpen, setMobileSelfieChoiceOpen] = useState(false);
  const [selfieLightboxOpen, setSelfieLightboxOpen] = useState(false);
  const [galleryIndex, setGalleryIndex] = useState<number | null>(null);

  if (!showSelfie && !showPhotos) return null;

  const triggerSelfiePick = () => {
    if (isUploadingSelfie) return;
    if (isMobileOrTouchDevice()) {
      setMobileSelfieChoiceOpen(true);
    } else {
      selfieGalleryInputRef.current?.click();
    }
  };

  const handleSelfieFileChange = async (
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setMobileSelfieChoiceOpen(false);
    await onUploadSelfie(file);
  };

  const handlePhotosFileChange = async (
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const files = e.target.files ? Array.from(e.target.files) : [];
    e.target.value = "";
    if (files.length === 0) return;
    await onUploadPhotos(files);
  };

  const activeGalleryPhoto =
    galleryIndex !== null && photos[galleryIndex] ? photos[galleryIndex] : null;

  const bothVisible = showSelfie && showPhotos;

  return (
    <>
      {/* Hidden File Inputs */}
      <input
        ref={selfieCameraInputRef}
        type="file"
        accept="image/*"
        capture="user"
        className="hidden"
        onChange={handleSelfieFileChange}
      />
      <input
        ref={selfieGalleryInputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={handleSelfieFileChange}
      />
      <input
        ref={photosInputRef}
        type="file"
        accept="image/*"
        multiple
        className="hidden"
        onChange={handlePhotosFileChange}
      />

      <div
        className={
          bothVisible
            ? "grid grid-cols-2 gap-3.5 items-stretch"
            : "max-w-sm mx-auto w-full"
        }
      >
        {/* LEFT BOX: DAILY SELFIE */}
        {showSelfie && (
          <section className="relative rounded-[14px] bg-card-surface zine-border zine-shadow p-3 sm:p-4 flex flex-col gap-2.5">
            {/* Tiny Washi Tape Accent */}
            <div
              className="washi-tape w-12 h-3 mx-auto -mt-5 mb-0 -rotate-[1deg] pointer-events-none"
              aria-hidden="true"
            />

            <div className="min-h-[28px] flex items-center justify-between gap-2 min-w-0">
              <div className="flex items-center gap-1.5 min-w-0">
                <SolarDuotone.Camera className="w-5 h-5 text-[#E05A7A] shrink-0" />
                <span className="text-sm font-semibold text-ink whitespace-nowrap">
                  Selfie
                </span>
              </div>
            </div>

            <div className="relative aspect-square w-full rounded-[14px] border-[1.5px] border-[#232721]/20 dark:border-[#333931] bg-[#F5F2EA] dark:bg-[#161915] p-1.5 overflow-hidden">
              {isUploadingSelfie ? (
                <div className="w-full h-full rounded-[9px] zine-dashed bg-paper-bg flex flex-col items-center justify-center gap-2 text-muted-ink">
                  <SolarLinear.Spinner className="w-6 h-6 animate-spin text-[#E05A7A]" />
                  <span className="text-[11px] font-bold">Saving selfie...</span>
                </div>
              ) : selfieUrl ? (
                <button
                  type="button"
                  onClick={() => setSelfieLightboxOpen(true)}
                  className="relative w-full h-full rounded-[9px] overflow-hidden border-[1.5px] border-[#232721]/20 dark:border-[#3D443B] bg-black/5 group block"
                  aria-label="View daily selfie"
                >
                  <img
                    src={selfieUrl}
                    alt={`Daily selfie for ${displayDate}`}
                    loading="lazy"
                    decoding="async"
                    className="w-full h-full object-cover block group-hover:scale-[1.02] transition-transform duration-300"
                  />
                  <span className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/65 via-black/25 to-transparent px-2.5 py-2 text-left">
                    <span className="font-handwritten text-[15px] font-semibold text-white">
                      {displayDate}
                    </span>
                  </span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={triggerSelfiePick}
                  className="w-full h-full rounded-[9px] zine-dashed bg-paper-bg flex flex-col items-center justify-center gap-2 p-3 text-center hover:bg-rail-blush/40 transition-colors cursor-pointer"
                >
                  <SolarDuotone.Camera className="w-8 h-8 text-[#E05A7A]" />
                  <span className="text-[12px] font-bold text-ink">
                    Tap to add today&apos;s selfie
                  </span>
                </button>
              )}
            </div>
          </section>
        )}

        {/* RIGHT BOX: DAY PHOTOS COLLAGE */}
        {showPhotos && (
          <section className="relative rounded-[14px] bg-card-surface zine-border zine-shadow p-3 sm:p-4 flex flex-col gap-2.5">
            <div className="min-h-[28px] flex items-center justify-between gap-2 min-w-0">
              <div className="flex items-center gap-1.5 min-w-0">
                <SolarDuotone.Gallery className="w-5 h-5 text-[#EA7C30] shrink-0" />
                <span className="text-sm font-semibold text-ink whitespace-nowrap">
                  Photos
                </span>
                <span className="text-xs tabular-nums opacity-65 shrink-0">
                  {photos.length}/4
                </span>
              </div>

              {photos.length > 0 && photos.length < 4 && !isUploadingPhoto && (
                <button
                  type="button"
                  onClick={() => photosInputRef.current?.click()}
                  className="inline-flex items-center gap-1 rounded-full bg-marigold text-on-marigold zine-border px-2.5 py-1 text-xs font-medium hover:opacity-90 shrink-0 whitespace-nowrap"
                >
                  <SolarLinear.Plus className="w-3.5 h-3.5" />
                  <span>Add</span>
                </button>
              )}
            </div>

            <div className="relative aspect-square w-full rounded-[14px] border-[1.5px] border-[#232721]/20 dark:border-[#333931] bg-[#F5F2EA] dark:bg-[#161915] p-1.5 overflow-hidden">
              {isUploadingPhoto && (
                <div className="absolute inset-0 z-20 bg-card-surface/80 backdrop-blur-xs flex flex-col items-center justify-center gap-2 rounded-[12px]">
                  <SolarLinear.Spinner className="w-6 h-6 animate-spin text-[#EA7C30]" />
                  <span className="text-[11px] font-bold text-ink">
                    Saving photos...
                  </span>
                </div>
              )}

              {photos.length === 0 ? (
                <button
                  type="button"
                  onClick={() => photosInputRef.current?.click()}
                  className="w-full h-full rounded-[9px] zine-dashed bg-paper-bg flex flex-col items-center justify-center gap-2 p-3 text-center hover:bg-rail-butter/45 transition-colors cursor-pointer"
                >
                  <SolarDuotone.Gallery className="w-8 h-8 text-[#EA7C30]" />
                  <span className="text-[12px] font-bold text-ink">
                    Add up to 4 photos of your day
                  </span>
                </button>
              ) : photos.length === 1 ? (
                <button
                  type="button"
                  onClick={() => setGalleryIndex(0)}
                  className="relative w-full h-full rounded-[9px] overflow-hidden border-[1.5px] border-[#232721]/20 dark:border-[#3D443B] bg-black/5 block group"
                >
                  <img
                    src={photos[0].url}
                    alt={photos[0].caption || "Day photo 1"}
                    loading="lazy"
                    decoding="async"
                    className="w-full h-full object-cover block group-hover:scale-[1.02] transition-transform duration-300"
                  />
                </button>
              ) : photos.length === 2 ? (
                <div className="w-full h-full grid grid-cols-2 gap-1.5">
                  {photos.slice(0, 2).map((p, idx) => (
                    <button
                      key={p.key}
                      type="button"
                      onClick={() => setGalleryIndex(idx)}
                      className="relative w-full h-full rounded-[9px] overflow-hidden border-[1.5px] border-[#232721]/20 dark:border-[#3D443B] bg-black/5 group block"
                    >
                      <img
                        src={p.url}
                        alt={p.caption || `Day photo ${idx + 1}`}
                        loading="lazy"
                        decoding="async"
                        className="w-full h-full object-cover block group-hover:scale-[1.03] transition-transform duration-300"
                      />
                    </button>
                  ))}
                </div>
              ) : photos.length === 3 ? (
                <div className="w-full h-full grid grid-cols-2 grid-rows-2 gap-1.5">
                  <button
                    type="button"
                    onClick={() => setGalleryIndex(0)}
                    className="row-span-2 relative w-full h-full rounded-[9px] overflow-hidden border-[1.5px] border-[#232721]/20 dark:border-[#3D443B] bg-black/5 group block"
                  >
                    <img
                      src={photos[0].url}
                      alt={photos[0].caption || "Day photo 1"}
                      loading="lazy"
                      decoding="async"
                      className="w-full h-full object-cover block group-hover:scale-[1.03] transition-transform duration-300"
                    />
                  </button>
                  {photos.slice(1, 3).map((p, idx) => (
                    <button
                      key={p.key}
                      type="button"
                      onClick={() => setGalleryIndex(idx + 1)}
                      className="relative w-full h-full rounded-[9px] overflow-hidden border-[1.5px] border-[#232721]/20 dark:border-[#3D443B] bg-black/5 group block"
                    >
                      <img
                        src={p.url}
                        alt={p.caption || `Day photo ${idx + 2}`}
                        loading="lazy"
                        decoding="async"
                        className="w-full h-full object-cover block group-hover:scale-[1.03] transition-transform duration-300"
                      />
                    </button>
                  ))}
                </div>
              ) : (
                <div className="w-full h-full grid grid-cols-2 grid-rows-2 gap-1.5">
                  {photos.slice(0, 4).map((p, idx) => (
                    <button
                      key={p.key}
                      type="button"
                      onClick={() => setGalleryIndex(idx)}
                      className="relative w-full h-full rounded-[9px] overflow-hidden border-[1.5px] border-[#232721]/20 dark:border-[#3D443B] bg-black/5 group block"
                    >
                      <img
                        src={p.url}
                        alt={p.caption || `Day photo ${idx + 1}`}
                        loading="lazy"
                        decoding="async"
                        className="w-full h-full object-cover block group-hover:scale-[1.03] transition-transform duration-300"
                      />
                    </button>
                  ))}
                </div>
              )}
            </div>
          </section>
        )}
      </div>

      {/* MOBILE SELFIE CHOICE BOTTOM SHEET */}
      <AnimatePresence>
        {mobileSelfieChoiceOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setMobileSelfieChoiceOpen(false)}
            className="fixed inset-0 z-50 flex items-end justify-center bg-black/45 backdrop-blur-xs p-4"
            role="dialog"
            aria-modal="true"
            aria-label="Add daily selfie"
          >
            <motion.div
              initial={{ y: 40, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: 40, opacity: 0 }}
              transition={{ duration: 0.2, ease: SILKY_EASE }}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-sm rounded-[18px] zine-border zine-shadow bg-card-surface p-5 flex flex-col gap-3"
            >
              <div className="flex items-center justify-between">
                <span className="font-headline text-[19px] font-bold text-ink">
                  Add Daily Selfie
                </span>
                <button
                  type="button"
                  onClick={() => setMobileSelfieChoiceOpen(false)}
                  className="w-8 h-8 rounded-full zine-border bg-paper-bg flex items-center justify-center"
                >
                  <SolarLinear.Close className="w-4 h-4" />
                </button>
              </div>

              <button
                type="button"
                onClick={() => {
                  setMobileSelfieChoiceOpen(false);
                  selfieCameraInputRef.current?.click();
                }}
                className="w-full rounded-[12px] zine-border zine-shadow-sm bg-forest text-on-forest px-4 py-3 text-[14px] font-bold flex items-center justify-center gap-2.5"
              >
                <SolarLinear.Camera className="w-4 h-4" />
                <span>Take Live Photo</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setMobileSelfieChoiceOpen(false);
                  selfieGalleryInputRef.current?.click();
                }}
                className="w-full rounded-[12px] zine-border zine-shadow-sm bg-paper-bg text-ink px-4 py-3 text-[14px] font-bold flex items-center justify-center gap-2.5"
              >
                <SolarLinear.Gallery className="w-4 h-4" />
                <span>Choose from Gallery</span>
              </button>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* FULLSCREEN SELFIE LIGHTBOX */}
      <AnimatePresence>
        {selfieLightboxOpen && selfieUrl && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2, ease: SILKY_EASE }}
            onClick={() => setSelfieLightboxOpen(false)}
            className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm"
            role="dialog"
            aria-modal="true"
            aria-label="Daily selfie preview"
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.96 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.96 }}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-lg rounded-[14px] zine-border zine-shadow bg-card-surface p-4 flex flex-col gap-3 text-ink"
            >
              <div className="flex items-center justify-between">
                <span className="font-handwritten text-[18px] font-semibold text-handwritten-ink">
                  Daily Selfie · {displayDate}
                </span>
                <button
                  type="button"
                  onClick={() => setSelfieLightboxOpen(false)}
                  aria-label="Close selfie preview"
                  className="w-8 h-8 rounded-full zine-border bg-paper-bg flex items-center justify-center"
                >
                  <SolarLinear.Close className="w-4 h-4" />
                </button>
              </div>

              <div className="rounded-[10px] zine-border overflow-hidden bg-paper-bg max-h-[65vh] flex items-center justify-center">
                <img
                  src={selfieUrl}
                  alt={`Daily selfie for ${displayDate}`}
                  className="max-h-[65vh] w-auto object-contain"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => {
                    setSelfieLightboxOpen(false);
                    triggerSelfiePick();
                  }}
                  className="inline-flex items-center gap-1.5 rounded-full zine-border zine-shadow-sm bg-paper-bg px-4 py-2 text-[12px] font-bold hover:bg-rail-butter"
                >
                  <SolarLinear.Refresh className="w-3.5 h-3.5" />
                  <span>Change Photo</span>
                </button>
                <button
                  type="button"
                  onClick={async () => {
                    setSelfieLightboxOpen(false);
                    await onDeleteSelfie();
                  }}
                  className="inline-flex items-center gap-1.5 rounded-full zine-border zine-shadow-sm bg-rail-blush text-ink px-4 py-2 text-[12px] font-bold hover:opacity-85"
                >
                  <SolarLinear.Trash className="w-3.5 h-3.5" />
                  <span>Delete</span>
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* PHOTO GALLERY LIGHTBOX */}
      <AnimatePresence>
        {activeGalleryPhoto && galleryIndex !== null && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2, ease: SILKY_EASE }}
            onClick={() => setGalleryIndex(null)}
            className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm"
            role="dialog"
            aria-modal="true"
            aria-label="Day photos gallery"
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.96 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.96 }}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-2xl rounded-[14px] zine-border zine-shadow bg-card-surface p-4 flex flex-col gap-3 text-ink"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-[12px] font-bold text-muted-ink tabular-nums">
                  Photo {galleryIndex + 1} of {photos.length} · {displayDate}
                </span>
                <button
                  type="button"
                  onClick={() => setGalleryIndex(null)}
                  aria-label="Close gallery"
                  className="w-8 h-8 rounded-full zine-border bg-paper-bg flex items-center justify-center"
                >
                  <SolarLinear.Close className="w-4 h-4" />
                </button>
              </div>

              <div className="relative rounded-[10px] zine-border overflow-hidden bg-paper-bg h-[48vh] sm:h-[58vh] flex items-center justify-center">
                <img
                  src={activeGalleryPhoto.url}
                  alt={activeGalleryPhoto.caption || "Day photo"}
                  className="max-h-full max-w-full object-contain"
                />

                {photos.length > 1 && (
                  <>
                    <button
                      type="button"
                      onClick={() =>
                        setGalleryIndex(
                          (galleryIndex - 1 + photos.length) % photos.length
                        )
                      }
                      aria-label="Previous photo"
                      className="absolute left-2.5 top-1/2 -translate-y-1/2 w-9 h-9 rounded-full zine-border bg-card-surface/95 flex items-center justify-center hover:bg-marigold"
                    >
                      <SolarLinear.ChevronLeft className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setGalleryIndex((galleryIndex + 1) % photos.length)
                      }
                      aria-label="Next photo"
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 w-9 h-9 rounded-full zine-border bg-card-surface/95 flex items-center justify-center hover:bg-marigold"
                    >
                      <SolarLinear.ChevronRight className="w-4 h-4" />
                    </button>
                  </>
                )}
              </div>

              {/* Dots if > 1 */}
              {photos.length > 1 && (
                <div className="flex items-center justify-center gap-1.5">
                  {photos.map((p, i) => (
                    <button
                      key={p.key}
                      type="button"
                      onClick={() => setGalleryIndex(i)}
                      aria-label={`View photo ${i + 1}`}
                      className={`h-2 rounded-full transition-all ${
                        i === galleryIndex
                          ? "w-5 bg-forest"
                          : "w-2 bg-paper-grid"
                      }`}
                    />
                  ))}
                </div>
              )}

              {/* Editable 1-line caption */}
              <input
                key={activeGalleryPhoto.key}
                type="text"
                defaultValue={activeGalleryPhoto.caption || ""}
                onBlur={(e) =>
                  onUpdatePhotoCaption(activeGalleryPhoto.key, e.target.value)
                }
                placeholder="Write a short caption for this photo..."
                className="w-full rounded-[10px] zine-border bg-paper-bg px-3.5 py-2 text-[13px] text-ink placeholder:text-muted-ink focus:outline-none"
              />

              <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                {photos.length < 4 ? (
                  <button
                    type="button"
                    onClick={() => photosInputRef.current?.click()}
                    className="inline-flex items-center gap-1.5 rounded-full zine-border zine-shadow-sm bg-marigold text-on-marigold px-4 py-2 text-[12px] font-bold"
                  >
                    <SolarLinear.Plus className="w-3.5 h-3.5" />
                    <span>Add More</span>
                  </button>
                ) : (
                  <span />
                )}

                <button
                  type="button"
                  onClick={async () => {
                    const keyToDelete = activeGalleryPhoto.key;
                    const nextLen = photos.length - 1;
                    if (nextLen <= 0) {
                      setGalleryIndex(null);
                    } else if (galleryIndex >= nextLen) {
                      setGalleryIndex(nextLen - 1);
                    }
                    await onDeletePhoto(keyToDelete);
                  }}
                  className="inline-flex items-center gap-1.5 rounded-full zine-border zine-shadow-sm bg-rail-blush text-ink px-4 py-2 text-[12px] font-bold hover:opacity-85"
                >
                  <SolarLinear.Trash className="w-3.5 h-3.5" />
                  <span>Delete Photo</span>
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
