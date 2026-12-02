"use client";

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';

/**
 * Legacy /feed route — consolidated into /community?tab=activity.
 */
export default function FeedRedirectPage() {
  const router = useRouter();
  useEffect(() => {
    router.replace('/community?tab=activity');
  }, [router]);

  return (
    <div className="min-h-screen bg-[var(--md-sys-color-background)] flex items-center justify-center text-sm text-[var(--md-sys-color-on-surface-variant)]">
      Redirecting to Community Activity...
    </div>
  );
}
