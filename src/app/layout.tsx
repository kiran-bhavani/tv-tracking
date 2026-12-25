import type { Metadata, Viewport } from "next";
import { Inter, JetBrains_Mono } from "next/font/google";
import { Analytics } from "@vercel/analytics/next";
import { SpeedInsights } from "@vercel/speed-insights/next";
import { AuthProvider } from '@/contexts/AuthContext';
import BottomNav from "@/components/BottomNav";
import OnboardingGuard from "@/components/OnboardingGuard";
import OfflineBanner from "@/components/OfflineBanner";
import GeoProvider from "@/components/GeoProvider";
import ToastProvider from "@/components/ui/ToastProvider";
import ServiceWorkerRegistrar from "@/components/ServiceWorkerRegistrar";
import TVFocusProvider from "@/components/TVFocusProvider";
import "./globals.css";

const inter = Inter({ subsets: ["latin"], weight: ["400", "500", "600", "700", "800"], variable: '--font-inter' });
const jetbrainsMono = JetBrains_Mono({ subsets: ["latin"], weight: ["500", "600", "700"], variable: '--font-jetbrains' });

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: dark)", color: "#0D0E13" },
    { media: "(prefers-color-scheme: light)", color: "#F6F7FA" },
  ],
  width: "device-width",
  initialScale: 1,
};

export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL || 'https://bingepulse.vercel.app'),
  title: {
    default: "BingePulse — Track Shows, Movies & Premieres",
    template: "%s | BingePulse",
  },
  description: "Your smart TV & movie companion. Track episodes, get premiere alerts, and share watchlists across mobile, desktop, and TV.",
  keywords: ["tv tracker", "tv show tracker", "movie tracker", "watchlist", "episode tracker", "premiere alerts", "bingepulse"],
  manifest: "/manifest.json",
  appleWebApp: {
    capable: true,
    statusBarStyle: "black-translucent",
    title: "BingePulse",
  },
  applicationName: "BingePulse",
  openGraph: {
    type: "website",
    title: "BingePulse — Track Every Episode. Never Miss a Premiere.",
    description: "Your smart TV & movie companion. Track episodes, get premiere alerts, and share watchlists across mobile, desktop, and TV.",
    siteName: "BingePulse",
    images: [{ url: '/og-image.png', width: 1200, height: 630, alt: 'BingePulse — Track Every Episode. Never Miss a Premiere.' }],
  },
  twitter: {
    card: "summary_large_image",
    title: "BingePulse — Track Every Episode. Never Miss a Premiere.",
    description: "Your smart TV & movie companion. Track episodes, get premiere alerts, and share watchlists across mobile, desktop, and TV.",
    images: ['/og-image.png'],
  },
};

const COLOR_SCHEME_INIT_SCRIPT = `(() => {
  try {
    const stored = localStorage.getItem('bingepulse-color-scheme') || 'dark';
    const content = stored === 'system' ? 'light dark' : (stored === 'light' ? 'light' : 'dark');
    const meta = document.querySelector('meta[name="color-scheme"]');
    if (meta) meta.setAttribute('content', content);
  } catch {}
})();`;

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <meta name="color-scheme" content="dark" />
        <script dangerouslySetInnerHTML={{ __html: COLOR_SCHEME_INIT_SCRIPT }} />
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        {/* Material Symbols variable icon font axes are not exposed via next/font/google */}
        {/* eslint-disable-next-line @next/next/no-page-custom-font */}
        <link
          href="https://fonts.googleapis.com/css2?family=Material+Symbols+Rounded:opsz,wght,FILL,GRAD@20..48,100..700,0..1,-50..200&display=swap"
          rel="stylesheet"
        />
      </head>
      <body className={`${inter.variable} ${jetbrainsMono.variable} font-sans min-h-screen flex flex-col bg-[var(--md-sys-color-background)] text-[var(--md-sys-color-on-surface)] selection:bg-[var(--md-sys-color-primary-container)] selection:text-[var(--md-sys-color-on-primary-fixed)]`}>
        {/* Ambient Cinema Room Warm Amber Glow */}
        <div aria-hidden="true" className="fixed inset-0 pointer-events-none ambient-bloom-amber z-0" />
        <AuthProvider>
          <GeoProvider>
            <OfflineBanner />
            <OnboardingGuard>
              <TVFocusProvider>
                <main className="relative z-10 flex-1 min-w-0">
                  {children}
                </main>
                <BottomNav />
                <ToastProvider />
                <ServiceWorkerRegistrar />
                <Analytics />
                <SpeedInsights />
              </TVFocusProvider>
            </OnboardingGuard>
          </GeoProvider>
        </AuthProvider>
      </body>
    </html>
  );
}
