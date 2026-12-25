import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import {
  dedupeWatchedEpisodes,
  EpisodeLike,
  getMediaKey,
  isSameEpisode,
} from '@/lib/utils';
import { episodeTombstoneKey } from '@/lib/libraryMerge';

function syncEpisodeTombstones(
  removed: Record<string, number>,
  showId: number,
  before: WatchedEpisode[],
  after: WatchedEpisode[]
) {
  const next = { ...removed };
  const now = Date.now();
  const afterKeys = new Set(after.map((episode) => episodeTombstoneKey(showId, episode.season, episode.episode)));
  for (const episode of before) {
    const key = episodeTombstoneKey(showId, episode.season, episode.episode);
    if (!afterKeys.has(key)) next[key] = now;
  }
  for (const key of afterKeys) delete next[key];
  return next;
}

export type MediaType = 'tv' | 'movie';
export type LibraryStatus = 'watching' | 'caught_up' | 'plan_to_watch' | 'on_hold' | 'dropped' | 'completed';
export type ThemePreference = 'dark' | 'light' | 'system';
export type TVModePreference = 'auto' | 'tv' | 'standard';

export interface WatchRun {
  id: string;
  startedAt: string;
  completedAt: string;
  episodesCount: number;
}

export interface ShowRatingEntry {
  rating: number;
  review?: string;
  updatedAt: string;
}

export interface WatchlistShow {
  id: number;
  name: string;
  poster_path: string | null;
  backdrop_path: string | null;
  number_of_seasons: number;
  number_of_episodes?: number;
  type: MediaType;
  runtime?: number;
  original_language?: string;
  genres?: { id: number; name: string }[];
  seasons?: { season_number: number; episode_count: number }[];
  vote_average?: number;
  updatedAt?: number;
}

export interface WatchedEpisode extends EpisodeLike {
  id: number;
  season: number;
  episode: number;
  rating?: number;
  note?: string;
  watchedAt?: string;
  skipped?: boolean;
}

export interface WatchedMovieEntry {
  watchedAt: string;
  rewatchCount?: number;
}

export interface MovieReview {
  rating: number;
  review?: string;
  watchedDate: string;
  isRewatch?: boolean;
}

export interface CustomListItem {
  id: number;
  mediaType: MediaType;
}

export interface CustomList {
  id: string;
  name: string;
  description: string;
  shows: number[]; // Maintained for legacy readers/backups
  items?: CustomListItem[];
  isRanked?: boolean;
  isPublic?: boolean;
}

export interface AppNotification {
  id: string;
  type: 'upcoming' | 'system' | 'social';
  title: string;
  message: string;
  timestamp: string;
  read: boolean;
  targetUrl?: string;
  iconBg?: string;
  iconColor?: string;
}

export interface ShowPlaylist {
  id: string;
  name: string;
  playlistId: string;
  lastWatchedIndex: number;
  lastWatchedSeconds?: number;
  episodesPerVideo?: number;
}

export function findWatchlistItem(
  watchlist: Record<string, WatchlistShow> | undefined,
  id: number,
  preferredType?: MediaType
): WatchlistShow | undefined {
  if (!watchlist) return undefined;
  if (preferredType) {
    const typed = watchlist[getMediaKey(id, preferredType)];
    if (typed) return typed;
    const legacy = watchlist[String(id)];
    if (legacy && legacy.type === preferredType) return legacy;
    return undefined;
  }
  return (
    watchlist[getMediaKey(id, 'tv')] ||
    watchlist[getMediaKey(id, 'movie')] ||
    watchlist[String(id)]
  );
}

export function normalizeCustomListItems(
  list: Pick<CustomList, 'shows' | 'items'>,
  watchlist?: Record<string, WatchlistShow>
): CustomListItem[] {
  if (Array.isArray(list.items) && list.items.length > 0) {
    const seen = new Set<string>();
    return list.items.filter((item) => {
      if (!item || typeof item.id !== 'number') return false;
      const type: MediaType = item.mediaType === 'movie' ? 'movie' : 'tv';
      const k = getMediaKey(item.id, type);
      if (seen.has(k)) return false;
      seen.add(k);
      return true;
    });
  }
  const seen = new Set<number>();
  return (list.shows || [])
    .filter((id): id is number => typeof id === 'number' && !seen.has(id) && (seen.add(id), true))
    .map((id) => {
      const entry = findWatchlistItem(watchlist, id);
      return { id, mediaType: entry?.type === 'movie' ? 'movie' : 'tv' };
    });
}

export interface StoreSnapshotInput {
  watchlist?: Record<string, WatchlistShow>;
  watchedEpisodes?: Record<number | string, WatchedEpisode[]>;
  watchedMovies?: Record<number | string, WatchedMovieEntry>;
  customLists?: CustomList[];
  movieReviews?: Record<number | string, MovieReview>;
  showPlaylists?: Record<number | string, ShowPlaylist[]>;
  libraryStatuses?: Record<string, LibraryStatus>;
  rewatchCounts?: Record<number | string, number>;
  watchHistory?: Record<number | string, WatchRun[]>;
  movieWatchLogs?: Record<number | string, MovieReview[]>;
  showRatings?: Record<string, ShowRatingEntry>;
}

