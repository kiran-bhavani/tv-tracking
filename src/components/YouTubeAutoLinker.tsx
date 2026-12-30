"use client";

import { useMemo, useState } from 'react';
import Image from 'next/image';
import { ExternalLink, Loader2, Pin, Search, Sparkles } from 'lucide-react';
import { findYouTubeLinksAction, type YouTubeAutoLinkResult } from '@/app/actions/youtube';
import { useAuth } from '@/contexts/AuthContext';
import { useStore } from '@/store/useStore';
import { showAppToast } from '@/components/ui/ToastProvider';
import {
  LANGUAGE_PRESETS,
  buildYouTubeSearchQuery,
  buildYouTubeSearchUrl,
  getLanguageLabel,
  type YouTubeLinkMode,
} from '@/lib/youtubeLinks';

interface YouTubeAutoLinkerProps {
  mediaType: 'tv' | 'movie';
  tmdbId: number;
  title: string;
  originalTitle?: string;
  originalLanguage?: string;
  year?: string;
  runtimeMinutes?: number;
  episodeCount?: number;
}

const MODE_OPTIONS: { id: YouTubeLinkMode; label: string }[] = [
  { id: 'any', label: 'Any' },
  { id: 'sub', label: 'Eng Sub / CC' },
  { id: 'dub', label: 'Dubbed' },
];

