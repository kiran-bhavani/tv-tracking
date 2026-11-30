"use client";

import { useState, useEffect, useRef, Suspense } from 'react';
import { useSearchParams } from 'next/navigation';
import { Search as SearchIcon, X, User } from 'lucide-react';
import { getDiscoverByGenre, searchMulti } from '@/lib/tmdb-client';
import { useStore } from '@/store/useStore';
import ShowCard from '@/components/ShowCard';
import { useDebounce } from '@/hooks/useDebounce';
import Link from 'next/link';
import Image from 'next/image';
import { getImageUrl } from '@/lib/utils';

function SearchContent() {
  const searchParams = useSearchParams();
  const initialQ = searchParams?.get('q') || '';
  const initialType = searchParams?.get('type') || '';
  const providerId = searchParams?.get('provider') || '';
  const providerName = searchParams?.get('providerName') || '';
  const countryCode = useStore((state) => state.countryCode);

  const [query, setQuery] = useState(initialQ);
  const [results, setResults] = useState<any[]>([]);
  const [isSearching, setIsSearching] = useState(false);
  const [searchError, setSearchError] = useState('');
  const debouncedQuery = useDebounce(query, 300);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!providerId) {
      inputRef.current?.focus();
    }
  }, [providerId]);

  useEffect(() => {
    if (initialQ) {
      setQuery(initialQ);
    }
  }, [initialQ]);

  useEffect(() => {
    let active = true;

    const fetchResults = async () => {
      if (debouncedQuery.trim() === '' && !providerId) {
        setResults([]);
        setSearchError('');
        return;
      }

      setIsSearching(true);
      setSearchError('');
      try {
        if (providerId && debouncedQuery.trim() === '') {
          const mediaType = initialType === 'movie' ? 'movie' : 'tv';
          const data = await getDiscoverByGenre(
            mediaType,
            undefined,
            1,
            undefined,
            'popularity.desc',
            undefined,
            countryCode,
            providerId
          );
          if (active) {
            setResults(
              (data.results || []).map((item: any) => ({ ...item, media_type: mediaType }))
            );
          }
          return;
        }

        const data = await searchMulti(debouncedQuery);
        let items = data.results || [];
        if (initialType === 'tv') {
          items = items.filter((item: any) => item.media_type === 'tv');
        } else if (initialType === 'movie') {
          items = items.filter((item: any) => item.media_type === 'movie');
        } else {
          items = items.filter(
            (item: any) =>
              item.media_type === 'tv' ||
              item.media_type === 'movie' ||
              item.media_type === 'person'
          );
        }
        if (active) setResults(items);
      } catch (error) {
        console.error("Search failed", error);
        if (active) setSearchError('Unable to load search results right now. Please try again.');
      } finally {
        if (active) setIsSearching(false);
      }
    };

    fetchResults();
    return () => {
      active = false;
    };
  }, [debouncedQuery, initialType, providerId, countryCode]);

  return (
    <div className="min-h-screen bg-background pt-safe pb-32">
      <div className="sticky top-0 z-40 bg-background/85 backdrop-blur-xl px-4 py-4 border-b border-[var(--md-sys-color-outline-variant)] shadow-sm">
        <div className="max-w-5xl mx-auto">
          <div className="relative flex items-center">
            <SearchIcon className="absolute left-3.5 top-1/2 -translate-y-1/2 w-5 h-5 text-[var(--md-sys-color-on-surface-variant)] pointer-events-none" />
            <input
              ref={inputRef}
              type="search"
              enterKeyHint="search"
              aria-label="Search shows, movies, and actors"
              placeholder="Search shows, movies, actors, directors..."
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              className="w-full bg-[var(--md-sys-color-surface-container-highest)] border border-border rounded-full py-3 pl-11 pr-10 text-[var(--md-sys-color-on-surface)] placeholder:text-[var(--md-sys-color-on-surface-variant)] focus:outline-none focus:ring-2 focus:ring-[var(--md-sys-color-primary)] transition"
            />
            {query && (
              <button
                type="button"
                onClick={() => {
                  setQuery('');
                  inputRef.current?.focus();
                }}
                aria-label="Clear search"
                className="absolute right-3.5 top-1/2 -translate-y-1/2 text-[var(--md-sys-color-on-surface-variant)] hover:text-[var(--md-sys-color-on-surface)] p-1.5"
                title="Clear search"
              >
                <X className="w-5 h-5" />
              </button>
            )}
          </div>
          {providerId && !query && (
            <div className="flex items-center justify-between mt-3 text-xs text-[var(--md-sys-color-on-surface-variant)]">
              <span>
                Showing popular on{' '}
                <strong className="text-[var(--md-sys-color-primary)]">
                  {providerName || `Provider #${providerId}`}
                </strong>{' '}
                ({countryCode})
              </span>
              <Link href="/discover" className="text-[var(--md-sys-color-primary)] hover:underline">
                Clear filter
              </Link>
            </div>
          )}
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-4 py-6">
        {isSearching ? (
          <div className="flex justify-center py-10">
            <div className="w-8 h-8 border-2 border-[var(--md-sys-color-primary)] border-t-transparent rounded-full animate-spin" />
          </div>
        ) : searchError ? (
          <div className="text-center text-[var(--md-sys-color-error)] py-10 text-sm font-medium">
            {searchError}
          </div>
        ) : results.length > 0 ? (
          <div className="grid grid-cols-[repeat(auto-fill,minmax(140px,1fr))] gap-4 justify-items-center">
            {results.map((item: any) => {
              if (item.media_type === 'person') {
                return (
                  <Link
                    key={`person_${item.id}`}
                    href={`/person/${item.id}`}
                    className="flex flex-col items-center group w-full"
                  >
                    <div className="w-28 h-40 rounded-xl overflow-hidden bg-[var(--md-sys-color-surface-container-highest)] border border-border group-hover:border-[var(--md-sys-color-primary)] transition-colors relative mb-2 shadow-md">
                      {item.profile_path ? (
                        <Image
                          src={getImageUrl(item.profile_path, 'w500')}
                          alt={item.name}
                          fill
                          sizes="112px"
                          className="object-cover"
                        />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center text-[var(--md-sys-color-on-surface-variant)]">
                          <User className="w-10 h-10" />
                        </div>
                      )}
                    </div>
                    <span className="text-xs font-bold text-[var(--md-sys-color-on-surface)] text-center truncate w-full group-hover:text-[var(--md-sys-color-primary)] transition-colors">
                      {item.name}
                    </span>
                    <span className="text-[10px] text-[var(--md-sys-color-on-surface-variant)] text-center truncate w-full">
                      {item.known_for_department || 'Artist'}
                    </span>
                  </Link>
                );
              }

              return <ShowCard key={`${item.media_type || 'tv'}_${item.id}`} show={item} />;
            })}
          </div>
        ) : query ? (
          <div className="text-center text-[var(--md-sys-color-on-surface-variant)] py-10">
            No results found for &quot;{query}&quot;
          </div>
        ) : (
          <div className="text-center text-[var(--md-sys-color-on-surface-variant)] py-10">
            Find your next favorite show, movie, or actor.
          </div>
        )}
      </div>
    </div>
  );
}

export default function SearchPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-background pt-safe flex justify-center py-10 text-[var(--md-sys-color-on-surface-variant)]">
          Loading search...
        </div>
      }
    >
      <SearchContent />
    </Suspense>
  );
}