export function migrateStoreSnapshot(input: StoreSnapshotInput) {
  const nextWatchlist: Record<string, WatchlistShow> = {};
  const nextWatchedMovies: Record<number, WatchedMovieEntry> = {};
  const nextWatchedEpisodes: Record<number, WatchedEpisode[]> = {};

  // Normalize watchlist entries into typed keys (tv:${id} / movie:${id})
  Object.values(input.watchlist || {}).forEach((item) => {
    if (!item || typeof item.id !== 'number') return;
    const type: MediaType = item.type === 'movie' ? 'movie' : 'tv';
    nextWatchlist[getMediaKey(item.id, type)] = {
      ...item,
      type,
    };
  });

  // Preserve explicitly separated watchedMovies
  Object.entries(input.watchedMovies || {}).forEach(([idStr, entry]) => {
    const id = Number(idStr);
    if (!Number.isInteger(id) || id <= 0 || !entry) return;
    nextWatchedMovies[id] = {
      watchedAt: entry.watchedAt || new Date().toISOString(),
      ...(entry.rewatchCount ? { rewatchCount: entry.rewatchCount } : {}),
    };
  });

  // Normalize watchedEpisodes & migrate any legacy movie entries out of watchedEpisodes
  Object.entries(input.watchedEpisodes || {}).forEach(([idStr, rawList]) => {
    const id = Number(idStr);
    if (!Number.isInteger(id) || id <= 0) return;

    const tvMatch = nextWatchlist[getMediaKey(id, 'tv')];
    const movieMatch = nextWatchlist[getMediaKey(id, 'movie')];
    const validList = Array.isArray(rawList)
      ? rawList.filter((e): e is WatchedEpisode => typeof e === 'object' && e !== null)
      : [];

    if (movieMatch && !tvMatch) {
      if (validList.length > 0 && !nextWatchedMovies[id]) {
        nextWatchedMovies[id] = {
          watchedAt: validList[0]?.watchedAt || new Date().toISOString(),
        };
      }
      return;
    }

    // Also strip movie marker episode objects ({ id: movieId, season: 0, episode: 1 })
    const tvOnly = validList.filter((e) => !(e.season === 0 && e.id === id && e.episode === 1 && movieMatch));
    if (tvOnly.length > 0 || tvMatch) {
      const deduped = dedupeWatchedEpisodes(tvOnly) as WatchedEpisode[];
      if (deduped.length > 0) {
        nextWatchedEpisodes[id] = deduped;
      }
    }
  });

  // Ensure every reviewed movie is counted as watched unless intentionally unmarked
  Object.entries(input.movieReviews || {}).forEach(([idStr, review]) => {
    const id = Number(idStr);
    if (Number.isInteger(id) && id > 0 && review && !nextWatchedMovies[id]) {
      nextWatchedMovies[id] = { watchedAt: review.watchedDate || new Date().toISOString() };
    }
  });

  const nextCustomLists: CustomList[] = (input.customLists || []).map((list) => {
    const items = normalizeCustomListItems(list, nextWatchlist);
    return {
      ...list,
      items,
      shows: items.map((i) => i.id),
    };
  });

  const nextPlaylists: Record<number, ShowPlaylist[]> = {};
  Object.entries(input.showPlaylists || {}).forEach(([idStr, list]) => {
    const id = Number(idStr);
    if (Number.isInteger(id) && id > 0 && Array.isArray(list) && list.length > 0) {
      nextPlaylists[id] = list;
    }
  });

  const nextStatuses: Record<string, LibraryStatus> = {};
  Object.entries(input.libraryStatuses || {}).forEach(([k, status]) => {
    if (status) nextStatuses[k] = status;
  });

  const nextRewatches: Record<number, number> = {};
  Object.entries(input.rewatchCounts || {}).forEach(([idStr, count]) => {
    const id = Number(idStr);
    if (Number.isInteger(id) && typeof count === 'number' && count > 0) {
      nextRewatches[id] = count;
    }
  });

  const nextWatchHistory: Record<number, WatchRun[]> = {};
  Object.entries(input.watchHistory || {}).forEach(([idStr, runs]) => {
    const id = Number(idStr);
    if (Number.isInteger(id) && Array.isArray(runs)) {
      nextWatchHistory[id] = runs;
    }
  });

  const nextMovieWatchLogs: Record<number, MovieReview[]> = {};
  Object.entries(input.movieWatchLogs || {}).forEach(([idStr, logs]) => {
    const id = Number(idStr);
    if (Number.isInteger(id) && Array.isArray(logs)) {
      nextMovieWatchLogs[id] = logs;
    }
  });

  const nextShowRatings: Record<string, ShowRatingEntry> = {};
  Object.entries(input.showRatings || {}).forEach(([k, entry]) => {
    if (entry && typeof entry.rating === 'number') {
      nextShowRatings[k] = entry;
    }
  });

  return {
    watchlist: nextWatchlist,
    watchedEpisodes: nextWatchedEpisodes,
    watchedMovies: nextWatchedMovies,
    customLists: nextCustomLists,
    movieReviews: (input.movieReviews || {}) as Record<number, MovieReview>,
    showPlaylists: nextPlaylists,
    libraryStatuses: nextStatuses,
    rewatchCounts: nextRewatches,
    watchHistory: nextWatchHistory,
    movieWatchLogs: nextMovieWatchLogs,
    showRatings: nextShowRatings,
  };
}

