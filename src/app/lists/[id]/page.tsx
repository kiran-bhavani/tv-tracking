'use client';

import { use, useState } from 'react';
import Link from 'next/link';
import TopNav from '@/components/TopNav';
import ShowCard from '@/components/ShowCard';
import ManageListModal from '@/components/ManageListModal';
import { useStore, findWatchlistItem, normalizeCustomListItems } from '@/store/useStore';
import { useStoreHydrated } from '@/hooks/useStoreHydrated';

export default function LocalListPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const hydrated = useStoreHydrated();
  const customLists = useStore((s) => s.customLists);
  const watchlist = useStore((s) => s.watchlist);
  const updateList = useStore((s) => s.updateList);
  const [editing, setEditing] = useState(false);

  const list = customLists.find((entry) => entry.id === id);
  const items = list ? normalizeCustomListItems(list, watchlist) : [];

  const moveItem = (index: number, direction: -1 | 1) => {
    if (!list) return;
    const nextIndex = index + direction;
    if (nextIndex < 0 || nextIndex >= items.length) return;
    const next = items.slice();
    const [moved] = next.splice(index, 1);
    next.splice(nextIndex, 0, moved);
    updateList(list.id, list.name, list.description, next, true, list.isPublic);
  };

  return (
    <div className="min-h-screen pb-nav">
      <TopNav title={list?.name || 'List'} />
      <div className="w-full max-w-7xl mx-auto px-4 md:px-8 pt-6 flex flex-col gap-6">
        {!hydrated ? (
          <p className="text-[14px] text-[var(--md-sys-color-on-surface-variant)]">Loading list…</p>
        ) : !list ? (
          <div className="glass-tier-1 rounded-[2rem] p-8 text-center">
            <h1 className="text-[20px] font-bold text-[var(--md-sys-color-on-surface)]">List not found</h1>
            <p className="text-[14px] text-[var(--md-sys-color-on-surface-variant)] mt-2">
              This list is saved on this device. Open Profile to see your lists.
            </p>
            <Link
              href="/profile"
              className="inline-flex mt-4 px-5 py-2.5 rounded-full bg-[var(--md-sys-color-primary-container)] text-[var(--md-sys-color-on-primary-fixed)] text-[13px] font-bold"
            >
              Go to Profile
            </Link>
          </div>
        ) : (
          <>
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h1 className="text-[28px] font-bold tracking-tight text-[var(--md-sys-color-on-surface)]">
                  {list.name}
                </h1>
                {list.description ? (
                  <p className="text-[14px] text-[var(--md-sys-color-on-surface-variant)] mt-1 max-w-2xl">
                    {list.description}
                  </p>
                ) : null}
                <p className="text-[12px] font-semibold text-[var(--md-sys-color-primary)] mt-2 tabular-nums">
                  {items.length} {items.length === 1 ? 'title' : 'titles'}
                  {list.isRanked ? ' · Ranked' : ''}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setEditing(true)}
                className="px-4 py-2.5 rounded-full glass-tier-1 text-[13px] font-semibold text-[var(--md-sys-color-on-surface)]"
              >
                Edit list
              </button>
            </div>

            {items.length === 0 ? (
              <p className="text-[14px] text-[var(--md-sys-color-on-surface-variant)]">
                This list is empty. Add titles from a show or movie page.
              </p>
            ) : (
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4">
                {items.map((item, index) => {
                  const entry = findWatchlistItem(watchlist, item.id, item.mediaType);
                  return (
                    <div key={`${item.mediaType}_${item.id}`} className="flex flex-col gap-2">
                      <ShowCard
                        className="w-full"
                        rank={list.isRanked ? index + 1 : undefined}
                        show={{
                          id: item.id,
                          name: entry?.name || 'Title',
                          poster_path: entry?.poster_path || null,
                          media_type: item.mediaType,
                        }}
                      />
                      {list.isRanked && (
                        <div className="flex items-center justify-center gap-2">
                          <button
                            type="button"
                            onClick={() => moveItem(index, -1)}
                            disabled={index === 0}
                            aria-label={`Move ${entry?.name || 'title'} up`}
                            className="w-9 h-9 rounded-full glass-tier-2 disabled:opacity-40"
                          >
                            <span className="material-symbols-rounded text-[18px]">arrow_upward</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => moveItem(index, 1)}
                            disabled={index === items.length - 1}
                            aria-label={`Move ${entry?.name || 'title'} down`}
                            className="w-9 h-9 rounded-full glass-tier-2 disabled:opacity-40"
                          >
                            <span className="material-symbols-rounded text-[18px]">arrow_downward</span>
                          </button>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </>
        )}
      </div>
      {editing && list && <ManageListModal list={list} onClose={() => setEditing(false)} />}
    </div>
  );
}
