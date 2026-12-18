export default function Spinner({ className = 'w-6 h-6' }: { className?: string }) {
  return (
    <span
      role="status"
      aria-label="Loading"
      className={`inline-block rounded-full border-2 border-[var(--md-sys-color-primary)] border-t-transparent animate-spin ${className}`}
    />
  );
}