interface AppState {
  watchlist: Record<string, WatchlistShow>;
  watchedEpisodes: Record<number, WatchedEpisode[]>;
  watchlistRemoved: Record<string, number>;
  episodeRemoved: Record<string, number>;
  watchedMovies: Record<number, WatchedMovieEntry>;
  customLists: CustomList[];
  movieReviews: Record<number, MovieReview>;
  showPlaylists: Record<number, ShowPlaylist[]>;
  libraryStatuses: Record<string, LibraryStatus>;
  rewatchCounts: Record<number, number>;
  watchHistory: Record<number, WatchRun[]>;
  movieWatchLogs: Record<number, MovieReview[]>;
  showRatings: Record<string, ShowRatingEntry>;

  viewMode: 'card' | 'grid';
  setViewMode: (mode: 'card' | 'grid') => void;
  showsSortMode: 'default' | 'alpha' | 'progress';
  setShowsSortMode: (mode: 'default' | 'alpha' | 'progress') => void;
  showsActiveTab: 'watchlist' | 'upcoming';
  setShowsActiveTab: (tab: 'watchlist' | 'upcoming') => void;
  moviesSortMode: 'default' | 'alpha' | 'unwatched_first';
  setMoviesSortMode: (mode: 'default' | 'alpha' | 'unwatched_first') => void;
  moviesActiveTab: 'watchlist' | 'watched';
  setMoviesActiveTab: (tab: 'watchlist' | 'watched') => void;

  themePreference: ThemePreference;
  setThemePreference: (pref: ThemePreference) => void;
  tvModePreference: TVModePreference;
  setTvModePreference: (pref: TVModePreference) => void;
  hideSpoilers: boolean;
  setHideSpoilers: (hide: boolean) => void;
  myProviders: number[];
  setMyProviders: (providerIds: number[]) => void;
  watchlistPublic: boolean;
  setWatchlistPublic: (isPublic: boolean) => void;

  addToWatchlist: (show: WatchlistShow) => void;
  removeFromWatchlist: (showId: number, type?: MediaType) => void;
  setLibraryStatus: (id: number, type: MediaType, status: LibraryStatus) => void;

  toggleEpisodeWatched: (showId: number, episode: WatchedEpisode) => void;
  toggleEpisodeSkipped: (showId: number, episode: WatchedEpisode) => void;
  rateEpisode: (showId: number, episodeId: number, rating: number, season?: number, episode?: number) => void;
  setEpisodeNote: (showId: number, episodeId: number, note: string, season?: number, episode?: number) => void;
  markMovieWatched: (movieId: number, forceState?: boolean) => void;
  markPreviousAsWatched: (
    showId: number,
    currentSeason: number,
    currentEpisode: number,
    allEpisodes: WatchedEpisode[]
  ) => void;
  markSeasonAsWatched: (showId: number, seasonEpisodes: WatchedEpisode[]) => void;
  markShowAsFinished: (showId: number, allEpisodes: WatchedEpisode[]) => void;
  startShowRewatch: (showId: number) => void;

  saveMovieReview: (movieId: number, reviewData: MovieReview) => void;
  deleteMovieReview: (movieId: number) => void;
  rateShowOrSeason: (key: string, rating: number, review?: string) => void;

  createList: (
    name: string,
    description: string,
    shows?: Array<number | CustomListItem>,
    isRanked?: boolean,
    isPublic?: boolean
  ) => string;
  updateList: (
    listId: string,
    name: string,
    description: string,
    shows?: Array<number | CustomListItem>,
    isRanked?: boolean,
    isPublic?: boolean
  ) => void;
  deleteList: (listId: string) => void;
  addToList: (listId: string, showId: number, mediaType?: MediaType) => void;
  removeFromList: (listId: string, showId: number, mediaType?: MediaType) => void;
  toggleListRanked: (listId: string) => void;

  addShowPlaylist: (showId: number, playlist: ShowPlaylist) => void;
  removeShowPlaylist: (showId: number, playlistId: string) => void;
  updatePlaylistProgress: (
    showId: number,
    playlistId: string,
    index: number,
    seconds?: number
  ) => void;

  setStoreData: (
    watchlist: Record<string, WatchlistShow>,
    watchedEpisodes: Record<number | string, WatchedEpisode[]>,
    customLists?: CustomList[],
    movieReviews?: Record<number | string, MovieReview>,
    extra?: {
      showPlaylists?: Record<number | string, ShowPlaylist[]>;
      watchedMovies?: Record<number | string, WatchedMovieEntry>;
      libraryStatuses?: Record<string, LibraryStatus>;
      rewatchCounts?: Record<number | string, number>;
      watchHistory?: Record<number | string, WatchRun[]>;
      movieWatchLogs?: Record<number | string, MovieReview[]>;
      showRatings?: Record<string, ShowRatingEntry>;
      themePreference?: ThemePreference;
      hideSpoilers?: boolean;
      myProviders?: number[];
      watchlistPublic?: boolean;
      watchlistRemoved?: Record<string, number>;
      episodeRemoved?: Record<string, number>;
    }
  ) => void;
  resetStore: () => void;

