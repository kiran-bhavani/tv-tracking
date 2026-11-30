export default function ShowLoading() {
  return (
    <div className="min-h-screen bg-[var(--md-sys-color-background)] animate-pulse">
      <div className="h-[40vh] min-h-[300px] bg-[var(--md-sys-color-surface-container)]" />
      <div className="max-w-6xl mx-auto px-4 md:px-8 -mt-12 grid grid-cols-1 lg:grid-cols-12 gap-8">
        <div className="lg:col-span-5 space-y-4">
          <div className="flex gap-4 items-end">
            <div className="w-28 aspect-[2/3] rounded-2xl bg-[var(--md-sys-color-surface-container-highest)]" />
            <div className="flex-1 space-y-2 pb-2">
              <div className="h-7 bg-[var(--md-sys-color-surface-container-highest)] rounded w-3/4" />
              <div className="h-4 bg-[var(--md-sys-color-surface-container-highest)] rounded w-1/2" />
            </div>
          </div>
          <div className="h-12 rounded-2xl bg-[var(--md-sys-color-surface-container-highest)]" />
          <div className="h-32 rounded-2xl bg-[var(--md-sys-color-surface-container)]" />
        </div>
        <div className="lg:col-span-7 space-y-4 pt-6">
          <div className="h-6 bg-[var(--md-sys-color-surface-container-highest)] rounded w-36" />
          <div className="h-24 rounded-2xl bg-[var(--md-sys-color-surface-container)]" />
          <div className="h-48 rounded-2xl bg-[var(--md-sys-color-surface-container)]" />
        </div>
      </div>
    </div>
  );
}
