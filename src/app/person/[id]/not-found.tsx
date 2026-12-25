import Link from 'next/link';
import TopNav from '@/components/TopNav';

export default function PersonNotFound() {
  return (
    <div className="min-h-screen bg-[var(--md-sys-color-background)] pb-28">
      <TopNav title="Person Not Found" />
      <div className="max-w-md mx-auto px-6 py-24 text-center flex flex-col items-center gap-4">
        <div className="w-16 h-16 rounded-2xl bg-[var(--bp-glass-pill)] border border-[var(--bp-glass-border)] flex items-center justify-center">
          <span className="material-symbols-rounded text-[32px] text-[var(--md-sys-color-on-surface-variant)]">
            person_off
          </span>
        </div>
        <h1 className="font-display text-2xl font-bold text-[var(--md-sys-color-on-surface)]">
          Person Not Found
        </h1>
        <p className="text-sm text-[var(--md-sys-color-on-surface-variant)]">
          We couldn&apos;t find this cast or crew profile right now.
        </p>
        <Link
          href="/discover"
          className="px-6 py-2.5 rounded-full bg-[var(--md-sys-color-primary-container)] text-[var(--bp-on-amber)] text-xs font-bold shadow-[inset_0_1px_0_rgba(255,255,255,0.35)] hover:brightness-110 transition-all"
        >
          Back to Discover
        </Link>
      </div>
    </div>
  );
}