  countryCode: string;
  language: string;
  timezone: string;
  isRegionOverridden: boolean;
  geoLastSyncedAt: number;
  setRegionPreferences: (
    countryCode: string,
    language: string,
    timezone: string,
    isOverridden?: boolean
  ) => void;

  notifications: AppNotification[];
  addNotification: (notif: AppNotification) => void;
  markNotificationRead: (id: string) => void;
  markAllNotificationsRead: () => void;
  clearNotifications: () => void;
}

const toListItems = (
  entries: Array<number | CustomListItem>,
  watchlist: Record<string, WatchlistShow>
): CustomListItem[] => {
  const seen = new Set<string>();
  const out: CustomListItem[] = [];
  for (const entry of entries) {
    if (typeof entry === 'number') {
      const found = findWatchlistItem(watchlist, entry);
      const mediaType: MediaType = found?.type === 'movie' ? 'movie' : 'tv';
      const key = getMediaKey(entry, mediaType);
      if (!seen.has(key)) {
        seen.add(key);
        out.push({ id: entry, mediaType });
      }
    } else if (entry && typeof entry.id === 'number') {
      const mediaType: MediaType = entry.mediaType === 'movie' ? 'movie' : 'tv';
      const key = getMediaKey(entry.id, mediaType);
      if (!seen.has(key)) {
        seen.add(key);
        out.push({ id: entry.id, mediaType });
      }
    }
  }
  return out;
};

