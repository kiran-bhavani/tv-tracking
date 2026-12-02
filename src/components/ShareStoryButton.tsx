"use client";

import { useState } from 'react';
import dynamic from 'next/dynamic';
import { Share2 } from 'lucide-react';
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
  tagline
}: ShareStoryButtonProps) {
  const [isOpen, setIsOpen] = useState(false);

  return (
    <>
      <button
        onClick={() => setIsOpen(true)}
        className="h-14 px-4 flex-shrink-0 bg-[var(--md-sys-color-surface-container-highest)] text-[var(--md-sys-color-on-surface)] rounded-2xl flex items-center justify-center gap-2 font-bold text-sm shadow-lg hover:bg-[var(--md-sys-color-surface-container-highest)]/80 transition-all active:scale-95 border border-border"
        aria-label="Share"
        title="Share Story Card"
      >
        <Share2 className="w-5 h-5 text-[var(--md-sys-color-primary)]" />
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
