"use client";

import { useEffect, useState } from 'react';
import dynamic from 'next/dynamic';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { motion } from 'framer-motion';
import { useStore } from '@/store/useStore';
import { triggerHaptic } from '@/lib/haptics';

const CommandPaletteModal = dynamic(() => import('./CommandPaletteModal'), { ssr: false });

const navItems = [
  { name: 'Shows', path: '/', icon: 'tv' },
  { name: 'Movies', path: '/movies', icon: 'movie' },
  { name: 'Discover', path: '/discover', icon: 'explore' },
  { name: 'Schedule', path: '/calendar', icon: 'calendar_month' },
  { name: 'Profile', path: '/profile', icon: 'person' },
];

const railUtilities = [
  { name: 'Community', path: '/community', icon: 'group' },
  { name: 'Notifications', path: '/notifications', icon: 'notifications', hasBadge: true },
  { name: 'Settings', path: '/settings', icon: 'settings' },
];

export default function BottomNav() {
  const pathname = usePathname();
  const unreadCount = useStore((state) => state.notifications.filter((n) => !n.read).length);
  const activeShowsCount = useStore(
    (state) => Object.values(state.watchlist).filter((item) => item.type === 'tv').length
  );
  const [cmdOpen, setCmdOpen] = useState(false);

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
    <nav
      aria-label="Primary"
      className="fixed bottom-[max(0.75rem,env(safe-area-inset-bottom))] left-1/2 -translate-x-1/2 w-[min(calc(100%-1.25rem),29rem)] glass-dock rounded-full py-1.5 px-2 flex justify-between items-center z-50
        md:top-0 md:bottom-0 md:left-0 md:translate-x-0 md:w-[88px] xl:w-[220px] md:h-screen md:flex-col md:justify-between md:py-5 md:px-2.5 xl:px-3.5 md:rounded-none md:border-y-0 md:border-l-0 md:border-r md:border-white/10"
    >
      {/* Brand Glyph + Title (Tablet Rail & Desktop/TV Drawer) */}
      <div className="hidden md:flex flex-col gap-3 w-full">
        <Link
          href="/"
          data-focusable="true"
          aria-label="BingePulse Home"
          className="flex items-center justify-center xl:justify-start gap-3 px-2 py-2 rounded-2xl hover:bg-white/5 transition-colors"
        >
          <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-[#FF5A36] to-[#FF8A3D] text-white flex items-center justify-center shadow-md shadow-[#FF5A36]/25 shrink-0">
            <span className="material-symbols-rounded text-[22px]" style={{ fontVariationSettings: "'FILL' 1" }}>
              stars
            </span>
          </div>
          <div className="hidden xl:flex flex-col min-w-0">
            <span className="text-[15px] font-bold tracking-tight text-[var(--md-sys-color-on-surface)] truncate">
              BingePulse
            </span>
            <span className="text-[10px] font-medium text-[var(--md-sys-color-secondary)] tracking-wider uppercase">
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
          className="hidden xl:flex items-center justify-between w-full px-3 py-2.5 rounded-xl bg-white/[0.04] hover:bg-white/[0.08] border border-white/10 text-xs text-[var(--md-sys-color-on-surface-variant)] transition-colors"
        >
          <span className="flex items-center gap-2">
            <span className="material-symbols-rounded text-[16px]">search</span>
            <span>Quick Search</span>
          </span>
          <kbd className="px-1.5 py-0.5 text-[10px] font-mono rounded bg-white/10 text-[var(--md-sys-color-on-surface)]">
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
              className="relative flex flex-col xl:flex-row items-center justify-center xl:justify-between min-w-[50px] min-h-[44px] md:w-full xl:px-3 xl:py-2.5 rounded-2xl transition-transform active:scale-95 group"
            >
              {isActive && (
                <motion.div
                  layoutId="bp-nav-indicator"
                  className="hidden xl:block absolute inset-0 rounded-2xl bg-[var(--md-sys-color-primary-container)] border border-[var(--md-sys-color-primary)]/25"
                  transition={{ type: 'spring', stiffness: 360, damping: 28 }}
                />
              )}

              <div className="flex flex-col xl:flex-row items-center xl:gap-3 relative z-10">
                <div className="relative flex items-center justify-center w-12 h-7 xl:w-auto xl:h-auto">
                  {isActive && (
                    <motion.div
                      layoutId="bp-nav-pill-mobile"
                      className="xl:hidden absolute inset-0 rounded-full bg-gradient-to-tr from-[#FF5A36]/25 to-[#FF8A3D]/20 border border-[#FF6B47]/40"
                      transition={{ type: 'spring', stiffness: 360, damping: 28 }}
                    />
                  )}
                  <span
                    className={`material-symbols-rounded relative z-10 transition-colors duration-200 text-[22px] ${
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
                <span className="hidden xl:inline-flex relative z-10 px-2 py-0.5 rounded-full text-[10px] font-semibold tabular-nums bg-white/10 text-[var(--md-sys-color-on-surface)]">
                  {activeShowsCount}
                </span>
              )}
            </Link>
          );
        })}

        {/* Mobile Quick Search Orb inside Pill Dock */}
        <button
          type="button"
          onClick={() => {
            triggerHaptic('light');
            setCmdOpen(true);
          }}
          aria-label="Quick Search"
          className="md:hidden flex items-center justify-center w-10 h-10 rounded-full bg-gradient-to-tr from-[#FF5A36] to-[#FF8A3D] text-white shadow-md shadow-[#FF5A36]/30 active:scale-90 transition-transform shrink-0 ml-1"
        >
          <span className="material-symbols-rounded text-[20px]">search</span>
        </button>
      </div>

      {/* Tablet Rail & Desktop/TV Drawer Secondary Utilities */}
      <div className="hidden md:flex flex-col items-center xl:items-stretch gap-1 pt-3 border-t border-white/10 w-full">
        <button
          type="button"
          data-focusable="true"
          onClick={() => setCmdOpen(true)}
          aria-label="Quick Search (Cmd+K)"
          title="Quick Search (Cmd+K)"
          className="xl:hidden w-11 h-11 rounded-full flex items-center justify-center text-[var(--md-sys-color-on-surface-variant)] hover:bg-white/10 hover:text-[var(--md-sys-color-on-surface)] transition-colors"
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
                  : 'text-[var(--md-sys-color-on-surface-variant)] hover:bg-white/10 hover:text-[var(--md-sys-color-on-surface)]'
              }`}
            >
              <span className="flex items-center gap-3">
                <span className="material-symbols-rounded text-[20px]">{util.icon}</span>
                <span className="hidden xl:inline text-[13px] font-medium">{util.name}</span>
              </span>
              {util.hasBadge && unreadCount > 0 && (
                <span className="absolute top-2.5 right-2.5 xl:static w-2 h-2 xl:w-auto xl:h-auto xl:px-1.5 xl:py-0.5 rounded-full bg-[var(--md-sys-color-error)] text-[10px] font-bold text-white tabular-nums">
                  <span className="hidden xl:inline">{unreadCount}</span>
                </span>
              )}
            </Link>
          );
        })}
      </div>

      {cmdOpen && <CommandPaletteModal open={cmdOpen} onClose={() => setCmdOpen(false)} />}
    </nav>
  );
}
