export default function PersonLoading() {
  return (
    <div className="min-h-screen bg-[var(--md-sys-color-background)] px-4 pt-6 pb-28 max-w-5xl mx-auto animate-pulse space-y-6">
      <div className="flex items-center gap-4">
        <div className="w-24 h-24 rounded-full bg-[var(--md-sys-color-surface-container-highest)]" />
        <div className="flex-1 space-y-2">
          <div className="h-7 w-48 rounded bg-[var(--md-sys-color-surface-container-highest)]" />
          <div className="h-4 w-32 rounded bg-[var(--md-sys-color-surface-container)]" />
        </div>
      </div>
      <div className="h-32 rounded-2xl bg-[var(--md-sys-color-surface-container)]" />
      <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-4">
        {[1, 2, 3, 4].map((i) => (
          <div key={i} className="aspect-[2/3] rounded-2xl bg-[var(--md-sys-color-surface-container-highest)]" />
        ))}
      </div>
    </div>
  );
}
