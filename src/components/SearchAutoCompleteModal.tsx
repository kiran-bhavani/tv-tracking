"use client";

import { useState, useEffect, useRef } from 'react';

import { searchMulti } from '@/lib/tmdb-client';
import { useDebounce } from '@/hooks/useDebounce';
import Image from 'next/image';
import Link from 'next/link';
import { getImageUrl } from '@/lib/utils';
import { motion, AnimatePresence } from 'framer-motion';

export default function SearchAutoCompleteModal({ isOpen, onClose }: { isOpen: boolean; onClose: () => void }) {
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<any[]>([]);
  const [isSearching, setIsSearching] = useState(false);
  const debouncedQuery = useDebounce(query, 350);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (isOpen) {
      setTimeout(() => inputRef.current?.focus(), 100);
    } else {
      setQuery('');
      setResults([]);
    }
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  useEffect(() => {
    if (!debouncedQuery.trim()) {
      setResults([]);
      return;
    }

    async function fetchResults() {
      setIsSearching(true);
      try {
        const data = await searchMulti(debouncedQuery);
        setResults((data.results || []).slice(0, 6));
      } catch (err) {
        console.error("Auto-complete search failed", err);
      } finally {
        setIsSearching(false);
      }
    }

    fetchResults();
  }, [debouncedQuery]);

  if (!isOpen) return null;

  return (
    <AnimatePresence>
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        className="fixed inset-0 z-[100] bg-black/60 backdrop-blur-md p-4 pt-[env(safe-area-inset-top)] flex flex-col items-center"
        onClick={onClose}
      >
        <motion.div
          initial={{ y: -20, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          exit={{ y: -20, opacity: 0 }}
          className="w-full max-w-lg bg-[var(--md-sys-color-surface-container)] border border-[var(--md-sys-color-outline-variant)]/50 rounded-[var(--radius-xl)] p-4 shadow-sm flex flex-col gap-4 relative"
          onClick={(e) => e.stopPropagation()}
        >
          {/* Input Bar */}
          <div className="relative">
            <span className="material-symbols-rounded absolute left-3.5 top-1/2 -translate-y-1/2 text-[20px] text-[var(--md-sys-color-on-surface-variant)]">search</span>
            <input
              ref={inputRef}
              type="text"
              placeholder="Search shows, movies, actors, directors..."
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              className="w-full bg-[var(--md-sys-color-surface-container-high)] border border-[var(--md-sys-color-outline)] rounded-full py-3 pl-11 pr-10 text-[var(--md-sys-color-on-surface)] placeholder-[var(--md-sys-color-on-surface-variant)] focus:outline-none focus:ring-2 focus:ring-[var(--md-sys-color-primary)] transition text-[14px]"
            />
            {query ? (
              <button onClick={() => setQuery('')} className="absolute right-3.5 top-1/2 -translate-y-1/2 text-[var(--md-sys-color-on-surface-variant)] hover:text-[var(--md-sys-color-on-surface)]">
                <span className="material-symbols-rounded text-[20px]">close</span>
              </button>
            ) : (
              <button onClick={onClose} className="absolute right-3.5 top-1/2 -translate-y-1/2 text-[var(--md-sys-color-on-surface-variant)] hover:text-[var(--md-sys-color-on-surface)]">
                <span className="material-symbols-rounded text-[20px]">close</span>
              </button>
            )}
          </div>

          {/* Results Auto-Complete List */}
          <div className="flex flex-col gap-2 max-h-[60vh] overflow-y-auto hide-scrollbar">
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
                    key={item.id}
                    href={path}
                    onClick={onClose}
                    className="flex items-center gap-3 p-2 rounded-[var(--radius-lg)] hover:bg-[var(--md-sys-color-surface-container-high)] transition-colors border border-transparent hover:border-[var(--md-sys-color-outline-variant)]/50"
                  >
                    <div className="w-10 h-14 relative rounded-[var(--radius-md)] overflow-hidden bg-[var(--md-sys-color-surface-container-highest)] flex-shrink-0 border border-[var(--md-sys-color-outline-variant)]/50">
                      {item.poster_path || item.profile_path ? (
                        <Image src={poster} alt={title} fill className="object-cover" />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center text-[var(--md-sys-color-on-surface-variant)]">
                          <span className="material-symbols-rounded text-[20px]">{isPerson ? 'person' : isMovie ? 'movie' : 'tv'}</span>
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
        </motion.div>
      </motion.div>
    </AnimatePresence>
  );
}