export default function YouTubeAutoLinker({
  mediaType,
  tmdbId,
  title,
  originalTitle,
  originalLanguage,
  year,
  runtimeMinutes,
  episodeCount,
}: YouTubeAutoLinkerProps) {
  const { user } = useAuth();
  const addShowPlaylist = useStore((s) => s.addShowPlaylist);
  const existingPlaylists = useStore((s) => s.showPlaylists[tmdbId]);

  const [language, setLanguage] = useState<string>('original');
  const [mode, setMode] = useState<YouTubeLinkMode>(
    originalLanguage && originalLanguage !== 'en' ? 'sub' : 'any'
  );
  const [loading, setLoading] = useState(false);
  const [searched, setSearched] = useState(false);
  const [error, setError] = useState('');
  const [results, setResults] = useState<YouTubeAutoLinkResult[]>([]);

  const searchQuery = useMemo(
    () =>
      buildYouTubeSearchQuery({
        title,
        originalTitle,
        year,
        mediaType,
        language,
        originalLanguage,
        mode,
      }),
    [title, originalTitle, year, mediaType, language, originalLanguage, mode]
  );

  const directSearchUrl = useMemo(() => buildYouTubeSearchUrl(searchQuery), [searchQuery]);
  const originalLabel = getLanguageLabel(originalLanguage);

  const handleFind = async () => {
    setLoading(true);
    setError('');
    setSearched(true);
    try {
      const idToken = user ? await user.getIdToken().catch(() => null) : null;
      const res = await findYouTubeLinksAction({
        mediaType,
        tmdbId,
        title,
        originalTitle,
        originalLanguage,
        year,
        runtimeMinutes,
        episodeCount,
        language,
        mode,
        idToken,
      });
      if (res.error) {
        setError(res.error);
      }
      setResults(res.results || []);
    } catch {
      setError('Could not search YouTube right now. Try the direct YouTube link below.');
    } finally {
      setLoading(false);
    }
  };

  const handlePinPlaylist = (item: YouTubeAutoLinkResult) => {
    if (mediaType !== 'tv' || item.kind !== 'playlist') return;
    if ((existingPlaylists || []).some((p) => p.playlistId === item.id)) {
      showAppToast('This playlist is already pinned to this show.', 'info');
      return;
    }
    const langTag = language === 'original' ? originalLabel : getLanguageLabel(language);
    const modeTag = mode === 'dub' ? 'Dub' : mode === 'sub' ? 'Eng Sub' : '';
    const label = [langTag, modeTag].filter(Boolean).join(' ').trim() || item.title.slice(0, 40);
    const ratio =
      episodeCount && episodeCount > 0 && item.itemCount && item.itemCount / episodeCount >= 1.7
        ? Math.min(3, Math.round(item.itemCount / episodeCount))
        : 1;

    addShowPlaylist(tmdbId, {
      id: `yt_${item.id}`,
      name: `${label} Playlist`.slice(0, 80),
      playlistId: item.id,
      lastWatchedIndex: 0,
      lastWatchedSeconds: 0,
      episodesPerVideo: ratio,
    });
    showAppToast(`Pinned "${label} Playlist" to this show!`, 'success');
  };

  return (
    <section className="glass-tier-1 rounded-[2rem] p-5 flex flex-col gap-4">
      <div className="flex items-start justify-between gap-2">
        <div>
          <h3 className="text-[16px] font-bold text-[var(--md-sys-color-on-surface)] flex items-center gap-2">
            <span className="material-symbols-rounded text-[20px] text-[var(--md-sys-color-primary)]">
              smart_display
            </span>
            Watch on YouTube
          </h3>
          <p className="text-[12px] text-[var(--md-sys-color-on-surface-variant)] mt-0.5">
            {mediaType === 'tv'
              ? 'Find full episode playlists by language & subtitles — opens in YouTube app.'
              : 'Find full-length movie links with captions/dubs — opens in YouTube app.'}
          </p>
        </div>
      </div>

      {/* Language Chips */}
      <div className="flex flex-col gap-2">
        <span className="text-[11px] font-semibold uppercase tracking-wider text-[var(--md-sys-color-on-surface-variant)]">
          Audio Language
        </span>
        <div className="flex flex-wrap gap-1.5">
          {LANGUAGE_PRESETS.slice(0, 7).map((preset) => {
            const active = language === preset.code;
            const displayLabel = preset.code === 'original' ? `Original (${originalLabel})` : preset.label;
            return (
              <button
                key={preset.code}
                type="button"
                aria-pressed={active}
                onClick={() => {
                  setLanguage(preset.code);
                  setSearched(false);
                }}
                className={`px-3 py-1 rounded-full text-[12px] font-semibold transition-colors ${
                  active
                    ? 'bg-[var(--md-sys-color-primary-container)] text-[var(--md-sys-color-on-primary-container)]'
                    : 'liquid-glass-pill text-[var(--md-sys-color-on-surface-variant)] hover:text-[var(--md-sys-color-on-surface)]'
                }`}
              >
                {displayLabel}
              </button>
            );
          })}
        </div>
      </div>

      {/* Subtitle / Dub Mode Chips */}
      <div className="flex flex-wrap gap-1.5">
        {MODE_OPTIONS.map((opt) => {
          const active = mode === opt.id;
          return (
            <button
              key={opt.id}
              type="button"
              aria-pressed={active}
              onClick={() => {
                setMode(opt.id);
                setSearched(false);
              }}
              className={`px-3 py-1 rounded-full text-[12px] font-semibold transition-colors ${
                active
                  ? 'bg-[var(--md-sys-color-primary)]/20 text-[var(--md-sys-color-primary)] border border-[var(--md-sys-color-primary)]/40'
                  : 'bg-[var(--bp-surface-subtle)] text-[var(--md-sys-color-on-surface-variant)] hover:text-[var(--md-sys-color-on-surface)] border border-transparent'
              }`}
            >
              {opt.label}
            </button>
          );
        })}
      </div>

      {/* Actions */}
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={handleFind}
          disabled={loading}
          className="flex-1 min-w-[160px] px-4 py-2.5 rounded-full bg-[var(--md-sys-color-primary-container)] text-[var(--md-sys-color-on-primary-container)] text-[13px] font-semibold flex items-center justify-center gap-2 hover:brightness-110 transition-all disabled:opacity-60"
        >
          {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
          <span>{mediaType === 'tv' ? 'Find Playlist' : 'Find Full Movie'}</span>
        </button>

        <a
          href={directSearchUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="px-4 py-2.5 rounded-full liquid-glass-pill text-[var(--md-sys-color-on-surface)] text-[13px] font-semibold flex items-center justify-center gap-1.5 hover:bg-[var(--bp-surface-hover)] transition-colors"
        >
          <Search className="w-3.5 h-3.5" />
          <span>YouTube App</span>
          <ExternalLink className="w-3.5 h-3.5 opacity-70" />
        </a>
      </div>

      {error && (
        <p role="alert" className="text-[12px] text-[var(--md-sys-color-on-surface-variant)] bg-[var(--bp-surface-subtle)] rounded-xl px-3 py-2 border border-[var(--bp-divider)]">
          {error}
        </p>
      )}

      {searched && !loading && !error && results.length === 0 && (
        <p className="text-[12px] text-[var(--md-sys-color-on-surface-variant)]">
          No verified {mediaType === 'tv' ? 'playlists' : 'full-length movies'} matched this filter. Try switching language/mode or tap{' '}
          <strong className="text-[var(--md-sys-color-on-surface)]">YouTube App</strong> above.
        </p>
      )}

      {results.length > 0 && (
        <div className="flex flex-col gap-2.5 pt-1">
          {results.map((item) => (
            <div
              key={`${item.kind}_${item.id}`}
              className="rounded-2xl bg-[var(--bp-surface-subtle)] border border-[var(--bp-divider)] p-2.5 flex gap-3 items-center"
            >
              <a
                href={item.url}
                target="_blank"
                rel="noopener noreferrer"
                className="relative w-24 aspect-video rounded-xl overflow-hidden bg-black/40 shrink-0"
              >
                {item.thumbnail ? (
                  <Image
                    src={item.thumbnail}
                    alt={item.title}
                    fill
                    sizes="96px"
                    className="object-cover"
                  />
                ) : null}
              </a>

              <div className="flex-1 min-w-0 flex flex-col gap-1">
                <a
                  href={item.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-[13px] font-semibold text-[var(--md-sys-color-on-surface)] line-clamp-1 hover:text-[var(--md-sys-color-primary)] transition-colors"
                >
                  {item.title}
                </a>
                <p className="text-[11px] text-[var(--md-sys-color-on-surface-variant)] truncate">
                  {item.channel}
                </p>
                <div className="flex flex-wrap items-center gap-1.5 text-[10px] font-semibold">
                  {item.duration && (
                    <span className="px-2 py-0.5 rounded-full glass-tier-2 tabular-nums">{item.duration}</span>
                  )}
                  {typeof item.itemCount === 'number' && item.itemCount > 0 && (
                    <span className="px-2 py-0.5 rounded-full glass-tier-2 tabular-nums">{item.itemCount} videos</span>
                  )}
                  {item.hasCaptions && (
                    <span className="px-2 py-0.5 rounded-full bg-[var(--md-sys-color-primary)]/20 text-[var(--md-sys-color-primary)]">CC</span>
                  )}
                  {item.isHd && (
                    <span className="px-2 py-0.5 rounded-full glass-tier-2">HD</span>
                  )}
                  <span className="text-[var(--md-sys-color-on-surface-variant)] truncate">{item.reason}</span>
                </div>
              </div>

              <div className="flex flex-col gap-1.5 shrink-0">
                <a
                  href={item.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label={`Open ${item.title} on YouTube`}
                  className="px-2.5 py-1.5 rounded-full bg-[var(--md-sys-color-primary-container)] text-[var(--md-sys-color-on-primary-container)] text-[11px] font-semibold flex items-center gap-1 hover:brightness-110"
                >
                  <span>Open</span>
                  <ExternalLink className="w-3 h-3" />
                </a>
                {mediaType === 'tv' && item.kind === 'playlist' && (
                  <button
                    type="button"
                    onClick={() => handlePinPlaylist(item)}
                    className="px-2.5 py-1 rounded-full liquid-glass-pill text-[11px] font-semibold text-[var(--md-sys-color-on-surface)] flex items-center justify-center gap-1 hover:bg-[var(--bp-surface-hover)]"
                  >
                    <Pin className="w-3 h-3" />
                    <span>Pin</span>
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
