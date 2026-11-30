"use client";

import { useEffect, useState } from 'react';
import dynamic from 'next/dynamic';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { motion } from 'framer-motion';
import { useStore } from '@/store/useStore';

const CommandPaletteModal = dynamic(() => import('./CommandPaletteModal'), { ssr: false });

const navItems = [
  { name: 'Shows', path: '/', icon: 'tv' },
  { name: 'Movies', path: '/movies', icon: 'movie' },
  { name: 'Discover', path: '/discover', icon: 'explore' },
  { name: 'Schedule', path: '/calendar', icon: 'calendar_month' },
  { name: 'Profile', path: '/profile', icon: 'person' },
];

const railUtilities = [
  { name: 'Search', path: '/search', icon: 'search' },
  { name: 'Community', path: '/community', icon: 'group' },
  { name: 'Alerts', path: '/notifications', icon: 'notifications', hasBadge: true },
  { name: 'Settings', path: '/settings', icon: 'settings' },
];

export default function BottomNav() {
  const pathname = usePathname();
  const unreadCount = useStore((state) => state.notifications.filter((n) => !n.read).length);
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
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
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
      className="fixed bottom-[max(0.5rem,env(safe-area-inset-bottom))] left-1/2 -translate-x-1/2 w-[min(calc(100%-1.5rem),28rem)] bg-[var(--md-sys-color-surface-container)]/95 backdrop-blur-xl rounded-full py-2 px-2 flex justify-around items-center shadow-lg border border-[var(--md-sys-color-outline-variant)]/40 z-50
        md:top-0 md:bottom-0 md:left-0 md:translate-x-0 md:w-[88px] md:h-screen md:flex-col md:justify-between md:py-5 md:px-2 md:rounded-none md:border-y-0 md:border-l-0 md:border-r md:shadow-none"
    >
      {/* Brand Glyph on Desktop Navigation Rail */}
      <Link
        href="/"
        aria-label="BingePulse Home"
        className="hidden md:flex w-12 h-12 rounded-2xl bg-[var(--md-sys-color-primary-container)] text-[var(--md-sys-color-on-primary-container)] items-center justify-center shadow-sm hover:opacity-90 transition-opacity"
      >
        <span className="material-symbols-rounded text-[24px]" style={{ fontVariationSettings: "'FILL' 1" }}>
          stars
        </span>
      </Link>

      {/* Primary Destinations */}
      <div className="flex w-full justify-around items-center md:flex-col md:gap-2">
        {navItems.map((item) => {
          const isActive = pathname === item.path;
          return (
            <Link
              href={item.path}
              key={item.name}
              aria-current={isActive ? 'page' : undefined}
              className="relative flex flex-col items-center justify-center min-w-[56px] min-h-[48px] md:w-16 rounded-2xl transition-transform active:scale-95"
            >
              <div className="relative flex items-center justify-center w-14 h-8">
                {isActive && (
                  <motion.div
                    layoutId="m3-nav-indicator"
                    className="absolute inset-0 bg-[var(--md-sys-color-secondary-container)] rounded-full"
                    transition={{ type: "spring", stiffness: 300, damping: 25, mass: 1 }}
                  />
                )}
                <span
                  className={`material-symbols-rounded relative z-10 transition-colors duration-200 text-[24px] ${
                    isActive
                      ? 'text-[var(--md-sys-color-on-secondary-container)]'
                      : 'text-[var(--md-sys-color-on-surface-variant)]'
                  }`}
                  style={{ fontVariationSettings: `'FILL' ${isActive ? 1 : 0}, 'wght' ${isActive ? 500 : 400}` }}
                >
                  {item.icon}
                </span>
              </div>

              <span
                className={`text-[11px] font-medium leading-[15px] tracking-[0.4px] mt-0.5 relative z-10 transition-colors duration-200 ${
                  isActive ? 'text-[var(--md-sys-color-on-surface)] font-semibold' : 'text-[var(--md-sys-color-on-surface-variant)]'
                }`}
              >
                {item.name}
              </span>
            </Link>
          );
        })}
      </div>

      {/* Desktop Rail Secondary Utilities */}
      <div className="hidden md:flex flex-col items-center gap-1 pt-3 border-t border-[var(--md-sys-color-outline-variant)]/40 w-full">
        <button
          type="button"
          onClick={() => setCmdOpen(true)}
          aria-label="Command Palette (Cmd+K)"
          title="Quick Jump (Cmd+K)"
          className="w-11 h-11 rounded-full flex items-center justify-center text-[var(--md-sys-color-on-surface-variant)] hover:bg-[var(--md-sys-color-surface-container-high)] hover:text-[var(--md-sys-color-on-surface)] transition-colors"
        >
          <span className="material-symbols-rounded text-[21px]">terminal</span>
        </button>
        {railUtilities.map((util) => {
          const isActive = pathname === util.path;
          return (
            <Link
              key={util.name}
              href={util.path}
              aria-label={util.name}
              aria-current={isActive ? 'page' : undefined}
              title={util.name}
              className={`relative w-11 h-11 rounded-full flex items-center justify-center transition-colors ${
                isActive
                  ? 'bg-[var(--md-sys-color-primary-container)] text-[var(--md-sys-color-on-primary-container)]'
                  : 'text-[var(--md-sys-color-on-surface-variant)] hover:bg-[var(--md-sys-color-surface-container-high)] hover:text-[var(--md-sys-color-on-surface)]'
              }`}
            >
              <span className="material-symbols-rounded text-[21px]">{util.icon}</span>
              {util.hasBadge && unreadCount > 0 && (
                <span className="absolute top-2.5 right-2.5 w-2 h-2 rounded-full bg-[var(--md-sys-color-error)]" />
              )}
            </Link>
          );
        })}
      </div>
      {cmdOpen && <CommandPaletteModal open={cmdOpen} onClose={() => setCmdOpen(false)} />}
    </nav>
  );
}
