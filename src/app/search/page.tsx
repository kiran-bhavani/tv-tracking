"use client";

import { useState, useEffect, useRef, Suspense } from 'react';
import { useSearchParams, useRouter } from 'next/navigation';
import { getDiscoverByGenre, searchMulti } from '@/lib/tmdb-client';
import { useStore } from '@/store/useStore';
import ShowCard from '@/components/ShowCard';
import { useDebounce } from '@/hooks/useDebounce';
import Link from 'next/link';
import Image from 'next/image';
import { getImageUrl, getMediaKey } from '@/lib/utils';

function SearchContent() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const initialQ = searchParams?.get('q') || '';
  const initialType = (searchParams?.get('type') as 'all' | 'tv' | 'movie' | null) || 'all';
  const providerId = searchParams?.get('provider') || '';
  const providerName = searchParams?.get('providerName') || '';
  const countryCode = useStore((state) => state.countryCode);
  const watchlist = useStore((state) => state.watchlist);

  const [query, setQuery] = useState(initialQ);
  const [mediaFilter, setMediaFilter] = useState<'all' | 'tv' | 'movie'>(
    initialType === 'tv' || initialType === 'movie' ? initialType : 'all'
  );
  const [hideInLibrary, setHideInLibrary] = useState(false);
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(false);
  const [results, setResults] = useState<any[]>([]);
  const [isSearching, setIsSearching] = useState(false);
  const [searchError, setSearchError] = useState('');
  const debouncedQuery = useDebounce(query, 300);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!providerId && initialType === 'all') {
      inputRef.current?.focus();
    }
  }, [providerId, initialType]);

  useEffect(() => {
    setQuery(initialQ);
  }, [initialQ]);

  useEffect(() => {
    setMediaFilter(initialType === 'tv' || initialType === 'movie' ? initialType : 'all');
  }, [initialType]);

  useEffect(() => {
    setPage(1);
  }, [debouncedQuery, mediaFilter, providerId, countryCode]);

  useEffect(() => {
    let active = true;

    const fetchResults = async () => {
      const trimmed = debouncedQuery.trim();
      const shouldBrowseType = trimmed === '' && (providerId || mediaFilter !== 'all');

      if (trimmed === '' && !shouldBrowseType) {
        setResults([]);
        setHasMore(false);
        setSearchError('');
        return;
      }

      setIsSearching(true);
      setSearchError('');
      try {
        if (shouldBrowseType) {
          const targetType = mediaFilter === 'movie' ? 'movie' : 'tv';
          const data = await getDiscoverByGenre(
            targetType,
            undefined,
            page,
            undefined,
            'popularity.desc',
            undefined,
            countryCode,
            providerId || undefined
          );
          if (!active) return;
          const mapped = (data.results || []).map((item: any) => ({
            ...item,
            media_type: targetType,
          }));
          setResults((prev) => (page === 1 ? mapped : [...prev, ...mapped]));
          setHasMore(page < (data.total_pages || 1));
          return;
        }

        const data = await searchMulti(trimmed, page);
        let items = data.results || [];
        if (mediaFilter === 'tv') {
          items = items.filter((item: any) => item.media_type === 'tv');
        } else if (mediaFilter === 'movie') {
          items = items.filter((item: any) => item.media_type === 'movie');
        } else {
          items = items.filter(
            (item: any) =>
              item.media_type === 'tv' ||
              item.media_type === 'movie' ||
              item.media_type === 'person'
          );
        }
        if (active) {
          setResults((prev) => (page === 1 ? items : [...prev, ...items]));
          setHasMore(page < (data.total_pages || 1));
        }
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
  }, [debouncedQuery, mediaFilter, providerId, countryCode, page]);

  const visibleResults = hideInLibrary
    ? results.filter((item) => {
        if (item.media_type === 'person') return true;
        const t = item.media_type === 'movie' ? 'movie' : 'tv';
        return !watchlist[getMediaKey(item.id, t)];
      })
    : results;

  return (
    <div className="min-h-screen pb-32 md:pb-12">
      <div className="sticky top-0 z-40 glass-tier-2 border-b border-[var(--bp-divider)] pt-[env(safe-area-inset-top)] px-4 md:px-8 py-3.5">
        <div className="max-w-7xl mx-auto flex flex-col gap-3">
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => (window.history.length > 1 ? router.back() : router.push('/discover'))}
              aria-label="Go back"
              className="w-10 h-10 rounded-full liquid-glass-pill hover:bg-[var(--bp-surface-hover)] flex items-center justify-center text-[var(--md-sys-color-on-surface)] shrink-0 liquid-spring"
            >
              <span className="material-symbols-rounded text-[20px]">arrow_back</span>
            </button>

            <div className="relative flex-1 flex items-center">
              <span className="material-symbols-rounded text-[20px] absolute left-3.5 top-1/2 -translate-y-1/2 text-[var(--md-sys-color-on-surface-variant)] pointer-events-none">
                search
              </span>
              <input
                ref={inputRef}
                type="search"
                enterKeyHint="search"
                aria-label="Search shows, movies, and actors"
                placeholder="Search shows, movies, actors..."
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                className="w-full bg-[var(--bp-input-bg)] border border-[var(--bp-divider)] rounded-full py-2.5 pl-11 pr-10 text-sm text-[var(--md-sys-color-on-surface)] placeholder:text-[var(--md-sys-color-on-surface-variant)] focus:outline-none focus:ring-2 focus:ring-[var(--md-sys-color-primary-container)] transition [&::-webkit-search-cancel-button]:hidden"
              />
              {query && (
                <button
                  type="button"
                  onClick={() => {
                    setQuery('');
                    inputRef.current?.focus();
                  }}
                  aria-label="Clear search"
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-[var(--md-sys-color-on-surface-variant)] hover:text-[var(--md-sys-color-on-surface)] p-1"
                  title="Clear search"
                >
                  <span className="material-symbols-rounded text-[18px]">close</span>
                </button>
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-1.5">
              {(['all', 'tv', 'movie'] as const).map((t) => (
                <button
                  key={t}
                  type="button"
                  aria-pressed={mediaFilter === t}
                  onClick={() => setMediaFilter(t)}
                  className={`px-3.5 py-1.5 rounded-full text-xs font-semibold transition-colors ${
                    mediaFilter === t
                      ? 'bg-[var(--md-sys-color-primary-container)] text-[var(--bp-on-amber)] shadow-[inset_0_1px_0_rgba(255,255,255,0.35)]'
                      : 'liquid-glass-pill text-[var(--md-sys-color-on-surface-variant)] hover:text-[var(--md-sys-color-on-surface)]'
                  }`}
                >
                  {t === 'all' ? 'All' : t === 'tv' ? 'TV Shows' : 'Movies'}
                </button>
              ))}
            </div>

            <button
              type="button"
              aria-pressed={hideInLibrary}
              onClick={() => setHideInLibrary((prev) => !prev)}
              className={`px-3.5 py-1.5 rounded-full text-xs font-semibold transition-colors ${
                hideInLibrary
                  ? 'bg-[var(--md-sys-color-primary-container)]/15 text-[var(--md-sys-color-primary)] border border-[var(--md-sys-color-primary-container)]/40'
                  : 'liquid-glass-pill text-[var(--md-sys-color-on-surface-variant)] hover:text-[var(--md-sys-color-on-surface)]'
              }`}
            >
              {hideInLibrary ? '✓ Hiding Watchlist' : 'Hide Watchlist'}
            </button>
          </div>

          {providerId && (
            <div className="flex items-center justify-between text-xs text-[var(--md-sys-color-on-surface-variant)]">
              <span>
                Filtering on{' '}
                <strong className="text-[var(--md-sys-color-primary)]">
                  {providerName || `Provider #${providerId}`}
                </strong>{' '}
                ({countryCode})
              </span>
              <Link href="/discover" className="text-[var(--md-sys-color-primary)] hover:underline">
                Clear provider
              </Link>
            </div>
          )}
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-4 py-6">
        {isSearching && page === 1 ? (
          <div className="flex justify-center py-10">
            <div className="w-8 h-8 border-2 border-[var(--md-sys-color-primary)] border-t-transparent rounded-full animate-spin" />
          </div>
        ) : searchError ? (
          <div className="text-center text-[var(--md-sys-color-error)] py-10 text-sm font-medium">
            {searchError}
          </div>
        ) : visibleResults.length > 0 ? (
          <>
            <div className="grid grid-cols-[repeat(auto-fill,minmax(140px,1fr))] gap-4 justify-items-center">
              {visibleResults.map((item: any) => {
                if (item.media_type === 'person') {
                  return (
                    <Link
                      key={`person_${item.id}`}
                      href={`/person/${item.id}`}
                      className="glass-tier-1 rounded-[1.5rem] p-2.5 flex flex-col items-center gap-2 group w-full hover:bg-[var(--bp-surface-hover)] liquid-spring"
                    >
                      <div className="w-full aspect-[2/3] rounded-[1rem] overflow-hidden bg-[var(--md-sys-color-surface-container-highest)] relative">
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
                            <span className="material-symbols-rounded text-[40px]">person</span>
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

                return <ShowCard key={`${item.media_type || 'tv'}_${item.id}`} show={item} className="w-full" />;
              })}
            </div>

            {hasMore && (
              <div className="flex justify-center mt-8">
                <button
                  type="button"
                  disabled={isSearching}
                  onClick={() => setPage((p) => p + 1)}
                  className="px-6 py-2.5 rounded-full bg-[var(--bp-glass-pill)] hover:bg-[var(--bp-glass-pill-hover)] border border-[var(--bp-glass-border)] text-xs font-bold text-[var(--md-sys-color-on-surface)] disabled:opacity-50"
                >
                  {isSearching ? 'Loading...' : 'Load More'}
                </button>
              </div>
            )}
          </>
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
