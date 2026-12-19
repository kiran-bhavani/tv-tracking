"use client";

import { useEffect, useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { useStore } from '@/store/useStore';
import { getLocalWatchProviders } from '@/lib/tmdb-client';

const EMPTY_PROVIDERS: number[] = [];

export default function RegionalWatchProviders({ isMovie }: { isMovie: boolean }) {
  const countryCode = useStore((state) => state.countryCode);
  const myProviders = useStore((state) => state.myProviders ?? EMPTY_PROVIDERS);
  const setMyProviders = useStore((state) => state.setMyProviders);
  const [providers, setProviders] = useState<{ provider_name: string; provider_id: number; logo_path: string }[]>([]);
  const [editing, setEditing] = useState(false);

  useEffect(() => {
    let isMounted = true;
    async function load() {
      try {
        const data = await getLocalWatchProviders(isMovie ? 'movie' : 'tv', countryCode);
        if (!isMounted || !data?.results) return;

        let candidateProviders: any[] = [];
        if (Array.isArray(data.results)) {
          candidateProviders = data.results.toSorted(
            (a: any, b: any) =>
              (a.display_priorities?.[countryCode] ?? a.display_priority ?? 999) -
              (b.display_priorities?.[countryCode] ?? b.display_priority ?? 999)
          );
        } else {
          const countryData = data.results[countryCode] || data.results['US'];
          if (countryData) {
            candidateProviders = [
              ...(countryData.flatrate || []),
              ...(countryData.buy || []),
              ...(countryData.rent || []),
            ];
          }
        }

        const unique = Array.from(
          new Map(candidateProviders.map((p: any) => [p.provider_id, p])).values()
        ).slice(0, 12);

        setProviders(unique as any);
      } catch (err) {
        console.error("Failed to fetch regional providers", err);
      }
    }
    load();
    return () => {
      isMounted = false;
    };
  }, [isMovie, countryCode]);

  const defaultProviders = [
    { provider_name: 'Netflix', provider_id: 8, logo_path: '' },
    { provider_name: 'Prime Video', provider_id: 119, logo_path: '' },
    { provider_name: 'Disney+', provider_id: 337, logo_path: '' },
    { provider_name: 'Apple TV+', provider_id: 350, logo_path: '' },
    { provider_name: 'Max', provider_id: 1899, logo_path: '' },
  ];

  const displayList = providers.length > 0 ? providers : defaultProviders;

  const toggleMyProvider = (id: number) => {
    if (myProviders.includes(id)) {
      setMyProviders(myProviders.filter((p) => p !== id));
    } else {
      setMyProviders([...myProviders, id]);
    }
  };

  return (
    <div className="px-4 mb-4">
      <div className="flex items-center justify-between gap-2 mb-2">
        <p className="text-[11px] font-bold text-[var(--md-sys-color-on-surface-variant)] uppercase tracking-wider">
          Watch Providers ({countryCode})
        </p>
        <div className="flex items-center gap-2">
          {myProviders.length > 0 && !editing && (
            <Link
              href={`/search?provider=${encodeURIComponent(myProviders.join('|'))}&providerName=${encodeURIComponent('My Services')}&type=${isMovie ? 'movie' : 'tv'}`}
              className="text-[11px] font-bold text-[var(--md-sys-color-on-primary)] bg-[var(--md-sys-color-primary)] px-2.5 py-1 rounded-full hover:opacity-90 transition-opacity"
            >
              My Services ({myProviders.length})
            </Link>
          )}
          <button
            type="button"
            onClick={() => setEditing((v) => !v)}
            className="text-[11px] font-bold text-[var(--md-sys-color-primary)] hover:underline"
          >
            {editing ? 'Done' : myProviders.length > 0 ? 'Edit Services' : '+ Pin My Services'}
          </button>
        </div>
      </div>

      <div className="flex gap-2 overflow-x-auto hide-scrollbar pb-1">
        {displayList.map((p) => {
          const isMine = myProviders.includes(p.provider_id);
          if (editing) {
            return (
                <button
                key={p.provider_id}
                type="button"
                onClick={() => toggleMyProvider(p.provider_id)}
                className={`pl-2 pr-3.5 py-1.5 rounded-full text-xs font-bold flex-shrink-0 border transition-colors flex items-center gap-2 ${
                  isMine
                    ? 'bg-[var(--md-sys-color-primary)] text-[var(--md-sys-color-on-primary)] border-[var(--md-sys-color-primary)]'
                    : 'bg-[var(--bp-glass-pill)] text-[var(--md-sys-color-on-surface)] border-[var(--bp-glass-border)]'
                }`}
              >
                {p.logo_path && (
                  <Image
                    src={`https://image.tmdb.org/t/p/w92${p.logo_path}`}
                    alt=""
                    width={20}
                    height={20}
                    unoptimized
                    className="w-5 h-5 rounded-full object-cover"
                  />
                )}
                <span>{isMine ? '✓' : '+'}</span>
                {p.provider_name}
              </button>
            );
          }

          return (
            <Link
              key={p.provider_id}
              href={`/search?provider=${p.provider_id}&providerName=${encodeURIComponent(p.provider_name)}&type=${isMovie ? 'movie' : 'tv'}`}
              data-focusable="true"
              className={`pl-2 pr-3.5 py-1.5 border text-xs font-bold rounded-full flex-shrink-0 transition-colors flex items-center gap-2 ${
                isMine
                  ? 'bg-[var(--md-sys-color-primary-container)] border-[var(--md-sys-color-primary)]/40 text-[var(--md-sys-color-on-primary-container)]'
                  : 'bg-[var(--bp-glass-pill)] hover:bg-[var(--bp-glass-pill-hover)] border-[var(--bp-glass-border)] text-[var(--md-sys-color-on-surface)]'
              }`}
            >
              {p.logo_path && (
                <Image
                  src={`https://image.tmdb.org/t/p/w92${p.logo_path}`}
                  alt=""
                  width={20}
                  height={20}
                  unoptimized
                  className="w-5 h-5 rounded-full object-cover"
                />
              )}
              {p.provider_name}
            </Link>
          );
        })}
      </div>
    </div>
  );
}
