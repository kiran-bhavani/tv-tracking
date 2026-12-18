"use client";

import { useEffect, useState } from 'react';
import TopNav from '@/components/TopNav';
import { useStore, findWatchlistItem, normalizeCustomListItems } from '@/store/useStore';
import { dedupeWatchedEpisodes, isWatchedNonSkipped } from '@/lib/utils';
import { Edit3, Share, CheckCircle2, AlertCircle } from 'lucide-react';
import Link from 'next/link';
import Image from 'next/image';
import { useAuth } from '@/contexts/AuthContext';
import { db } from '@/lib/firebase';
import { doc, setDoc } from 'firebase/firestore';
import { motion, AnimatePresence } from 'framer-motion';
import dynamic from 'next/dynamic';
import ManageListModal from '@/components/ManageListModal';
import AchievementBadges from '@/components/AchievementBadges';
import WatchDiaryAndHeatmap from '@/components/WatchDiaryAndHeatmap';

const WrappedModal = dynamic(() => import('@/components/WrappedModal'), { ssr: false });

function Toast({
  message,
  type,
  onDismiss,
}: {
  message: string;
  type: 'success' | 'error' | 'info';
  onDismiss: () => void;
}) {
  useEffect(() => {
    const t = setTimeout(onDismiss, 4000);
    return () => clearTimeout(t);
  }, [onDismiss]);

  return (
    <motion.div
      initial={{ opacity: 0, y: -20, scale: 0.95 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, y: -20, scale: 0.95 }}
      className={`fixed top-4 left-4 right-4 z-[100] flex items-center gap-3 p-4 rounded-2xl shadow-2xl border max-w-md mx-auto ${
        type === 'error'
          ? 'bg-red-950/95 border-red-500/40 text-red-300'
          : 'bg-emerald-950/95 border-emerald-500/40 text-emerald-300'
      }`}
    >
      {type === 'error' ? (
        <AlertCircle className="w-5 h-5 flex-shrink-0" />
      ) : (
        <CheckCircle2 className="w-5 h-5 flex-shrink-0" />
      )}
      <p className="text-sm font-semibold flex-1 whitespace-pre-line">{message}</p>
    </motion.div>
  );
}

