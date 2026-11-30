"use client";

import { useState, useEffect, useRef } from 'react';
import { searchMulti } from '@/lib/tmdb-client';
import { useDebounce } from '@/hooks/useDebounce';
import Image from 'next/image';
import Link from 'next/link';
import { getImageUrl } from '@/lib/utils';
import AccessibleModal from '@/components/ui/AccessibleModal';

export default function SearchAutoCompleteModal({ isOpen, onClose }: { isOpen: boolean; onClose: () => void }) {
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<any[]>([]);
  const [isSearching, setIsSearching] = useState(false);
  const debouncedQuery = useDebounce(query, 350);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (isOpen) {
      const id = window.setTimeout(() => inputRef.current?.focus(), 60);
      return () => window.clearTimeout(id);
    }
    setQuery('');
    setResults([]);
  }, [isOpen]);

  useEffect(() => {
    if (!debouncedQuery.trim()) {
      setResults([]);
      return;
    }

    let active = true;
    async function fetchResults() {
      setIsSearching(true);
      try {
        const data = await searchMulti(debouncedQuery);
        if (active) {
          setResults((data.results || []).slice(0, 6));
        }
      } catch (err) {
        console.error("Auto-complete search failed", err);
      } finally {
        if (active) setIsSearching(false);
      }
    }

    fetchResults();
    return () => {
      active = false;
    };
  }, [debouncedQuery]);

  if (!isOpen) return null;

  return (
    <AccessibleModal open={isOpen} onClose={onClose} labelledBy="instant-search-label" className="w-[min(94vw,32rem)] mt-10 sm:mt-16">
      <div className="w-full bg-[var(--md-sys-color-surface-container)] border border-[var(--md-sys-color-outline-variant)]/50 rounded-[var(--radius-xl)] p-4 shadow-xl flex flex-col gap-4">
        {/* Input Bar */}
        <div className="relative">
          <label id="instant-search-label" htmlFor="instant-search-input" className="sr-only">
            Instant Search
          </label>
          <span className="material-symbols-rounded absolute left-3.5 top-1/2 -translate-y-1/2 text-[20px] text-[var(--md-sys-color-on-surface-variant)] pointer-events-none">
            search
          </span>
          <input
            id="instant-search-input"
            ref={inputRef}
            type="search"
            enterKeyHint="search"
            placeholder="Search shows, movies, actors, directors..."
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            className="w-full min-h-12 bg-[var(--md-sys-color-surface-container-high)] border border-[var(--md-sys-color-outline)] rounded-full py-3 pl-11 pr-12 text-[var(--md-sys-color-on-surface)] placeholder-[var(--md-sys-color-on-surface-variant)] focus:outline-none focus:ring-2 focus:ring-[var(--md-sys-color-primary)] transition text-[14px]"
          />
          <button
            type="button"
            onClick={query ? () => setQuery('') : onClose}
            aria-label={query ? 'Clear search' : 'Close search'}
            className="absolute right-1.5 top-1/2 -translate-y-1/2 w-10 h-10 rounded-full flex items-center justify-center text-[var(--md-sys-color-on-surface-variant)] hover:text-[var(--md-sys-color-on-surface)]"
          >
            <span className="material-symbols-rounded text-[20px]">close</span>
          </button>
        </div>

        {/* Results Auto-Complete List */}
        <div className="flex flex-col gap-2 max-h-[60dvh] overflow-y-auto hide-scrollbar">
          {isSearching ? (
            <div className="py-8 text-center text-[12px] text-[var(--md-sys-color-on-surface-variant)] animate-pulse font-medium">
              Searching titles...
            </div>
          ) : results.length > 0 ? (
            results.map((item) => {
              const isPerson = item.media_type === 'person';
              const isMovie = item.media_type === 'movie';
              const title = item.title || item.name;
              const path = isPerson ? `/person/${item.id}` : isMovie ? `/movie/${item.id}` : `/show/${item.id}`;
              const poster = getImageUrl(item.poster_path || item.profile_path, 'w185');

              return (
                <Link
                  key={`${item.media_type}_${item.id}`}
                  href={path}
                  onClick={onClose}
                  className="flex items-center gap-3 p-2 rounded-[var(--radius-lg)] hover:bg-[var(--md-sys-color-surface-container-high)] transition-colors border border-transparent hover:border-[var(--md-sys-color-outline-variant)]/50"
                >
                  <div className="w-10 h-14 relative rounded-[var(--radius-md)] overflow-hidden bg-[var(--md-sys-color-surface-container-highest)] flex-shrink-0 border border-[var(--md-sys-color-outline-variant)]/50">
                    {item.poster_path || item.profile_path ? (
                      <Image src={poster} alt={title} fill sizes="40px" className="object-cover" />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center text-[var(--md-sys-color-on-surface-variant)]">
                        <span className="material-symbols-rounded text-[20px]">
                          {isPerson ? 'person' : isMovie ? 'movie' : 'tv'}
                        </span>
                      </div>
                    )}
                  </div>

                  <div className="flex flex-col min-w-0 flex-1">
                    <span className="font-medium text-[var(--md-sys-color-on-surface)] text-[14px] truncate">{title}</span>
                    <span className="text-[10px] font-bold uppercase text-[var(--md-sys-color-primary)] tracking-wider mt-0.5">
                      {isPerson ? (item.known_for_department || 'Artist') : isMovie ? 'Movie' : 'TV Show'}
                    </span>
                  </div>
                </Link>
              );
            })
          ) : query ? (
            <div className="py-8 text-center text-[12px] text-[var(--md-sys-color-on-surface-variant)] font-medium">
              No titles matching &quot;{query}&quot;
            </div>
          ) : (
            <div className="py-6 text-center text-[12px] text-[var(--md-sys-color-on-surface-variant)] font-medium">
              Type a title or actor name to see instant previews.
            </div>
          )}
        </div>
      </div>
    </AccessibleModal>
  );
}
