'use client';

import Link from 'next/link';
import { useStore, findWatchlistItem, normalizeCustomListItems } from '@/store/useStore';
import ShowCard from '@/components/ShowCard';

export default function ListShelves() {
  const customLists = useStore((s) => s.customLists);
  const watchlist = useStore((s) => s.watchlist);

  const shelves = (customLists || [])
    .map((list) => {
      const items = normalizeCustomListItems(list, watchlist)
        .map((item) => {
          const entry = findWatchlistItem(watchlist, item.id, item.mediaType);
          return {
            id: item.id,
            mediaType: item.mediaType,
            name: entry?.name || 'Title',
            poster_path: entry?.poster_path || null,
          };
        })
        .slice(0, 12);
      return { list, items };
    })
    .filter((shelf) => shelf.items.length > 0);

  if (shelves.length === 0) return null;

  return (
    <div className="flex flex-col gap-7">
      {shelves.map(({ list, items }) => (
        <section key={list.id}>
          <div className="flex items-center justify-between mb-3 px-1 gap-3">
            <Link href={`/lists/${list.id}`} className="min-w-0">
              <h2 className="font-display text-lg sm:text-xl font-bold text-[var(--md-sys-color-on-surface)] tracking-tight truncate">
                {list.name}
              </h2>
            </Link>
            <Link
              href={`/lists/${list.id}`}
              className="shrink-0 text-[12px] font-semibold text-[var(--md-sys-color-primary)]"
            >
              Open list
            </Link>
          </div>
          <div className="flex overflow-x-auto gap-3.5 -mx-4 px-4 pb-2 snap-x snap-mandatory hide-scrollbar">
            {items.map((item) => (
              <ShowCard
                key={`${list.id}_${item.mediaType}_${item.id}`}
                show={{
                  id: item.id,
                  name: item.name,
                  poster_path: item.poster_path,
                  media_type: item.mediaType,
                }}
              />
            ))}
          </div>
        </section>
      ))}
    </div>
  );
}
