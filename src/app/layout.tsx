import type { Metadata, Viewport } from "next";
import { Inter, Shantell_Sans } from "next/font/google";
import "./globals.css";
import { AppProviders } from "@/components/providers/AppProviders";

const inter = Inter({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-inter",
  display: "swap",
});

const shantellSans = Shantell_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-shantell-sans",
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
  themeColor: "#F7F6EE",
  colorScheme: "light",
};

const THEME_INIT_SCRIPT = `
(function() {
  try {
    var stored = localStorage.getItem('selflog_theme');
    var isDark = stored === 'dark';
    var root = document.documentElement;
    if (isDark) {
      root.classList.add('dark');
      root.style.colorScheme = 'dark';
    } else {
      root.classList.remove('dark');
      root.style.colorScheme = 'light only';
    }
    var csMeta = document.querySelector('meta[name="color-scheme"]');
    if (!csMeta) {
      csMeta = document.createElement('meta');
      csMeta.name = 'color-scheme';
      document.head.appendChild(csMeta);
    }
    csMeta.content = isDark ? 'dark' : 'light only';

    var tcMeta = document.querySelector('meta[name="theme-color"]');
    if (!tcMeta) {
      tcMeta = document.createElement('meta');
      tcMeta.name = 'theme-color';
      document.head.appendChild(tcMeta);
    }
    tcMeta.content = isDark ? '#121411' : '#F7F6EE';
  } catch (e) {}
})();
`;

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${inter.variable} ${shantellSans.variable}`}
      suppressHydrationWarning
    >
      <head>
        <meta name="color-scheme" content="light only" />
        <script dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT }} />
      </head>
      <body className="antialiased selection:bg-[#F4CE65] selection:text-[#232721]">
        <AppProviders>{children}</AppProviders>
      </body>
    </html>
  );
}
