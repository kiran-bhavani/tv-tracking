"use client";

import Link from 'next/link';
import { useStore } from '@/store/useStore';
import { useAuth } from '@/contexts/AuthContext';

interface TopNavProps {
  title?: string;
  badge?: string;
  onFilterClick?: () => void;
}

export default function TopNav({ title = "BingePulse", badge, onFilterClick }: TopNavProps) {
  const { user } = useAuth();
  const unreadCount = useStore((state) => state.notifications.filter((n) => !n.read).length);

  const openSearch = () => {
    window.dispatchEvent(new CustomEvent('bp:open-search'));
  };

  return (
    <>
      {/* Desktop Sticky Frosted Floating Pill TopNavBar */}
      <div className="hidden md:block px-6 xl:px-8 pt-4 sticky top-0 z-40">
        <header className="flex justify-between items-center w-full px-5 py-2.5 max-w-7xl mx-auto bg-[var(--md-sys-color-surface-container)]/65 backdrop-blur-2xl rounded-full border border-white/12 shadow-[inset_0_1px_0_0_rgba(255,255,255,0.16),0_12px_30px_-14px_rgba(0,0,0,0.55)]">
          {/* Search Trigger on Left */}
          <button
            type="button"
            onClick={openSearch}
            className="flex items-center justify-between gap-3 flex-1 max-w-md px-4 py-2 rounded-full bg-white/5 hover:bg-white/10 border border-white/10 text-[14px] text-[var(--md-sys-color-on-surface-variant)] hover:text-[var(--md-sys-color-on-surface)] transition-all text-left liquid-spring"
          >
            <span className="flex items-center gap-2.5 min-w-0">
              <span className="material-symbols-rounded text-[18px] shrink-0">search</span>
              <span className="truncate">Search shows, episodes, actors...</span>
            </span>
            <kbd className="font-mono-tech px-2 py-0.5 text-[11px] font-semibold rounded-full bg-white/10 text-[var(--md-sys-color-on-surface)] border border-white/10 shrink-0">
              ⌘K
            </kbd>
          </button>

          {/* Trailing Icon Actions & Profile */}
          <div className="flex items-center gap-2.5">
            {onFilterClick ? (
              <button
                type="button"
                onClick={onFilterClick}
                aria-label="Filter & Sort"
                className="w-10 h-10 rounded-full glass-tier-1 flex items-center justify-center text-[var(--md-sys-color-on-surface-variant)] hover:text-[var(--md-sys-color-on-surface)] hover:bg-white/12 liquid-spring"
              >
                <span className="material-symbols-rounded text-[20px]">tune</span>
              </button>
            ) : (
              <Link
                href="/settings"
                aria-label="Settings"
                className="w-10 h-10 rounded-full glass-tier-1 flex items-center justify-center text-[var(--md-sys-color-on-surface-variant)] hover:text-[var(--md-sys-color-on-surface)] hover:bg-white/12 liquid-spring"
              >
                <span className="material-symbols-rounded text-[20px]">tune</span>
              </Link>
            )}

            <Link
              href="/notifications"
              aria-label={unreadCount > 0 ? `Notifications (${unreadCount} unread)` : 'Notifications'}
              className="relative w-10 h-10 rounded-full glass-tier-1 flex items-center justify-center text-[var(--md-sys-color-on-surface-variant)] hover:text-[var(--md-sys-color-on-surface)] hover:bg-white/12 liquid-spring"
            >
              <span className="material-symbols-rounded text-[20px]">notifications</span>
              {unreadCount > 0 && (
                <span className="absolute top-2.5 right-2.5 w-2 h-2 rounded-full bg-[var(--md-sys-color-primary-container)] shadow-[0_0_8px_#FF9F0A]" />
              )}
            </Link>

            <Link
              href={user ? '/profile' : '/login'}
              aria-label="Profile"
              className="w-10 h-10 rounded-full overflow-hidden border border-white/20 hover:border-[var(--md-sys-color-primary-container)]/60 transition-colors shrink-0"
            >
              {user?.photoURL ? (
                <img src={user.photoURL} alt={user.displayName || 'User profile'} className="w-full h-full object-cover" />
              ) : (
                <div className="w-full h-full bg-[var(--md-sys-color-primary-container)]/20 flex items-center justify-center text-[var(--md-sys-color-primary)]">
                  <span className="material-symbols-rounded text-[20px]">person</span>
                </div>
              )}
            </Link>
          </div>
        </header>
      </div>

      {/* Mobile Floating Frosted Pill Header */}
      <header className="md:hidden sticky top-0 z-40 pt-[max(0.5rem,env(safe-area-inset-top))] px-4">
        <div className="bg-[var(--md-sys-color-surface-container-high)]/75 backdrop-blur-xl rounded-full px-4 py-2.5 flex justify-between items-center gap-2 shadow-[inset_0_1px_0_0_rgba(255,255,255,0.22),0_10px_30px_-10px_rgba(0,0,0,0.6)] border border-white/10">
          <div className="flex items-center gap-2.5 min-w-0">
            <h1 className="text-[18px] font-extrabold tracking-tight text-[var(--md-sys-color-on-surface)] truncate">
              {title}
            </h1>
            {badge && (
              <span className="liquid-glass-pill rounded-full px-2.5 py-0.5 text-[11px] font-semibold text-[var(--md-sys-color-primary)] shrink-0 tabular-nums">
                {badge}
              </span>
            )}
          </div>

          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={openSearch}
              aria-label="Search"
              className="liquid-spring w-9 h-9 rounded-full flex items-center justify-center text-[var(--md-sys-color-on-surface-variant)] hover:bg-white/10 hover:text-[var(--md-sys-color-on-surface)]"
            >
              <span className="material-symbols-rounded text-[20px]">search</span>
            </button>
            {onFilterClick && (
              <button
                type="button"
                onClick={onFilterClick}
                aria-label="Filter & Sort"
                className="liquid-spring w-9 h-9 rounded-full flex items-center justify-center text-[var(--md-sys-color-on-surface-variant)] hover:bg-white/10 hover:text-[var(--md-sys-color-on-surface)]"
              >
                <span className="material-symbols-rounded text-[20px]">tune</span>
              </button>
            )}
            <Link
              href="/notifications"
              aria-label="Notifications"
              className="relative liquid-spring w-9 h-9 rounded-full flex items-center justify-center text-[var(--md-sys-color-on-surface-variant)] hover:bg-white/10 hover:text-[var(--md-sys-color-on-surface)]"
            >
              <span className="material-symbols-rounded text-[20px]">notifications</span>
              {unreadCount > 0 && (
                <span className="absolute top-2 right-2 w-2 h-2 rounded-full bg-[var(--md-sys-color-primary-container)]" />
              )}
            </Link>
            <Link
              href="/settings"
              aria-label="Settings"
              className="liquid-spring w-9 h-9 rounded-full flex items-center justify-center text-[var(--md-sys-color-on-surface-variant)] hover:bg-white/10 hover:text-[var(--md-sys-color-on-surface)]"
            >
              <span className="material-symbols-rounded text-[20px]">settings</span>
            </Link>
          </div>
        </div>
      </header>
    </>
  );
}
