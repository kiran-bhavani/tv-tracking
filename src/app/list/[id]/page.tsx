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
      <div className="min-h-screen flex items-center justify-center">
        <Spinner className="w-8 h-8" />
      </div>
    );
  }

  if (error || !listData) {
    return (
      <div className="min-h-screen pb-28 md:pb-12">
        <TopNav title="List Not Found" />
        <div className="max-w-md mx-auto mt-24 px-4">
          <div className="glass-tier-2 rounded-[2rem] p-8 text-center flex flex-col items-center gap-3">
            <span className="material-symbols-rounded text-[36px] text-[var(--md-sys-color-primary)]">playlist_remove</span>
            <p className="text-[14px] text-[var(--md-sys-color-on-surface-variant)]">{error}</p>
            <Link
              href="/community"
              className="mt-2 px-5 py-2 rounded-full bg-[var(--md-sys-color-primary-container)] text-[var(--bp-on-amber)] text-[13px] font-bold hover:brightness-110 liquid-spring"
            >
              Back to Community
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen pb-32 md:pb-12">
      <TopNav title="Shared List" />

      <div className="max-w-7xl mx-auto px-4 md:px-8 pt-6 flex flex-col gap-7">
        <section className="glass-tier-1 rounded-[2rem] p-6 sm:p-8 flex flex-col gap-4">
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            className="flex flex-wrap items-center gap-2.5"
          >
            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-[var(--md-sys-color-on-surface)]">
              {listData.name}
            </h1>
            {listData.isRanked && (
              <span className="bg-[var(--md-sys-color-primary-container)]/15 text-[var(--md-sys-color-primary)] border border-[var(--md-sys-color-primary-container)]/35 px-3 py-1 rounded-full text-[12px] font-semibold flex items-center gap-1">
                <span className="material-symbols-rounded text-[15px]" aria-hidden="true">emoji_events</span> Ranked
              </span>
            )}
          </motion.div>

          {listData.description && (
            <motion.p
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.08 }}
              className="text-[14px] text-[var(--md-sys-color-on-surface-variant)] leading-relaxed max-w-2xl"
            >
              {listData.description}
            </motion.p>
          )}

          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 0.14 }}
            className="flex flex-wrap items-center justify-between gap-3 pt-2"
          >
            <div className="text-[13px] font-semibold text-[var(--md-sys-color-on-surface-variant)]">
              Curated by{' '}
              {listData.authorId ? (
                <Link href={`/user/${listData.authorId}`} className="text-[var(--md-sys-color-primary)] hover:underline">
                  {listData.authorName || 'a BingePulse Viewer'}
                </Link>
              ) : (
                <span className="text-[var(--md-sys-color-primary)]">{listData.authorName || 'a BingePulse Viewer'}</span>
              )}
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleClone}
                disabled={cloned}
                className="flex items-center gap-1.5 px-4 py-2 liquid-glass-pill hover:bg-[var(--bp-surface-hover)] text-[var(--md-sys-color-on-surface)] rounded-full text-[13px] font-semibold liquid-spring disabled:opacity-60"
              >
                <span className="material-symbols-rounded text-[16px]">{cloned ? 'check' : 'content_copy'}</span>
                {cloned ? 'Cloned' : 'Clone List'}
              </button>
              <button
                type="button"
                onClick={handleShare}
                className="flex items-center gap-1.5 px-4 py-2 bg-[var(--md-sys-color-primary-container)] text-[var(--bp-on-amber)] rounded-full text-[13px] font-bold hover:brightness-110 liquid-spring shadow-[inset_0_1px_0_rgba(255,255,255,0.35)]"
              >
                <span className="material-symbols-rounded text-[16px]" aria-hidden="true">share</span>
                {copied ? 'Copied!' : 'Share'}
              </button>
            </div>
          </motion.div>
        </section>

        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5">
          {shows.length === 0 ? (
            <div className="col-span-full glass-tier-1 rounded-[2rem] text-center text-[var(--md-sys-color-on-surface-variant)] py-12">
              This list is empty.
            </div>
          ) : (
            shows.map((show, idx) => (
              <motion.div
                key={`${show.media_type}_${show.id}`}
                initial={{ opacity: 0, scale: 0.96 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ delay: idx * 0.03 }}
                className="relative"
              >
                <ShowCard show={{ ...show, media_type: show.media_type || (show.title ? 'movie' : 'tv') }} className="w-full" />

                {listData.isRanked && (
                  <div
                    className={`absolute top-4 left-4 z-10 w-8 h-8 rounded-full flex items-center justify-center text-[12px] font-bold shadow-xl border ${
                      idx === 0
                        ? 'bg-[var(--md-sys-color-primary-container)] text-[var(--bp-on-amber)] border-white/40'
                        : 'bg-black/75 backdrop-blur-md text-white border-white/20'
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
