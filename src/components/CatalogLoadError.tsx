"use client";

import { useRouter } from 'next/navigation';

export default function CatalogLoadError({ title }: { title: string }) {
  const router = useRouter();
  return (
    <div className="min-h-screen pb-nav flex items-center justify-center px-4">
      <div className="glass-tier-1 rounded-[2rem] p-8 max-w-sm text-center flex flex-col items-center gap-3">
        <span className="material-symbols-rounded text-[32px] text-[var(--md-sys-color-error)]" aria-hidden="true">error</span>
        <h1 className="text-[20px] font-bold text-[var(--md-sys-color-on-surface)]">{title}</h1>
        <p className="text-[14px] text-[var(--md-sys-color-on-surface-variant)]">
          The catalog is unavailable right now. Check your connection and try again.
        </p>
        <button
          type="button"
          onClick={() => router.refresh()}
          className="mt-1 px-5 py-2.5 rounded-full bg-[var(--md-sys-color-primary-container)] text-[var(--md-sys-color-on-primary-fixed)] text-[13px] font-bold"
        >
          Try again
        </button>
      </div>
    </div>
  );
}