export default function ProfilePage() {
  const [mounted, setMounted] = useState(false);
  const { user } = useAuth();
  const watchedEpisodes = useStore((state) => state.watchedEpisodes);
  const watchedMovies = useStore((state) => state.watchedMovies);
  const watchlistMap = useStore((state) => state.watchlist);
  const customLists = useStore((state) => state.customLists);
  const [sharingId, setSharingId] = useState<string | null>(null);
  const [toast, setToast] = useState<{ message: string; type: 'success' | 'error' | 'info' } | null>(null);
  const [managingList, setManagingList] = useState<any | null>(null);
  const [showWrappedModal, setShowWrappedModal] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  if (!mounted) {
    return (
      <div className="min-h-screen bg-background">
        <TopNav title="Profile" />
        <div className="flex justify-center mt-20 text-[var(--md-sys-color-on-surface-variant)]">Loading...</div>
      </div>
    );
  }

  const handleShareList = async (list: any) => {
    if (!user) {
      setToast({ message: "You must be logged in to share lists.", type: "error" });
      return;
    }
    setSharingId(list.id);
    try {
      const normalizedItems = normalizeCustomListItems(list, watchlistMap);
      const listRef = doc(db, 'public_lists', list.id);
      await setDoc(listRef, {
        ...list,
        items: normalizedItems,
        shows: normalizedItems.map((i) => i.id),
        authorId: user.uid,
        authorName: user.displayName || user.email?.split('@')[0] || 'User',
        isPublic: true,
        updatedAt: new Date().toISOString(),
      });
      useStore.getState().updateList(list.id, list.name, list.description, list.items, list.isRanked, true);

      const shareUrl = `${window.location.origin}/list/${list.id}`;
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(shareUrl);
        setToast({
          message: "Link copied to clipboard! Anyone with this link can view your list.",
          type: "success",
        });
      } else {
        setToast({
          message: `Your list is public! Copy this link to share it:\n\n${shareUrl}`,
          type: "success",
        });
      }
    } catch (err) {
      console.error("Failed to share list:", err);
      setToast({ message: "Failed to generate share link.", type: "error" });
    } finally {
      setSharingId(null);
    }
  };

  let totalEpisodes = 0;
  let totalMovies = 0;
  let totalMinutes = 0;
  const genreCounts: Record<string, number> = {};

  Object.entries(watchedEpisodes).forEach(([idStr, epList]) => {
    const showId = Number(idStr);
    const validEps = dedupeWatchedEpisodes(epList).filter(isWatchedNonSkipped);
    if (validEps.length === 0) return;

    totalEpisodes += validEps.length;
    const show = findWatchlistItem(watchlistMap, showId, 'tv');
    totalMinutes += validEps.length * (show?.runtime || 45);
    show?.genres?.forEach((g) => {
      genreCounts[g.name] = (genreCounts[g.name] || 0) + validEps.length;
    });
  });

  Object.keys(watchedMovies || {}).forEach((idStr) => {
    const movieId = Number(idStr);
    totalMovies += 1;
    const movie = findWatchlistItem(watchlistMap, movieId, 'movie');
    totalMinutes += movie?.runtime || 120;
    movie?.genres?.forEach((g) => {
      genreCounts[g.name] = (genreCounts[g.name] || 0) + 1;
    });
  });

  const months = Math.floor(totalMinutes / (60 * 24 * 30));
  const days = Math.floor((totalMinutes % (60 * 24 * 30)) / (60 * 24));
  const hours = Math.floor((totalMinutes % (60 * 24)) / 60);

  const topGenres = Object.entries(genreCounts)
    .toSorted((a, b) => b[1] - a[1])
    .slice(0, 3);

  return (
    <div className="min-h-screen bg-background pb-32">
      <AnimatePresence>
        {toast && (
          <Toast key="toast" message={toast.message} type={toast.type} onDismiss={() => setToast(null)} />
        )}
      </AnimatePresence>

      <TopNav title="Profile" />

      <div className="max-w-5xl mx-auto">
        <div className="flex flex-col items-center pt-8 pb-6 border-b border-[var(--md-sys-color-outline-variant)]/50">
          <div className="w-24 h-24 rounded-[var(--radius-full)] bg-[var(--md-sys-color-surface-container-high)] flex items-center justify-center mb-4 relative overflow-hidden border-2 border-[var(--md-sys-color-primary)]">
            {user?.photoURL ? (
              <Image
                src={user.photoURL}
                alt={user.displayName || "Profile avatar"}
                fill
                sizes="96px"
                className="object-cover"
              />
            ) : (
              <span className="material-symbols-rounded text-[48px] text-[var(--md-sys-color-on-surface-variant)]">
                person
              </span>
            )}
          </div>
          <h2 className="font-display text-2xl font-bold text-[var(--md-sys-color-on-surface)]">
            {user?.displayName || 'BingePulse Viewer'}
          </h2>
          <p className="text-[14px] text-[var(--md-sys-color-on-surface-variant)] mt-1 flex items-center gap-2">
            {user?.email}
          </p>

          <div className="flex flex-wrap justify-center gap-2 mt-3 px-4">
            <button
              type="button"
              onClick={() => setShowWrappedModal(true)}
              className="inline-flex items-center gap-1.5 px-4 py-2 bg-gradient-to-r from-[#F43F5E] to-[#FB7185] text-white rounded-full text-[12px] font-bold transition-all shadow-lg shadow-[#F43F5E]/25 hover:brightness-110"
            >
              <span className="material-symbols-rounded text-[16px]">auto_awesome</span>
              <span>View My Wrapped</span>
            </button>
            {user && (
              <Link
                href={`/user/${user.uid}`}
                className="inline-flex items-center gap-1.5 px-4 py-2 bg-[var(--md-sys-color-secondary-container)] text-[var(--md-sys-color-on-secondary-container)] hover:opacity-90 rounded-full text-[12px] font-semibold transition-colors"
              >
                <span className="material-symbols-rounded text-[16px]">share</span>
                <span>Public Profile</span>
              </Link>
            )}
            <Link
              href="/diary"
              className="inline-flex items-center gap-1.5 px-4 py-2 bg-[var(--bp-glass-pill)] hover:bg-[var(--bp-glass-pill-hover)] border border-[var(--bp-glass-border)] text-[var(--md-sys-color-on-surface)] rounded-full text-[12px] font-semibold transition-colors"
            >
              <span className="material-symbols-rounded text-[16px]" aria-hidden="true">history_edu</span>
              <span>Watch Diary</span>
            </Link>
            <Link
              href="/settings"
              className="md:hidden inline-flex items-center gap-1.5 px-4 py-2 bg-[var(--bp-glass-pill)] hover:bg-[var(--bp-glass-pill-hover)] border border-[var(--bp-glass-border)] text-[var(--md-sys-color-on-surface)] rounded-full text-[12px] font-medium transition-colors"
            >
              <span className="material-symbols-rounded text-[16px]" aria-hidden="true">settings</span>
              <span>Settings</span>
            </Link>
          </div>
        </div>

        {/* Asymmetrical Bento Telemetry Grid */}
        <div className="px-4 py-6 grid grid-cols-1 md:grid-cols-12 gap-4">
          <motion.div
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            className="md:col-span-7 glass-panel specular-card rounded-2xl p-5 flex flex-col justify-between gap-4"
          >
            <h3 className="font-display text-base font-bold text-[var(--md-sys-color-on-surface)] flex items-center gap-2">
              <span className="material-symbols-rounded text-[20px] text-[var(--md-sys-color-primary)]">
                schedule
              </span>
              Time Spent Watching
            </h3>
            <div className="grid grid-cols-3 gap-2.5 text-center">
              <div className="bg-[var(--bp-track-bg)] border border-[var(--bp-glass-border)] rounded-2xl py-4 flex flex-col justify-center items-center">
                <span className="font-sans text-3xl sm:text-4xl font-extrabold text-[var(--md-sys-color-on-surface)] tabular-nums">{months}</span>
                <span className="font-mono-tech text-[10px] text-[var(--md-sys-color-on-surface-variant)] font-bold uppercase mt-1 tracking-wider">
                  Months
                </span>
              </div>
              <div className="bg-[var(--bp-track-bg)] border border-[var(--bp-glass-border)] rounded-2xl py-4 flex flex-col justify-center items-center">
                <span className="font-sans text-3xl sm:text-4xl font-extrabold text-[var(--md-sys-color-on-surface)] tabular-nums">{days}</span>
                <span className="font-mono-tech text-[10px] text-[var(--md-sys-color-on-surface-variant)] font-bold uppercase mt-1 tracking-wider">
                  Days
                </span>
              </div>
              <div className="bg-[var(--bp-track-bg)] border border-[var(--bp-glass-border)] rounded-2xl py-4 flex flex-col justify-center items-center">
                <span className="font-sans text-3xl sm:text-4xl font-extrabold text-[var(--md-sys-color-primary)] tabular-nums">{hours}</span>
                <span className="font-mono-tech text-[10px] text-[var(--md-sys-color-on-surface-variant)] font-bold uppercase mt-1 tracking-wider">
                  Hours
                </span>
              </div>
            </div>
          </motion.div>

          <motion.div
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.15 }}
            className="md:col-span-5 grid grid-cols-2 md:grid-cols-1 gap-4"
          >
            <div className="glass-panel specular-card rounded-xl p-4 flex items-center gap-4">
              <div className="w-12 h-12 rounded-2xl bg-[var(--md-sys-color-primary)]/15 border border-[var(--md-sys-color-primary)]/25 flex items-center justify-center flex-shrink-0">
                <span className="material-symbols-rounded text-[24px] text-[var(--md-sys-color-primary)]">
                  tv
                </span>
              </div>
              <div>
                <div className="font-sans text-2xl font-extrabold text-[var(--md-sys-color-on-surface)] tabular-nums">{totalEpisodes}</div>
                <div className="font-mono-tech text-[11px] font-bold text-[var(--md-sys-color-on-surface-variant)] uppercase tracking-wider">
                  Episodes Watched
                </div>
              </div>
            </div>

            <div className="glass-panel specular-card rounded-xl p-4 flex items-center gap-4">
              <div className="w-12 h-12 rounded-2xl bg-[var(--md-sys-color-secondary)]/15 border border-[var(--md-sys-color-secondary)]/25 flex items-center justify-center flex-shrink-0">
                <span className="material-symbols-rounded text-[24px] text-[var(--md-sys-color-secondary)]">
                  movie
                </span>
              </div>
              <div>
                <div className="font-sans text-2xl font-extrabold text-[var(--md-sys-color-on-surface)] tabular-nums">{totalMovies}</div>
                <div className="font-mono-tech text-[11px] font-bold text-[var(--md-sys-color-on-surface-variant)] uppercase tracking-wider">
                  Movies Watched
                </div>
              </div>
            </div>
          </motion.div>
        </div>

        <WatchDiaryAndHeatmap />

        <div className="px-4 py-6">
          <AchievementBadges />
        </div>

        {topGenres.length > 0 && (
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.4 }}
            className="px-4 py-6"
          >
            <h3 className="text-lg font-medium text-[var(--md-sys-color-on-surface)] mb-4 flex items-center gap-2">
              <span className="material-symbols-rounded text-[24px] text-[var(--md-sys-color-primary)]">
                trending_up
              </span>
              Top Genres
            </h3>
            <div className="space-y-4 bg-[var(--md-sys-color-surface-container)] border border-[var(--md-sys-color-outline-variant)]/50 rounded-[var(--radius-lg)] p-5 shadow-sm">
              {topGenres.map(([genre, count], index) => {
                const maxCount = topGenres[0][1];
                const percentage = Math.max(5, Math.round((count / maxCount) * 100));
                return (
                  <div key={genre} className="flex flex-col gap-2">
                    <div className="flex justify-between text-[14px] font-medium">
                      <span className="text-[var(--md-sys-color-on-surface)]">{genre}</span>
                      <span className="text-[var(--md-sys-color-on-surface-variant)] text-[12px]">
                        {count} watched
                      </span>
                    </div>
                    <div className="h-2 w-full bg-[var(--md-sys-color-surface-container-highest)] rounded-full overflow-hidden">
                      <motion.div
                        initial={{ width: 0 }}
                        animate={{ width: `${percentage}%` }}
                        transition={{ duration: 1, delay: 0.5 + index * 0.2, ease: "easeOut" }}
                        className="h-full bg-[var(--md-sys-color-primary)] rounded-full"
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </motion.div>
        )}

        <div className="px-4 py-6 border-t border-[var(--md-sys-color-outline-variant)]/50 mt-4">
          <div className="mb-6 flex justify-between items-end">
            <div>
              <h3 className="text-xl font-medium text-[var(--md-sys-color-on-surface)]">My Lists</h3>
              <p className="text-[14px] text-[var(--md-sys-color-on-surface-variant)] mt-1">
                Curate and share your favorite shows &amp; movies
              </p>
            </div>
            <button
              type="button"
              onClick={() => setManagingList('NEW')}
              className="flex items-center gap-1 text-[12px] font-medium bg-[var(--md-sys-color-primary)] text-[var(--md-sys-color-on-primary)] px-4 py-2.5 rounded-full shadow-sm hover:opacity-90 transition-colors"
            >
              <span className="material-symbols-rounded text-[16px]">add</span>
              New List
            </button>
          </div>

          {customLists.length === 0 ? (
            <div className="text-center py-10 bg-[var(--md-sys-color-surface-container)] rounded-[var(--radius-lg)] border border-dashed border-[var(--md-sys-color-outline)]">
              <span className="material-symbols-rounded text-[40px] text-[var(--md-sys-color-on-surface-variant)] opacity-50 mb-3 block">
                movie
              </span>
              <p className="text-[var(--md-sys-color-on-surface-variant)] text-[14px] font-medium">
                You haven&apos;t created any custom lists yet.
              </p>
              <p className="text-[var(--md-sys-color-on-surface-variant)] text-[12px] mt-1">
                Add shows or movies to a list from their details page.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {customLists.map((list) => {
                const count = normalizeCustomListItems(list, watchlistMap).length;
                return (
                  <motion.div
                    key={list.id}
                    whileHover={{ scale: 1.01 }}
                    className="group bg-[var(--md-sys-color-surface-container)] border border-[var(--md-sys-color-outline-variant)]/50 rounded-[var(--radius-lg)] p-5 shadow-sm hover:bg-[var(--md-sys-color-surface-container-high)] transition-all relative overflow-hidden"
                  >
                    <div className="relative z-10 flex flex-col h-full">
                      <div className="flex-1 mb-6">
                        <h4 className="font-bold text-[var(--md-sys-color-on-surface)] text-lg mb-1">
                          {list.name}
                        </h4>
                        <p className="text-sm text-[var(--md-sys-color-on-surface-variant)] line-clamp-2">
                          {list.description}
                        </p>
                      </div>

                      <div className="flex items-center justify-between mt-auto">
                        <span className="text-xs font-bold text-[var(--md-sys-color-primary)] bg-[var(--md-sys-color-primary)]/10 px-3 py-1 rounded-full">
                          {count} {count === 1 ? 'item' : 'items'}
                        </span>

                        <div className="flex gap-2">
                          <button
                            type="button"
                            onClick={() => setManagingList(list)}
                            aria-label={`Edit ${list.name}`}
                            className="p-2.5 bg-[var(--md-sys-color-surface-container-highest)] hover:opacity-80 text-[var(--md-sys-color-on-surface)] rounded-full transition-colors flex items-center justify-center"
                            title="Manage List"
                          >
                            <Edit3 className="w-4 h-4" />
                          </button>

                          <button
                            type="button"
                            onClick={() => handleShareList(list)}
                            disabled={sharingId === list.id}
                            className="px-4 py-2 bg-[var(--md-sys-color-primary)] text-[var(--md-sys-color-on-primary)] text-xs font-bold rounded-full transition-all flex items-center gap-2 hover:opacity-90 disabled:opacity-70"
                          >
                            {sharingId === list.id ? (
                              <div className="w-4 h-4 border-2 border-current/30 border-t-current rounded-full animate-spin" />
                            ) : (
                              <Share className="w-4 h-4" />
                            )}
                            Share
                          </button>
                        </div>
                      </div>
                    </div>
                  </motion.div>
                );
              })}
            </div>
          )}
        </div>

        <div className="px-4 py-8 flex flex-col items-center">
          {!user && (
            <>
              <p className="text-sm text-[var(--md-sys-color-on-surface-variant)] mb-4 text-center">
                Sign in to save your stats to the cloud and never lose your watchlist.
              </p>
              <Link
                href="/login"
                className="px-8 py-3 bg-[var(--md-sys-color-primary)] text-[var(--md-sys-color-on-primary)] rounded-full font-bold shadow-lg block text-center"
              >
                Sign In
              </Link>
            </>
          )}
        </div>
      </div>

      {managingList && (
        <ManageListModal
          list={managingList === 'NEW' ? null : managingList}
          onClose={() => setManagingList(null)}
          onShare={handleShareList}
        />
      )}
      <AnimatePresence>
        {showWrappedModal && (
          <WrappedModal
            userName={user?.displayName || user?.email?.split('@')[0] || 'User'}
            onClose={() => setShowWrappedModal(false)}
          />
        )}
      </AnimatePresence>
    </div>
  );
}
