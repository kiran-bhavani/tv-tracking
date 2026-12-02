"use client";

import { useState } from 'react';
import { ListPlus } from 'lucide-react';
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
        className="h-14 px-4 flex-shrink-0 bg-[var(--md-sys-color-surface-container-highest)] text-[var(--md-sys-color-on-surface)] rounded-2xl flex items-center justify-center gap-2 font-bold text-sm shadow-lg hover:bg-[var(--md-sys-color-surface-container-highest)]/80 transition-all active:scale-95 border border-border relative group"
        aria-label="Save to List"
        title="Save to List"
      >
        <ListPlus className="w-5 h-5 group-hover:scale-110 transition-transform" />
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
