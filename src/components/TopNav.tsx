"use client";

import Link from 'next/link';
import { useStore } from '@/store/useStore';
import BrandMark from '@/components/BrandMark';

export default function TopNav({ title = "BingePulse" }: { title?: string }) {
  const unreadCount = useStore((state) => state.notifications.filter((n) => !n.read).length);

  return (
    <header className="sticky top-0 z-40 bg-[var(--bp-header-scrim)] backdrop-blur-2xl border-b border-[var(--bp-glass-border)] pt-[env(safe-area-inset-top)] px-4 py-3 flex justify-between items-center">
      <div className="flex items-center gap-2.5 min-w-0">
        <BrandMark size={34} className="shrink-0 shadow-sm" />
        <h1 className="font-display text-xl sm:text-2xl font-bold tracking-tight text-[var(--md-sys-color-on-surface)] truncate">
          {title}
        </h1>
      </div>

      <div className="flex gap-1.5 items-center shrink-0">
        <button
          type="button"
          onClick={() => window.dispatchEvent(new CustomEvent('bp:open-search'))}
          className="hidden md:flex w-10 h-10 rounded-full items-center justify-center bg-[var(--bp-glass-pill)] hover:bg-[var(--bp-glass-pill-hover)] border border-[var(--bp-glass-border)] text-[var(--md-sys-color-on-surface-variant)] hover:text-[var(--md-sys-color-on-surface)] transition-colors"
          title="Quick Search"
          aria-label="Quick Search"
        >
          <span className="material-symbols-rounded text-[19px]">search</span>
        </button>

        {/* On md+, BottomNav rail already shows Community, Notifications, and Settings */}
        <Link
          href="/community"
          className="md:hidden w-10 h-10 rounded-full flex items-center justify-center bg-[var(--bp-glass-pill)] hover:bg-[var(--bp-glass-pill-hover)] border border-[var(--bp-glass-border)] text-[var(--md-sys-color-on-surface-variant)] transition-colors"
          title="Community"
          aria-label="Community"
        >
          <span className="material-symbols-rounded text-[19px]">group</span>
        </Link>

        <Link
          href="/notifications"
          className="md:hidden w-10 h-10 rounded-full flex items-center justify-center bg-[var(--bp-glass-pill)] hover:bg-[var(--bp-glass-pill-hover)] border border-[var(--bp-glass-border)] text-[var(--md-sys-color-on-surface-variant)] transition-colors relative"
          title="Notifications"
          aria-label="Notifications"
        >
          <span className="material-symbols-rounded text-[19px]">notifications</span>
          {unreadCount > 0 && (
            <span className="absolute top-2.5 right-2.5 w-2 h-2 bg-[var(--md-sys-color-primary)] rounded-full" />
          )}
        </Link>

        <Link
          href="/settings"
          className="md:hidden w-10 h-10 rounded-full flex items-center justify-center bg-[var(--bp-glass-pill)] hover:bg-[var(--bp-glass-pill-hover)] border border-[var(--bp-glass-border)] text-[var(--md-sys-color-on-surface-variant)] transition-colors"
          title="Settings"
          aria-label="Settings"
        >
          <span className="material-symbols-rounded text-[19px]">settings</span>
        </Link>
      </div>
    </header>
  );
}
