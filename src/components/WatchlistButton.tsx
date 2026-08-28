"use client";

import { useStore, WatchlistShow } from '@/store/useStore';
import { useEffect, useState } from 'react';
import { motion } from 'framer-motion';

export default function WatchlistButton({ show }: { show: WatchlistShow }) {
  const [mounted, setMounted] = useState(() => typeof window !== 'undefined');
  const [isHovered, setIsHovered] = useState(false);

  const watchlist = useStore((state) => state.watchlist);
  const addToWatchlist = useStore((state) => state.addToWatchlist);
  const removeFromWatchlist = useStore((state) => state.removeFromWatchlist);

  useEffect(() => {
    setMounted(true);
  }, []);

  if (!mounted) return (
    <div className="w-full h-[56px] rounded-[16px] bg-[var(--md-sys-color-surface-variant)] animate-pulse" />
  );

  const isInWatchlist = !!watchlist[show.id];

  const toggleWatchlist = () => {
    if (isInWatchlist) {
      removeFromWatchlist(show.id);
    } else {
      addToWatchlist(show);
    }
  };

  return (
    <motion.button 
      onClick={toggleWatchlist}
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
      whileTap={{ scale: 0.96 }}
      transition={{ type: "spring", stiffness: 400, damping: 25 }}
      className={`w-full h-[56px] rounded-[16px] font-medium text-[16px] flex justify-center items-center gap-2.5 transition-colors shadow-md ${
        isInWatchlist 
          ? isHovered
            ? 'bg-[var(--md-sys-color-error-container)] text-[var(--md-sys-color-on-error-container)]'
            : 'bg-[var(--md-sys-color-secondary-container)] text-[var(--md-sys-color-on-secondary-container)]' 
          : 'bg-[var(--md-sys-color-primary)] text-[var(--md-sys-color-on-primary)] hover:opacity-90'
      }`}
      title={isInWatchlist ? "Click to remove from Watchlist" : "Click to add to Watchlist"}
    >
      {isInWatchlist ? (
        isHovered ? (
          <>
            <span className="material-symbols-rounded">bookmark_remove</span>
            <span>Remove from Watchlist</span>
          </>
        ) : (
          <>
            <span className="material-symbols-rounded" style={{ fontVariationSettings: "'FILL' 1" }}>bookmark_added</span>
            <span>Saved in Watchlist</span>
          </>
        )
      ) : (
        <>
          <span className="material-symbols-rounded">bookmark_add</span>
          <span>Add to Watchlist</span>
        </>
      )}
    </motion.button>
  );
}
