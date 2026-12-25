"use client";

import { useEffect, useMemo, useState } from 'react';
import dynamic from 'next/dynamic';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { motion } from 'framer-motion';
import { useStore } from '@/store/useStore';
import { useAuth } from '@/contexts/AuthContext';
import { triggerHaptic } from '@/lib/haptics';
import BrandMark from '@/components/BrandMark';
import { computeNextEpisode, dedupeWatchedEpisodes, getMediaKey } from '@/lib/utils';

const CommandPaletteModal = dynamic(() => import('./CommandPaletteModal'), { ssr: false });

const desktopNavItems = [
  { name: 'Shows', path: '/', icon: 'tv' },
  { name: 'Movies', path: '/movies', icon: 'movie' },
  { name: 'Discover', path: '/discover', icon: 'explore' },
  { name: 'Schedule', path: '/calendar', icon: 'calendar_month' },
  { name: 'Diary', path: '/diary', icon: 'book' },
  { name: 'Community', path: '/community', icon: 'group' },
  { name: 'Notifications', path: '/notifications', icon: 'notifications', hasBadge: true },
  { name: 'Profile', path: '/profile', icon: 'person' },
  { name: 'Settings', path: '/settings', icon: 'settings' },
];

const mobileNavItems = [
  { name: 'Shows', path: '/', icon: 'tv' },
  { name: 'Movies', path: '/movies', icon: 'movie' },
  { name: 'Discover', path: '/discover', icon: 'explore' },
  { name: 'Schedule', path: '/calendar', icon: 'calendar_month' },
  { name: 'Profile', path: '/profile', icon: 'person' },
];

const AUTH_HIDDEN_ROUTES = new Set([
  '/onboarding',
  '/login',
  '/login/email',
  '/register',
  '/forgot-password',
]);

function isActivePath(pathname: string, path: string) {
  if (path === '/') return pathname === '/';
  if (path === '/profile') {
    return (
      pathname.startsWith('/profile') ||
      pathname.startsWith('/diary') ||
      pathname.startsWith('/community') ||
      pathname.startsWith('/settings') ||
      pathname.startsWith('/notifications')
    );
  }
  return pathname.startsWith(path);
}

