"use client";

import { useState } from 'react';
import { useStore } from '@/store/useStore';
import dynamic from 'next/dynamic';
import { Plus, Trash2, Play, CheckCircle, ExternalLink } from 'lucide-react';
import { showAppToast } from '@/components/ui/ToastProvider';

const YouTubeTheaterModal = dynamic(() => import('./YouTubeTheaterModal'), { ssr: false });

const CUT_PRESETS = ['Urdu Dub', 'Hindi Dub', 'Orig Language', 'English Dub'];

function formatTimestamp(seconds?: number): string {
  if (!seconds || seconds <= 0) return '';
  const mins = Math.floor(seconds / 60);
  const secs = Math.floor(seconds % 60);
  return `${mins}:${String(secs).padStart(2, '0')}`;
}

export default function ShowPlaylistsManager({ showId }: { showId: number }) {
  const rawPlaylists = useStore((state) => state.showPlaylists[showId]);
  const playlists = rawPlaylists || [];
  const addShowPlaylist = useStore((state) => state.addShowPlaylist);
  const removeShowPlaylist = useStore((state) => state.removeShowPlaylist);
  const updatePlaylistProgress = useStore((state) => state.updatePlaylistProgress);

  const [isAdding, setIsAdding] = useState(false);
  const [name, setName] = useState('');
  const [url, setUrl] = useState('');
  const [episodesPerVideo, setEpisodesPerVideo] = useState<number>(1);
  const [activePlaylistId, setActivePlaylistId] = useState<string | null>(null);
  const activePlaylist = playlists.find((p) => p.id === activePlaylistId) || null;

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    const match = url.match(/[?&]list=([^&]+)/);
    if (match && match[1] && name.trim()) {
      addShowPlaylist(showId, {
        id: Date.now().toString(),
        name: name.trim(),
        playlistId: match[1],
        lastWatchedIndex: 0,
        lastWatchedSeconds: 0,
        episodesPerVideo,
      });
      setIsAdding(false);
      setName('');
      setUrl('');
      setEpisodesPerVideo(1);
      showAppToast('YouTube playlist linked!', 'success');
    } else {
      showAppToast('Invalid YouTube Playlist URL (must contain ?list=...).', 'error', true);
    }
  };

  return (
    <div className="mt-8 bg-[var(--md-sys-color-surface-container)] rounded-2xl p-4 shadow-sm border border-[var(--md-sys-color-outline-variant)]/30">
      <div className="flex justify-between items-center mb-4">
        <h3 className="font-bold text-[var(--md-sys-color-on-surface)] flex items-center gap-2">
          Linked YouTube Playlists
        </h3>
        {!isAdding && (
          <button
            type="button"
            onClick={() => setIsAdding(true)}
            className="text-[12px] font-bold text-[var(--md-sys-color-primary)] flex items-center gap-1 py-1 px-2 rounded-full hover:bg-[var(--md-sys-color-primary-container)]/30 transition-colors"
          >
            <Plus className="w-4 h-4" /> Link YouTube Playlist
          </button>
        )}
      </div>

      {isAdding && (
        <form onSubmit={handleAdd} className="mb-4 bg-[var(--md-sys-color-surface-container-highest)] p-4 rounded-xl space-y-3">
          <div className="flex flex-wrap gap-1.5">
            {CUT_PRESETS.map((preset) => (
              <button
                key={preset}
                type="button"
                onClick={() => setName(preset)}
                className={`text-[11px] font-semibold px-2.5 py-1 rounded-full border transition-colors ${
                  name === preset
                    ? 'bg-[var(--md-sys-color-primary)] text-[var(--md-sys-color-on-primary)] border-[var(--md-sys-color-primary)]'
                    : 'bg-[var(--md-sys-color-surface-container)] text-[var(--md-sys-color-on-surface-variant)] border-[var(--md-sys-color-outline-variant)]/50'
                }`}
              >
                {preset}
              </button>
            ))}
          </div>

          <input
            required
            type="text"
            placeholder="Playlist Name (e.g., Urdu Dubbed)"
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="w-full bg-[var(--md-sys-color-surface-container)] text-[var(--md-sys-color-on-surface)] text-sm rounded-lg px-4 py-2 outline-none border border-[var(--md-sys-color-outline-variant)]/40 focus:border-[var(--md-sys-color-primary)]"
          />
          <input
            required
            type="url"
            placeholder="YouTube Playlist URL (https://youtube.com/playlist?list=...)"
            value={url}
            onChange={(e) => setUrl(e.target.value)}
            className="w-full bg-[var(--md-sys-color-surface-container)] text-[var(--md-sys-color-on-surface)] text-sm rounded-lg px-4 py-2 outline-none border border-[var(--md-sys-color-outline-variant)]/40 focus:border-[var(--md-sys-color-primary)]"
          />

          <div className="flex items-center justify-between gap-3">
            <label htmlFor="playlist-ep-ratio" className="text-xs font-medium text-[var(--md-sys-color-on-surface-variant)]">
              Episodes per YouTube video
            </label>
            <select
              id="playlist-ep-ratio"
              value={episodesPerVideo}
              onChange={(e) => setEpisodesPerVideo(Number(e.target.value))}
              className="bg-[var(--md-sys-color-surface-container)] text-[var(--md-sys-color-on-surface)] text-xs font-bold rounded-lg px-3 py-1.5 border border-[var(--md-sys-color-outline-variant)]/50 outline-none"
            >
              <option value={1}>1 ep / video (Standard)</option>
              <option value={2}>2 eps / video (Merged)</option>
              <option value={3}>3 eps / video (Supercut)</option>
            </select>
          </div>

          <div className="flex justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={() => setIsAdding(false)}
              className="text-xs font-bold px-4 py-2 text-[var(--md-sys-color-on-surface-variant)]"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="text-xs font-bold px-4 py-2 bg-[var(--md-sys-color-primary)] text-[var(--md-sys-color-on-primary)] rounded-full"
            >
              Save Link
            </button>
          </div>
        </form>
      )}

      {playlists.length === 0 && !isAdding ? (
        <p className="text-xs text-[var(--md-sys-color-on-surface-variant)]">
          No playlists linked yet. Link a YouTube playlist (such as a dubbed series) to watch and track progress here.
        </p>
      ) : (
        <div className="space-y-2">
          {playlists.map((playlist) => {
            const timeLabel = formatTimestamp(playlist.lastWatchedSeconds);
            return (
              <div
                key={playlist.id}
                className="flex justify-between items-center bg-[var(--md-sys-color-surface-container-high)] p-3 rounded-xl gap-3"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <p className="font-bold text-sm text-[var(--md-sys-color-on-surface)] truncate">{playlist.name}</p>
                    {playlist.episodesPerVideo && playlist.episodesPerVideo > 1 && (
                      <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-[var(--md-sys-color-primary-container)] text-[var(--md-sys-color-on-primary-container)]">
                        {playlist.episodesPerVideo}x eps
                      </span>
                    )}
                  </div>
                  <p className="text-[11px] text-[var(--md-sys-color-on-surface-variant)] flex items-center gap-1 mt-0.5">
                    <CheckCircle className="w-3 h-3 text-emerald-500 flex-shrink-0" />
                    <span>
                      Resumes at Video {playlist.lastWatchedIndex + 1}
                      {timeLabel ? ` · ${timeLabel}` : ''}
                    </span>
                  </p>
                </div>
                <div className="flex items-center gap-1 flex-shrink-0">
                  <a
                    href={`https://www.youtube.com/playlist?list=${encodeURIComponent(playlist.playlistId)}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label={`Open ${playlist.name} in YouTube`}
                    title="Open in YouTube App"
                    className="w-9 h-9 flex items-center justify-center liquid-glass-pill text-[var(--md-sys-color-on-surface)] hover:bg-[var(--bp-surface-hover)] rounded-full transition-colors"
                  >
                    <ExternalLink className="w-4 h-4" />
                  </a>
                  <button
                    type="button"
                    onClick={() => removeShowPlaylist(showId, playlist.id)}
                    aria-label={`Remove ${playlist.name}`}
                    className="w-9 h-9 flex items-center justify-center text-[var(--md-sys-color-error)]/80 hover:bg-[var(--md-sys-color-error-container)]/40 rounded-full transition-colors"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setActivePlaylistId(playlist.id)}
                    aria-label={`Play ${playlist.name}`}
                    className="w-9 h-9 flex items-center justify-center bg-[var(--md-sys-color-primary)] text-[var(--md-sys-color-on-primary)] rounded-full transition-transform active:scale-95"
                  >
                    <Play className="w-4 h-4 fill-current" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {activePlaylist && (
        <YouTubeTheaterModal
          playlistId={activePlaylist.playlistId}
          startPlaylistIndex={activePlaylist.lastWatchedIndex}
          startSeconds={activePlaylist.lastWatchedSeconds || 0}
          onClose={() => setActivePlaylistId(null)}
          onAutoTrack={(newIndex, secs) => {
            if (newIndex !== undefined) {
              updatePlaylistProgress(showId, activePlaylist.id, newIndex, secs);
            }
          }}
        />
      )}
    </div>
  );
}
