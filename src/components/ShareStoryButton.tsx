"use client";

import { useState } from 'react';
import dynamic from 'next/dynamic';
import { AnimatePresence } from 'framer-motion';

const SocialStoryModal = dynamic(() => import('./SocialStoryModal'), { ssr: false });

interface ShareStoryButtonProps {
  title: string;
  posterPath: string | null;
  backdropPath: string | null;
  type: 'show' | 'movie';
  rating?: number;
  year?: string;
  tagline?: string;
}

export default function ShareStoryButton({
  title,
  posterPath,
  backdropPath,
  type,
  rating,
  year,
  tagline,
}: ShareStoryButtonProps) {
  const [isOpen, setIsOpen] = useState(false);

  return (
    <>
      <button
        type="button"
        onClick={() => setIsOpen(true)}
        className="h-11 px-4 flex-shrink-0 glass-panel text-[var(--md-sys-color-on-surface)] rounded-full flex items-center justify-center gap-2 font-bold text-[13px] hover:border-[var(--md-sys-color-primary)]/40 transition-all active:scale-95"
        aria-label="Share"
        title="Share Story Card"
      >
        <span className="material-symbols-rounded text-[20px] text-[var(--md-sys-color-primary)]">share</span>
        <span>Share</span>
      </button>

      <AnimatePresence>
        {isOpen && (
          <SocialStoryModal
            title={title}
            posterPath={posterPath}
            backdropPath={backdropPath}
            type={type}
            rating={rating}
            year={year}
            tagline={tagline}
            onClose={() => setIsOpen(false)}
          />
        )}
      </AnimatePresence>
    </>
  );
}
