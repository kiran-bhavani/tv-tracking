"use client";

import { useAuth } from '@/contexts/AuthContext';
import { useRouter, usePathname } from 'next/navigation';
import { useEffect, useState } from 'react';
import { Loader2 } from 'lucide-react';

export default function OnboardingGuard({ children }: { children: React.ReactNode }) {
  const { user, loading, onboardingComplete } = useAuth();
  const router = useRouter();
  const pathname = usePathname();
  const [isMounted, setIsMounted] = useState(false);

  useEffect(() => {
    setIsMounted(true);
  }, []);

  useEffect(() => {
    if (loading || !isMounted) return;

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
  }, [user, loading, onboardingComplete, pathname, router, isMounted]);

  // Only pause visible route transition once auth has resolved and an authenticated user must onboard.
  // Never block SSR/guest first paint with a full-screen spinner.
  if (isMounted && !loading && user && !onboardingComplete && pathname !== '/onboarding') {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[var(--md-sys-color-background)]">
        <Loader2 className="w-8 h-8 animate-spin text-[var(--md-sys-color-primary)]" />
      </div>
    );
  }

  return <>{children}</>;
}
