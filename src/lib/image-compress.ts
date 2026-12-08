export type ImageCompressPreset = "avatar" | "selfie" | "photo";

const PRESET_CONFIG: Record<
  ImageCompressPreset,
  { maxDim: number; targetKB: number; hardCapKB: number }
> = {
  avatar: { maxDim: 320, targetKB: 30, hardCapKB: 45 },
  selfie: { maxDim: 768, targetKB: 65, hardCapKB: 90 },
  photo: { maxDim: 1080, targetKB: 85, hardCapKB: 120 },
};

async function loadImageSource(file: File): Promise<{
  width: number;
  height: number;
  draw: (ctx: CanvasRenderingContext2D, w: number, h: number) => void;
  cleanup: () => void;
}> {
  // Prefer createImageBitmap because modern mobile browsers automatically apply EXIF orientation
  if (typeof createImageBitmap === "function") {
    try {
      const bitmap = await createImageBitmap(file);
      return {
        width: bitmap.width,
        height: bitmap.height,
        draw: (ctx, w, h) => ctx.drawImage(bitmap, 0, 0, w, h),
        cleanup: () => bitmap.close(),
      };
    } catch {
      // Fallback to FileReader -> Image below
    }
  }

  const dataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () =>
      typeof reader.result === "string"
        ? resolve(reader.result)
        : reject(new Error("Could not read file."));
    reader.onerror = () => reject(new Error("Could not read file."));
    reader.readAsDataURL(file);
  });

  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error("Could not decode image."));
    image.src = dataUrl;
  });

  return {
    width: img.naturalWidth || img.width,
    height: img.naturalHeight || img.height,
    draw: (ctx, w, h) => ctx.drawImage(img, 0, 0, w, h),
    cleanup: () => {},
  };
}

function encodeCanvas(
  canvas: HTMLCanvasElement,
  mimeType: string,
  quality: number
): Promise<Blob | null> {
  return new Promise((resolve) => canvas.toBlob(resolve, mimeType, quality));
}

async function encodeSmartWebpOrJpeg(
  canvas: HTMLCanvasElement,
  quality: number
): Promise<{ blob: Blob; mime: "image/webp" | "image/jpeg"; ext: "webp" | "jpg" }> {
  const webpBlob = await encodeCanvas(canvas, "image/webp", quality);
  if (webpBlob && webpBlob.type === "image/webp") {
    return { blob: webpBlob, mime: "image/webp", ext: "webp" };
  }
  const jpegBlob = await encodeCanvas(canvas, "image/jpeg", quality);
  if (!jpegBlob) {
    throw new Error("Image encoding failed.");
  }
  return { blob: jpegBlob, mime: "image/jpeg", ext: "jpg" };
}

/**
 * Smart WebP + Adaptive Multi-Pass Compression:
 * - avatar: max 320px, target <= 30KB (hard cap 45KB)
 * - selfie: max 768px, target <= 65KB (hard cap 90KB)
 * - photo:  max 1080px, target <= 85KB (hard cap 120KB)
 * Automatically strips EXIF metadata via canvas redraw.
 */
export async function compressImageToWebp(
  file: File,
  presetOrMaxWidth: ImageCompressPreset | number = "photo"
): Promise<File> {
  const config =
    typeof presetOrMaxWidth === "string"
      ? PRESET_CONFIG[presetOrMaxWidth]
      : presetOrMaxWidth <= 360
      ? { ...PRESET_CONFIG.avatar, maxDim: presetOrMaxWidth }
      : presetOrMaxWidth <= 800
      ? { ...PRESET_CONFIG.selfie, maxDim: presetOrMaxWidth }
      : { ...PRESET_CONFIG.photo, maxDim: Math.min(presetOrMaxWidth, 1080) };

  const targetBytes = config.targetKB * 1024;
  const hardCapBytes = config.hardCapKB * 1024;

  try {
    const source = await loadImageSource(file);
    try {
      const largestSide = Math.max(source.width, source.height);
      const scale = largestSide > config.maxDim ? config.maxDim / largestSide : 1;
      let targetWidth = Math.max(1, Math.round(source.width * scale));
      let targetHeight = Math.max(1, Math.round(source.height * scale));

      const canvas = document.createElement("canvas");
      const drawAt = (w: number, h: number) => {
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext("2d");
        if (!ctx) throw new Error("Canvas context unavailable.");
        source.draw(ctx, w, h);
      };

      drawAt(targetWidth, targetHeight);

      // Pass 1: 0.74 quality
      let best = await encodeSmartWebpOrJpeg(canvas, 0.74);

      // Pass 2: Step quality down if above targetBytes
      if (best.blob.size > targetBytes) {
        for (const q of [0.6, 0.48, 0.38]) {
          best = await encodeSmartWebpOrJpeg(canvas, q);
          if (best.blob.size <= targetBytes) break;
        }
      }

      // Pass 3: Scale dimensions down once by 0.82x if still above hardCapBytes
      if (best.blob.size > hardCapBytes) {
        targetWidth = Math.max(1, Math.round(targetWidth * 0.82));
        targetHeight = Math.max(1, Math.round(targetHeight * 0.82));
        drawAt(targetWidth, targetHeight);
        best = await encodeSmartWebpOrJpeg(canvas, 0.5);
      }

      return new File([best.blob], `image.${best.ext}`, {
        type: best.mime,
      });
    } finally {
      source.cleanup();
    }
  } catch (err) {
    if (file.size <= 5 * 1024 * 1024) {
      return file;
    }
    throw err;
  }
}
