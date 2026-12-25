"use client";

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { motion, AnimatePresence } from 'framer-motion';
import Link from 'next/link';
import { useStore, AppNotification } from '@/store/useStore';
import { formatDistanceToNow } from 'date-fns';
import TopNav from '@/components/TopNav';

const getIconForType = (type: string) => {
  switch (type) {
    case 'upcoming':
      return 'tv';
    case 'social':
      return 'group';
    default:
      return 'notifications';
  }
};

export default function NotificationsPage() {
  const router = useRouter();
  const [mounted, setMounted] = useState(false);
  const storeNotifications = useStore((state) => state.notifications);
  const notifications = mounted ? storeNotifications : [];
  const markAllNotificationsRead = useStore((state) => state.markAllNotificationsRead);
  const markNotificationRead = useStore((state) => state.markNotificationRead);
  const clearNotifications = useStore((state) => state.clearNotifications);

  useEffect(() => {
    setMounted(true);
  }, []);

  const handleNotificationClick = (notif: AppNotification) => {
    if (!notif.read) {
      markNotificationRead(notif.id);
    }
    if (notif.targetUrl) {
      router.push(notif.targetUrl);
    }
  };

  const hasUnread = notifications.some((n) => !n.read);

  return (
    <div className="min-h-screen pb-32 md:pb-12">
      <TopNav
        title="Notifications"
        badge={hasUnread ? `${notifications.filter((n) => !n.read).length} Unread` : undefined}
      />

      <div className="max-w-4xl mx-auto px-4 md:px-8 pt-6 flex flex-col gap-6">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => (window.history.length > 1 ? router.back() : router.push('/'))}
              aria-label="Go back"
              className="w-10 h-10 glass-tier-1 hover:bg-[var(--bp-surface-hover)] rounded-full flex items-center justify-center liquid-spring"
            >
              <span className="material-symbols-rounded text-[20px]">arrow_back</span>
            </button>
            <h1 className="hidden md:block text-[32px] font-bold tracking-tight text-[var(--md-sys-color-on-surface)]">
              Notifications
            </h1>
          </div>

          {hasUnread ? (
            <button
              type="button"
              onClick={markAllNotificationsRead}
              className="px-4 py-2 rounded-full bg-[var(--md-sys-color-primary-container)] text-[var(--md-sys-color-on-primary-fixed)] text-[13px] font-semibold hover:brightness-110 flex items-center gap-1.5 liquid-spring"
            >
              <span className="material-symbols-rounded text-[16px]">done_all</span>
              Mark all read
            </button>
          ) : notifications.length > 0 ? (
            <button
              type="button"
              onClick={clearNotifications}
              className="px-4 py-2 rounded-full glass-tier-1 hover:bg-[var(--md-sys-color-error-container)]/60 text-[13px] font-semibold text-[var(--md-sys-color-on-surface-variant)] hover:text-[var(--md-sys-color-error)] transition-colors liquid-spring"
            >
              Clear all
            </button>
          ) : null}
        </div>

        {!mounted ? (
          <div className="space-y-3">
            {[1, 2, 3].map((i) => (
              <div key={i} className="h-20 rounded-[1.5rem] bg-[var(--bp-surface-subtle)] animate-pulse" />
            ))}
          </div>
        ) : notifications.length === 0 ? (
          <div className="glass-tier-1 rounded-[2rem] p-10 text-center flex flex-col items-center gap-3">
            <div className="w-16 h-16 rounded-full bg-[var(--md-sys-color-primary-container)]/15 border border-[var(--md-sys-color-primary-container)]/35 flex items-center justify-center text-[var(--md-sys-color-primary-container)] mb-1">
              <span className="material-symbols-rounded text-[32px]">notifications</span>
            </div>
            <h2 className="text-xl font-bold text-[var(--md-sys-color-on-surface)]">No Notifications Yet</h2>
            <p className="text-sm text-[var(--md-sys-color-on-surface-variant)] max-w-xs leading-relaxed">
              You&apos;ll get alerted here whenever new episodes of your tracked shows air today or tomorrow.
            </p>
            <Link
              href="/discover"
              className="mt-2 px-6 py-2.5 bg-[var(--md-sys-color-primary-container)] text-[var(--md-sys-color-on-primary-fixed)] rounded-full font-bold text-sm hover:brightness-110 liquid-spring"
            >
              + Discover Shows
            </Link>
          </div>
        ) : (
          <div className="space-y-3">
            <AnimatePresence>
              {notifications.map((notif, idx) => {
                const iconName = getIconForType(notif.type);
                const parsedDate = notif.timestamp ? new Date(notif.timestamp) : null;
                const timeAgo =
                  parsedDate && !Number.isNaN(parsedDate.getTime())
                    ? formatDistanceToNow(parsedDate, { addSuffix: true })
                    : 'recently';

                return (
                  <motion.button
                    type="button"
                    key={notif.id}
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, scale: 0.95 }}
                    transition={{ delay: Math.min(idx * 0.04, 0.25) }}
                    onClick={() => handleNotificationClick(notif)}
                    className={`w-full text-left flex gap-4 p-4 rounded-[1.5rem] glass-tier-1 ${
                      !notif.read ? 'border-[var(--md-sys-color-primary-container)]/50' : ''
                    } transition-all ${notif.targetUrl ? 'cursor-pointer hover:bg-[var(--bp-surface-hover)]' : ''}`}
                  >
                    <div
                      className={`mt-0.5 flex-shrink-0 w-10 h-10 rounded-full flex items-center justify-center ${
                        notif.iconBg || 'bg-[var(--md-sys-color-primary-container)]/15'
                      } ${notif.iconColor || 'text-[var(--md-sys-color-primary-container)]'}`}
                    >
                      <span className="material-symbols-rounded text-[20px]">{iconName}</span>
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex justify-between items-start gap-2">
                        <h3 className="font-semibold text-[15px] truncate text-[var(--md-sys-color-on-surface)]">
                          {notif.title}
                        </h3>
                        <span className="text-[11px] font-semibold text-[var(--md-sys-color-on-surface-variant)] whitespace-nowrap">
                          {timeAgo}
                        </span>
                      </div>
                      <p className="text-[13px] text-[var(--md-sys-color-on-surface-variant)] mt-1 leading-snug line-clamp-2">
                        {notif.message}
                      </p>
                    </div>
                    {!notif.read && (
                      <div className="w-2.5 h-2.5 rounded-full bg-[var(--md-sys-color-primary-container)] mt-2 flex-shrink-0 shadow-[0_0_8px_#FF9F0A]" />
                    )}
                  </motion.button>
                );
              })}
            </AnimatePresence>
          </div>
        )}
      </div>
    </div>
  );
}
