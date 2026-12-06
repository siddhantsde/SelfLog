import type { Metadata, Viewport } from "next";
import { Courier_Prime, Plus_Jakarta_Sans, Caveat, Kalam } from "next/font/google";
import "./globals.css";
import { AppProviders } from "@/components/providers/AppProviders";

const courierPrime = Courier_Prime({
  subsets: ["latin"],
  weight: ["400", "700"],
  variable: "--font-courier-prime",
  display: "swap",
});

const plusJakartaSans = Plus_Jakarta_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-plus-jakarta",
  display: "swap",
});

const caveat = Caveat({
  subsets: ["latin"],
  weight: ["600"],
  variable: "--font-caveat",
  display: "swap",
});

const kalam = Kalam({
  subsets: ["latin"],
  weight: ["400", "700"],
  variable: "--font-kalam",
  display: "swap",
});

export const metadata: Metadata = {
  title: "Selflog — Private Life Book & Night Journal",
  description:
    "Close today peacefully, save one memory, and talk out tomorrow's plan—all in 2 minutes before sleep.",
  appleWebApp: {
    capable: true,
    title: "Selflog",
    statusBarStyle: "default",
  },
  icons: {
    apple: "/icons/apple-touch-icon.png",
    icon: [
      { url: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
      { url: "/icons/icon-512.png", sizes: "512x512", type: "image/png" },
    ],
  },
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#F7F6EE" },
    { media: "(prefers-color-scheme: dark)", color: "#141512" },
  ],
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${courierPrime.variable} ${plusJakartaSans.variable} ${caveat.variable} ${kalam.variable}`}
      suppressHydrationWarning
    >
      <body className="antialiased selection:bg-[#F4CE65] selection:text-[#232721]">
        <AppProviders>{children}</AppProviders>
      </body>
    </html>
  );
}