export default function BottomNav() {
  const pathname = usePathname();
  const { user } = useAuth();
  const [mounted, setMounted] = useState(false);
  const [avatarFailed, setAvatarFailed] = useState(false);
  const unreadCount = useStore((state) => state.notifications.filter((n) => !n.read).length);
  const watchlist = useStore((state) => state.watchlist);
  const watchedEpisodes = useStore((state) => state.watchedEpisodes);
  const libraryStatuses = useStore((state) => state.libraryStatuses);
  const [cmdOpen, setCmdOpen] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    setAvatarFailed(false);
  }, [user?.photoURL]);

  const totalEpisodesWatched = useMemo(() => {
    if (!mounted) return 0;
    return Object.values(watchedEpisodes || {}).reduce(
      (sum, eps) => sum + dedupeWatchedEpisodes(eps).length,
      0
    );
  }, [mounted, watchedEpisodes]);

  const activeShowsCount = useMemo(() => {
    if (!mounted) return 0;
    return Object.values(watchlist || {}).filter((show) => {
      if (!show || show.type !== 'tv') return false;
      const status = libraryStatuses[getMediaKey(show.id, 'tv')];
      if (status === 'on_hold' || status === 'dropped' || status === 'plan_to_watch' || status === 'completed') {
        return false;
      }
      const w = dedupeWatchedEpisodes(watchedEpisodes?.[show.id]);
      const next = computeNextEpisode(show.seasons, w);
      return !next.isCaughtUp && !(show.number_of_episodes && show.number_of_episodes > 0 && w.length >= show.number_of_episodes);
    }).length;
  }, [mounted, watchlist, watchedEpisodes, libraryStatuses]);

  const safeUnread = mounted ? unreadCount : 0;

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

  if (AUTH_HIDDEN_ROUTES.has(pathname)) {
    return null;
  }

  return (
    <>
      <div
        aria-hidden="true"
        className="pointer-events-none fixed bottom-0 inset-x-0 h-28 bg-gradient-to-t from-[var(--md-sys-color-background)] via-[var(--md-sys-color-background)]/80 to-transparent z-40 md:hidden"
      />

      <nav
        aria-label="Primary"
        className="hidden md:flex fixed left-0 top-0 h-dvh w-[88px] xl:w-64 z-50 flex-col justify-between p-3 xl:p-4 bg-[var(--md-sys-color-surface-container-low)]/80 backdrop-blur-2xl rounded-r-[2rem] border-r border-[var(--bp-glass-border)] shadow-[8px_0_32px_-12px_rgba(0,0,0,0.35)]"
      >
        <div className="flex flex-col gap-5 overflow-y-auto no-scrollbar">
          <Link
            href="/"
            data-focusable="true"
            aria-label="BingePulse Home"
            className="flex items-center justify-center xl:justify-start gap-3 px-2 pt-1.5 pb-1 rounded-2xl hover:bg-[var(--bp-surface-hover)] transition-colors"
          >
            <div className="w-10 h-10 rounded-full bg-[var(--md-sys-color-primary-container)]/20 border border-[var(--md-sys-color-primary-container)]/40 flex items-center justify-center shrink-0 shadow-[0_0_20px_-4px_rgba(255,159,10,0.4)]">
              <BrandMark size={26} />
            </div>
            <div className="hidden xl:flex flex-col min-w-0">
              <span className="text-[17px] font-bold tracking-tight text-[var(--md-sys-color-on-surface)] truncate">
                BingePulse
              </span>
              <span className="text-[11px] font-medium text-[var(--md-sys-color-on-surface-variant)] truncate">
                Cinema &amp; TV Tracker
              </span>
            </div>
          </Link>

          <div className="flex flex-col gap-1">
            {desktopNavItems.map((item) => {
              const isActive = item.path === '/' ? pathname === '/' : pathname.startsWith(item.path);
              return (
                <Link
                  key={item.name}
                  href={item.path}
                  data-focusable="true"
                  onClick={() => triggerHaptic('light')}
                  aria-current={isActive ? 'page' : undefined}
                  title={item.name}
                  className={`relative flex items-center justify-center xl:justify-between px-3 py-2.5 rounded-full text-[14px] font-semibold liquid-spring group ${
                    isActive
                      ? 'bg-[var(--md-sys-color-primary-container)]/15 border border-[var(--md-sys-color-primary-container)]/40 text-[var(--md-sys-color-primary)]'
                      : 'text-[var(--md-sys-color-on-surface-variant)] hover:bg-[var(--bp-surface-hover)] hover:text-[var(--md-sys-color-on-surface)] border border-transparent'
                  }`}
                >
                  <span className="flex items-center gap-3">
                    <span
                      className="material-symbols-rounded text-[20px] shrink-0"
                      style={{ fontVariationSettings: `'FILL' ${isActive ? 1 : 0}, 'wght' ${isActive ? 600 : 400}` }}
                    >
                      {item.icon}
                    </span>
                    <span className="hidden xl:inline truncate">{item.name}</span>
                  </span>

                  {item.path === '/' && activeShowsCount > 0 && (
                    <span className="hidden xl:inline-flex px-2 py-0.5 rounded-full font-mono-tech text-[11px] font-semibold bg-[var(--bp-track-bg)] text-[var(--md-sys-color-primary)]">
                      {activeShowsCount}
                    </span>
                  )}

                  {item.hasBadge && safeUnread > 0 && (
                    <span className="absolute top-2 right-2 xl:static w-2 h-2 xl:w-auto xl:h-auto xl:px-2 xl:py-0.5 rounded-full bg-[var(--md-sys-color-primary-container)] font-mono-tech text-[11px] font-bold text-[var(--bp-on-amber)]">
                      <span className="hidden xl:inline">{safeUnread}</span>
                    </span>
                  )}
                </Link>
              );
            })}
          </div>
        </div>

        <Link
          href={mounted && user ? '/profile' : '/login'}
          data-focusable="true"
          className="glass-tier-1 rounded-full p-2 flex items-center justify-center xl:justify-start gap-3 hover:bg-[var(--bp-surface-hover)] liquid-spring mt-3"
        >
          {mounted && user?.photoURL && !avatarFailed ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={user.photoURL}
              alt={user.displayName || 'User avatar'}
              onError={() => setAvatarFailed(true)}
              className="w-9 h-9 rounded-full object-cover border border-[var(--bp-glass-border)] shrink-0"
            />
          ) : (
            <div className="w-9 h-9 rounded-full bg-[var(--md-sys-color-primary-container)]/20 border border-[var(--md-sys-color-primary-container)]/40 flex items-center justify-center text-[var(--md-sys-color-primary)] shrink-0">
              <span className="material-symbols-rounded text-[18px]">person</span>
            </div>
          )}
          <div className="hidden xl:flex flex-col flex-1 min-w-0">
            <span className="text-[13px] font-semibold text-[var(--md-sys-color-on-surface)] truncate">
              {mounted && user ? user.displayName || 'BingePulse Member' : 'Sign In'}
            </span>
            <span className="text-[11px] text-[var(--md-sys-color-on-surface-variant)] truncate tabular-nums">
              {totalEpisodesWatched} Episodes
            </span>
          </div>
          <span className="hidden xl:inline material-symbols-rounded text-[var(--md-sys-color-on-surface-variant)] text-[18px] pr-1">
            unfold_more
          </span>
        </Link>
      </nav>

      <nav
        aria-label="Mobile navigation"
        className="md:hidden fixed bottom-[max(0.55rem,env(safe-area-inset-bottom))] left-2 right-2 z-50 glass-tier-2 rounded-full px-1 py-1 flex justify-around items-center"
      >
        {mobileNavItems.map((item) => {
          const isActive = isActivePath(pathname, item.path);
          return (
            <Link
              key={item.name}
              href={item.path}
              onClick={() => triggerHaptic('light')}
              aria-current={isActive ? 'page' : undefined}
              aria-label={item.name}
              className={`relative flex flex-1 min-w-0 flex-col items-center justify-center rounded-full px-1 py-1.5 min-h-11 liquid-spring ${
                isActive
                  ? 'text-[var(--md-sys-color-primary)]'
                  : 'text-[var(--md-sys-color-on-surface-variant)] hover:text-[var(--md-sys-color-on-surface)]'
              }`}
            >
              {isActive && (
                <motion.div
                  layoutId="bp-mobile-nav-pill"
                  className="absolute inset-0 rounded-full bg-[var(--md-sys-color-primary-container)]/25 border border-[var(--md-sys-color-primary-container)]/35"
                  transition={{ type: 'spring', stiffness: 360, damping: 28 }}
                />
              )}
              <span
                className="material-symbols-rounded relative z-10 text-[22px]"
                style={{ fontVariationSettings: `'FILL' ${isActive ? 1 : 0}, 'wght' ${isActive ? 600 : 400}` }}
              >
                {item.icon}
              </span>
              <span className="relative z-10 text-[10px] min-[360px]:text-[11px] font-medium leading-tight mt-0.5 truncate max-w-full">
                {item.name}
              </span>
              {item.path === '/profile' && safeUnread > 0 && (
                <span className="absolute top-1.5 right-[18%] z-20 w-2 h-2 rounded-full bg-[var(--md-sys-color-primary-container)]" />
              )}
            </Link>
          );
        })}
      </nav>

      {cmdOpen && <CommandPaletteModal open={cmdOpen} onClose={() => setCmdOpen(false)} />}
    </>
  );
}
