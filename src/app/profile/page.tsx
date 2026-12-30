"use client";

import { useEffect, useState } from 'react';
import TopNav from '@/components/TopNav';
import AccountNav from '@/components/AccountNav';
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
import AchievementBadges from '@/components/AchievementBadges';
import WatchDiaryAndHeatmap from '@/components/WatchDiaryAndHeatmap';

const ManageListModal = dynamic(() => import('@/components/ManageListModal'), { ssr: false });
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
      <div className="min-h-screen">
        <TopNav title="Profile" />
        <div className="max-w-7xl mx-auto px-4 md:px-8 pt-6 space-y-6">
          <div className="h-44 rounded-[2rem] bg-[var(--bp-surface-subtle)] animate-pulse" />
          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            {[1, 2, 3].map((i) => (
              <div key={i} className="h-36 rounded-[2rem] bg-[var(--bp-surface-subtle)] animate-pulse" />
            ))}
          </div>
        </div>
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
      const nowIso = new Date().toISOString();
      await setDoc(
        listRef,
        {
          id: list.id,
          name: String(list.name || '').slice(0, 120),
          description: String(list.description || '').slice(0, 500),
          items: normalizedItems.slice(0, 500),
          shows: normalizedItems.slice(0, 500).map((i) => i.id),
          isRanked: Boolean(list.isRanked),
          isPublic: true,
          authorId: user.uid,
          authorName: (user.displayName || user.email?.split('@')[0] || 'User').slice(0, 120),
          updatedAt: nowIso,
        },
        { merge: true }
      );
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
    .slice(0, 4);

  const handleLabel = user?.email ? `@${user.email.split('@')[0]}` : '@viewer';

  return (
    <div className="min-h-screen pb-nav">
      <AnimatePresence>
        {toast && (
          <Toast key="toast" message={toast.message} type={toast.type} onDismiss={() => setToast(null)} />
        )}
      </AnimatePresence>

      <TopNav title="Profile" />

      <div className="max-w-7xl w-full mx-auto px-4 md:px-8 pt-6 flex flex-col gap-6">
        <AccountNav />
        {/* Profile Header Glass Card */}
        <section className="glass-tier-1 rounded-[2rem] p-6 sm:p-8 relative overflow-hidden">
          <div className="absolute -right-24 -top-24 w-72 h-72 rounded-full bg-[var(--md-sys-color-primary-container)]/15 blur-3xl pointer-events-none" />
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6 relative z-10">
            <div className="flex flex-col sm:flex-row sm:items-center gap-5">
              <div className="relative shrink-0 w-24 h-24">
                <div className="w-24 h-24 rounded-full bg-[var(--md-sys-color-surface-container-high)] flex items-center justify-center relative overflow-hidden border-2 border-[var(--md-sys-color-primary-container)]/60 shadow-xl">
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
                {user && (
                  <span className="absolute bottom-1 right-1 w-6 h-6 rounded-full bg-[var(--md-sys-color-primary-container)] border-2 border-[var(--md-sys-color-surface)] flex items-center justify-center">
                    <span
                      className="material-symbols-rounded text-[13px] text-[var(--md-sys-color-on-primary-fixed)]"
                      style={{ fontVariationSettings: "'FILL' 1" }}
                    >
                      verified
                    </span>
                  </span>
                )}
              </div>

              <div className="flex flex-col gap-2">
                <div className="flex flex-wrap items-center gap-3">
                  <h1 className="text-2xl sm:text-3xl font-bold text-[var(--md-sys-color-on-surface)] tracking-tight">
                    {user?.displayName || 'BingePulse Viewer'}
                  </h1>
                  <span className="px-3 py-1 rounded-full bg-[var(--md-sys-color-primary-container)]/15 border border-[var(--md-sys-color-primary-container)]/30 text-[12px] font-semibold text-[var(--md-sys-color-primary-container)]">
                    {handleLabel}
                  </span>
                </div>
                {user?.email && (
                  <p className="text-[14px] text-[var(--md-sys-color-on-surface-variant)]">
                    {user.email}
                  </p>
                )}
              </div>
            </div>

            {/* Action Buttons */}
            <div className="flex flex-wrap items-center gap-2.5 shrink-0">
              <button
                type="button"
                onClick={() => setShowWrappedModal(true)}
                className="px-5 py-2.5 rounded-full bg-[var(--md-sys-color-primary-container)] text-[var(--md-sys-color-on-primary-fixed)] text-[13px] font-semibold flex items-center gap-2 hover:brightness-110 liquid-spring shadow-[inset_0_1px_0_rgba(255,255,255,0.35)]"
              >
                <span className="material-symbols-rounded text-[18px]" style={{ fontVariationSettings: "'FILL' 1" }}>
                  auto_awesome
                </span>
                <span>View My Wrapped</span>
              </button>
              <Link
                href="/diary"
                className="px-4 py-2.5 rounded-full glass-tier-2 text-[var(--md-sys-color-on-surface)] text-[13px] font-semibold flex items-center gap-2 hover:bg-[var(--bp-surface-hover)] liquid-spring"
              >
                <span className="material-symbols-rounded text-[18px]" aria-hidden="true">book</span>
                <span>Watch Diary</span>
              </Link>
              {user && (
                <Link
                  href={`/user/${user.uid}`}
                  className="px-4 py-2.5 rounded-full glass-tier-2 text-[var(--md-sys-color-on-surface)] text-[13px] font-semibold flex items-center gap-2 hover:bg-[var(--bp-surface-hover)] liquid-spring"
                >
                  <span className="material-symbols-rounded text-[18px]">public</span>
                  <span>Public Profile</span>
                </Link>
              )}
              <Link
                href="/community"
                className="px-4 py-2.5 rounded-full glass-tier-2 text-[var(--md-sys-color-on-surface)] text-[13px] font-semibold flex items-center gap-2 hover:bg-[var(--bp-surface-hover)] liquid-spring"
              >
                <span className="material-symbols-rounded text-[18px]" aria-hidden="true">group</span>
                <span>Community</span>
              </Link>
              <Link
                href="/notifications"
                className="px-4 py-2.5 rounded-full glass-tier-2 text-[var(--md-sys-color-on-surface)] text-[13px] font-semibold flex items-center gap-2 hover:bg-[var(--bp-surface-hover)] liquid-spring"
              >
                <span className="material-symbols-rounded text-[18px]" aria-hidden="true">notifications</span>
                <span>Notifications</span>
              </Link>
              <Link
                href="/settings"
                className="md:hidden px-4 py-2.5 rounded-full glass-tier-2 text-[var(--md-sys-color-on-surface)] text-[13px] font-semibold flex items-center gap-2 hover:bg-[var(--bp-surface-hover)] liquid-spring"
              >
                <span className="material-symbols-rounded text-[18px]" aria-hidden="true">settings</span>
                <span>Settings</span>
              </Link>
            </div>
          </div>
        </section>

        {/* Stats Row (3-Column Bento) */}
        <section className="grid grid-cols-1 md:grid-cols-3 gap-5">
          <motion.div
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            className="glass-tier-1 rounded-[2rem] p-6 flex flex-col justify-between gap-4 hover:bg-[var(--bp-surface-hover)] liquid-spring"
          >
            <div className="flex items-center justify-between">
              <span className="text-[13px] font-semibold text-[var(--md-sys-color-on-surface-variant)]">
                Time Spent Watching
              </span>
              <span className="w-9 h-9 rounded-full bg-[var(--md-sys-color-primary-container)]/15 text-[var(--md-sys-color-primary-container)] flex items-center justify-center">
                <span className="material-symbols-rounded text-[20px]">schedule</span>
              </span>
            </div>
            <div>
              <div className="text-xl sm:text-2xl font-bold text-[var(--md-sys-color-on-surface)] tabular-nums">
                {months}m · {days}d · {hours}h
              </div>
              <div className="text-[12px] text-[var(--md-sys-color-primary-container)] mt-1 flex items-center gap-1.5 tabular-nums">
                <span className="material-symbols-rounded text-[16px]">trending_up</span>
                <span>{Math.round(totalMinutes / 60)} total hours</span>
              </div>
            </div>
          </motion.div>

          <motion.div
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.08 }}
            className="glass-tier-1 rounded-[2rem] p-6 flex flex-col justify-between gap-4 hover:bg-[var(--bp-surface-hover)] liquid-spring"
          >
            <div className="flex items-center justify-between">
              <span className="text-[13px] font-semibold text-[var(--md-sys-color-on-surface-variant)]">
                Episodes Watched
              </span>
              <span className="w-9 h-9 rounded-full bg-[var(--md-sys-color-primary-container)]/15 text-[var(--md-sys-color-primary-container)] flex items-center justify-center">
                <span className="material-symbols-rounded text-[20px]">tv</span>
              </span>
            </div>
            <div>
              <div className="text-3xl font-bold text-[var(--md-sys-color-on-surface)] tabular-nums">
                {totalEpisodes.toLocaleString()}
              </div>
              <div className="text-[12px] text-[var(--md-sys-color-on-surface-variant)] mt-1">
                Across tracked series
              </div>
            </div>
          </motion.div>

          <motion.div
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.16 }}
            className="glass-tier-1 rounded-[2rem] p-6 flex flex-col justify-between gap-4 hover:bg-[var(--bp-surface-hover)] liquid-spring"
          >
            <div className="flex items-center justify-between">
              <span className="text-[13px] font-semibold text-[var(--md-sys-color-on-surface-variant)]">
                Movies Watched
              </span>
              <span className="w-9 h-9 rounded-full bg-[var(--md-sys-color-primary-container)]/15 text-[var(--md-sys-color-primary-container)] flex items-center justify-center">
                <span className="material-symbols-rounded text-[20px]">movie</span>
              </span>
            </div>
            <div>
              <div className="text-3xl font-bold text-[var(--md-sys-color-on-surface)] tabular-nums">
                {totalMovies.toLocaleString()}
              </div>
              <div className="text-[12px] text-[var(--md-sys-color-on-surface-variant)] mt-1">
                Feature films logged
              </div>
            </div>
          </motion.div>
        </section>

        <WatchDiaryAndHeatmap />
        <AchievementBadges />

        {topGenres.length > 0 && (
          <motion.section
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.25 }}
            className="glass-tier-1 rounded-[2rem] p-6 flex flex-col gap-4"
          >
            <h2 className="text-[20px] font-semibold text-[var(--md-sys-color-on-surface)] flex items-center gap-2">
              <span className="material-symbols-rounded text-[22px] text-[var(--md-sys-color-primary-container)]">
                trending_up
              </span>
              Top Genres
            </h2>
            <div className="space-y-4">
              {topGenres.map(([genre, count], index) => {
                const maxCount = topGenres[0][1];
                const percentage = Math.max(5, Math.round((count / maxCount) * 100));
                return (
                  <div key={genre} className="flex flex-col gap-2">
                    <div className="flex justify-between text-[14px] font-medium">
                      <span className="text-[var(--md-sys-color-on-surface)]">{genre}</span>
                      <span className="text-[var(--md-sys-color-on-surface-variant)] text-[12px] tabular-nums">
                        {count} watched
                      </span>
                    </div>
                    <div className="h-2 w-full bg-[var(--bp-divider)] rounded-full overflow-hidden">
                      <motion.div
                        initial={{ width: 0 }}
                        animate={{ width: `${percentage}%` }}
                        transition={{ duration: 0.8, delay: 0.2 + index * 0.1, ease: "easeOut" }}
                        className="h-full bg-[var(--md-sys-color-primary-container)] rounded-full"
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </motion.section>
        )}

        {/* Custom Lists */}
        <section className="flex flex-col gap-5 pt-2">
          <div className="flex justify-between items-end gap-4">
            <div>
              <h2 className="text-[20px] font-semibold text-[var(--md-sys-color-on-surface)]">My Lists</h2>
              <p className="text-[13px] text-[var(--md-sys-color-on-surface-variant)] mt-0.5">
                Curate and share your favorite shows &amp; movies
              </p>
            </div>
            <button
              type="button"
              onClick={() => setManagingList('NEW')}
              className="flex items-center gap-1.5 text-[13px] font-semibold bg-[var(--md-sys-color-primary-container)] text-[var(--md-sys-color-on-primary-fixed)] px-4 py-2.5 rounded-full hover:brightness-110 liquid-spring shadow-[inset_0_1px_0_rgba(255,255,255,0.35)]"
            >
              <span className="material-symbols-rounded text-[17px]">add</span>
              New List
            </button>
          </div>

          {customLists.length === 0 ? (
            <div className="glass-tier-1 rounded-[2rem] p-10 text-center border border-dashed border-[var(--bp-divider)]">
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
                    className="glass-tier-1 rounded-[2rem] p-5 hover:bg-[var(--bp-surface-hover)] transition-all relative overflow-hidden"
                  >
                    <div className="relative z-10 flex flex-col h-full">
                      <div className="flex-1 mb-5">
                        <Link href={`/lists/${list.id}`} className="block">
                          <h3 className="font-bold text-[var(--md-sys-color-on-surface)] text-lg mb-1">
                            {list.name}
                          </h3>
                        </Link>
                        <p className="text-sm text-[var(--md-sys-color-on-surface-variant)] line-clamp-2">
                          {list.description}
                        </p>
                      </div>

                      <div className="flex items-center justify-between mt-auto">
                        <span className="text-xs font-semibold text-[var(--md-sys-color-primary)] bg-[var(--md-sys-color-primary-container)]/15 px-3 py-1 rounded-full tabular-nums">
                          {count} {count === 1 ? 'item' : 'items'}
                        </span>

                        <div className="flex gap-2">
                          <button
                            type="button"
                            onClick={() => setManagingList(list)}
                            aria-label={`Edit ${list.name}`}
                            className="p-2.5 glass-tier-2 hover:bg-[var(--bp-surface-hover)] text-[var(--md-sys-color-on-surface)] rounded-full transition-colors flex items-center justify-center"
                            title="Manage List"
                          >
                            <Edit3 className="w-4 h-4" />
                          </button>

                          <button
                            type="button"
                            onClick={() => handleShareList(list)}
                            disabled={sharingId === list.id}
                            className="px-4 py-2 bg-[var(--md-sys-color-primary-container)] text-[var(--md-sys-color-on-primary-fixed)] text-xs font-bold rounded-full transition-all flex items-center gap-2 hover:brightness-110 disabled:opacity-70"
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
        </section>

        {!user && (
          <div className="py-6 flex flex-col items-center">
            <p className="text-sm text-[var(--md-sys-color-on-surface-variant)] mb-4 text-center">
              Sign in to save your stats to the cloud and never lose your watchlist.
            </p>
            <Link
              href="/login"
              className="px-8 py-3 bg-[var(--md-sys-color-primary-container)] text-[var(--md-sys-color-on-primary-fixed)] rounded-full font-bold shadow-lg"
            >
              Sign In
            </Link>
          </div>
        )}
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
