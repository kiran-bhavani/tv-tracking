"use client";

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { Globe, Languages, Star, Tag } from 'lucide-react';
import { fetchOmdbDetails } from '@/lib/omdb-client';

interface KeywordItem {
  id: number;
  name: string;
}

interface MdlBadgesProps {
  title: string;
  originalName?: string;
  originalLanguage?: string;
  mediaType?: 'tv' | 'movie';
  translationLanguages?: string[];
  keywords?: KeywordItem[];
}

function formatLanguageName(code?: string): string | null {
  if (!code) return null;
  try {
    const names = new Intl.DisplayNames(['en'], { type: 'language' });
    return names.of(code) || code.toUpperCase();
  } catch {
    return code.toUpperCase();
  }
}

export default function MdlBadges({
  title,
  originalName,
  originalLanguage,
  mediaType = 'tv',
  translationLanguages = [],
  keywords = [],
}: MdlBadgesProps) {
  const [imdbRating, setImdbRating] = useState<string | null>(null);
  const [showAllLangs, setShowAllLangs] = useState(false);

  useEffect(() => {
    let active = true;
    fetchOmdbDetails(title, mediaType)
      .then((res) => {
        if (active && res?.imdbRating) {
          setImdbRating(res.imdbRating);
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [title, mediaType]);

  const langLabel = formatLanguageName(originalLanguage);
  const uniqueTranslations = Array.from(new Set(translationLanguages.filter(Boolean)));
  const hasNativeTitle = Boolean(originalName && originalName.trim() !== title.trim());

  if (!hasNativeTitle && !langLabel && !imdbRating && uniqueTranslations.length === 0 && keywords.length === 0) {
    return null;
  }

  return (
    <div className="flex flex-col gap-3 my-4">
      {/* Honest Metadata Badges Row */}
      <div className="flex flex-wrap items-center gap-2">
        {imdbRating && (
          <div className="flex items-center gap-1.5 px-3 py-1 bg-amber-500/15 border border-amber-500/30 text-amber-400 rounded-full text-xs font-bold shadow-sm">
            <Star className="w-3.5 h-3.5 fill-current text-amber-400" />
            <span>IMDb {imdbRating} / 10</span>
          </div>
        )}

        {hasNativeTitle && (
          <div className="px-3 py-1 bg-[var(--md-sys-color-surface-container)] border border-[var(--md-sys-color-outline-variant)]/60 text-[var(--md-sys-color-on-surface)] rounded-full text-xs font-bold">
            {originalName}
          </div>
        )}

        {langLabel && (
          <div className="flex items-center gap-1.5 px-3 py-1 bg-[var(--md-sys-color-surface-container)] border border-[var(--md-sys-color-outline-variant)]/60 text-[var(--md-sys-color-on-surface-variant)] rounded-full text-xs font-semibold">
            <Globe className="w-3.5 h-3.5 text-[var(--md-sys-color-primary)]" />
            <span>{langLabel}</span>
          </div>
        )}

        {uniqueTranslations.length > 0 && (
          <button
            type="button"
            onClick={() => setShowAllLangs((v) => !v)}
            className="flex items-center gap-1.5 px-3 py-1 bg-[var(--md-sys-color-primary-container)]/50 border border-[var(--md-sys-color-primary)]/30 text-[var(--md-sys-color-primary)] rounded-full text-xs font-bold shadow-sm hover:opacity-90 transition-opacity"
          >
            <Languages className="w-3.5 h-3.5" />
            <span>{uniqueTranslations.length} TMDB Translations</span>
          </button>
        )}
      </div>

      {showAllLangs && uniqueTranslations.length > 0 && (
        <div className="flex flex-wrap gap-1.5 p-3 rounded-xl bg-[var(--md-sys-color-surface-container)] border border-[var(--md-sys-color-outline-variant)]/40">
          {uniqueTranslations.slice(0, 24).map((lang) => (
            <span
              key={lang}
              className="text-[11px] font-medium px-2 py-0.5 rounded-full bg-[var(--md-sys-color-surface-container-highest)] text-[var(--md-sys-color-on-surface-variant)]"
            >
              {lang}
            </span>
          ))}
        </div>
      )}

      {/* Real Clickable Keywords / Themes from TMDB */}
      {keywords.length > 0 && (
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-[10px] font-black uppercase text-[var(--md-sys-color-on-surface-variant)] tracking-wider mr-1 flex items-center gap-1">
            <Tag className="w-3 h-3 text-[var(--md-sys-color-primary)]" /> Themes:
          </span>
          {keywords.slice(0, 8).map((kw) => (
            <Link
              key={kw.id}
              href={`/search?q=${encodeURIComponent(kw.name)}`}
              className="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-[var(--md-sys-color-surface-container-highest)]/60 border border-[var(--md-sys-color-outline-variant)]/50 text-[var(--md-sys-color-on-surface-variant)] hover:text-[var(--md-sys-color-on-surface)] hover:border-[var(--md-sys-color-primary)]/40 transition-colors"
            >
              #{kw.name}
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
