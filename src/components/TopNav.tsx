"use client";

import { useEffect, useState } from 'react';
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
  const [mounted, setMounted] = useState(false);
  const [avatarFailed, setAvatarFailed] = useState(false);
  const unreadCount = useStore((state) => state.notifications.filter((n) => !n.read).length);

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    setAvatarFailed(false);
  }, [user?.photoURL]);

  const safeUnread = mounted ? unreadCount : 0;
  const notificationsLabel = safeUnread > 0 ? `Notifications (${safeUnread} unread)` : 'Notifications';

  const openSearch = () => {
    window.dispatchEvent(new CustomEvent('bp:open-search'));
  };

  return (
    <>
      {/* Desktop Sticky Frosted Floating Pill TopNavBar */}
      <div className="hidden md:block px-6 xl:px-8 pt-4 sticky top-0 z-40">
        <header className="flex justify-between items-center w-full px-5 py-2.5 max-w-7xl mx-auto glass-tier-2 rounded-full">
          {/* Search Trigger on Left */}
          <button
            type="button"
            onClick={openSearch}
            className="flex items-center justify-between gap-3 flex-1 max-w-md px-4 py-2 rounded-full bg-[var(--bp-surface-subtle)] hover:bg-[var(--bp-surface-hover)] border border-[var(--bp-glass-border)] text-[14px] text-[var(--md-sys-color-on-surface-variant)] hover:text-[var(--md-sys-color-on-surface)] transition-all text-left liquid-spring"
          >
            <span className="flex items-center gap-2.5 min-w-0">
              <span className="material-symbols-rounded text-[18px] shrink-0">search</span>
              <span className="truncate">Search shows, episodes, actors...</span>
            </span>
            <kbd className="font-mono-tech px-2 py-0.5 text-[11px] font-semibold rounded-full bg-[var(--bp-track-bg)] text-[var(--md-sys-color-on-surface)] border border-[var(--bp-glass-border)] shrink-0">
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
                className="w-10 h-10 rounded-full glass-tier-1 flex items-center justify-center text-[var(--md-sys-color-on-surface-variant)] hover:text-[var(--md-sys-color-on-surface)] hover:bg-[var(--bp-surface-hover)] liquid-spring"
              >
                <span className="material-symbols-rounded text-[20px]">tune</span>
              </button>
            ) : (
              <Link
                href="/settings"
                aria-label="Settings"
                className="w-10 h-10 rounded-full glass-tier-1 flex items-center justify-center text-[var(--md-sys-color-on-surface-variant)] hover:text-[var(--md-sys-color-on-surface)] hover:bg-[var(--bp-surface-hover)] liquid-spring"
              >
                <span className="material-symbols-rounded text-[20px]">tune</span>
              </Link>
            )}

            <Link
              href="/notifications"
              aria-label={notificationsLabel}
              className="relative w-10 h-10 rounded-full glass-tier-1 flex items-center justify-center text-[var(--md-sys-color-on-surface-variant)] hover:text-[var(--md-sys-color-on-surface)] hover:bg-[var(--bp-surface-hover)] liquid-spring"
            >
              <span className="material-symbols-rounded text-[20px]">notifications</span>
              {safeUnread > 0 && (
                <span className="absolute top-2.5 right-2.5 w-2 h-2 rounded-full bg-[var(--md-sys-color-primary-container)] shadow-[0_0_8px_#FF9F0A]" />
              )}
            </Link>

            <Link
              href={mounted && user ? '/profile' : '/login'}
              aria-label="Profile"
              className="w-10 h-10 rounded-full overflow-hidden border border-[var(--bp-glass-border)] hover:border-[var(--md-sys-color-primary-container)]/60 transition-colors shrink-0"
            >
              {mounted && user?.photoURL && !avatarFailed ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={user.photoURL}
                  alt={user.displayName || 'User profile'}
                  onError={() => setAvatarFailed(true)}
                  className="w-full h-full object-cover"
                />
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
        <div className="glass-tier-2 rounded-full px-3.5 py-2 flex justify-between items-center gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <h1 className="text-[18px] font-extrabold tracking-tight text-[var(--md-sys-color-on-surface)] truncate">
              {title}
            </h1>
            {badge && (
              <span className="liquid-glass-pill rounded-full px-2.5 py-0.5 text-[11px] font-semibold text-[var(--md-sys-color-primary)] shrink-0 tabular-nums">
                {badge}
              </span>
            )}
          </div>

          <div className="flex items-center gap-0.5 shrink-0">
            <button
              type="button"
              onClick={openSearch}
              aria-label="Search"
              className="liquid-spring w-10 h-10 rounded-full flex items-center justify-center text-[var(--md-sys-color-on-surface-variant)] hover:bg-[var(--bp-surface-hover)] hover:text-[var(--md-sys-color-on-surface)]"
            >
              <span className="material-symbols-rounded text-[20px]">search</span>
            </button>
            {onFilterClick && (
              <button
                type="button"
                onClick={onFilterClick}
                aria-label="Filter & Sort"
                className="liquid-spring w-10 h-10 rounded-full flex items-center justify-center text-[var(--md-sys-color-on-surface-variant)] hover:bg-[var(--bp-surface-hover)] hover:text-[var(--md-sys-color-on-surface)]"
              >
                <span className="material-symbols-rounded text-[20px]">tune</span>
              </button>
            )}
            <Link
              href="/notifications"
              aria-label={notificationsLabel}
              className="relative liquid-spring w-10 h-10 rounded-full flex items-center justify-center text-[var(--md-sys-color-on-surface-variant)] hover:bg-[var(--bp-surface-hover)] hover:text-[var(--md-sys-color-on-surface)]"
            >
              <span className="material-symbols-rounded text-[20px]">notifications</span>
              {safeUnread > 0 && (
                <span className="absolute top-2 right-2 w-2 h-2 rounded-full bg-[var(--md-sys-color-primary-container)]" />
              )}
            </Link>
            <Link
              href="/settings"
              aria-label="Settings"
              className="liquid-spring w-10 h-10 rounded-full flex items-center justify-center text-[var(--md-sys-color-on-surface-variant)] hover:bg-[var(--bp-surface-hover)] hover:text-[var(--md-sys-color-on-surface)]"
            >
              <span className="material-symbols-rounded text-[20px]">settings</span>
            </Link>
          </div>
        </div>
      </header>
    </>
  );
}
