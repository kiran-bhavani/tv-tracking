"use client";

import { useState } from 'react';
import AddToListModal from './AddToListModal';
import { MediaType } from '@/store/useStore';

interface SaveToListButtonProps {
  showId: number;
  mediaType?: MediaType;
}

export default function SaveToListButton({ showId, mediaType = 'tv' }: SaveToListButtonProps) {
  const [isModalOpen, setIsModalOpen] = useState(false);

  return (
    <>
      <button
        type="button"
        onClick={() => setIsModalOpen(true)}
        className="h-11 px-4 flex-shrink-0 glass-panel text-[var(--md-sys-color-on-surface)] rounded-full flex items-center justify-center gap-2 font-bold text-[13px] hover:border-[var(--md-sys-color-primary)]/40 transition-all active:scale-95 group"
        aria-label="Save to List"
        title="Save to List"
      >
        <span className="material-symbols-rounded text-[20px] text-[var(--md-sys-color-secondary)] group-hover:scale-110 transition-transform">
          playlist_add
        </span>
        <span>List</span>
      </button>

      <AddToListModal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        showId={showId}
        mediaType={mediaType}
      />
    </>
  );
}
