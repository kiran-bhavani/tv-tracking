"use client";

import Link from 'next/link';
import { usePathname } from 'next/navigation';

const ITEMS = [
  { href: '/profile', label: 'Profile', icon: 'person' },
  { href: '/diary', label: 'Diary', icon: 'book' },
  { href: '/community', label: 'Community', icon: 'group' },
  { href: '/settings', label: 'Settings', icon: 'settings' },
] as const;

export default function AccountNav() {
  const pathname = usePathname();

  return (
    <nav aria-label="Account" className="chip-scroll flex items-center gap-2 md:hidden">
      {ITEMS.map((item) => {
        const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
        return (
          <Link
            key={item.href}
            href={item.href}
            aria-current={active ? 'page' : undefined}
            className={`shrink-0 min-h-11 px-4 py-2 rounded-full text-[13px] font-semibold flex items-center gap-1.5 liquid-spring ${
              active
                ? 'bg-[var(--md-sys-color-primary-container)] text-[var(--md-sys-color-on-primary-fixed)]'
                : 'glass-tier-1 text-[var(--md-sys-color-on-surface)]'
            }`}
          >
            <span className="material-symbols-rounded text-[18px]" aria-hidden="true">{item.icon}</span>
            {item.label}
          </Link>
        );
      })}
    </nav>
  );
}
