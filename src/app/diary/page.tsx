"use client";

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import TopNav from '@/components/TopNav';
import AccountNav from '@/components/AccountNav';
import LogEntrySheet from '@/components/LogEntrySheet';
import { showAppToast } from '@/components/ui/ToastProvider';
import { useStore, findWatchlistItem, type WatchlistShow } from '@/store/useStore';
import { canonicalEpisodeId, computeNextEpisode, dedupeWatchedEpisodes, getImageUrl } from '@/lib/utils';
import { getSeasonDetails } from '@/lib/tmdb-client';

type DiaryFilter = 'all' | 'tv' | 'movie' | 'rewatch' | 'skipped';

interface DiaryItem {
  id: string;
  mediaId: number;
  mediaType: 'tv' | 'movie';
  title: string;
  subtitle: string;
  posterPath: string | null;
  watchedAt: string;
  rating?: number;
  note?: string;
  isRewatch?: boolean;
  isSkipped?: boolean;
}

export default function DiaryPage() {
  const [mounted, setMounted] = useState(false);
  const [filter, setFilter] = useState<DiaryFilter>('all');
  const [pickerOpen, setPickerOpen] = useState(false);
  const [pickerQuery, setPickerQuery] = useState('');
  const [selectedTitle, setSelectedTitle] = useState<WatchlistShow | null>(null);
  const [logSeason, setLogSeason] = useState(1);
  const [logEpisode, setLogEpisode] = useState(1);
  const [episodeChoices, setEpisodeChoices] = useState<Array<{ episode_number: number; name?: string }>>([]);

  const watchlist = useStore((s) => s.watchlist);
  const watchedEpisodes = useStore((s) => s.watchedEpisodes);
  const watchedMovies = useStore((s) => s.watchedMovies);
  const movieReviews = useStore((s) => s.movieReviews);
  const movieWatchLogs = useStore((s) => s.movieWatchLogs);
  const markMovieWatched = useStore((s) => s.markMovieWatched);
  const saveMovieReview = useStore((s) => s.saveMovieReview);
  const toggleEpisodeWatched = useStore((s) => s.toggleEpisodeWatched);
  const rateEpisode = useStore((s) => s.rateEpisode);
  const setEpisodeNote = useStore((s) => s.setEpisodeNote);

  const watchlistItems = useMemo(
    () =>
      Object.values(watchlist || {})
        .filter((item): item is WatchlistShow => Boolean(item && item.id && item.name))
        .toSorted((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0)),
    [watchlist]
  );

  const handleSaveLogEntry = (entry: { rating: number; note: string; isRewatch: boolean; watchedDate: string }) => {
    if (!selectedTitle) return;
    const watchedAtIso = new Date(`${entry.watchedDate}T12:00:00`).toISOString();

    if (selectedTitle.type === 'movie') {
      markMovieWatched(selectedTitle.id, true);
      saveMovieReview(selectedTitle.id, {
        rating: entry.rating,
        review: entry.note || undefined,
        isRewatch: entry.isRewatch,
        watchedDate: watchedAtIso,
      });
      showAppToast(`Logged ${selectedTitle.name}`, 'success');
    } else {
      const showWatched = dedupeWatchedEpisodes(watchedEpisodes[selectedTitle.id]);
      const season = logSeason;
      const episode = logEpisode;
      const epId = canonicalEpisodeId(season, episode);
      const alreadyWatched = showWatched.some((e) => e.season === season && e.episode === episode && !e.skipped);
      if (!alreadyWatched || entry.isRewatch) {
        if (alreadyWatched && entry.isRewatch) {
          rateEpisode(selectedTitle.id, epId, entry.rating, season, episode);
          if (entry.note) setEpisodeNote(selectedTitle.id, epId, entry.note, season, episode);
        } else if (!alreadyWatched) {
          toggleEpisodeWatched(selectedTitle.id, { id: epId, season, episode, watchedAt: watchedAtIso });
        }
      }
      if (entry.rating > 0) {
        rateEpisode(selectedTitle.id, epId, entry.rating, season, episode);
      }
      if (entry.note) {
        setEpisodeNote(selectedTitle.id, epId, entry.note, season, episode);
      }
      showAppToast(
        `Logged ${selectedTitle.name} S${season}E${episode}${entry.isRewatch ? ' (rewatch)' : ''}`,
        'success'
      );
    }
    setSelectedTitle(null);
  };

  useEffect(() => setMounted(true), []);

  useEffect(() => {
    if (!selectedTitle || selectedTitle.type !== 'tv') {
      setEpisodeChoices([]);
      return;
    }
    const watched = dedupeWatchedEpisodes(watchedEpisodes[selectedTitle.id]);
    const next = computeNextEpisode(selectedTitle.seasons, watched);
    setLogSeason(next.season);
    setLogEpisode(next.episode);
  }, [selectedTitle, watchedEpisodes]);

  useEffect(() => {
    if (!selectedTitle || selectedTitle.type !== 'tv') return;
    let active = true;
    getSeasonDetails(selectedTitle.id, logSeason)
      .then((season) => {
        if (!active) return;
        const eps = Array.isArray(season?.episodes) ? season.episodes : [];
        setEpisodeChoices(eps.map((ep: any) => ({ episode_number: ep.episode_number, name: ep.name })));
      })
      .catch(() => {
        const count = selectedTitle.seasons?.find((s) => s.season_number === logSeason)?.episode_count || 1;
        if (active) {
          setEpisodeChoices(Array.from({ length: count }, (_, i) => ({ episode_number: i + 1 })));
        }
      });
    return () => {
      active = false;
    };
  }, [selectedTitle, logSeason]);

  const entries = useMemo(() => {
    if (!mounted) return [];
    const list: DiaryItem[] = [];

    Object.entries(watchedEpisodes || {}).forEach(([showIdStr, eps]) => {
      const showId = Number(showIdStr);
      const show = findWatchlistItem(watchlist, showId, 'tv');
      const title = show?.name || `Show #${showId}`;
      const posterPath = show?.poster_path || null;

      (eps || []).forEach((ep) => {
        if (!ep.watchedAt) return;
        list.push({
          id: `tv_${showId}_S${ep.season}E${ep.episode}`,
          mediaId: showId,
          mediaType: 'tv',
          title,
          subtitle: `S${String(ep.season).padStart(2, '0')}E${String(ep.episode).padStart(2, '0')}`,
          posterPath,
          watchedAt: ep.watchedAt,
          rating: ep.rating,
          note: ep.note,
          isSkipped: ep.skipped,
        });
      });
    });

    const loggedMovieIds = new Set<number>();
    Object.entries(movieWatchLogs || {}).forEach(([movieIdStr, logs]) => {
      const movieId = Number(movieIdStr);
      loggedMovieIds.add(movieId);
      const movie = findWatchlistItem(watchlist, movieId, 'movie');
      const title = movie?.name || `Movie #${movieId}`;
      const posterPath = movie?.poster_path || null;

      (logs || []).forEach((log, idx) => {
        list.push({
          id: `movie_log_${movieId}_${idx}`,
          mediaId: movieId,
          mediaType: 'movie',
          title,
          subtitle: log.isRewatch ? 'Movie Rewatch' : 'Movie',
          posterPath,
          watchedAt: log.watchedDate,
          rating: log.rating,
          note: log.review,
          isRewatch: log.isRewatch,
        });
      });
    });

    Object.entries(watchedMovies || {}).forEach(([movieIdStr, entry]) => {
      const movieId = Number(movieIdStr);
      if (loggedMovieIds.has(movieId)) return;
      const movie = findWatchlistItem(watchlist, movieId, 'movie');
      const rev = movieReviews?.[movieId];
      list.push({
        id: `movie_${movieId}`,
        mediaId: movieId,
        mediaType: 'movie',
        title: movie?.name || `Movie #${movieId}`,
        subtitle: entry.rewatchCount && entry.rewatchCount > 0 ? `Movie (Rewatch #${entry.rewatchCount + 1})` : 'Movie',
        posterPath: movie?.poster_path || null,
        watchedAt: rev?.watchedDate || entry.watchedAt,
        rating: rev?.rating,
        note: rev?.review,
        isRewatch: Boolean(rev?.isRewatch || (entry.rewatchCount && entry.rewatchCount > 0)),
      });
    });

    return list.toSorted((a, b) => Date.parse(b.watchedAt) - Date.parse(a.watchedAt));
  }, [mounted, watchlist, watchedEpisodes, watchedMovies, movieReviews, movieWatchLogs]);

  const filteredEntries = useMemo(() => {
    return entries.filter((entry) => {
      if (filter === 'tv') return entry.mediaType === 'tv';
      if (filter === 'movie') return entry.mediaType === 'movie';
      if (filter === 'rewatch') return Boolean(entry.isRewatch);
      if (filter === 'skipped') return Boolean(entry.isSkipped);
      return true;
    });
  }, [entries, filter]);

  const tvCount = entries.filter((e) => e.mediaType === 'tv').length;
  const movieCount = entries.filter((e) => e.mediaType === 'movie').length;
  const tvPct = entries.length > 0 ? Math.round((tvCount / entries.length) * 100) : 50;

  return (
    <div className="min-h-screen pb-nav">
      <TopNav title="Watch Diary" badge={mounted ? `${entries.length} Logs` : undefined} />

      <div className="max-w-7xl mx-auto px-4 md:px-8 pt-6 flex flex-col gap-7">
        <AccountNav />
        {/* Page Header Row */}
        <section className="flex flex-wrap items-center justify-between gap-4">
          <div className="hidden md:flex items-center gap-4">
            <h1 className="text-[32px] font-bold tracking-tight text-[var(--md-sys-color-on-surface)]">
              Watch Diary
            </h1>
            {mounted && (
              <span className="px-3.5 py-1.5 rounded-full glass-tier-1 text-[12px] font-semibold text-[var(--md-sys-color-on-surface-variant)] tabular-nums">
                {entries.length} Logs
              </span>
            )}
          </div>
          {mounted && watchlistItems.length > 0 && (
            <button
              type="button"
              onClick={() => setPickerOpen((v) => !v)}
              className="px-4 py-2 rounded-full bg-[var(--md-sys-color-primary-container)] text-[var(--bp-on-amber)] text-[13px] font-bold flex items-center gap-1.5 hover:brightness-110 liquid-spring shadow-[inset_0_1px_0_rgba(255,255,255,0.35)]"
            >
              <span className="material-symbols-rounded text-[18px]">add</span>
              <span>Log Entry</span>
            </button>
          )}
        </section>

        {mounted && pickerOpen && (
          <section className="glass-tier-2 rounded-[1.5rem] p-4 border border-[var(--bp-divider)] flex flex-col gap-3">
            <div className="flex items-center justify-between">
              <span className="text-[12px] font-bold uppercase tracking-wider text-[var(--md-sys-color-on-surface-variant)]">
                Choose a title to log
              </span>
              <button
                type="button"
                onClick={() => setPickerOpen(false)}
                className="text-[12px] font-semibold text-[var(--md-sys-color-on-surface-variant)] hover:text-[var(--md-sys-color-on-surface)]"
              >
                Cancel
              </button>
            </div>
            <input
              type="search"
              value={pickerQuery}
              onChange={(e) => setPickerQuery(e.target.value)}
              placeholder="Search your library"
              aria-label="Search your library"
              className="w-full min-h-11 rounded-full bg-[var(--bp-input-bg)] border border-[var(--bp-divider)] px-4 text-[14px] text-[var(--md-sys-color-on-surface)]"
            />
            <div className="flex overflow-x-auto gap-2.5 pb-1 no-scrollbar">
              {watchlistItems
                .filter((item) => item.name.toLowerCase().includes(pickerQuery.trim().toLowerCase()))
                .map((item) => (
                <button
                  key={`${item.type}_${item.id}`}
                  type="button"
                  onClick={() => {
                    setSelectedTitle(item);
                    setPickerOpen(false);
                  }}
                  className="shrink-0 flex items-center gap-2.5 px-3 py-2 rounded-full glass-tier-1 hover:bg-[var(--bp-surface-hover)] text-[13px] font-semibold text-[var(--md-sys-color-on-surface)] liquid-spring"
                >
                  <span className="material-symbols-rounded text-[16px] text-[var(--md-sys-color-primary)]">
                    {item.type === 'movie' ? 'movie' : 'tv'}
                  </span>
                  <span className="max-w-[160px] truncate">{item.name}</span>
                </button>
                ))}
            </div>
          </section>
        )}

        {/* 3-Column Stats Glass Cards */}
        {mounted && entries.length > 0 && (
          <section className="grid grid-cols-1 md:grid-cols-3 gap-5">
            <div className="glass-tier-1 rounded-[2rem] p-6 flex flex-col justify-between gap-3">
              <div className="flex items-center justify-between">
                <span className="text-[13px] font-semibold text-[var(--md-sys-color-on-surface-variant)]">Total Logs</span>
                <span className="px-2.5 py-1 rounded-full bg-[var(--md-sys-color-primary-container)]/15 text-[var(--md-sys-color-primary)] text-[11px] font-semibold flex items-center gap-1.5">
                  <span className="w-1.5 h-1.5 rounded-full bg-[var(--md-sys-color-primary-container)] animate-pulse" />
                  Synced
                </span>
              </div>
              <span className="text-3xl font-bold text-[var(--md-sys-color-on-surface)] tabular-nums">
                {entries.length} Entries
              </span>
              <p className="text-[12px] text-[var(--md-sys-color-on-surface-variant)]">
                Chronological history of your watches
              </p>
            </div>

            <div className="glass-tier-1 rounded-[2rem] p-6 flex flex-col justify-between gap-3">
              <div className="flex items-center justify-between">
                <span className="text-[13px] font-semibold text-[var(--md-sys-color-on-surface-variant)]">Format Split</span>
                <span className="material-symbols-rounded text-[var(--md-sys-color-on-surface-variant)] text-[20px]">pie_chart</span>
              </div>
              <span className="text-2xl font-bold text-[var(--md-sys-color-on-surface)] tabular-nums">
                {tvCount} TV · {movieCount} Films
              </span>
              <div className="w-full h-2 rounded-full bg-[var(--bp-divider)] overflow-hidden flex">
                <div className="h-full bg-[var(--md-sys-color-primary-container)]" style={{ width: `${tvPct}%` }} />
              </div>
            </div>

            <div className="glass-tier-1 rounded-[2rem] p-6 flex flex-col justify-between gap-3">
              <div className="flex items-center justify-between">
                <span className="text-[13px] font-semibold text-[var(--md-sys-color-on-surface-variant)]">Rated Entries</span>
                <span className="material-symbols-rounded text-[var(--md-sys-color-primary)] text-[20px]" style={{ fontVariationSettings: "'FILL' 1" }}>star</span>
              </div>
              <span className="text-3xl font-bold text-[var(--md-sys-color-on-surface)] tabular-nums">
                {entries.filter((e) => typeof e.rating === 'number' && e.rating > 0).length}
              </span>
              <p className="text-[12px] text-[var(--md-sys-color-on-surface-variant)]">
                With personal star scores
              </p>
            </div>
          </section>
        )}

        {/* Filter Pills */}
        <div className="flex items-center gap-2 overflow-x-auto no-scrollbar py-1">
          {(
            [
              { id: 'all', label: 'All' },
              { id: 'tv', label: 'TV Episodes' },
              { id: 'movie', label: 'Movies' },
              { id: 'rewatch', label: 'Rewatches' },
              { id: 'skipped', label: 'Skipped' },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              aria-pressed={filter === tab.id}
              onClick={() => setFilter(tab.id)}
              className={`px-4 py-2 rounded-full text-[13px] font-semibold whitespace-nowrap liquid-spring ${
                filter === tab.id
                  ? 'bg-[var(--md-sys-color-primary-container)] text-[var(--md-sys-color-on-primary-fixed)] shadow-[inset_0_1px_0_rgba(255,255,255,0.35)]'
                  : 'glass-tier-1 text-[var(--md-sys-color-on-surface-variant)] hover:text-[var(--md-sys-color-on-surface)]'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {!mounted ? (
          <div className="space-y-3">
            {[1, 2, 3].map((i) => (
              <div key={i} className="h-24 rounded-[1.5rem] bg-[var(--bp-surface-subtle)] animate-pulse" />
            ))}
          </div>
        ) : filteredEntries.length === 0 ? (
          <div className="glass-tier-1 rounded-[2rem] p-10 text-center flex flex-col items-center gap-3">
            <span className="material-symbols-rounded text-[36px] text-[var(--md-sys-color-primary)]">history_edu</span>
            <h2 className="text-[20px] font-bold text-[var(--md-sys-color-on-surface)]">
              No Diary Entries Yet
            </h2>
            <p className="text-[14px] text-[var(--md-sys-color-on-surface-variant)] max-w-sm">
              Episodes and movies you mark watched, rate, or review will appear here in chronological order.
            </p>
            <div className="flex flex-wrap justify-center gap-2 mt-1">
              <Link href="/" className="min-h-11 px-5 py-2.5 rounded-full bg-[var(--md-sys-color-primary-container)] text-[var(--md-sys-color-on-primary-fixed)] text-[13px] font-bold">
                Go to Shows
              </Link>
              <Link href="/discover" className="min-h-11 px-5 py-2.5 rounded-full glass-tier-1 text-[13px] font-semibold text-[var(--md-sys-color-on-surface)]">
                Discover
              </Link>
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {filteredEntries.map((entry) => (
              <Link
                key={entry.id}
                href={entry.mediaType === 'movie' ? `/movie/${entry.mediaId}` : `/show/${entry.mediaId}`}
                className="glass-tier-1 rounded-[1.5rem] p-4 flex gap-4 hover:bg-[var(--bp-surface-hover)] liquid-spring"
              >
                <div className="w-20 h-28 relative rounded-[0.875rem] overflow-hidden bg-[var(--md-sys-color-surface-container-highest)] shrink-0 border border-[var(--bp-divider)]">
                  <Image
                    src={getImageUrl(entry.posterPath, 'w185')}
                    alt={entry.title}
                    fill
                    sizes="80px"
                    className="object-cover"
                  />
                </div>

                <div className="flex-1 min-w-0 flex flex-col justify-between gap-2">
                  <div>
                    <div className="flex items-center justify-between gap-2 mb-1">
                      <span className="text-[12px] font-semibold text-[var(--md-sys-color-primary)] tabular-nums">
                        {new Date(entry.watchedAt).toLocaleDateString(undefined, {
                          month: 'short',
                          day: 'numeric',
                          year: 'numeric',
                        })}
                      </span>
                      {typeof entry.rating === 'number' && entry.rating > 0 && (
                        <span className="flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[var(--md-sys-color-primary-container)]/15 text-[var(--md-sys-color-primary)] text-[12px] font-semibold tabular-nums">
                          <span className="material-symbols-rounded text-[14px]" style={{ fontVariationSettings: "'FILL' 1" }}>star</span>
                          {entry.rating}
                        </span>
                      )}
                    </div>

                    <div className="flex flex-wrap items-baseline gap-2">
                      <h3 className="font-semibold text-[16px] text-[var(--md-sys-color-on-surface)] truncate">
                        {entry.title}
                      </h3>
                      <span className="px-2.5 py-0.5 rounded-full bg-[var(--bp-surface-subtle)] text-[var(--md-sys-color-on-surface-variant)] text-[11px] font-semibold tabular-nums">
                        {entry.subtitle}
                      </span>
                    </div>

                    {entry.note && (
                      <p className="text-[13px] text-[var(--md-sys-color-on-surface-variant)] line-clamp-2 mt-1.5 leading-relaxed">
                        &ldquo;{entry.note}&rdquo;
                      </p>
                    )}
                  </div>

                  <div className="flex items-center gap-2">
                    {entry.isSkipped && (
                      <span className="px-2.5 py-0.5 rounded-full glass-tier-1 text-[11px] font-medium text-[var(--md-sys-color-on-surface-variant)]">
                        Skipped
                      </span>
                    )}
                    {entry.isRewatch && (
                      <span className="px-2.5 py-0.5 rounded-full bg-[var(--md-sys-color-primary-container)]/15 text-[var(--md-sys-color-primary)] text-[11px] font-semibold">
                        Rewatch
                      </span>
                    )}
                  </div>
                </div>
              </Link>
            ))}
          </div>
        )}
      </div>

      <LogEntrySheet
        open={Boolean(selectedTitle)}
        onClose={() => setSelectedTitle(null)}
        title={selectedTitle?.name || ''}
        subtitle={
          selectedTitle
            ? selectedTitle.type === 'movie'
              ? 'Movie Log'
              : `S${logSeason}E${logEpisode}`
            : undefined
        }
        headerExtra={
          selectedTitle?.type === 'tv' ? (
            <div className="grid grid-cols-2 gap-3">
              <label className="flex flex-col gap-1 text-[12px] font-semibold text-[var(--md-sys-color-on-surface-variant)]">
                Season
                <select
                  value={logSeason}
                  onChange={(e) => {
                    setLogSeason(Number(e.target.value));
                    setLogEpisode(1);
                  }}
                  className="min-h-11 rounded-full px-3 bg-[var(--bp-input-bg)] border border-[var(--bp-glass-border)] text-[16px] text-[var(--md-sys-color-on-surface)]"
                >
                  {(selectedTitle.seasons || [{ season_number: 1, episode_count: 1 }])
                    .filter((s) => s.season_number > 0)
                    .map((s) => (
                      <option key={s.season_number} value={s.season_number}>
                        Season {s.season_number}
                      </option>
                    ))}
                </select>
              </label>
              <label className="flex flex-col gap-1 text-[12px] font-semibold text-[var(--md-sys-color-on-surface-variant)]">
                Episode
                <select
                  value={logEpisode}
                  onChange={(e) => setLogEpisode(Number(e.target.value))}
                  className="min-h-11 rounded-full px-3 bg-[var(--bp-input-bg)] border border-[var(--bp-glass-border)] text-[16px] text-[var(--md-sys-color-on-surface)]"
                >
                  {(episodeChoices.length > 0 ? episodeChoices : [{ episode_number: logEpisode }]).map((ep) => (
                    <option key={ep.episode_number} value={ep.episode_number}>
                      E{ep.episode_number}{ep.name ? ` · ${ep.name}` : ''}
                    </option>
                  ))}
                </select>
              </label>
            </div>
          ) : null
        }
        onSave={handleSaveLogEntry}
      />
    </div>
  );
}
