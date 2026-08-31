"use client";

import { useState } from 'react';
import { useStore, ShowPlaylist } from '@/store/useStore';
import { Plus, Trash2, Play, CheckCircle } from 'lucide-react';
import YouTubeTheaterModal from './YouTubeTheaterModal';

export default function ShowPlaylistsManager({ showId }: { showId: number }) {
  const rawPlaylists = useStore((state) => state.showPlaylists[showId]);
  const playlists = rawPlaylists || [];
  const addShowPlaylist = useStore((state) => state.addShowPlaylist);
  const removeShowPlaylist = useStore((state) => state.removeShowPlaylist);
  
  const [isAdding, setIsAdding] = useState(false);
  const [name, setName] = useState('');
  const [url, setUrl] = useState('');
  const [activePlaylist, setActivePlaylist] = useState<ShowPlaylist | null>(null);
  const updatePlaylistProgress = useStore((state) => state.updatePlaylistProgress);

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    const match = url.match(/[?&]list=([^&]+)/);
    if (match && match[1] && name.trim()) {
      addShowPlaylist(showId, {
        id: Date.now().toString(),
        name: name.trim(),
        playlistId: match[1],
        lastWatchedIndex: 0
      });
      setIsAdding(false);
      setName('');
      setUrl('');
    } else {
      alert("Invalid YouTube Playlist URL.");
    }
  };

  return (
    <div className="mt-8 bg-[var(--md-sys-color-surface-container)] rounded-2xl p-4 shadow-sm">
      <div className="flex justify-between items-center mb-4">
        <h3 className="font-bold text-[var(--md-sys-color-on-surface)] flex items-center gap-2">
            Linked YouTube Playlists
        </h3>
        {!isAdding && (
          <button onClick={() => setIsAdding(true)} className="text-[12px] font-bold text-[var(--md-sys-color-primary)] flex items-center gap-1">
            <Plus className="w-4 h-4" /> Add Source
          </button>
        )}
      </div>

      {isAdding && (
        <form onSubmit={handleAdd} className="mb-4 bg-[var(--md-sys-color-surface-container-highest)] p-4 rounded-xl space-y-3">
          <input required type="text" placeholder="Playlist Name (e.g., Urdu Dubbed)" value={name} onChange={(e) => setName(e.target.value)} className="w-full bg-[var(--md-sys-color-surface-container)] text-[var(--md-sys-color-on-surface)] text-sm rounded-lg px-4 py-2 outline-none" />
          <input required type="text" placeholder="YouTube Playlist URL" value={url} onChange={(e) => setUrl(e.target.value)} className="w-full bg-[var(--md-sys-color-surface-container)] text-[var(--md-sys-color-on-surface)] text-sm rounded-lg px-4 py-2 outline-none" />
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setIsAdding(false)} className="text-xs font-bold px-4 py-2 text-[var(--md-sys-color-on-surface-variant)]">Cancel</button>
            <button type="submit" className="text-xs font-bold px-4 py-2 bg-[var(--md-sys-color-primary)] text-[var(--md-sys-color-on-primary)] rounded-full">Save Link</button>
          </div>
        </form>
      )}

      {playlists.length === 0 && !isAdding ? (
        <p className="text-xs text-[var(--md-sys-color-on-surface-variant)]">No playlists linked yet. Link a YouTube playlist (like a dubbed series) to track progress independently from TMDB episodes.</p>
      ) : (
        <div className="space-y-2">
          {playlists.map((playlist) => (
            <div key={playlist.id} className="flex justify-between items-center bg-[var(--md-sys-color-surface-container-high)] p-3 rounded-xl">
              <div>
                <p className="font-bold text-sm text-[var(--md-sys-color-on-surface)]">{playlist.name}</p>
                <p className="text-[11px] text-[var(--md-sys-color-on-surface-variant)] flex items-center gap-1 mt-0.5">
                  <CheckCircle className="w-3 h-3 text-emerald-500" /> Resumes at Video {playlist.lastWatchedIndex + 1}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button onClick={() => removeShowPlaylist(showId, playlist.id)} className="w-8 h-8 flex items-center justify-center text-red-500/70 hover:bg-red-500/10 rounded-full transition-colors">
                <Trash2 className="w-4 h-4" />
              </button>
              <button onClick={() => setActivePlaylist(playlist)} className="w-8 h-8 flex items-center justify-center bg-[var(--md-sys-color-primary)] text-[var(--md-sys-color-on-primary)] rounded-full transition-transform active:scale-95 ml-2">
                <Play className="w-4 h-4 fill-current" />
              </button>
              </div>
            </div>
          ))}
        </div>
      )}
      
      {activePlaylist && (
        <YouTubeTheaterModal
          playlistId={activePlaylist.playlistId}
          startPlaylistIndex={activePlaylist.lastWatchedIndex}
          onClose={() => setActivePlaylist(null)}
          onAutoTrack={(newIndex) => {
             if (newIndex !== undefined) {
               updatePlaylistProgress(showId, activePlaylist.id, newIndex);
             }
          }}
        />
      )}
    </div>
  );
}
