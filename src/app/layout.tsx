import type { Metadata, Viewport } from "next";
import { Outfit } from "next/font/google";
import { AuthProvider } from '@/contexts/AuthContext';
import BottomNav from "@/components/BottomNav";
import OnboardingGuard from "@/components/OnboardingGuard";
import OfflineBanner from "@/components/OfflineBanner";
import GeoProvider from "@/components/GeoProvider";
import "./globals.css";

const outfit = Outfit({ subsets: ["latin"], variable: '--font-outfit' });

export const viewport: Viewport = {
  themeColor: "#0a0a0a",
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
};

export const metadata: Metadata = {
  metadataBase: new URL('https://tv-tracking-gnpk.vercel.app'),
  title: {
    default: "BingePulse — TV & Movie Tracker",
    template: "%s | BingePulse",
  },
  description: "Track your favorite TV shows and movies. Mark episodes as watched, discover new content, and share lists with friends.",
  keywords: ["tv tracker", "tv show tracker", "movie tracker", "watchlist", "episode tracker", "bingepulse"],
  manifest: "/manifest.json",
  appleWebApp: {
    capable: true,
    statusBarStyle: "default",
    title: "BingePulse",
  },
  applicationName: "TV Time Tracker",
  openGraph: {
    type: "website",
    title: "TV Time Tracker",
    description: "Track your favorite TV shows and movies.",
    siteName: "TV Time Tracker",
    images: [{ url: '/og-image.png', width: 1200, height: 630, alt: 'TV Time Tracker' }],
  },
  twitter: {
    card: "summary_large_image",
    title: "TV Time Tracker",
    description: "Track your favorite TV shows and movies.",
    images: ['/og-image.png'],
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="dark">
      <head>
        <link href="https://fonts.googleapis.com/css2?family=Material+Symbols+Rounded:opsz,wght,FILL,GRAD@20..48,100..700,0..1,-50..200" rel="stylesheet" />
      </head>
      <body className={`${outfit.variable} font-sans min-h-full flex flex-col bg-background text-[var(--md-sys-color-on-surface)]`}>
        <AuthProvider>
          <GeoProvider>
            <OfflineBanner />
            <OnboardingGuard>
              <main className="flex-1">
                {children}
              </main>
              <BottomNav />
            </OnboardingGuard>
          </GeoProvider>
        </AuthProvider>
      </body>
    </html>
  );
}
