"use client";

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { motion } from 'framer-motion';

const navItems = [
  { name: 'Shows', path: '/', icon: 'tv' },
  { name: 'Movies', path: '/movies', icon: 'movie' },
  { name: 'Discover', path: '/discover', icon: 'explore' },
  { name: 'Schedule', path: '/calendar', icon: 'calendar_month' },
  { name: 'Profile', path: '/profile', icon: 'person' },
];

export default function BottomNav() {
  const pathname = usePathname();

  if (pathname === '/onboarding' || pathname === '/login' || pathname === '/register') {
    return null;
  }

  return (
    <div className="fixed bottom-[max(0.5rem,env(safe-area-inset-bottom))] left-0 right-0 w-full px-3 pointer-events-none z-50 flex justify-center">
      <nav className="pointer-events-auto w-full max-w-md bg-[var(--md-sys-color-surface-container)] rounded-full py-2 px-2 flex justify-around items-center shadow-lg border border-[var(--md-sys-color-outline-variant)]/30">
        {navItems.map((item) => {
          const isActive = pathname === item.path;
          return (
            <Link 
              href={item.path} 
              key={item.name} 
              className="relative flex flex-col items-center justify-center w-[64px] h-[52px] rounded-full transition-transform active:scale-95"
            >
              <div className="relative flex items-center justify-center w-[64px] h-[32px]">
                {isActive && (
                  <motion.div
                    layoutId="m3-nav-indicator"
                    className="absolute inset-0 bg-[var(--md-sys-color-secondary-container)] rounded-full"
                    transition={{ type: "spring", stiffness: 300, damping: 25, mass: 1 }}
                  />
                )}
                <span 
                  className={`material-symbols-rounded relative z-10 transition-colors duration-200 text-[24px] ${
                    isActive ? 'text-[var(--md-sys-color-on-secondary-container)]' : 'text-[var(--md-sys-color-on-surface-variant)]'
                  }`}
                  style={{ fontVariationSettings: `'FILL' ${isActive ? 1 : 0}, 'wght' ${isActive ? 500 : 400}` }}
                >
                  {item.icon}
                </span>
              </div>
              
              <span 
                className={`text-[12px] font-medium leading-[16px] tracking-[0.5px] mt-1 relative z-10 transition-colors duration-200 ${
                  isActive ? 'text-[var(--md-sys-color-on-surface)]' : 'text-[var(--md-sys-color-on-surface-variant)]'
                }`}
              >
                {item.name}
              </span>
            </Link>
          );
        })}
      </nav>
    </div>
  );
}