export const useStore = create<AppState>()(
  persist(
    (set) => ({
      watchlist: {},
      watchedEpisodes: {},
      watchlistRemoved: {},
      episodeRemoved: {},
      watchedMovies: {},
      showPlaylists: {},
      libraryStatuses: {},
      rewatchCounts: {},
      watchHistory: {},
      movieWatchLogs: {},
      showRatings: {},
      customLists: [],
      movieReviews: {},
      viewMode: 'card',
      showsSortMode: 'default',
      showsActiveTab: 'watchlist',
      moviesSortMode: 'default',
      moviesActiveTab: 'watchlist',
      themePreference: 'dark',
      tvModePreference: 'auto',
      hideSpoilers: false,
      myProviders: [],
      watchlistPublic: false,
      countryCode: 'US',
      language: 'en-US',
      timezone: 'America/New_York',
      isRegionOverridden: false,
      geoLastSyncedAt: 0,
      notifications: [],

      setRegionPreferences: (countryCode, language, timezone, isOverridden = true) =>
        set({
          countryCode,
          language,
          timezone,
          isRegionOverridden: isOverridden,
          geoLastSyncedAt: Date.now(),
        }),
      setViewMode: (mode) => set({ viewMode: mode }),
      setShowsSortMode: (mode) => set({ showsSortMode: mode }),
      setShowsActiveTab: (tab) => set({ showsActiveTab: tab }),
      setMoviesSortMode: (mode) => set({ moviesSortMode: mode }),
      setMoviesActiveTab: (tab) => set({ moviesActiveTab: tab }),
      setThemePreference: (themePreference) => set({ themePreference }),
      setTvModePreference: (tvModePreference) => set({ tvModePreference }),
      setHideSpoilers: (hideSpoilers) => set({ hideSpoilers }),
      setMyProviders: (myProviders) => set({ myProviders }),
      setWatchlistPublic: (watchlistPublic) => set({ watchlistPublic }),

      addNotification: (notif) =>
        set((state) => {
          if (state.notifications.some((n) => n.id === notif.id)) return state;
          return { notifications: [notif, ...state.notifications].slice(0, 100) };
        }),
      markNotificationRead: (id) =>
        set((state) => ({
          notifications: state.notifications.map((n) => (n.id === id ? { ...n, read: true } : n)),
        })),
      markAllNotificationsRead: () =>
        set((state) => ({
          notifications: state.notifications.map((n) => ({ ...n, read: true })),
        })),
      clearNotifications: () => set({ notifications: [] }),

      addToWatchlist: (show) =>
        set((state) => {
          const type: MediaType = show.type === 'movie' ? 'movie' : 'tv';
          const key = getMediaKey(show.id, type);
          const nextRemoved = { ...state.watchlistRemoved };
          delete nextRemoved[key];
          return {
            watchlist: {
              ...state.watchlist,
              [key]: { ...show, type, updatedAt: Date.now() },
            },
            watchlistRemoved: nextRemoved,
            libraryStatuses: {
              ...state.libraryStatuses,
              [key]: state.libraryStatuses[key] || (type === 'movie' ? 'plan_to_watch' : 'watching'),
            },
          };
        }),

      removeFromWatchlist: (showId, type) =>
        set((state) => {
          const newWatchlist = { ...state.watchlist };
          const newStatuses = { ...state.libraryStatuses };
          const nextRemoved = { ...state.watchlistRemoved };
          const now = Date.now();
          const drop = (key: string) => {
            if (newWatchlist[key]) nextRemoved[key] = now;
            delete newWatchlist[key];
            delete newStatuses[key];
          };
          if (type) {
            drop(getMediaKey(showId, type));
          } else {
            drop(getMediaKey(showId, 'tv'));
            drop(getMediaKey(showId, 'movie'));
            drop(String(showId));
          }
          return { watchlist: newWatchlist, watchlistRemoved: nextRemoved, libraryStatuses: newStatuses };
        }),

      setLibraryStatus: (id, type, status) =>
        set((state) => ({
          libraryStatuses: {
            ...state.libraryStatuses,
            [getMediaKey(id, type)]: status,
          },
        })),

      toggleEpisodeWatched: (showId, episode) =>
        set((state) => {
          const showEpisodes = dedupeWatchedEpisodes(state.watchedEpisodes[showId]) as WatchedEpisode[];
          const existing = showEpisodes.find((e) =>
            isSameEpisode(e, episode.season, episode.episode, episode.id)
          );

          const updated = existing && !existing.skipped
            ? showEpisodes.filter((e) => !isSameEpisode(e, episode.season, episode.episode, episode.id))
            : existing?.skipped
              ? showEpisodes.map((e) =>
                  isSameEpisode(e, episode.season, episode.episode, episode.id)
                    ? { ...e, skipped: false, watchedAt: episode.watchedAt || new Date().toISOString() }
                    : e
                )
              : dedupeWatchedEpisodes([
                  ...showEpisodes,
                  {
                    ...episode,
                    skipped: false,
                    watchedAt: episode.watchedAt || new Date().toISOString(),
                  },
                ]) as WatchedEpisode[];

          const tvKey = getMediaKey(showId, 'tv');
          const nextWatchlist = state.watchlist[tvKey]
            ? {
                ...state.watchlist,
                [tvKey]: { ...state.watchlist[tvKey], updatedAt: Date.now() },
              }
            : state.watchlist;

          return {
            watchedEpisodes: {
              ...state.watchedEpisodes,
              [showId]: updated,
            },
            episodeRemoved: syncEpisodeTombstones(state.episodeRemoved, showId, showEpisodes, updated),
            watchlist: nextWatchlist,
          };
        }),

      toggleEpisodeSkipped: (showId, episode) =>
        set((state) => {
          const showEpisodes = dedupeWatchedEpisodes(state.watchedEpisodes[showId]) as WatchedEpisode[];
          const existing = showEpisodes.find((e) =>
            isSameEpisode(e, episode.season, episode.episode, episode.id)
          );

          const updated = existing?.skipped
            ? showEpisodes.filter((e) => !isSameEpisode(e, episode.season, episode.episode, episode.id))
            : existing
              ? showEpisodes.map((e) =>
                  isSameEpisode(e, episode.season, episode.episode, episode.id)
                    ? { ...e, skipped: true }
                    : e
                )
              : (dedupeWatchedEpisodes([
                  ...showEpisodes,
                  {
                    ...episode,
                    skipped: true,
                    watchedAt: episode.watchedAt || new Date().toISOString(),
                  },
                ]) as WatchedEpisode[]);

          return {
            watchedEpisodes: {
              ...state.watchedEpisodes,
              [showId]: updated,
            },
            episodeRemoved: syncEpisodeTombstones(state.episodeRemoved, showId, showEpisodes, updated),
          };
        }),

      rateEpisode: (showId, episodeId, rating, season, episode) =>
        set((state) => {
          const showEpisodes = dedupeWatchedEpisodes(state.watchedEpisodes[showId]) as WatchedEpisode[];
          return {
            watchedEpisodes: {
              ...state.watchedEpisodes,
              [showId]: showEpisodes.map((e) => {
                const match =
                  season !== undefined && episode !== undefined
                    ? isSameEpisode(e, season, episode, episodeId)
                    : e.id === episodeId;
                return match ? { ...e, rating: rating > 0 ? rating : undefined } : e;
              }),
            },
          };
        }),

      setEpisodeNote: (showId, episodeId, note, season, episode) =>
        set((state) => {
          const showEpisodes = dedupeWatchedEpisodes(state.watchedEpisodes[showId]) as WatchedEpisode[];
          const trimmed = note.trim().slice(0, 500);
          return {
            watchedEpisodes: {
              ...state.watchedEpisodes,
              [showId]: showEpisodes.map((e) => {
                const match =
                  season !== undefined && episode !== undefined
                    ? isSameEpisode(e, season, episode, episodeId)
                    : e.id === episodeId;
                return match ? { ...e, note: trimmed || undefined } : e;
              }),
            },
          };
        }),

      markMovieWatched: (movieId, forceState) =>
        set((state) => {
          const currentlyWatched = Boolean(state.watchedMovies[movieId]);
          const target = forceState !== undefined ? forceState : !currentlyWatched;
          const nextMovies = { ...state.watchedMovies };

          if (target) {
            nextMovies[movieId] = nextMovies[movieId] || { watchedAt: new Date().toISOString() };
          } else {
            delete nextMovies[movieId];
          }

          const movieKey = getMediaKey(movieId, 'movie');
          const nextWatchlist = state.watchlist[movieKey]
            ? {
                ...state.watchlist,
                [movieKey]: { ...state.watchlist[movieKey], updatedAt: Date.now() },
              }
            : state.watchlist;
          const nextStatuses = state.watchlist[movieKey]
            ? {
                ...state.libraryStatuses,
                [movieKey]: (target ? 'completed' : 'plan_to_watch') as LibraryStatus,
              }
            : state.libraryStatuses;

          return {
            watchedMovies: nextMovies,
            watchlist: nextWatchlist,
            libraryStatuses: nextStatuses,
          };
        }),

      markPreviousAsWatched: (showId, currentSeason, currentEpisode, allEpisodes) =>
        set((state) => {
          const showEpisodes = dedupeWatchedEpisodes(state.watchedEpisodes[showId]) as WatchedEpisode[];
          const nowIso = new Date().toISOString();
          const toAdd = allEpisodes
            .filter(
              (ep) =>
                ep.season < currentSeason ||
                (ep.season === currentSeason && ep.episode <= currentEpisode)
            )
            .map((ep) => ({ ...ep, watchedAt: ep.watchedAt || nowIso }));

          const merged = dedupeWatchedEpisodes([...showEpisodes, ...toAdd]) as WatchedEpisode[];
          const tvKey = getMediaKey(showId, 'tv');
          const nextWatchlist = state.watchlist[tvKey]
            ? {
                ...state.watchlist,
                [tvKey]: { ...state.watchlist[tvKey], updatedAt: Date.now() },
              }
            : state.watchlist;
          const nextStatuses =
            state.watchlist[tvKey] && state.libraryStatuses[tvKey] === 'plan_to_watch'
              ? { ...state.libraryStatuses, [tvKey]: 'watching' as LibraryStatus }
              : state.libraryStatuses;

          return {
            watchedEpisodes: {
              ...state.watchedEpisodes,
              [showId]: merged,
            },
            episodeRemoved: syncEpisodeTombstones(state.episodeRemoved, showId, showEpisodes, merged),
            watchlist: nextWatchlist,
            libraryStatuses: nextStatuses,
          };
        }),

      markSeasonAsWatched: (showId, seasonEpisodes) =>
        set((state) => {
          const showEpisodes = dedupeWatchedEpisodes(state.watchedEpisodes[showId]) as WatchedEpisode[];
          const nowIso = new Date().toISOString();
          const merged = dedupeWatchedEpisodes([
            ...showEpisodes,
            ...seasonEpisodes.map((ep) => ({ ...ep, watchedAt: ep.watchedAt || nowIso })),
          ]) as WatchedEpisode[];

          const tvKey = getMediaKey(showId, 'tv');
          const nextWatchlist = state.watchlist[tvKey]
            ? {
                ...state.watchlist,
                [tvKey]: { ...state.watchlist[tvKey], updatedAt: Date.now() },
              }
            : state.watchlist;
          const nextStatuses =
            state.watchlist[tvKey] && state.libraryStatuses[tvKey] === 'plan_to_watch'
              ? { ...state.libraryStatuses, [tvKey]: 'watching' as LibraryStatus }
              : state.libraryStatuses;

          return {
            watchedEpisodes: {
              ...state.watchedEpisodes,
              [showId]: merged,
            },
            episodeRemoved: syncEpisodeTombstones(state.episodeRemoved, showId, showEpisodes, merged),
            watchlist: nextWatchlist,
            libraryStatuses: nextStatuses,
          };
        }),

      markShowAsFinished: (showId, allEpisodes) =>
        set((state) => {
          const showEpisodes = dedupeWatchedEpisodes(state.watchedEpisodes[showId]) as WatchedEpisode[];
          const nowIso = new Date().toISOString();
          const merged = dedupeWatchedEpisodes([
            ...showEpisodes,
            ...allEpisodes.map((ep) => ({ ...ep, watchedAt: ep.watchedAt || nowIso })),
          ]) as WatchedEpisode[];

          const tvKey = getMediaKey(showId, 'tv');
          const nextWatchlist = state.watchlist[tvKey]
            ? {
                ...state.watchlist,
                [tvKey]: { ...state.watchlist[tvKey], updatedAt: Date.now() },
              }
            : state.watchlist;
          const nextStatuses =
            state.watchlist[tvKey] && state.libraryStatuses[tvKey] === 'plan_to_watch'
              ? { ...state.libraryStatuses, [tvKey]: 'watching' as LibraryStatus }
              : state.libraryStatuses;

          return {
            watchedEpisodes: {
              ...state.watchedEpisodes,
              [showId]: merged,
            },
            episodeRemoved: syncEpisodeTombstones(state.episodeRemoved, showId, showEpisodes, merged),
            watchlist: nextWatchlist,
            libraryStatuses: nextStatuses,
          };
        }),

      startShowRewatch: (showId) =>
        set((state) => {
          const tvKey = getMediaKey(showId, 'tv');
          const prevCount = state.rewatchCounts[showId] || 0;
          const existingEps = dedupeWatchedEpisodes(state.watchedEpisodes[showId]) as WatchedEpisode[];
          const prevHistory = state.watchHistory?.[showId] || [];
          const firstWatchedAt =
            existingEps
              .map((e) => e.watchedAt)
              .filter(Boolean)
              .sort()[0] || new Date().toISOString();
          const archivedRun: WatchRun = {
            id: `run_${Date.now()}`,
            startedAt: firstWatchedAt,
            completedAt: new Date().toISOString(),
            episodesCount: existingEps.length,
          };
          const nextWatched = { ...state.watchedEpisodes };
          delete nextWatched[showId];
          return {
            rewatchCounts: { ...state.rewatchCounts, [showId]: prevCount + 1 },
            watchHistory: {
              ...(state.watchHistory || {}),
              [showId]: [...prevHistory, archivedRun],
            },
            watchedEpisodes: nextWatched,
            episodeRemoved: syncEpisodeTombstones(state.episodeRemoved, showId, existingEps, []),
            libraryStatuses: { ...state.libraryStatuses, [tvKey]: 'watching' },
            watchlist: state.watchlist[tvKey]
              ? { ...state.watchlist, [tvKey]: { ...state.watchlist[tvKey], updatedAt: Date.now() } }
              : state.watchlist,
          };
        }),

      saveMovieReview: (movieId, reviewData) =>
        set((state) => {
          const movieKey = getMediaKey(movieId, 'movie');
          const existingEntry = state.watchedMovies[movieId];
          const prevLogs = state.movieWatchLogs?.[movieId] || [];
          const nextWatchedMovies =
            !existingEntry || reviewData.isRewatch
              ? {
                  ...state.watchedMovies,
                  [movieId]: {
                    watchedAt: reviewData.watchedDate || new Date().toISOString(),
                    rewatchCount: reviewData.isRewatch
                      ? (existingEntry?.rewatchCount || 0) + 1
                      : existingEntry?.rewatchCount || 0,
                  },
                }
              : state.watchedMovies;

          return {
            movieReviews: {
              ...state.movieReviews,
              [movieId]: reviewData,
            },
            movieWatchLogs: {
              ...(state.movieWatchLogs || {}),
              [movieId]: reviewData.isRewatch
                ? [...prevLogs, reviewData]
                : prevLogs.length > 0
                  ? [...prevLogs.slice(0, -1), reviewData]
                  : [reviewData],
            },
            watchedMovies: nextWatchedMovies,
            libraryStatuses: state.watchlist[movieKey]
              ? { ...state.libraryStatuses, [movieKey]: 'completed' as LibraryStatus }
              : state.libraryStatuses,
          };
        }),

      rateShowOrSeason: (key, rating, review) =>
        set((state) => ({
          showRatings: {
            ...(state.showRatings || {}),
            [key]: {
              rating,
              ...(review ? { review } : {}),
              updatedAt: new Date().toISOString(),
            },
          },
        })),

      deleteMovieReview: (movieId) =>
        set((state) => {
          const newReviews = { ...state.movieReviews };
          delete newReviews[movieId];
          return { movieReviews: newReviews };
        }),

      createList: (name, description, shows = [], isRanked = false, isPublic = false) => {
        const newId = crypto.randomUUID();
        set((state) => {
          const items = toListItems(shows, state.watchlist);
          return {
            customLists: [
              ...state.customLists,
              {
                id: newId,
                name,
                description,
                items,
                shows: items.map((i) => i.id),
                isRanked,
                isPublic,
              },
            ],
          };
        });
        return newId;
      },

      updateList: (listId, name, description, shows, isRanked, isPublic) =>
        set((state) => ({
          customLists: state.customLists.map((list) => {
            if (list.id !== listId) return list;
            const items = shows !== undefined ? toListItems(shows, state.watchlist) : list.items;
            return {
              ...list,
              name,
              description,
              ...(items ? { items, shows: items.map((i) => i.id) } : {}),
              ...(isRanked !== undefined ? { isRanked } : {}),
              ...(isPublic !== undefined ? { isPublic } : {}),
            };
          }),
        })),

      deleteList: (listId) =>
        set((state) => ({
          customLists: state.customLists.filter((list) => list.id !== listId),
        })),

      addToList: (listId, showId, mediaType = 'tv') =>
        set((state) => ({
          customLists: state.customLists.map((list) => {
            if (list.id !== listId) return list;
            const existing = normalizeCustomListItems(list, state.watchlist);
            if (existing.some((i) => i.id === showId && i.mediaType === mediaType)) return list;
            const nextItems = [...existing, { id: showId, mediaType }];
            return {
              ...list,
              items: nextItems,
              shows: nextItems.map((i) => i.id),
            };
          }),
        })),

      removeFromList: (listId, showId, mediaType) =>
        set((state) => ({
          customLists: state.customLists.map((list) => {
            if (list.id !== listId) return list;
            const existing = normalizeCustomListItems(list, state.watchlist);
            const nextItems = existing.filter((i) =>
              mediaType ? !(i.id === showId && i.mediaType === mediaType) : i.id !== showId
            );
            return {
              ...list,
              items: nextItems,
              shows: nextItems.map((i) => i.id),
            };
          }),
        })),

      toggleListRanked: (listId) =>
        set((state) => ({
          customLists: state.customLists.map((list) =>
            list.id === listId ? { ...list, isRanked: !list.isRanked } : list
          ),
        })),

      addShowPlaylist: (showId, playlist) =>
        set((state) => ({
          showPlaylists: {
            ...state.showPlaylists,
            [showId]: [...(state.showPlaylists[showId] || []), playlist],
          },
        })),

      removeShowPlaylist: (showId, playlistId) =>
        set((state) => ({
          showPlaylists: {
            ...state.showPlaylists,
            [showId]: (state.showPlaylists[showId] || []).filter((p) => p.id !== playlistId),
          },
        })),

      updatePlaylistProgress: (showId, playlistId, index, seconds) =>
        set((state) => ({
          showPlaylists: {
            ...state.showPlaylists,
            [showId]: (state.showPlaylists[showId] || []).map((p) =>
              p.id === playlistId
                ? {
                    ...p,
                    lastWatchedIndex: index,
                    ...(seconds !== undefined ? { lastWatchedSeconds: seconds } : {}),
                  }
                : p
            ),
          },
        })),

      setStoreData: (watchlist, watchedEpisodes, customLists = [], movieReviews = {}, extra) =>
        set((state) => {
          const migrated = migrateStoreSnapshot({
            watchlist,
            watchedEpisodes,
            watchedMovies: extra?.watchedMovies,
            customLists,
            movieReviews,
            showPlaylists: extra?.showPlaylists,
            libraryStatuses: extra?.libraryStatuses,
            rewatchCounts: extra?.rewatchCounts,
            watchHistory: extra?.watchHistory,
            movieWatchLogs: extra?.movieWatchLogs,
            showRatings: extra?.showRatings,
          });
          return {
            ...migrated,
            ...(extra?.themePreference ? { themePreference: extra.themePreference } : {}),
            ...(extra?.hideSpoilers !== undefined ? { hideSpoilers: extra.hideSpoilers } : {}),
            ...(extra?.myProviders ? { myProviders: extra.myProviders } : {}),
            ...(extra?.watchlistPublic !== undefined ? { watchlistPublic: extra.watchlistPublic } : {}),
            ...(extra?.watchlistRemoved ? { watchlistRemoved: extra.watchlistRemoved } : {}),
            ...(extra?.episodeRemoved ? { episodeRemoved: extra.episodeRemoved } : {}),
            notifications: state.notifications,
          };
        }),

      resetStore: () =>
        set({
          watchlist: {},
          watchedEpisodes: {},
          watchlistRemoved: {},
          episodeRemoved: {},
          watchedMovies: {},
          customLists: [],
          movieReviews: {},
          showPlaylists: {},
          libraryStatuses: {},
          rewatchCounts: {},
          watchHistory: {},
          movieWatchLogs: {},
          showRatings: {},
          themePreference: 'dark',
          hideSpoilers: false,
          myProviders: [],
          watchlistPublic: false,
          notifications: [],
        }),
    }),
    {
      name: 'tvtime-storage',
      version: 2,
      partialize: (state) => ({
        watchlist: state.watchlist,
        watchedEpisodes: state.watchedEpisodes,
        watchlistRemoved: state.watchlistRemoved,
        episodeRemoved: state.episodeRemoved,
        watchedMovies: state.watchedMovies,
        customLists: state.customLists,
        movieReviews: state.movieReviews,
        showPlaylists: state.showPlaylists,
        libraryStatuses: state.libraryStatuses,
        rewatchCounts: state.rewatchCounts,
        watchHistory: state.watchHistory,
        movieWatchLogs: state.movieWatchLogs,
        showRatings: state.showRatings,
        themePreference: state.themePreference,
        tvModePreference: state.tvModePreference,
        hideSpoilers: state.hideSpoilers,
        myProviders: state.myProviders,
        watchlistPublic: state.watchlistPublic,
        notifications: state.notifications,
        countryCode: state.countryCode,
        language: state.language,
        timezone: state.timezone,
        isRegionOverridden: state.isRegionOverridden,
        geoLastSyncedAt: state.geoLastSyncedAt,
      }),
      migrate: (persistedState: any, version: number) => {
        if (!persistedState || typeof persistedState !== 'object') return persistedState;
        if (version < 2) {
          const migrated = migrateStoreSnapshot(persistedState);
          return {
            ...persistedState,
            ...migrated,
          };
        }
        return persistedState;
      },
      merge: (persistedState: any, currentState) => ({
        ...currentState,
        ...(persistedState || {}),
        notifications: Array.isArray(persistedState?.notifications) ? persistedState.notifications : currentState.notifications,
        watchlistPublic: Boolean(persistedState?.watchlistPublic),
        watchlistRemoved: persistedState?.watchlistRemoved && typeof persistedState.watchlistRemoved === 'object' ? persistedState.watchlistRemoved : currentState.watchlistRemoved,
        episodeRemoved: persistedState?.episodeRemoved && typeof persistedState.episodeRemoved === 'object' ? persistedState.episodeRemoved : currentState.episodeRemoved,
      }),
    }
  )
);
