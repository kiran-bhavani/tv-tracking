"use client";

import AccessibleModal from './ui/AccessibleModal';

interface VideoPlayerModalProps {
  videoKey: string;
  onClose: () => void;
}

export default function VideoPlayerModal({ videoKey, onClose }: VideoPlayerModalProps) {
  return (
    <AccessibleModal
      open={true}
      onClose={onClose}
      labelledBy="video-player-title"
      className="w-[min(96vw,64rem)]"
    >
      <div className="relative w-full">
        <h2 id="video-player-title" className="sr-only">
          Video Player
        </h2>
        <button
          type="button"
          aria-label="Close video player"
          onClick={onClose}
          className="absolute top-3 right-3 w-10 h-10 bg-black/75 hover:bg-black/95 backdrop-blur-md border border-white/20 rounded-full flex items-center justify-center text-white transition-colors z-50 shadow-lg"
        >
          <span className="material-symbols-rounded text-[22px]">close</span>
        </button>

        <div className="w-full aspect-video bg-black rounded-xl overflow-hidden shadow-2xl ring-1 ring-white/15">
          <iframe
            src={`https://www.youtube.com/embed/${videoKey}?autoplay=1&rel=0&modestbranding=1`}
            title="Video Player"
            className="w-full h-full border-0"
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
            allowFullScreen
          />
        </div>
      </div>
    </AccessibleModal>
  );
}
