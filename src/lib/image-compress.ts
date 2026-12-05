export async function compressImageToWebp(
  file: File,
  maxWidth = 1600,
  maxBytes = 1024 * 1024
): Promise<File> {
  const objectUrl = URL.createObjectURL(file);

  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const image = new Image();
      image.onload = () => resolve(image);
      image.onerror = () => reject(new Error("Could not decode image."));
      image.src = objectUrl;
    });

    const scale = img.width > maxWidth ? maxWidth / img.width : 1;
    const targetWidth = Math.max(1, Math.round(img.width * scale));
    const targetHeight = Math.max(1, Math.round(img.height * scale));

    const canvas = document.createElement("canvas");
    canvas.width = targetWidth;
    canvas.height = targetHeight;

    const ctx = canvas.getContext("2d");
    if (!ctx) {
      throw new Error("Canvas context unavailable.");
    }
    ctx.drawImage(img, 0, 0, targetWidth, targetHeight);

    const qualities = [0.85, 0.72, 0.58, 0.45];
    let bestBlob: Blob | null = null;

    for (const q of qualities) {
      const blob = await new Promise<Blob | null>((resolve) =>
        canvas.toBlob(resolve, "image/webp", q)
      );
      if (blob) {
        bestBlob = blob;
        if (blob.size <= maxBytes) break;
      }
    }

    if (!bestBlob) {
      bestBlob = await new Promise<Blob | null>((resolve) =>
        canvas.toBlob(resolve, "image/jpeg", 0.8)
      );
    }

    if (!bestBlob) {
      throw new Error("Could not compress image.");
    }

    const ext = bestBlob.type === "image/jpeg" ? "jpg" : "webp";
    return new File([bestBlob], `daily-photo.${ext}`, {
      type: bestBlob.type,
    });
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}
