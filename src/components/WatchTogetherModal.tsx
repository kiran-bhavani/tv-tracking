"use client";

import { useState, useEffect } from 'react';
import { doc, getDoc } from 'firebase/firestore';
import { db } from '@/lib/firebase';
import { useStore } from '@/store/useStore';
import ShowCard from './ShowCard';
import AccessibleModal from '@/components/ui/AccessibleModal';

interface WatchTogetherModalProps {
  targetUserUid: string;
  targetUserName: string;
  onClose: () => void;
}

export default function WatchTogetherModal({ targetUserUid, targetUserName, onClose }: WatchTogetherModalProps) {
  const [loading, setLoading] = useState(true);
  const [targetWatchlist, setTargetWatchlist] = useState<any[]>([]);
  const [error, setError] = useState(false);
  const myWatchlistMap = useStore((state) => state.watchlist);

  useEffect(() => {
    let active = true;
    async function fetchTargetWatchlist() {
      try {
        const profileRef = doc(db, 'public_profiles', targetUserUid);
        const profileSnap = await getDoc(profileRef);

        if (active && profileSnap.exists()) {
          const data = profileSnap.data();
          const items = Object.values(data.watchlist || {}) as any[];
          setTargetWatchlist(items);
        }
      } catch (err) {
        console.error("Failed to load friend's watchlist", err);
        if (active) setError(true);
      } finally {
        if (active) setLoading(false);
      }
    }

    fetchTargetWatchlist();
    return () => {
      active = false;
    };
  }, [targetUserUid]);

  const myWatchlist = Object.values(myWatchlistMap || {}) as any[];
  const myIds = new Set(myWatchlist.map((s) => `${s.type || 'tv'}:${s.id}`));

  const mutualItems = targetWatchlist.filter((item) => myIds.has(`${item.type || 'tv'}:${item.id}`));
  const uniqueMutualCount = new Set(mutualItems.map((item) => `${item.type || 'tv'}:${item.id}`)).size;

  const totalUnique = new Set([
    ...myWatchlist.map((s) => `${s.type || 'tv'}:${s.id}`),
    ...targetWatchlist.map((s) => `${s.type || 'tv'}:${s.id}`),
  ]).size;
  const matchScore =
    totalUnique > 0
      ? Math.min(100, Math.round((uniqueMutualCount / Math.max(1, Math.min(myIds.size || 1, new Set(targetWatchlist.map((s) => `${s.type || 'tv'}:${s.id}`)).size || 1))) * 100))
      : 0;

  return (
    <AccessibleModal open={true} onClose={onClose} unstyled labelledBy="watch-together-title" className="w-[min(94vw,32rem)]">
      <div className="w-full glass-tier-2 rounded-[2rem] border border-[var(--bp-divider)] p-6 shadow-2xl relative flex flex-col gap-5 max-h-[85dvh] overflow-y-auto hide-scrollbar">
        <button
          type="button"
          onClick={onClose}
          aria-label="Close Watch Together modal"
          className="absolute top-4 right-4 w-11 h-11 rounded-full flex items-center justify-center text-[var(--md-sys-color-on-surface-variant)] hover:text-[var(--md-sys-color-on-surface)] hover:bg-[var(--bp-glass-pill-hover)] transition-colors z-10"
        >
          <span className="material-symbols-rounded text-[20px]">close</span>
        </button>

        <div className="flex items-center gap-3 pr-10">
          <div className="w-12 h-12 rounded-2xl bg-[var(--md-sys-color-primary)]/20 text-[var(--md-sys-color-primary)] flex items-center justify-center border border-[var(--md-sys-color-primary)]/30 shadow-inner flex-shrink-0">
            <span className="material-symbols-rounded text-[24px]">group</span>
          </div>
          <div className="min-w-0">
            <h3 id="watch-together-title" className="font-display text-xl font-bold text-[var(--md-sys-color-on-surface)]">
              Watch Together Matchmaker
            </h3>
            <p className="text-xs text-[var(--md-sys-color-on-surface-variant)] font-medium truncate">
              Matching watchlists with {targetUserName}
            </p>
          </div>
        </div>

        {loading ? (
          <div className="py-12 flex items-center justify-center">
            <span className="material-symbols-rounded text-[32px] animate-spin text-[var(--md-sys-color-primary)]">progress_activity</span>
          </div>
        ) : error ? (
          <div className="text-center py-8 bg-[var(--bp-track-bg)] border border-[var(--bp-glass-border)] rounded-2xl p-4">
            <p className="text-xs text-[var(--md-sys-color-error)] font-medium">
              Could not load friend&apos;s watchlist right now.
            </p>
          </div>
        ) : (
          <div className="flex flex-col gap-5">
            {/* Match Score Banner */}
            <div className="bg-gradient-to-r from-[var(--md-sys-color-primary)]/20 via-[var(--md-sys-color-primary)]/10 to-transparent border border-[var(--md-sys-color-primary)]/30 rounded-2xl p-4 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="material-symbols-rounded text-[20px] text-[var(--md-sys-color-primary)] animate-pulse flex-shrink-0">auto_awesome</span>
                <span className="text-sm font-bold text-[var(--md-sys-color-on-surface)]">Watchlist Synergy</span>
              </div>
              <span className="font-mono-tech text-base font-black text-[var(--md-sys-color-primary)] bg-[var(--md-sys-color-primary)]/15 px-3 py-1 rounded-full border border-[var(--md-sys-color-primary)]/20 flex-shrink-0">
                {matchScore}% Match
              </span>
            </div>

            {/* Mutual Titles List */}
            <div className="flex flex-col gap-3">
              <h4 className="text-xs font-bold text-[var(--md-sys-color-on-surface-variant)] uppercase tracking-wider">
                Titles You Both Track ({uniqueMutualCount})
              </h4>

              {mutualItems.length === 0 ? (
                <div className="text-center py-8 bg-[var(--bp-track-bg)] border border-dashed border-[var(--bp-glass-border)] rounded-2xl p-4">
                  <p className="text-xs text-[var(--md-sys-color-on-surface-variant)] font-medium">
                    No mutual titles found on both watchlists yet. Try adding some popular movies or shows!
                  </p>
                </div>
              ) : (
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                  {mutualItems.map((item) => (
                    <ShowCard key={`${item.type || 'tv'}_${item.id}`} show={item} className="w-full" />
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </AccessibleModal>
  );
}
