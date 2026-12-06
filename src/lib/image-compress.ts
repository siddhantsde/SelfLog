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

/**
 * Compresses mobile/desktop photos reliably to JPEG (max 1200px, 0.82 quality).
 * Falls back to the original file if under 5MB and canvas compression fails.
 */
export async function compressImageToWebp(
  file: File,
  maxWidth = 1200
): Promise<File> {
  try {
    const source = await loadImageSource(file);
    try {
      const largestSide = Math.max(source.width, source.height);
      const scale = largestSide > maxWidth ? maxWidth / largestSide : 1;
      const targetWidth = Math.max(1, Math.round(source.width * scale));
      const targetHeight = Math.max(1, Math.round(source.height * scale));

      const canvas = document.createElement("canvas");
      canvas.width = targetWidth;
      canvas.height = targetHeight;

      const ctx = canvas.getContext("2d");
      if (!ctx) {
        throw new Error("Canvas context unavailable.");
      }
      source.draw(ctx, targetWidth, targetHeight);

      const blob = await new Promise<Blob | null>((resolve) =>
        canvas.toBlob(resolve, "image/jpeg", 0.82)
      );

      if (!blob) {
        throw new Error("JPEG encoding failed.");
      }

      return new File([blob], "daily-photo.jpg", {
        type: "image/jpeg",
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
