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
import SyncStatusBanner from "@/components/SyncStatusBanner";
import IconA11y from "@/components/IconA11y";
import "./globals.css";

const inter = Inter({ subsets: ["latin"], weight: ["400", "500", "600", "700", "800"], variable: '--font-inter' });
const jetbrainsMono = JetBrains_Mono({ subsets: ["latin"], weight: ["500", "600", "700"], variable: '--font-jetbrains' });

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: dark)", color: "#08111F" },
    { media: "(prefers-color-scheme: light)", color: "#F3F7FB" },
  ],
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL || 'https://bingepulse.vercel.app'),
  title: {
    default: "BingePulse — Track Shows, Movies & Premieres",
    template: "%s | BingePulse",
  },
  description: "Your smart TV & movie companion. Track episodes, get in-app airing reminders, and share watchlists across mobile, desktop, and TV.",
  keywords: ["tv tracker", "tv show tracker", "movie tracker", "watchlist", "episode tracker", "airing reminders", "bingepulse"],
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
    description: "Your smart TV & movie companion. Track episodes, get in-app airing reminders, and share watchlists across mobile, desktop, and TV.",
    siteName: "BingePulse",
    images: [{ url: '/og-image.png', width: 1200, height: 630, alt: 'BingePulse — Track Every Episode. Never Miss a Premiere.' }],
  },
  twitter: {
    card: "summary_large_image",
    title: "BingePulse — Track Every Episode. Never Miss a Premiere.",
    description: "Your smart TV & movie companion. Track episodes, get in-app airing reminders, and share watchlists across mobile, desktop, and TV.",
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
        {/* Subset keeps icon payload small; display=swap avoids invisible-icon FOIT */}
        {/* eslint-disable-next-line @next/next/no-page-custom-font */}
        <link
          href="https://fonts.googleapis.com/css2?family=Material+Symbols+Rounded:opsz,wght,FILL,GRAD@24,400,0,0&icon_names=add,arrow_back,arrow_forward,auto_awesome,block,bolt,book,bookmark_add,bookmark_added,bookmark_remove,calendar_add_on,calendar_month,casino,chat,check,check_circle,chevron_left,chevron_right,close,content_copy,contrast,delete,done_all,download,edit,emoji_events,error,event_available,expand_less,expand_more,explore,filter_list,gif_box,grid_view,group,history,history_edu,info,install_mobile,key,local_fire_department,logout,menu_book,more_vert,movie,notifications,notifications_active,open_in_new,palette,pause_circle,person,person_off,pie_chart,play_arrow,playlist_add,playlist_remove,privacy_tip,progress_activity,public,replay,schedule,search,search_off,send,settings,share,skip_next,smart_display,sort,speed,star,star_half,sticky_note_2,sync,table_chart,task_alt,trending_up,tune,tv,unfold_more,upload,verified,view_agenda,visibility,visibility_off,workspace_premium&display=swap"
          rel="stylesheet"
        />
      </head>
      <body className={`${inter.variable} ${jetbrainsMono.variable} font-sans min-h-screen flex flex-col bg-[var(--md-sys-color-background)] text-[var(--md-sys-color-on-surface)] selection:bg-[var(--md-sys-color-primary-container)] selection:text-[var(--md-sys-color-on-primary-fixed)]`}>
        {/* Ambient Cinema Room Warm Amber Glow */}
        <div aria-hidden="true" className="fixed inset-0 pointer-events-none ambient-bloom-amber z-0" />
        <AuthProvider>
          <GeoProvider>
            <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:top-3 focus:left-3 focus:z-[90] focus:px-4 focus:py-2 focus:rounded-full focus:bg-[var(--md-sys-color-primary-container)] focus:text-[var(--md-sys-color-on-primary-fixed)]">
              Skip to content
            </a>
            <IconA11y />
            <OfflineBanner />
            <SyncStatusBanner />
            <OnboardingGuard>
              <TVFocusProvider>
                <main id="main" className="relative z-10 flex-1 min-w-0">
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
