import Link from 'next/link';

export default function NotFound() {
  return (
    <div className="min-h-[80vh] flex items-center justify-center px-5 py-12">
      <div className="w-full max-w-md glass-tier-2 rounded-[2rem] p-8 text-center flex flex-col items-center gap-4 shadow-2xl">
        <div className="w-16 h-16 rounded-full bg-[var(--md-sys-color-primary-container)]/15 border border-[var(--md-sys-color-primary-container)]/35 flex items-center justify-center text-[var(--md-sys-color-primary)]">
          <span className="material-symbols-rounded text-[34px]">search_off</span>
        </div>
        <h1 className="text-[28px] font-extrabold tracking-tight text-[var(--md-sys-color-on-surface)]">
          Page Not Found
        </h1>
        <p className="text-[14px] text-[var(--md-sys-color-on-surface-variant)] leading-relaxed">
          We couldn&apos;t find the page or title you were looking for. It may have been moved or removed.
        </p>
        <div className="flex flex-wrap items-center justify-center gap-2.5 mt-2">
          <Link
            href="/"
            className="px-6 py-2.5 rounded-full bg-[var(--md-sys-color-primary-container)] text-[var(--bp-on-amber)] text-[13px] font-bold hover:brightness-110 liquid-spring shadow-[inset_0_1px_0_rgba(255,255,255,0.35)]"
          >
            Go Home
          </Link>
          <Link
            href="/discover"
            className="px-5 py-2.5 rounded-full glass-tier-1 text-[var(--md-sys-color-on-surface)] text-[13px] font-semibold hover:bg-[var(--bp-surface-hover)] liquid-spring"
          >
            Discover
          </Link>
        </div>
      </div>
    </div>
  );
}
