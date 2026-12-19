"use client";

import { useState } from 'react';
import Image from 'next/image';
import { X, Share2, Tv, Star } from 'lucide-react';
import { getImageUrl } from '@/lib/utils';
import AccessibleModal from '@/components/ui/AccessibleModal';
import { showAppToast } from '@/components/ui/ToastProvider';

interface SocialStoryModalProps {
  title: string;
  posterPath: string | null;
  backdropPath: string | null;
  type: 'show' | 'movie';
  rating?: number;
  year?: string;
  tagline?: string;
  onClose: () => void;
}

export default function SocialStoryModal({
  title,
  posterPath,
  backdropPath,
  type,
  rating,
  year,
  tagline,
  onClose,
}: SocialStoryModalProps) {
  const [copied, setCopied] = useState(false);

  const posterUrl = getImageUrl(posterPath, 'w500');
  const backdropUrl = getImageUrl(backdropPath, 'original');

  const handleNativeShare = async () => {
    if (navigator.share) {
      try {
        await navigator.share({
          title: `Check out ${title} on BingePulse`,
          text: `I'm tracking ${title} on BingePulse! ${tagline ? `"${tagline}"` : ''}`,
          url: window.location.href,
        });
      } catch {
        // User cancelled share sheet
      }
    } else {
      try {
        await navigator.clipboard.writeText(window.location.href);
        setCopied(true);
        showAppToast('Link copied to clipboard!', 'success');
        window.setTimeout(() => setCopied(false), 2000);
      } catch {
        showAppToast('Could not copy link automatically.', 'error');
      }
    }
  };

  return (
    <AccessibleModal open={true} onClose={onClose} unstyled labelledBy="story-card-title" className="w-[min(92vw,24rem)]">
      <div className="w-full flex flex-col items-center gap-3 p-2 max-h-[90dvh] overflow-y-auto hide-scrollbar">
        <div className="w-full flex justify-end">
          <button
            type="button"
            onClick={onClose}
            aria-label="Close share preview"
            className="w-11 h-11 rounded-full bg-[var(--md-sys-color-surface-container-highest)] text-[var(--md-sys-color-on-surface)] flex items-center justify-center hover:opacity-90 transition-opacity"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* 9:16 Responsive Story Preview Card */}
        <div className="w-full max-w-[300px] aspect-[9/16] max-h-[64dvh] rounded-3xl overflow-hidden relative border border-[var(--md-sys-color-outline-variant)] shadow-2xl flex flex-col justify-between p-5 select-none bg-[var(--md-sys-color-background)]">
          {backdropPath && (
            <Image
              src={backdropUrl}
              alt={title}
              fill
              sizes="300px"
              className="object-cover opacity-40 scale-105"
            />
          )}
          <div className="absolute inset-0 bg-gradient-to-t from-[var(--md-sys-color-background)] via-[var(--md-sys-color-background)]/65 to-[var(--md-sys-color-background)]/30" />

          {/* Top Brand Header */}
          <div className="relative z-10 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 bg-black/60 backdrop-blur-md px-3 py-1.5 rounded-full border border-[var(--md-sys-color-outline-variant)]">
              <div className="w-6 h-6 bg-[var(--md-sys-color-primary)] rounded-lg flex items-center justify-center">
                <Tv className="w-3.5 h-3.5 text-[var(--md-sys-color-on-primary)]" />
              </div>
              <span className="text-xs font-black text-white tracking-wide">BINGEPULSE</span>
            </div>
            <span className="text-[10px] font-bold text-[var(--md-sys-color-primary)] bg-[var(--md-sys-color-primary)]/20 border border-[var(--md-sys-color-primary)]/30 px-2.5 py-1 rounded-full uppercase tracking-widest">
              {type === 'movie' ? 'Movie' : 'TV Series'}
            </span>
          </div>

          {/* Poster & Main Content */}
          <div className="relative z-10 flex flex-col items-center text-center gap-3 my-auto">
            <div className="w-32 h-48 relative rounded-2xl overflow-hidden border-2 border-[var(--md-sys-color-outline-variant)] shadow-2xl bg-[var(--md-sys-color-surface-container-highest)]">
              <Image src={posterUrl} alt={title} fill sizes="128px" className="object-cover" />
            </div>

            <div className="flex flex-col items-center gap-1.5 px-2">
              <h2 id="story-card-title" className="text-xl font-black text-[var(--md-sys-color-on-surface)] leading-tight line-clamp-2">
                {title}
              </h2>

              <div className="flex items-center gap-2 text-xs font-bold text-[var(--md-sys-color-on-surface-variant)]">
                {typeof rating === 'number' && rating > 0 && (
                  <span className="flex items-center gap-1 text-[var(--md-sys-color-primary)] bg-black/50 px-2 py-0.5 rounded border border-[var(--md-sys-color-outline-variant)]">
                    <Star className="w-3.5 h-3.5 fill-current" /> {rating.toFixed(1)}
                  </span>
                )}
                {year && <span>• {year}</span>}
              </div>

              {tagline && (
                <p className="text-xs italic text-[var(--md-sys-color-primary)]/90 max-w-[240px] line-clamp-2 mt-1 font-medium">
                  &ldquo;{tagline}&rdquo;
                </p>
              )}
            </div>
          </div>

          {/* Bottom Callout */}
          <div className="relative z-10 flex items-center justify-center bg-black/60 backdrop-blur-md border border-[var(--md-sys-color-outline-variant)] rounded-2xl py-2.5 px-4 text-center">
            <span className="text-xs font-bold text-white/90 flex items-center gap-1.5">
              <span className="material-symbols-rounded text-[16px] text-[var(--md-sys-color-primary)]">bolt</span> Tracked on BingePulse
            </span>
          </div>
        </div>

        {/* Action Buttons */}
        <div className="w-full max-w-[300px] flex gap-3">
          <button
            type="button"
            onClick={handleNativeShare}
            className="flex-1 min-h-12 bg-[var(--md-sys-color-primary)] text-[var(--md-sys-color-on-primary)] font-bold text-sm py-3 rounded-2xl shadow-xl hover:opacity-90 transition-all flex items-center justify-center gap-2"
          >
            <Share2 className="w-4 h-4" />
            {copied ? 'Link Copied!' : 'Share Story'}
          </button>
        </div>
      </div>
    </AccessibleModal>
  );
}
