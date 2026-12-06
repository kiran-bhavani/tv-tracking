"use client";

import { useRouter } from 'next/navigation';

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
        "absolute top-[max(1rem,env(safe-area-inset-top))] left-4 z-30 w-10 h-10 rounded-full bg-black/55 backdrop-blur-xl border border-white/15 flex items-center justify-center text-white hover:bg-black/75 transition-all active:scale-95 shadow-lg"
      }
    >
      <span className="material-symbols-rounded text-[20px]">arrow_back</span>
    </button>
  );
}
