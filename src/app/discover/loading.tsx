export default function DiscoverLoading() {
  return (
    <div className="min-h-screen bg-[var(--md-sys-color-background)] px-4 pt-6 pb-28 max-w-7xl mx-auto animate-pulse space-y-6">
      <div className="h-12 rounded-full bg-[var(--md-sys-color-surface-container)]" />
      <div className="flex gap-2 overflow-hidden">
        {[1, 2, 3, 4, 5].map((i) => (
          <div key={i} className="h-9 w-24 rounded-full bg-[var(--md-sys-color-surface-container-highest)]" />
        ))}
      </div>
      <div className="h-64 rounded-3xl bg-[var(--md-sys-color-surface-container)]" />
      <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 lg:grid-cols-6 gap-4">
        {[1, 2, 3, 4, 5, 6].map((i) => (
          <div key={i} className="aspect-[2/3] rounded-2xl bg-[var(--md-sys-color-surface-container-highest)]" />
        ))}
      </div>
    </div>
  );
}
