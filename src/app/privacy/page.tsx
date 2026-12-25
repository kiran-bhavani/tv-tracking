import Link from 'next/link';
import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Privacy Policy',
  description: 'How BingePulse handles your account, watchlist data, and privacy.',
};

export default function PrivacyPage() {
  return (
    <div className="min-h-screen px-4 md:px-8 py-10 max-w-3xl mx-auto pb-28">
      <div className="mb-6">
        <Link
          href="/"
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full liquid-glass-pill text-[13px] font-semibold text-[var(--md-sys-color-on-surface)] hover:bg-[var(--bp-surface-hover)] liquid-spring"
        >
          <span className="material-symbols-rounded text-[18px]" aria-hidden="true">arrow_back</span>
          <span>Back to BingePulse</span>
        </Link>
      </div>

      <article className="glass-tier-1 rounded-[2rem] p-6 sm:p-10 flex flex-col gap-6">
        <header className="border-b border-[var(--bp-divider)] pb-5">
          <h1 className="text-3xl font-extrabold tracking-tight text-[var(--md-sys-color-on-surface)]">
            Privacy Policy
          </h1>
          <p className="text-[13px] text-[var(--md-sys-color-on-surface-variant)] mt-1">
            Last updated: December 19, 2026
          </p>
        </header>

        <section className="space-y-2.5 text-[14px] leading-relaxed text-[var(--md-sys-color-on-surface-variant)]">
          <h2 className="text-[17px] font-bold text-[var(--md-sys-color-on-surface)]">1. Information We Collect</h2>
          <p>
            When you create a BingePulse account (via email or Google Sign-In), we store your authentication email,
            display name, and optional profile photo via Firebase Authentication. Your tracked shows, movies, episode
            progress, ratings, diary entries, and custom lists are stored in Cloud Firestore so they can sync across your
            devices.
          </p>
        </section>

        <section className="space-y-2.5 text-[14px] leading-relaxed text-[var(--md-sys-color-on-surface-variant)]">
          <h2 className="text-[17px] font-bold text-[var(--md-sys-color-on-surface)]">2. Local Storage &amp; Guest Mode</h2>
          <p>
            If you browse as a guest, your watchlist, theme preference, and watch progress stay locally in your
            browser&apos;s storage until you choose to sign in and sync.
          </p>
        </section>

        <section className="space-y-2.5 text-[14px] leading-relaxed text-[var(--md-sys-color-on-surface-variant)]">
          <h2 className="text-[17px] font-bold text-[var(--md-sys-color-on-surface)]">3. Public Content</h2>
          <p>
            Watchlists stay private by default. Movie reviews, watched movies, and library status stay on your private
            account. Lists you explicitly mark as public, comments, episode reactions, follows, and your public profile
            name may be visible to other BingePulse visitors. You can publish or hide your watchlist from Settings at any time.
          </p>
        </section>

        <section className="space-y-2.5 text-[14px] leading-relaxed text-[var(--md-sys-color-on-surface-variant)]">
          <h2 className="text-[17px] font-bold text-[var(--md-sys-color-on-surface)]">4. Third-Party Services &amp; Analytics</h2>
          <p>
            BingePulse uses TMDB, Trakt, and OMDb for media metadata, Firebase (Google Cloud) for authentication and
            database storage, and Vercel Web Analytics / Speed Insights for aggregated, cookie-free performance and usage
            metrics. We do not sell your personal information.
          </p>
        </section>

        <section className="space-y-2.5 text-[14px] leading-relaxed text-[var(--md-sys-color-on-surface-variant)]">
          <h2 className="text-[17px] font-bold text-[var(--md-sys-color-on-surface)]">5. Account &amp; Data Deletion</h2>
          <p>
            You can permanently delete your account, comments, activity, follows, and associated synced data at any time from{' '}
            <Link href="/settings" className="text-[var(--md-sys-color-primary)] font-semibold hover:underline">
              Settings
            </Link>
            .
          </p>
        </section>
      </article>
    </div>
  );
}
