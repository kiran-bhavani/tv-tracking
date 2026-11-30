"use client";

import { useRouter } from 'next/navigation';
import { ArrowLeft } from 'lucide-react';

export default function BackButton({ className }: { className?: string }) {
  const router = useRouter();

  const handleBack = () => {
    if (typeof window !== 'undefined' && window.history.length > 1) {
      router.back();
    } else {
      router.push('/');
    }
  };

  return (
    <button
      type="button"
      onClick={handleBack}
      aria-label="Go back"
      title="Go back"
      className={
        className ??
        "pt-safe-offset fixed sm:absolute top-4 left-4 z-50 w-11 h-11 rounded-full bg-black/60 backdrop-blur-md border border-[var(--md-sys-color-outline-variant)] flex items-center justify-center text-white hover:bg-black/80 transition-all active:scale-95 shadow-lg"
      }
    >
      <ArrowLeft className="w-5 h-5" />
    </button>
  );
}
