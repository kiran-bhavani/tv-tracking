"use client";

import AccessibleModal from '@/components/ui/AccessibleModal';

export interface FilterOption<T extends string = string> {
  id: T;
  label: string;
}

interface FilterSortSheetProps {
  open: boolean;
  onClose: () => void;
  title?: string;
  statusOptions?: readonly FilterOption[];
  statusValue?: string;
  onStatusChange?: (id: any) => void;
  sortOptions: readonly FilterOption[];
  sortValue: string;
  onSortChange: (id: any) => void;
  viewMode?: 'card' | 'grid';
  onViewModeChange?: (mode: 'card' | 'grid') => void;
  onReset?: () => void;
}

export default function FilterSortSheet({
  open,
  onClose,
  title = 'Filter & Sort',
  statusOptions,
  statusValue,
  onStatusChange,
  sortOptions,
  sortValue,
  onSortChange,
  viewMode,
  onViewModeChange,
  onReset,
}: FilterSortSheetProps) {
  return (
    <AccessibleModal
      open={open}
      onClose={onClose}
      labelledBy="liquid-filter-sort-title"
      variant="sheet"
    >
      <div className="glass-tier-2 rounded-t-[2rem] sm:rounded-[2rem] p-5 sm:p-6 space-y-6 overflow-y-auto border border-white/15">
        {/* Drag Handle */}
        <div className="mx-auto h-1 w-10 rounded-full bg-[var(--md-sys-color-on-surface-variant)]/40 sm:hidden" />

        {/* Header */}
        <div className="flex items-center justify-between">
          <h2
            id="liquid-filter-sort-title"
            className="text-[20px] font-semibold tracking-tight text-[var(--md-sys-color-on-surface)]"
          >
            {title}
          </h2>
          <div className="flex items-center gap-3">
            {onReset && (
              <button
                type="button"
                onClick={onReset}
                className="text-[14px] font-semibold text-[var(--md-sys-color-primary-container)] hover:text-[var(--md-sys-color-primary)] liquid-spring"
              >
                Reset All
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="Close"
              className="w-9 h-9 rounded-full liquid-glass-pill flex items-center justify-center text-[var(--md-sys-color-on-surface)] hover:bg-white/15 liquid-spring"
            >
              <span className="material-symbols-rounded text-[18px]">close</span>
            </button>
          </div>
        </div>

        {/* Status Pills */}
        {statusOptions && statusOptions.length > 0 && onStatusChange && (
          <div>
            <p className="text-[12px] font-semibold uppercase tracking-wider text-[var(--md-sys-color-on-surface-variant)] mb-3">
              Status
            </p>
            <div className="flex flex-wrap gap-2">
              {statusOptions.map((chip) => {
                const active = statusValue === chip.id;
                return (
                  <button
                    key={chip.id}
                    type="button"
                    onClick={() => onStatusChange(chip.id)}
                    className={`flex items-center gap-1.5 rounded-full px-4 py-2 text-[13px] font-semibold liquid-spring ${
                      active
                        ? 'bg-[var(--md-sys-color-primary-container)]/20 border border-[var(--md-sys-color-primary-container)]/60 text-[var(--md-sys-color-primary)] shadow-[inset_0_1px_0_rgba(255,198,136,0.28)]'
                        : 'liquid-glass-pill text-[var(--md-sys-color-on-surface-variant)] hover:text-[var(--md-sys-color-on-surface)]'
                    }`}
                  >
                    {active && (
                      <span
                        className="material-symbols-rounded text-[16px] text-[var(--md-sys-color-primary-container)]"
                        style={{ fontVariationSettings: "'FILL' 1" }}
                      >
                        check_circle
                      </span>
                    )}
                    <span>{chip.label}</span>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Sort By */}
        <div>
          <p className="text-[12px] font-semibold uppercase tracking-wider text-[var(--md-sys-color-on-surface-variant)] mb-3">
            Sort By
          </p>
          <div className="flex flex-wrap gap-2">
            {sortOptions.map((mode) => {
              const active = sortValue === mode.id;
              return (
                <button
                  key={mode.id}
                  type="button"
                  onClick={() => onSortChange(mode.id)}
                  className={`flex items-center gap-1.5 rounded-full px-4 py-2 text-[13px] font-semibold liquid-spring ${
                    active
                      ? 'bg-[var(--md-sys-color-primary-container)]/20 border border-[var(--md-sys-color-primary-container)]/60 text-[var(--md-sys-color-primary)] shadow-[inset_0_1px_0_rgba(255,198,136,0.28)]'
                      : 'liquid-glass-pill text-[var(--md-sys-color-on-surface-variant)] hover:text-[var(--md-sys-color-on-surface)]'
                  }`}
                >
                  {active && (
                    <span
                      className="material-symbols-rounded text-[16px] text-[var(--md-sys-color-primary-container)]"
                      style={{ fontVariationSettings: "'FILL' 1" }}
                    >
                      check_circle
                    </span>
                  )}
                  <span>{mode.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Layout */}
        {viewMode && onViewModeChange && (
          <div>
            <p className="text-[12px] font-semibold uppercase tracking-wider text-[var(--md-sys-color-on-surface-variant)] mb-3">
              Layout
            </p>
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => onViewModeChange('card')}
                className={`py-2.5 px-4 rounded-full text-[13px] font-semibold flex items-center justify-center gap-2 liquid-spring ${
                  viewMode === 'card'
                    ? 'bg-[var(--md-sys-color-primary-container)]/20 border border-[var(--md-sys-color-primary-container)]/60 text-[var(--md-sys-color-primary)]'
                    : 'liquid-glass-pill text-[var(--md-sys-color-on-surface-variant)] hover:text-[var(--md-sys-color-on-surface)]'
                }`}
              >
                <span className="material-symbols-rounded text-[18px]">view_agenda</span>
                <span>Cards</span>
              </button>
              <button
                type="button"
                onClick={() => onViewModeChange('grid')}
                className={`py-2.5 px-4 rounded-full text-[13px] font-semibold flex items-center justify-center gap-2 liquid-spring ${
                  viewMode === 'grid'
                    ? 'bg-[var(--md-sys-color-primary-container)]/20 border border-[var(--md-sys-color-primary-container)]/60 text-[var(--md-sys-color-primary)]'
                    : 'liquid-glass-pill text-[var(--md-sys-color-on-surface-variant)] hover:text-[var(--md-sys-color-on-surface)]'
                }`}
              >
                <span className="material-symbols-rounded text-[18px]">grid_view</span>
                <span>Grid</span>
              </button>
            </div>
          </div>
        )}

        {/* Apply CTA */}
        <button
          type="button"
          onClick={onClose}
          className="w-full py-3 rounded-full bg-[var(--md-sys-color-primary-container)] text-[var(--md-sys-color-on-primary-fixed)] text-[14px] font-bold hover:brightness-110 liquid-spring shadow-[inset_0_1px_0_rgba(255,255,255,0.35)]"
        >
          Apply Filters
        </button>
      </div>
    </AccessibleModal>
  );
}
