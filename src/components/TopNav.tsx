"use client";

import { useState } from 'react';
import Link from 'next/link';
import dynamic from 'next/dynamic';

const SearchAutoCompleteModal = dynamic(() => import('./SearchAutoCompleteModal'), { ssr: false });

import { useStore } from '@/store/useStore';

export default function TopNav({ title = "BingePulse" }: { title?: string }) {
  const [showSearch, setShowSearch] = useState(false);
  const unreadCount = useStore(state => state.notifications.filter(n => !n.read).length);

  return (
    <>
      <header className="sticky top-0 z-40 bg-[var(--md-sys-color-surface)]/90 backdrop-blur-xl pt-safe px-4 py-3 flex justify-between items-center border-b border-[var(--md-sys-color-outline-variant)]/50">
        <div className="flex items-center gap-2">
          <div className="w-10 h-10 rounded-[12px] bg-[var(--md-sys-color-primary-container)] flex items-center justify-center text-[var(--md-sys-color-on-primary-container)]">
            <span className="material-symbols-rounded" style={{ fontVariationSettings: "'FILL' 1" }}>stars</span>
          </div>
          <h1 className="text-[22px] leading-[28px] font-normal text-[var(--md-sys-color-on-surface)] flex items-center gap-1.5">
            {title}
          </h1>
        </div>

        <div className="flex gap-2 items-center">
          <button
            onClick={() => setShowSearch(true)}
            className="w-12 h-12 rounded-full flex items-center justify-center text-[var(--md-sys-color-on-surface-variant)] hover:bg-[var(--md-sys-color-surface-variant)]/30 hover:text-[var(--md-sys-color-on-surface)] transition-colors active:bg-[var(--md-sys-color-surface-variant)]/50"
            title="Instant Search"
            aria-label="Instant Search"
          >
            <span className="material-symbols-rounded">search</span>
          </button>

          <Link 
            href="/community" 
            className="w-12 h-12 rounded-full flex items-center justify-center text-[var(--md-sys-color-on-surface-variant)] hover:bg-[var(--md-sys-color-surface-variant)]/30 hover:text-[var(--md-sys-color-on-surface)] transition-colors active:bg-[var(--md-sys-color-surface-variant)]/50"
            title="Community Feed"
            aria-label="Community Feed"
          >
            <span className="material-symbols-rounded">group</span>
          </Link>

          <Link 
            href="/notifications" 
            className="w-12 h-12 rounded-full flex items-center justify-center text-[var(--md-sys-color-on-surface-variant)] hover:bg-[var(--md-sys-color-surface-variant)]/30 hover:text-[var(--md-sys-color-on-surface)] transition-colors active:bg-[var(--md-sys-color-surface-variant)]/50 relative"
            title="Notifications"
            aria-label="Notifications"
          >
            <span className="material-symbols-rounded">notifications</span>
            {unreadCount > 0 && (
              <span className="absolute top-3 right-3 w-2.5 h-2.5 bg-[var(--md-sys-color-error)] rounded-full border-2 border-[var(--md-sys-color-surface)]"></span>
            )}
          </Link>

          <Link 
            href="/settings" 
            className="w-12 h-12 rounded-full flex items-center justify-center text-[var(--md-sys-color-on-surface-variant)] hover:bg-[var(--md-sys-color-surface-variant)]/30 hover:text-[var(--md-sys-color-on-surface)] transition-colors active:bg-[var(--md-sys-color-surface-variant)]/50"
            title="Settings"
            aria-label="Settings"
          >
            <span className="material-symbols-rounded">settings</span>
          </Link>
        </div>
      </header>

      {showSearch && (
        <SearchAutoCompleteModal isOpen={showSearch} onClose={() => setShowSearch(false)} />
      )}
    </>
  );
}
