"use client";

import Link from 'next/link';
import { useStore } from '@/store/useStore';

export default function TopNav({ title = "BingePulse" }: { title?: string }) {
  const unreadCount = useStore((state) => state.notifications.filter((n) => !n.read).length);

  return (
    <header className="sticky top-0 z-40 glass-panel border-x-0 border-t-0 pt-[env(safe-area-inset-top)] px-4 py-3 flex justify-between items-center">
      <div className="flex items-center gap-2.5 min-w-0">
        <div className="w-9 h-9 rounded-xl bg-gradient-to-tr from-[#FF5A36] to-[#FF8A3D] flex items-center justify-center text-white shadow-sm shrink-0">
          <span className="material-symbols-rounded text-[20px]" style={{ fontVariationSettings: "'FILL' 1" }}>
            stars
          </span>
        </div>
        <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-[var(--md-sys-color-on-surface)] truncate">
          {title}
        </h1>
      </div>

      <div className="flex gap-1.5 items-center shrink-0">
        <button
          type="button"
          onClick={() => window.dispatchEvent(new CustomEvent('bp:open-search'))}
          className="w-10 h-10 rounded-full flex items-center justify-center bg-white/[0.06] hover:bg-white/[0.1] border border-white/10 text-[var(--md-sys-color-on-surface-variant)] hover:text-[var(--md-sys-color-on-surface)] transition-colors"
          title="Quick Search"
          aria-label="Quick Search"
        >
          <span className="material-symbols-rounded text-[19px]">search</span>
        </button>

        {/* On md+, BottomNav rail already shows Community, Notifications, and Settings */}
        <Link
          href="/community"
          className="md:hidden w-10 h-10 rounded-full flex items-center justify-center bg-white/[0.06] hover:bg-white/[0.1] border border-white/10 text-[var(--md-sys-color-on-surface-variant)] transition-colors"
          title="Community"
          aria-label="Community"
        >
          <span className="material-symbols-rounded text-[19px]">group</span>
        </Link>

        <Link
          href="/notifications"
          className="md:hidden w-10 h-10 rounded-full flex items-center justify-center bg-white/[0.06] hover:bg-white/[0.1] border border-white/10 text-[var(--md-sys-color-on-surface-variant)] transition-colors relative"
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
          className="md:hidden w-10 h-10 rounded-full flex items-center justify-center bg-white/[0.06] hover:bg-white/[0.1] border border-white/10 text-[var(--md-sys-color-on-surface-variant)] transition-colors"
          title="Settings"
          aria-label="Settings"
        >
          <span className="material-symbols-rounded text-[19px]">settings</span>
        </Link>
      </div>
    </header>
  );
}
