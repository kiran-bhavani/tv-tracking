"use client";

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useStore } from '@/store/useStore';

export default function DetailNavActions() {
  const [mounted, setMounted] = useState(false);
  const unreadCount = useStore((state) => state.notifications.filter((n) => !n.read).length);

  useEffect(() => {
    setMounted(true);
  }, []);

  const safeUnread = mounted ? unreadCount : 0;
  const notificationsLabel = safeUnread > 0 ? `Notifications (${safeUnread} unread)` : 'Notifications';

  return (
    <div className="absolute top-[max(1rem,env(safe-area-inset-top))] right-4 z-30 flex items-center gap-1.5">
      <button
        type="button"
        onClick={() => window.dispatchEvent(new CustomEvent('bp:open-search'))}
        aria-label="Search"
        className="w-11 h-11 rounded-full bg-black/55 backdrop-blur-xl border border-white/15 flex items-center justify-center text-white hover:bg-black/75 transition-all active:scale-95 shadow-lg"
      >
        <span className="material-symbols-rounded text-[20px]" aria-hidden="true">search</span>
      </button>
      <Link
        href="/notifications"
        aria-label={notificationsLabel}
        className="relative w-11 h-11 rounded-full bg-black/55 backdrop-blur-xl border border-white/15 flex items-center justify-center text-white hover:bg-black/75 transition-all active:scale-95 shadow-lg"
      >
        <span className="material-symbols-rounded text-[20px]" aria-hidden="true">notifications</span>
        {safeUnread > 0 && (
          <span className="absolute top-2.5 right-2.5 w-2 h-2 rounded-full bg-[var(--md-sys-color-primary-container)]" />
        )}
      </Link>
    </div>
  );
}
