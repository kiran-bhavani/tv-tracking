import Link from 'next/link';
import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Terms of Service',
  description: 'Terms of Service for using BingePulse.',
};

export default function TermsPage() {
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
            Terms of Service
          </h1>
          <p className="text-[13px] text-[var(--md-sys-color-on-surface-variant)] mt-1">
            Last updated: December 19, 2026
          </p>
        </header>

        <section className="space-y-2.5 text-[14px] leading-relaxed text-[var(--md-sys-color-on-surface-variant)]">
          <h2 className="text-[17px] font-bold text-[var(--md-sys-color-on-surface)]">1. Service Overview</h2>
          <p>
            BingePulse is a personal TV show and movie tracking app. BingePulse does not stream or host copyrighted
            video content; it displays metadata, schedules, and watch tracking powered by TMDB, Trakt, and OMDb.
          </p>
        </section>

        <section className="space-y-2.5 text-[14px] leading-relaxed text-[var(--md-sys-color-on-surface-variant)]">
          <h2 className="text-[17px] font-bold text-[var(--md-sys-color-on-surface)]">2. Acceptable Use</h2>
          <p>
            You agree to use BingePulse lawfully and not to post abusive, illegal, or spam content in comments, public
            lists, or community areas. Please mark plot spoilers using the spoiler toggle.
          </p>
        </section>

        <section className="space-y-2.5 text-[14px] leading-relaxed text-[var(--md-sys-color-on-surface-variant)]">
          <h2 className="text-[17px] font-bold text-[var(--md-sys-color-on-surface)]">3. Your Content</h2>
          <p>
            You retain ownership of the reviews, notes, and custom lists you create. By marking a list public or posting
            a comment, you grant BingePulse permission to display that content within the app.
          </p>
        </section>

        <section className="space-y-2.5 text-[14px] leading-relaxed text-[var(--md-sys-color-on-surface-variant)]">
          <h2 className="text-[17px] font-bold text-[var(--md-sys-color-on-surface)]">4. Availability &amp; Changes</h2>
          <p>
            BingePulse is provided &ldquo;as is&rdquo; without warranties of any kind. Features may evolve over time.
            See our{' '}
            <Link href="/privacy" className="text-[var(--md-sys-color-primary)] font-semibold hover:underline">
              Privacy Policy
            </Link>{' '}
            for details on how your data is handled.
          </p>
        </section>
      </article>
    </div>
  );
}
