"use client";

import { useEffect, useState } from 'react';
import dynamic from 'next/dynamic';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { motion } from 'framer-motion';
import { useStore } from '@/store/useStore';
import { triggerHaptic } from '@/lib/haptics';
import BrandMark from '@/components/BrandMark';
import { computeNextEpisode, dedupeWatchedEpisodes, getMediaKey } from '@/lib/utils';

const CommandPaletteModal = dynamic(() => import('./CommandPaletteModal'), { ssr: false });

const navItems = [
  { name: 'Shows', path: '/', icon: 'tv' },
  { name: 'Movies', path: '/movies', icon: 'movie' },
  { name: 'Discover', path: '/discover', icon: 'explore' },
  { name: 'Schedule', path: '/calendar', icon: 'calendar_month' },
  { name: 'Profile', path: '/profile', icon: 'person' },
];

const railUtilities = [
  { name: 'Diary', path: '/diary', icon: 'history_edu' },
  { name: 'Community', path: '/community', icon: 'group' },
  { name: 'Notifications', path: '/notifications', icon: 'notifications', hasBadge: true },
  { name: 'Settings', path: '/settings', icon: 'settings' },
];

export default function BottomNav() {
  const pathname = usePathname();
  const unreadCount = useStore((state) => state.notifications.filter((n) => !n.read).length);
  const watchlist = useStore((state) => state.watchlist);
  const watchedEpisodes = useStore((state) => state.watchedEpisodes);
  const libraryStatuses = useStore((state) => state.libraryStatuses);
  const [cmdOpen, setCmdOpen] = useState(false);

  const activeShowsCount = Object.values(watchlist || {}).filter((show) => {
    if (!show || show.type !== 'tv') return false;
    const status = libraryStatuses[getMediaKey(show.id, 'tv')];
    if (status === 'on_hold' || status === 'dropped' || status === 'plan_to_watch' || status === 'completed') {
      return false;
    }
    const w = dedupeWatchedEpisodes(watchedEpisodes?.[show.id]);
    const next = computeNextEpisode(show.seasons, w);
    return !next.isCaughtUp && !(show.number_of_episodes && show.number_of_episodes > 0 && w.length >= show.number_of_episodes);
  }).length;

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setCmdOpen((v) => !v);
        return;
      }
      if (e.key === '/' && !e.metaKey && !e.ctrlKey && !e.altKey) {
        const tag = (e.target as HTMLElement | null)?.tagName;
        if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || (e.target as HTMLElement | null)?.isContentEditable) {
          return;
        }
        e.preventDefault();
        setCmdOpen(true);
      }
    };
    const onOpenSearch = () => setCmdOpen(true);
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('bp:open-search', onOpenSearch);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('bp:open-search', onOpenSearch);
    };
  }, []);

  if (
    pathname === '/onboarding' ||
    pathname === '/login' ||
    pathname === '/register' ||
    pathname === '/forgot-password'
  ) {
    return null;
  }

  return (
    <>
      {/* Mobile Bottom Gradient Fade Scrim — prevents scrolling text from clashing with dock */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed bottom-0 inset-x-0 h-24 bg-gradient-to-t from-[var(--md-sys-color-background)] via-[var(--md-sys-color-background)]/85 to-transparent z-40 md:hidden"
      />

      {/* Mobile Detached Floating Dock + Search Orb | Tablet Rail | Desktop Drawer */}
      <div className="max-md:fixed max-md:bottom-[max(0.75rem,env(safe-area-inset-bottom))] max-md:left-1/2 max-md:-translate-x-1/2 max-md:w-[min(calc(100%-1.25rem),29rem)] max-md:flex max-md:items-center max-md:gap-2 max-md:z-50 md:contents">
        <nav
          aria-label="Primary"
          className="flex-1 glass-dock rounded-full py-1.5 px-2 flex justify-around items-center
            md:fixed md:top-0 md:bottom-0 md:left-0 md:w-[88px] xl:w-[220px] md:h-dvh md:flex-col md:justify-between md:py-5 md:px-2.5 xl:px-3.5 md:rounded-none md:border-y-0 md:border-l-0 md:border-r md:border-[var(--bp-glass-border)] md:z-50"
        >
          {/* Brand Glyph + Title (Tablet Rail & Desktop/TV Drawer) */}
          <div className="hidden md:flex flex-col gap-3 w-full">
            <Link
              href="/"
              data-focusable="true"
              aria-label="BingePulse Home"
              className="flex items-center justify-center xl:justify-start gap-3 px-2 py-2 rounded-2xl hover:bg-[var(--bp-glass-pill)] transition-colors"
            >
              <BrandMark size={40} className="shrink-0 shadow-md shadow-[#F43F5E]/20" />
              <div className="hidden xl:flex flex-col min-w-0">
                <span className="font-display text-[15px] font-bold tracking-tight text-[var(--md-sys-color-on-surface)] truncate">
                  BingePulse
                </span>
                <span className="font-mono-tech text-[10px] font-semibold text-[var(--md-sys-color-secondary)] tracking-widest uppercase">
                  TV &amp; Movie Tracker
                </span>
              </div>
            </Link>

            {/* Desktop/TV Quick Search Bar */}
            <button
              type="button"
              data-focusable="true"
              onClick={() => setCmdOpen(true)}
              aria-label="Quick Search (Cmd+K)"
              className="hidden xl:flex items-center justify-between w-full px-3 py-2.5 rounded-xl bg-[var(--bp-glass-pill)] hover:bg-[var(--bp-glass-pill-hover)] border border-[var(--bp-glass-border)] text-xs text-[var(--md-sys-color-on-surface-variant)] transition-colors"
            >
              <span className="flex items-center gap-2">
                <span className="material-symbols-rounded text-[16px]">search</span>
                <span>Quick Search</span>
              </span>
              <kbd className="font-mono-tech px-1.5 py-0.5 text-[10px] rounded bg-[var(--bp-track-bg)] text-[var(--md-sys-color-on-surface)]">
                ⌘K
              </kbd>
            </button>
          </div>

          {/* Primary Destinations */}
          <div className="flex flex-1 md:flex-initial w-full justify-around items-center md:flex-col md:gap-1.5">
            {navItems.map((item) => {
              const isActive = pathname === item.path;
              return (
                <Link
                  href={item.path}
                  key={item.name}
                  data-focusable="true"
                  onClick={() => triggerHaptic('light')}
                  aria-current={isActive ? 'page' : undefined}
                  className="relative flex flex-col xl:flex-row items-center justify-center xl:justify-between min-w-[48px] min-h-[44px] md:w-full xl:px-3 xl:py-2.5 rounded-2xl transition-transform active:scale-95 group"
                >
                  {isActive && (
                    <motion.div
                      layoutId="bp-nav-indicator"
                      className="hidden xl:block absolute inset-0 rounded-2xl bg-[var(--md-sys-color-primary-container)] border border-[var(--md-sys-color-primary)]/25"
                      transition={{ type: 'spring', stiffness: 360, damping: 28 }}
                    />
                  )}

                  <div className="flex flex-col xl:flex-row items-center xl:gap-3 relative z-10">
                    <div className="relative flex items-center justify-center w-11 h-7 xl:w-auto xl:h-auto">
                      {isActive && (
                        <motion.div
                          layoutId="bp-nav-pill-mobile"
                          className="xl:hidden absolute inset-0 rounded-full bg-gradient-to-tr from-[#F43F5E]/25 to-[#FB7185]/20 border border-[#FB7185]/40"
                          transition={{ type: 'spring', stiffness: 360, damping: 28 }}
                        />
                      )}
                      <span
                        className={`material-symbols-rounded relative z-10 transition-colors duration-200 text-[21px] ${
                          isActive
                            ? 'text-[var(--md-sys-color-primary)]'
                            : 'text-[var(--md-sys-color-on-surface-variant)] group-hover:text-[var(--md-sys-color-on-surface)]'
                        }`}
                        style={{ fontVariationSettings: `'FILL' ${isActive ? 1 : 0}, 'wght' ${isActive ? 600 : 400}` }}
                      >
                        {item.icon}
                      </span>
                    </div>

                    <span
                      className={`text-[10px] md:text-[11px] xl:text-[13px] leading-tight mt-0.5 xl:mt-0 transition-colors duration-200 ${
                        isActive
                          ? 'text-[var(--md-sys-color-on-surface)] font-semibold'
                          : 'text-[var(--md-sys-color-on-surface-variant)] font-medium group-hover:text-[var(--md-sys-color-on-surface)]'
                      }`}
                    >
                      {item.name}
                    </span>
                  </div>

                  {item.path === '/' && activeShowsCount > 0 && (
                    <span className="hidden xl:inline-flex relative z-10 px-2 py-0.5 rounded-full font-mono-tech text-[10px] font-semibold bg-[var(--bp-track-bg)] text-[var(--md-sys-color-on-surface)]">
                      {activeShowsCount}
                    </span>
                  )}
                </Link>
              );
            })}
          </div>

          {/* Tablet Rail & Desktop/TV Drawer Secondary Utilities */}
          <div className="hidden md:flex flex-col items-center xl:items-stretch gap-1 pt-3 border-t border-[var(--bp-glass-border)] w-full">
            <button
              type="button"
              data-focusable="true"
              onClick={() => setCmdOpen(true)}
              aria-label="Quick Search (Cmd+K)"
              title="Quick Search (Cmd+K)"
              className="xl:hidden w-11 h-11 rounded-full flex items-center justify-center text-[var(--md-sys-color-on-surface-variant)] hover:bg-[var(--bp-glass-pill)] hover:text-[var(--md-sys-color-on-surface)] transition-colors"
            >
              <span className="material-symbols-rounded text-[21px]">search</span>
            </button>
            {railUtilities.map((util) => {
              const isActive = pathname === util.path;
              return (
                <Link
                  key={util.name}
                  href={util.path}
                  data-focusable="true"
                  aria-label={util.name}
                  aria-current={isActive ? 'page' : undefined}
                  title={util.name}
                  className={`relative w-11 h-11 xl:w-full xl:h-10 xl:px-3 rounded-full xl:rounded-xl flex items-center justify-center xl:justify-between transition-colors ${
                    isActive
                      ? 'bg-[var(--md-sys-color-primary-container)] text-[var(--md-sys-color-primary)]'
                      : 'text-[var(--md-sys-color-on-surface-variant)] hover:bg-[var(--bp-glass-pill)] hover:text-[var(--md-sys-color-on-surface)]'
                  }`}
                >
                  <span className="flex items-center gap-3">
                    <span className="material-symbols-rounded text-[20px]">{util.icon}</span>
                    <span className="hidden xl:inline text-[13px] font-medium">{util.name}</span>
                  </span>
                  {util.hasBadge && unreadCount > 0 && (
                    <span className="absolute top-2.5 right-2.5 xl:static w-2 h-2 xl:w-auto xl:h-auto xl:px-1.5 xl:py-0.5 rounded-full bg-[var(--md-sys-color-primary)] font-mono-tech text-[10px] font-bold text-white">
                      <span className="hidden xl:inline">{unreadCount}</span>
                    </span>
                  )}
                </Link>
              );
            })}
          </div>
        </nav>

        {/* Mobile Detached Quick Search Orb */}
        <button
          type="button"
          onClick={() => {
            triggerHaptic('light');
            setCmdOpen(true);
          }}
          aria-label="Quick Search"
          className="md:hidden w-12 h-12 rounded-full bg-gradient-to-tr from-[#F43F5E] to-[#FB7185] text-white shadow-xl shadow-[#F43F5E]/35 border border-white/20 flex items-center justify-center active:scale-90 transition-transform shrink-0"
        >
          <span className="material-symbols-rounded text-[22px]">search</span>
        </button>
      </div>

      {cmdOpen && <CommandPaletteModal open={cmdOpen} onClose={() => setCmdOpen(false)} />}
    </>
  );
}
