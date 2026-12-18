"use client";

import { use, useEffect, useState } from 'react';
import { doc, getDoc } from 'firebase/firestore';
import { db } from '@/lib/firebase';
import TopNav from '@/components/TopNav';
import Spinner from '@/components/ui/Spinner';
import { getMovieDetails, getShowDetails } from '@/lib/tmdb-client';
import { normalizeCustomListItems, useStore } from '@/store/useStore';
import { showAppToast } from '@/components/ui/ToastProvider';
import Link from 'next/link';
import ShowCard from '@/components/ShowCard';
import { motion } from 'framer-motion';

export default function PublicListPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const [listData, setListData] = useState<any>(null);
  const [shows, setShows] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [copied, setCopied] = useState(false);
  const [cloned, setCloned] = useState(false);
  const createList = useStore((state) => state.createList);

  useEffect(() => {
    async function loadList() {
      if (!id) {
        setError("Invalid list link.");
        setLoading(false);
        return;
      }

      try {
        const listRef = doc(db, 'public_lists', id);
        const listSnap = await getDoc(listRef);

        if (!listSnap.exists()) {
          setError("This list doesn't exist or has been removed.");
          setLoading(false);
          return;
        }

        const data = listSnap.data();
        setListData(data);

        const entries = normalizeCustomListItems({ shows: data.shows || [], items: data.items });
        if (entries.length > 0) {
          const results = await Promise.allSettled(
            entries.map(async (entry) => {
              if (entry.mediaType === 'movie') {
                const movie = await getMovieDetails(entry.id);
                return { ...movie, media_type: 'movie' };
              }
              try {
                const tv = await getShowDetails(entry.id);
                return { ...tv, media_type: 'tv' };
              } catch {
                // Legacy untyped lists may have stored a movie ID without mediaType
                const fallbackMovie = await getMovieDetails(entry.id);
                return { ...fallbackMovie, media_type: 'movie' };
              }
            })
          );

          const validShows = results
            .filter((r): r is PromiseFulfilledResult<any> => r.status === 'fulfilled' && Boolean(r.value?.id))
            .map((r) => r.value);

          setShows(validShows);
        }
      } catch (err) {
        console.error("Failed to load list", err);
        setError("Failed to load list.");
      } finally {
        setLoading(false);
      }
    }

    loadList();
  }, [id]);

  const handleShare = async () => {
    try {
      await navigator.clipboard?.writeText(window.location.href);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Ignore clipboard permission errors
    }
  };

  const handleClone = () => {
    if (!listData || cloned) return;
    const items = normalizeCustomListItems(listData);
    createList(`${listData.name} (Copy)`.slice(0, 120), listData.description || '', items, listData.isRanked);
    setCloned(true);
    showAppToast(`Saved "${listData.name}" to your lists!`, 'success');
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <Spinner className="w-8 h-8" />
      </div>
    );
  }

  if (error || !listData) {
    return (
      <div className="min-h-screen bg-background">
        <TopNav title="List Not Found" />
        <div className="flex flex-col items-center justify-center mt-32 px-6 text-center">
          <p className="text-[var(--md-sys-color-on-surface-variant)]">{error}</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background pb-28 md:pb-12">
      <TopNav title="Shared List" />

      <div className="max-w-7xl mx-auto">
        <div className="px-6 pt-8 pb-6 border-b border-border bg-[var(--md-sys-color-surface-container)]/30">
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            className="flex flex-wrap items-center gap-2"
          >
            <h1 className="text-3xl font-black text-[var(--md-sys-color-on-surface)]">{listData.name}</h1>
            {listData.isRanked && (
              <span className="bg-amber-500/15 text-amber-700 dark:text-amber-400 border border-amber-500/30 px-2.5 py-1 rounded-full text-xs font-black flex items-center gap-1">
                <span className="material-symbols-rounded text-[15px]" aria-hidden="true">emoji_events</span> Ranked
              </span>
            )}
          </motion.div>

          {listData.description && (
            <motion.p
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.1 }}
              className="text-[var(--md-sys-color-on-surface-variant)] mt-2"
            >
              {listData.description}
            </motion.p>
          )}

          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 0.2 }}
            className="flex flex-wrap items-center justify-between gap-3 mt-6"
          >
            <div className="text-sm font-bold text-[var(--md-sys-color-primary)]">
              Curated by{' '}
              {listData.authorId ? (
                <Link href={`/user/${listData.authorId}`} className="underline-offset-2 hover:underline">
                  {listData.authorName || 'a BingePulse Viewer'}
                </Link>
              ) : (
                listData.authorName || 'a BingePulse Viewer'
              )}
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleClone}
                disabled={cloned}
                className="flex items-center gap-1.5 px-4 py-2 bg-[var(--bp-glass-pill)] hover:bg-[var(--bp-glass-pill-hover)] border border-[var(--bp-glass-border)] text-[var(--md-sys-color-on-surface)] rounded-full text-sm font-bold transition-colors disabled:opacity-60"
              >
                <span className="material-symbols-rounded text-[16px]">{cloned ? 'check' : 'content_copy'}</span>
                {cloned ? 'Cloned' : 'Clone List'}
              </button>
              <button
                type="button"
                onClick={handleShare}
                className="flex items-center gap-2 px-4 py-2 bg-[var(--md-sys-color-primary)]/20 text-[var(--md-sys-color-primary)] rounded-full text-sm font-bold hover:bg-[var(--md-sys-color-primary)]/30 transition-colors"
              >
                <span className="material-symbols-rounded text-[16px]" aria-hidden="true">share</span>
                {copied ? 'Copied!' : 'Share'}
              </button>
            </div>
          </motion.div>
        </div>

        <div className="p-4 grid grid-cols-2 gap-3 sm:grid-cols-4 md:grid-cols-5 lg:grid-cols-6 mt-4">
          {shows.length === 0 ? (
            <div className="col-span-full text-center text-[var(--md-sys-color-on-surface-variant)] py-10">
              This list is empty.
            </div>
          ) : (
            shows.map((show, idx) => (
              <motion.div
                key={`${show.media_type}_${show.id}`}
                initial={{ opacity: 0, scale: 0.9 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ delay: idx * 0.04 }}
                className="relative"
              >
                <ShowCard show={{ ...show, media_type: show.media_type || (show.title ? 'movie' : 'tv') }} className="w-full" />

                {listData.isRanked && (
                  <div
                    className={`absolute top-2 left-2 z-10 w-7 h-7 rounded-full flex items-center justify-center text-xs font-black shadow-xl border ${
                      idx === 0
                        ? 'bg-amber-400 text-black border-amber-200'
                        : idx === 1
                        ? 'bg-slate-300 text-black border-white'
                        : idx === 2
                        ? 'bg-amber-700 text-white border-amber-500'
                        : 'bg-black/80 text-white border-white/20'
                    }`}
                  >
                    #{idx + 1}
                  </div>
                )}
              </motion.div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
