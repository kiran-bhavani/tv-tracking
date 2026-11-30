export default function CalendarLoading() {
  return (
    <div className="min-h-screen bg-[var(--md-sys-color-background)] px-4 pt-6 pb-28 max-w-4xl mx-auto animate-pulse space-y-4">
      <div className="h-10 w-48 rounded-xl bg-[var(--md-sys-color-surface-container-highest)]" />
      {[1, 2, 3, 4, 5].map((i) => (
        <div key={i} className="h-24 rounded-2xl bg-[var(--md-sys-color-surface-container)]" />
      ))}
    </div>
  );
}
