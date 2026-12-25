"use client";

import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import Image from 'next/image';
import AccessibleModal from '@/components/ui/AccessibleModal';
import { showAppToast } from '@/components/ui/ToastProvider';
import { searchMulti } from '@/lib/tmdb-client';
import { useDebounce } from '@/hooks/useDebounce';
import { useStore } from '@/store/useStore';
import { applyThemePreference } from '@/lib/theme';
import {
  canonicalEpisodeId,
  computeNextEpisode,
  dedupeWatchedEpisodes,
  getImageUrl,
  getMediaKey,
} from '@/lib/utils';
import { logActivity } from '@/lib/activity';

const QUICK_ROUTES = [
  { label: 'Shows Watchlist', path: '/', icon: 'tv' },
  { label: 'Movies Watchlist', path: '/movies', icon: 'movie' },
  { label: 'Discover & Streaming', path: '/discover', icon: 'explore' },
  { label: 'Schedule', path: '/calendar', icon: 'calendar_month' },
  { label: 'Community', path: '/community', icon: 'group' },
  { label: 'Profile & Stats', path: '/profile', icon: 'person' },
  { label: 'Watch Diary', path: '/diary', icon: 'history_edu' },
  { label: 'Settings & Backup', path: '/settings', icon: 'settings' },
];

