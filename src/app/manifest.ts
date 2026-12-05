import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Selflog — Private Life Book",
    short_name: "Selflog",
    description:
      "Close today peacefully, save one memory, and talk out tomorrow's plan—all in 2 minutes before sleep.",
    start_url: "/home",
    display: "standalone",
    background_color: "#FDFBF7",
    theme_color: "#F7C59F",
    icons: [
      {
        src: "/icons/icon-192.png",
        sizes: "192x192",
        type: "image/png",
      },
      {
        src: "/icons/icon-512.png",
        sizes: "512x512",
        type: "image/png",
      },
    ],
  };
}
