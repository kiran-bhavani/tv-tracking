"use client";

import { useAuth } from '@/contexts/AuthContext';
import { useRouter, usePathname } from 'next/navigation';
import { useEffect, useState } from 'react';
import { Loader2 } from 'lucide-react';

export default function OnboardingGuard({ children }: { children: React.ReactNode }) {
  const { user, loading, onboardingComplete, profileError, retryProfileLoad } = useAuth();
  const router = useRouter();
  const pathname = usePathname();
  const [isMounted, setIsMounted] = useState(false);

  useEffect(() => {
    setIsMounted(true);
  }, []);

  useEffect(() => {
    if (loading || !isMounted || profileError) return;

    const isAuthRoute =
      pathname === '/login' ||
      pathname === '/login/email' ||
      pathname === '/register' ||
      pathname === '/forgot-password';
    const isOnboardingRoute = pathname === '/onboarding';

    if (!user && isOnboardingRoute) {
      router.replace('/login');
    } else if (user && !onboardingComplete && !isOnboardingRoute) {
      router.replace('/onboarding');
    } else if (user && onboardingComplete && (isAuthRoute || isOnboardingRoute)) {
      router.replace('/');
    }
  }, [user, loading, onboardingComplete, profileError, pathname, router, isMounted]);

  if (isMounted && !loading && user && profileError) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[var(--md-sys-color-background)] px-4">
        <div className="max-w-sm glass-tier-1 rounded-[2rem] p-8 text-center flex flex-col items-center gap-3">
          <p className="text-[14px] text-[var(--md-sys-color-on-surface)]">{profileError}</p>
          <button
            type="button"
            onClick={retryProfileLoad}
            className="mt-2 px-5 py-2.5 rounded-full bg-[var(--md-sys-color-primary-container)] text-[var(--bp-on-amber)] text-[13px] font-bold"
          >
            Try again
          </button>
        </div>
      </div>
    );
  }

  if (isMounted && !loading && user && !onboardingComplete && pathname !== '/onboarding') {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[var(--md-sys-color-background)]">
        <Loader2 className="w-8 h-8 animate-spin text-[var(--md-sys-color-primary)]" />
      </div>
    );
  }

  return <>{children}</>;
}