export default function CommandPaletteModal({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  const router = useRouter();
  const inputRef = useRef<HTMLInputElement>(null);
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<any[]>([]);
  const [searching, setSearching] = useState(false);
  const [selectedIndex, setSelectedIndex] = useState(0);
  const [activeTab, setActiveTab] = useState<'all' | 'movie' | 'tv' | 'person'>('all');
  const debouncedQuery = useDebounce(query, 250);

  const watchlist = useStore((s) => s.watchlist);
  const watchedEpisodes = useStore((s) => s.watchedEpisodes);
  const libraryStatuses = useStore((s) => s.libraryStatuses);
  const toggleEpisodeWatched = useStore((s) => s.toggleEpisodeWatched);
  const themePreference = useStore((s) => s.themePreference);
  const setThemePreference = useStore((s) => s.setThemePreference);
  const tvModePreference = useStore((s) => s.tvModePreference);
  const setTvModePreference = useStore((s) => s.setTvModePreference);
  const hideSpoilers = useStore((s) => s.hideSpoilers);
  const setHideSpoilers = useStore((s) => s.setHideSpoilers);

  const [isMobile, setIsMobile] = useState(false);

  useEffect(() => {
    const mq = window.matchMedia('(max-width: 767px)');
    const update = () => setIsMobile(mq.matches);
    update();
    mq.addEventListener('change', update);
    return () => mq.removeEventListener('change', update);
  }, []);

  useEffect(() => {
    if (open && !isMobile) {
      const id = window.setTimeout(() => inputRef.current?.focus(), 40);
      return () => window.clearTimeout(id);
    }
    if (!open) {
      setQuery('');
      setResults([]);
    }
  }, [open, isMobile]);

  useEffect(() => {
    const trimmed = debouncedQuery.trim();
    if (trimmed.length < 2) {
      setResults([]);
      return;
    }
    let active = true;
    setSearching(true);
    searchMulti(trimmed)
      .then((data) => {
        if (active) {
          setResults((data?.results || []).slice(0, 6));
          setSelectedIndex(0);
        }
      })
      .catch(() => {})
      .finally(() => {
        if (active) setSearching(false);
      });
    return () => {
      active = false;
    };
  }, [debouncedQuery]);

  const filteredResults = results.filter((item) => {
    if (activeTab === 'all') return true;
    return item.media_type === activeTab;
  });

  const upNextQuick = Object.values(watchlist || {})
    .filter((show) => {
      if (!show || show.type !== 'tv') return false;
      const st = libraryStatuses[getMediaKey(show.id, 'tv')];
      return st !== 'on_hold' && st !== 'dropped' && st !== 'plan_to_watch' && st !== 'completed';
    })
    .map((show) => {
      const eps = dedupeWatchedEpisodes(watchedEpisodes[show.id]);
      const next = computeNextEpisode(show.seasons, eps);
      if (next.isCaughtUp || (show.number_of_episodes && eps.length >= show.number_of_episodes)) {
        return null;
      }
      return { show, season: next.season, episode: next.episode };
    })
    .filter(Boolean)
    .slice(0, 4) as Array<{ show: any; season: number; episode: number }>;

  const navigateTo = (path: string) => {
    onClose();
    router.push(path);
  };

  const cycleTheme = () => {
    const next = themePreference === 'dark' ? 'light' : 'dark';
    setThemePreference(next);
    applyThemePreference(next);
    showAppToast(`Theme switched to ${next}`, 'success');
  };

  const trimmedQuery = query.trim();
  const isCommandMode = trimmedQuery.startsWith('>');
  const commandNeedle = isCommandMode ? trimmedQuery.slice(1).trim().toLowerCase() : '';

  const actionCommands = [
    {
      id: 'toggle-theme',
      label: `Toggle Theme (${themePreference})`,
      icon: 'contrast',
      run: () => {
        cycleTheme();
        onClose();
      },
    },
    {
      id: 'toggle-spoilers',
      label: `${hideSpoilers ? 'Disable' : 'Enable'} Spoiler Shield`,
      icon: hideSpoilers ? 'visibility' : 'visibility_off',
      run: () => {
        setHideSpoilers(!hideSpoilers);
        showAppToast(`Spoiler Shield ${!hideSpoilers ? 'enabled' : 'disabled'}`, 'success');
        onClose();
      },
    },
    {
      id: 'cycle-tv-mode',
      label: `Cycle TV Mode (${tvModePreference})`,
      icon: 'tv',
      run: () => {
        cycleTvMode();
        onClose();
      },
    },
    {
      id: 'go-diary',
      label: 'Go to Watch Diary',
      icon: 'history_edu',
      run: () => navigateTo('/diary'),
    },
    {
      id: 'go-calendar',
      label: 'Go to Schedule Calendar',
      icon: 'calendar_month',
      run: () => navigateTo('/calendar'),
    },
    {
      id: 'go-settings',
      label: 'Go to Settings & Backup',
      icon: 'settings',
      run: () => navigateTo('/settings'),
    },
    {
      id: 'export-csv',
      label: 'Export Library CSV',
      icon: 'table_chart',
      run: () => {
        const state = useStore.getState();
        const rows = [['tmdb_id', 'Type', 'Name', 'Status', 'Rating', 'Watched Date']];
        Object.values(state.watchlist || {}).forEach((item) => {
          const st = state.libraryStatuses?.[getMediaKey(item.id, item.type)] || '';
          const rev = item.type === 'movie' ? state.movieReviews?.[item.id] : undefined;
          const watched = item.type === 'movie' ? state.watchedMovies?.[item.id]?.watchedAt || '' : '';
          const safeName = `"${String(item.name || '').replace(/"/g, '""')}"`;
          rows.push([
            String(item.id),
            item.type,
            safeName,
            st,
            rev?.rating ? String(rev.rating) : '',
            rev?.watchedDate || watched,
          ]);
        });
        const blob = new Blob([rows.map((r) => r.join(',')).join('\n')], { type: 'text/csv;charset=utf-8' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `bingepulse_library_${new Date().toISOString().split('T')[0]}.csv`;
        a.click();
        URL.revokeObjectURL(url);
        showAppToast('CSV exported!', 'success');
        onClose();
      },
    },
  ];

  const filteredCommands = isCommandMode
    ? actionCommands.filter((c) => !commandNeedle || c.label.toLowerCase().includes(commandNeedle))
    : [];

  const cycleTvMode = () => {
    const order = ['auto', 'standard', 'tv'] as const;
    const next = order[(order.indexOf(tvModePreference) + 1) % order.length];
    setTvModePreference(next);
    showAppToast(`TV Mode switched to ${next}`, 'success');
  };

  return (
    <AccessibleModal
      open={open}
      onClose={onClose}
      labelledBy="cmd-palette-label"
      variant={isMobile ? 'sheet' : 'dialog'}
      className={isMobile ? 'w-full' : 'w-[min(94vw,44rem)] mt-12 sm:mt-16'}
      unstyled
    >
      <div className={`w-full glass-tier-2 shadow-2xl overflow-hidden flex flex-col ${isMobile ? 'rounded-t-[2rem] max-h-[92dvh] min-h-[70dvh]' : 'rounded-[2rem] max-h-[82dvh]'}`}>
        <div className="px-5 py-4 border-b border-[var(--bp-divider)] flex items-center gap-3">
          <label id="cmd-palette-label" htmlFor="cmd-palette-input" className="sr-only">
            Quick Search
          </label>
          <span className="material-symbols-rounded text-[22px] text-[var(--md-sys-color-primary)]">search</span>
          <input
            id="cmd-palette-input"
            ref={inputRef}
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => {
              if (isCommandMode && e.key === 'Enter' && filteredCommands.length > 0) {
                e.preventDefault();
                filteredCommands[0].run();
                return;
              }
              if (filteredResults.length === 0) return;
              if (e.key === 'ArrowDown') {
                e.preventDefault();
                setSelectedIndex((prev) => (prev + 1) % filteredResults.length);
              } else if (e.key === 'ArrowUp') {
                e.preventDefault();
                setSelectedIndex((prev) => (prev - 1 + filteredResults.length) % filteredResults.length);
              } else if (e.key === 'Enter') {
                const chosen = filteredResults[selectedIndex];
                if (chosen) {
                  e.preventDefault();
                  const isPerson = chosen.media_type === 'person';
                  const isMovie = chosen.media_type === 'movie';
                  navigateTo(isPerson ? `/person/${chosen.id}` : isMovie ? `/movie/${chosen.id}` : `/show/${chosen.id}`);
                }
              }
            }}
            placeholder={isMobile ? 'Search movies, TV shows, people…' : 'Search movies, TV shows, people, or > commands...'}
            className="flex-1 bg-transparent py-1 text-[16px] font-medium text-[var(--md-sys-color-on-surface)] placeholder:text-[var(--md-sys-color-on-surface-variant)]/60 outline-none"
          />
          {isMobile ? (
            <button
              type="button"
              onClick={onClose}
              className="min-h-11 px-3 rounded-full text-[13px] font-semibold text-[var(--md-sys-color-primary)]"
            >
              Close
            </button>
          ) : (
            <kbd className="hidden sm:inline-flex text-[11px] font-semibold px-2.5 py-1 rounded-full bg-[var(--bp-track-bg)] border border-[var(--bp-glass-border)] text-[var(--md-sys-color-on-surface-variant)]">
              ESC
            </kbd>
          )}
        </div>

        {/* Quick Filter Tabs */}
        <div className="flex items-center gap-2 px-5 py-2.5 border-b border-[var(--bp-divider)] bg-[var(--bp-surface-subtle)] overflow-x-auto no-scrollbar">
          {(
            [
              { id: 'all', label: 'All' },
              { id: 'movie', label: 'Movies' },
              { id: 'tv', label: 'TV Shows' },
              { id: 'person', label: 'People' },
            ] as const
          ).map((t) => (
            <button
              key={t.id}
              type="button"
              aria-pressed={activeTab === t.id}
              onClick={() => {
                setActiveTab(t.id);
                setSelectedIndex(0);
              }}
              className={`px-3.5 py-1.5 rounded-full text-[12px] font-semibold whitespace-nowrap liquid-spring ${
                activeTab === t.id
                  ? 'bg-[var(--md-sys-color-primary-container)] text-[var(--bp-on-amber)]'
                  : 'text-[var(--md-sys-color-on-surface-variant)] hover:bg-[var(--bp-surface-hover)] hover:text-[var(--md-sys-color-on-surface)]'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        <div className="overflow-y-auto p-4 sm:p-5 space-y-5 hide-scrollbar">
          {isCommandMode && (
            <div>
              <p className="text-[10px] font-bold uppercase tracking-wider text-[var(--md-sys-color-primary)] px-2 mb-1.5">
                Quick Commands
              </p>
              <div className="space-y-1">
                {filteredCommands.length > 0 ? (
                  filteredCommands.map((cmd) => (
                    <button
                      key={cmd.id}
                      type="button"
                      onClick={cmd.run}
                      className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl bg-[var(--md-sys-color-surface-container-high)]/60 hover:bg-[var(--md-sys-color-primary)]/15 text-left transition-colors"
                    >
                      <span className="material-symbols-rounded text-[18px] text-[var(--md-sys-color-primary)]">{cmd.icon}</span>
                      <span className="text-xs font-bold text-[var(--md-sys-color-on-surface)]">{cmd.label}</span>
                    </button>
                  ))
                ) : (
                  <p className="text-xs text-[var(--md-sys-color-on-surface-variant)] px-2 py-2">
                    No matching commands.
                  </p>
                )}
              </div>
            </div>
          )}

          {searching && !isCommandMode && (
            <p className="text-xs text-[var(--md-sys-color-on-surface-variant)] px-2 animate-pulse">Searching...</p>
          )}

          {filteredResults.length > 0 && (
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-wider text-[var(--md-sys-color-on-surface-variant)] px-1 mb-2">
                Search Results
              </p>
              <div className="space-y-1.5">
                {filteredResults.map((item, idx) => {
                  const isPerson = item.media_type === 'person';
                  const isMovie = item.media_type === 'movie';
                  const title = item.title || item.name;
                  const path = isPerson ? `/person/${item.id}` : isMovie ? `/movie/${item.id}` : `/show/${item.id}`;
                  const isSelected = idx === selectedIndex;
                  return (
                    <button
                      key={`${item.media_type}_${item.id}`}
                      type="button"
                      onMouseEnter={() => setSelectedIndex(idx)}
                      onClick={() => navigateTo(path)}
                      className={`w-full flex items-center gap-3 p-2 rounded-xl text-left transition-colors ${
                        isSelected
                          ? 'bg-[var(--md-sys-color-primary)]/15 border border-[var(--md-sys-color-primary)]/35'
                          : 'hover:bg-[var(--md-sys-color-surface-container-high)] border border-transparent'
                      }`}
                    >
                      <div className="w-8 h-11 relative rounded-md overflow-hidden bg-[var(--md-sys-color-surface-container-highest)] flex-shrink-0">
                        <Image
                          src={getImageUrl(item.poster_path || item.profile_path, 'w185')}
                          alt={title}
                          fill
                          sizes="32px"
                          className="object-cover"
                        />
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-medium text-[var(--md-sys-color-on-surface)] truncate">{title}</p>
                        <p className="text-[11px] text-[var(--md-sys-color-on-surface-variant)] uppercase font-bold">
                          {isPerson ? 'Person' : isMovie ? 'Movie' : 'TV Show'}
                        </p>
                      </div>
                    </button>
                  );
                })}
              </div>
              {query.trim().length >= 2 && (
                <button
                  type="button"
                  onClick={() => navigateTo(`/search?q=${encodeURIComponent(query.trim())}`)}
                  className="mt-2 w-full py-2 px-3 rounded-xl bg-[var(--bp-glass-pill)] hover:bg-[var(--bp-glass-pill-hover)] border border-[var(--bp-glass-border)] text-xs font-semibold text-[var(--md-sys-color-primary)] text-center transition-colors"
                >
                  See all results &amp; streaming filters →
                </button>
              )}
            </div>
          )}

          {upNextQuick.length > 0 && !query.trim() && (
            <div>
              <p className="text-[10px] font-bold uppercase tracking-wider text-[var(--md-sys-color-primary)] px-2 mb-1.5">
                Quick-Log Next Episode
              </p>
              <div className="space-y-1">
                {upNextQuick.map(({ show, season, episode }) => (
                  <div
                    key={show.id}
                    className="flex items-center justify-between gap-2 px-2.5 py-2 rounded-xl bg-[var(--md-sys-color-surface-container-high)]/60"
                  >
                    <button
                      type="button"
                      onClick={() => navigateTo(`/show/${show.id}`)}
                      className="text-left min-w-0 flex-1"
                    >
                      <p className="text-xs font-bold text-[var(--md-sys-color-on-surface)] truncate">{show.name}</p>
                      <p className="text-[11px] text-[var(--md-sys-color-primary)] font-semibold">
                        S{season} · E{episode}
                      </p>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        const epObj = { id: canonicalEpisodeId(season, episode), season, episode };
                        toggleEpisodeWatched(show.id, epObj);
                        logActivity(show.id, show.name, season, episode, `Episode ${episode}`);
                        showAppToast(`Watched ${show.name} S${season}E${episode}`, 'success', false, {
                          label: 'Undo',
                          onClick: () => toggleEpisodeWatched(show.id, epObj),
                        });
                      }}
                      className="px-3 py-1.5 rounded-full bg-[var(--md-sys-color-primary)] text-[var(--md-sys-color-on-primary)] text-xs font-bold hover:opacity-90 flex-shrink-0"
                    >
                      Mark Watched
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          <div>
            <p className="text-[10px] font-bold uppercase tracking-wider text-[var(--md-sys-color-on-surface-variant)] px-2 mb-1.5">
              Navigation &amp; Actions
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-1">
              {QUICK_ROUTES.filter((r) => !query.trim() || r.label.toLowerCase().includes(query.toLowerCase())).map(
                (route) => (
                  <button
                    key={route.path}
                    type="button"
                    onClick={() => navigateTo(route.path)}
                    className="flex items-center gap-2.5 px-3 py-2 rounded-xl hover:bg-[var(--md-sys-color-surface-container-high)] text-left transition-colors"
                  >
                    <span className="material-symbols-rounded text-[18px] text-[var(--md-sys-color-on-surface-variant)]">
                      {route.icon}
                    </span>
                    <span className="text-xs font-semibold text-[var(--md-sys-color-on-surface)]">{route.label}</span>
                  </button>
                )
              )}
              <button
                type="button"
                onClick={cycleTheme}
                className="flex items-center gap-2.5 px-3 py-2 rounded-xl hover:bg-[var(--md-sys-color-surface-container-high)] text-left transition-colors"
              >
                <span className="material-symbols-rounded text-[18px] text-[var(--md-sys-color-primary)]">palette</span>
                <span className="text-xs font-semibold text-[var(--md-sys-color-on-surface)] capitalize">
                  Theme: {themePreference} (Tap to switch)
                </span>
              </button>
              <button
                type="button"
                onClick={cycleTvMode}
                className="flex items-center gap-2.5 px-3 py-2 rounded-xl hover:bg-[var(--md-sys-color-surface-container-high)] text-left transition-colors"
              >
                <span className="material-symbols-rounded text-[18px] text-[var(--md-sys-color-secondary)]">tv</span>
                <span className="text-xs font-semibold text-[var(--md-sys-color-on-surface)] capitalize">
                  TV Remote: {tvModePreference} (Tap to switch)
                </span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </AccessibleModal>
  );
}
