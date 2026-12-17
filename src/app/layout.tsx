import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import {
  ThemeProvider,
  themeInitScript,
} from "@/components/theme/ThemeProvider";
import {
  LanguageProvider,
  languageInitScript,
} from "@/components/language/LanguageProvider";
import PreferencesSync from "@/components/settings/PreferencesSync";
import PwaRegister from "@/components/PwaRegister";
import SplashScreen from "@/components/SplashScreen";
import MotionProvider from "@/components/motion/MotionProvider";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  metadataBase: new URL("https://ruet-premier-league.vercel.app"),
  title: "RPL Tournament Management System",
  description:
    "RPL (RUET Premier League) — role-based tournament management system",
  // Link preview (WhatsApp/Facebook/Messenger/Twitter): pasting the
  // site link shows the RPL card from public/og.png (1200×630 PNG —
  // SVG previews do not render on WhatsApp).
  openGraph: {
    title: "RUET Premier League — RPL",
    description:
      "Tournaments, teams, live scores and the points table — টুর্নামেন্ট, টিম আর লাইভ স্কোর, সব এক জায়গায়।",
    url: "https://ruet-premier-league.vercel.app",
    siteName: "RUET Premier League",
    locale: "bn_BD",
    alternateLocale: ["en_US"],
    type: "website",
    images: [
      {
        url: "/og.png",
        width: 1200,
        height: 630,
        alt: "RUET Premier League — RPL",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "RUET Premier League — RPL",
    description:
      "Tournaments, teams, live scores and the points table — টুর্নামেন্ট, টিম আর লাইভ স্কোর, সব এক জায়গায়।",
    images: ["/og.png"],
  },
  // Phase 11 (PWA): the manifest itself comes from app/manifest.ts
  // (linked automatically by Next); icons + apple touch icon here.
  icons: {
    icon: [
      { url: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
      { url: "/icons/icon-512.png", sizes: "512x512", type: "image/png" },
    ],
    apple: [
      {
        url: "/icons/apple-touch-icon.png",
        sizes: "180x180",
        type: "image/png",
      },
    ],
  },
  appleWebApp: {
    capable: true,
    title: "RPL",
    statusBarStyle: "black-translucent",
  },
};

export const viewport: Viewport = {
  themeColor: "#0A1931",
  width: "device-width",
  initialScale: 1,
  // Lets env(safe-area-inset-*) work on notched phones / installed PWA;
  // shells pad their fixed bottom bars with it (DESIGN-SPEC.md §4).
  viewportFit: "cover",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="bn"
      data-theme="dark"
      suppressHydrationWarning
      className={`${geistSans.variable} ${geistMono.variable} dark h-full antialiased`}
    >
      <head>
        {/* Apply saved theme (default: dark) before first paint */}
        <script dangerouslySetInnerHTML={{ __html: themeInitScript }} />
        {/* Apply saved language (default: Bangla) before first paint */}
        <script dangerouslySetInnerHTML={{ __html: languageInitScript }} />
      </head>
      <body className="flex min-h-full flex-col bg-background text-foreground">
        <ThemeProvider>
          <LanguageProvider>
            <MotionProvider>
            {/* Phase 4: apply the server-saved theme/language once,
                when API tokens exist. Renders nothing. */}
            <PreferencesSync />
            {/* Phase 11: register the service worker (production
                only). Renders nothing. */}
            <PwaRegister />
            {/* Animated splash: once per app session, over the first
                screen (the phone's static PWA splash cannot animate). */}
              <SplashScreen />
              {children}
            </MotionProvider>
          </LanguageProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
