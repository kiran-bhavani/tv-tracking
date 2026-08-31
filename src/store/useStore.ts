import { create } from 'zustand';
import { persist } from 'zustand/middleware';

export interface WatchlistShow {
  id: number;
  name: string;
  poster_path: string | null;
  backdrop_path: string | null;
  number_of_seasons: number;
  number_of_episodes?: number;
  type: 'tv' | 'movie'; // for future proofing
  runtime?: number;
  genres?: { id: number, name: string }[];
  updatedAt?: number; // timestamp of last interaction
}

export interface WatchedEpisode {
  id: number;
  season: number;
  episode: number;
  rating?: number; // 1-10 star rating for the episode
}

export interface MovieReview {
  rating: number; // 0.5 to 5
  review?: string;
  watchedDate: string; // ISO string
  isRewatch?: boolean;
}

export interface CustomList {
  id: string;
  name: string;
  description: string;
  shows: number[]; // Array of show/movie IDs
  isRanked?: boolean;
}

export interface AppNotification {
  id: string;
  type: 'upcoming' | 'system' | 'social';
  title: string;
  message: string;
  timestamp: string; // ISO string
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
}

interface AppState {
  watchlist: Record<number, WatchlistShow>;
  watchedEpisodes: Record<number, WatchedEpisode[]>; // showId -> array of episode objects
  customLists: CustomList[];
  movieReviews: Record<number, MovieReview>; // movieId -> MovieReview
  viewMode: 'card' | 'grid';
  setViewMode: (mode: 'card' | 'grid') => void;
  showsSortMode: 'default' | 'alpha' | 'progress';
  setShowsSortMode: (mode: 'default' | 'alpha' | 'progress') => void;
  showsActiveTab: 'watchlist' | 'upcoming';

  showPlaylists: Record<number, ShowPlaylist[]>; // showId -> playlists
  addShowPlaylist: (showId: number, playlist: ShowPlaylist) => void;
  removeShowPlaylist: (showId: number, playlistId: string) => void;
  updatePlaylistProgress: (showId: number, playlistId: string, index: number) => void;
  setShowsActiveTab: (tab: 'watchlist' | 'upcoming') => void;
  moviesSortMode: 'default' | 'alpha' | 'unwatched_first';
  setMoviesSortMode: (mode: 'default' | 'alpha' | 'unwatched_first') => void;
  moviesActiveTab: 'watchlist' | 'watched';
  setMoviesActiveTab: (tab: 'watchlist' | 'watched') => void;
  
  addToWatchlist: (show: WatchlistShow) => void;
  removeFromWatchlist: (showId: number) => void;
  toggleEpisodeWatched: (showId: number, episode: WatchedEpisode) => void;
  rateEpisode: (showId: number, episodeId: number, rating: number) => void;
  markMovieWatched: (movieId: number) => void;
  markPreviousAsWatched: (showId: number, currentSeason: number, currentEpisode: number, allEpisodes: WatchedEpisode[]) => void;
  markSeasonAsWatched: (showId: number, seasonEpisodes: WatchedEpisode[]) => void;
  markShowAsFinished: (showId: number, allEpisodes: WatchedEpisode[]) => void;
  
  saveMovieReview: (movieId: number, reviewData: MovieReview) => void;
  deleteMovieReview: (movieId: number) => void;
  
  createList: (name: string, description: string, shows?: number[], isRanked?: boolean) => void;
  updateList: (listId: string, name: string, description: string, shows?: number[], isRanked?: boolean) => void;
  deleteList: (listId: string) => void;
  addToList: (listId: string, showId: number) => void;
  removeFromList: (listId: string, showId: number) => void;
  toggleListRanked: (listId: string) => void;
  
  setStoreData: (
    watchlist: Record<number, WatchlistShow>, 
    watchedEpisodes: Record<number, WatchedEpisode[]>, 
    customLists?: CustomList[],
    movieReviews?: Record<number, MovieReview>
  ) => void;

  countryCode: string;
  language: string;
  timezone: string;
  isRegionOverridden: boolean;
  setRegionPreferences: (countryCode: string, language: string, timezone: string, isOverridden?: boolean) => void;

  notifications: AppNotification[];
  addNotification: (notif: AppNotification) => void;
  markNotificationRead: (id: string) => void;
  markAllNotificationsRead: () => void;
  clearNotifications: () => void;
}

export const useStore = create<AppState>()(
  persist(
    (set) => ({
      watchlist: {},
      watchedEpisodes: {},
      showPlaylists: {},
      customLists: [],
      movieReviews: {},
      viewMode: 'card',
      showsSortMode: 'default',
      showsActiveTab: 'watchlist',
      moviesSortMode: 'default',
      moviesActiveTab: 'watchlist',
      countryCode: 'US',
      language: 'en-US',
      timezone: 'America/New_York',
      isRegionOverridden: false,
      notifications: [],

      setRegionPreferences: (countryCode, language, timezone, isOverridden = true) => 
        set({ countryCode, language, timezone, isRegionOverridden: isOverridden }),
      setViewMode: (mode) => set({ viewMode: mode }),
      setShowsSortMode: (mode) => set({ showsSortMode: mode }),
      setShowsActiveTab: (tab) => set({ showsActiveTab: tab }),
      setMoviesSortMode: (mode) => set({ moviesSortMode: mode }),
      setMoviesActiveTab: (tab) => set({ moviesActiveTab: tab }),

      addNotification: (notif) => set((state) => {
        // Prevent duplicate IDs
        if (state.notifications.some(n => n.id === notif.id)) return state;
        return { notifications: [notif, ...state.notifications] };
      }),
      markNotificationRead: (id) => set((state) => ({
        notifications: state.notifications.map(n => n.id === id ? { ...n, read: true } : n)
      })),
      markAllNotificationsRead: () => set((state) => ({
        notifications: state.notifications.map(n => ({ ...n, read: true }))
      })),
      clearNotifications: () => set({ notifications: [] }),

      addToWatchlist: (show) => set((state) => ({
        watchlist: { ...state.watchlist, [show.id]: { ...show, updatedAt: Date.now() } },
        watchedEpisodes: { ...state.watchedEpisodes, [show.id]: state.watchedEpisodes[show.id] || [] }
      })),

      removeFromWatchlist: (showId) => set((state) => {
        const newWatchlist = { ...state.watchlist };
        delete newWatchlist[showId];
        return { watchlist: newWatchlist };
      }),

      toggleEpisodeWatched: (showId, episode) => set((state) => {
        // Clean out legacy number arrays if they exist
        const showEpisodes = (state.watchedEpisodes[showId] || []).filter(e => typeof e === 'object' && e !== null) as WatchedEpisode[];
        const isWatched = showEpisodes.some(e => e.id === episode.id);
        
        return {
          watchedEpisodes: {
            ...state.watchedEpisodes,
            [showId]: isWatched 
              ? showEpisodes.filter(e => e.id !== episode.id)
              : [...showEpisodes, episode]
          },
          watchlist: state.watchlist[showId] 
            ? { ...state.watchlist, [showId]: { ...state.watchlist[showId], updatedAt: Date.now() } }
            : state.watchlist
        };
      }),

      rateEpisode: (showId, episodeId, rating) => set((state) => {
        const showEpisodes = (state.watchedEpisodes[showId] || []).filter(e => typeof e === 'object' && e !== null) as WatchedEpisode[];
        return {
          watchedEpisodes: {
            ...state.watchedEpisodes,
            [showId]: showEpisodes.map(e => e.id === episodeId ? { ...e, rating } : e)
          }
        };
      }),

      markMovieWatched: (movieId) => set((state) => {
        const existing = (state.watchedEpisodes[movieId] || []).filter(e => typeof e === 'object' && e !== null) as WatchedEpisode[];
        const isWatched = existing.length > 0;
        return {
          watchedEpisodes: {
            ...state.watchedEpisodes,
            [movieId]: isWatched ? [] : [{ id: movieId, season: 0, episode: 1 }]
          }
        };
      }),

      markPreviousAsWatched: (showId, currentSeason, currentEpisode, allEpisodes) => set((state) => {
        const showEpisodes = (state.watchedEpisodes[showId] || []).filter(e => typeof e === 'object' && e !== null) as WatchedEpisode[];
        const existingIds = new Set(showEpisodes.map(e => e.id));
        
        const previousEpisodes = allEpisodes.filter(ep => 
          ep.season < currentSeason || (ep.season === currentSeason && ep.episode <= currentEpisode)
        );

        const newWatched = [...showEpisodes];
        previousEpisodes.forEach(ep => {
          if (!existingIds.has(ep.id)) {
            newWatched.push(ep);
          }
        });

        return {
          watchedEpisodes: {
            ...state.watchedEpisodes,
            [showId]: newWatched
          },
          watchlist: state.watchlist[showId] 
            ? { ...state.watchlist, [showId]: { ...state.watchlist[showId], updatedAt: Date.now() } }
            : state.watchlist
        };
      }),

      markSeasonAsWatched: (showId, seasonEpisodes) => set((state) => {
        const showEpisodes = (state.watchedEpisodes[showId] || []).filter(e => typeof e === 'object' && e !== null) as WatchedEpisode[];
        const existingIds = new Set(showEpisodes.map(e => e.id));
        
        const newWatched = [...showEpisodes];
        seasonEpisodes.forEach(ep => {
          if (!existingIds.has(ep.id)) {
            newWatched.push(ep);
          }
        });

        return {
          watchedEpisodes: {
            ...state.watchedEpisodes,
            [showId]: newWatched
          },
          watchlist: state.watchlist[showId] 
            ? { ...state.watchlist, [showId]: { ...state.watchlist[showId], updatedAt: Date.now() } }
            : state.watchlist
        };
      }),

      markShowAsFinished: (showId, allEpisodes) => set((state) => {
        const showEpisodes = (state.watchedEpisodes[showId] || []).filter(e => typeof e === 'object' && e !== null) as WatchedEpisode[];
        const existingIds = new Set(showEpisodes.map(e => e.id));
        
        const newWatched = [...showEpisodes];
        allEpisodes.forEach(ep => {
          if (!existingIds.has(ep.id)) {
            newWatched.push(ep);
          }
        });

        return {
          watchedEpisodes: {
            ...state.watchedEpisodes,
            [showId]: newWatched
          },
          watchlist: state.watchlist[showId] 
            ? { ...state.watchlist, [showId]: { ...state.watchlist[showId], updatedAt: Date.now() } }
            : state.watchlist
        };
      }),

      saveMovieReview: (movieId, reviewData) => set((state) => ({
        movieReviews: {
          ...state.movieReviews,
          [movieId]: reviewData
        }
      })),

      deleteMovieReview: (movieId) => set((state) => {
        const newReviews = { ...state.movieReviews };
        delete newReviews[movieId];
        return { movieReviews: newReviews };
      }),

      createList: (name, description, shows = [], isRanked = false) => set((state) => ({
        customLists: [...state.customLists, {
          id: crypto.randomUUID(),
          name,
          description,
          shows,
          isRanked
        }]
      })),

      updateList: (listId, name, description, shows, isRanked) => set((state) => ({
        customLists: state.customLists.map(list => 
          list.id === listId ? { 
            ...list, 
            name, 
            description, 
            ...(shows ? { shows } : {}),
            ...(isRanked !== undefined ? { isRanked } : {})
          } : list
        )
      })),

      deleteList: (listId) => set((state) => ({
        customLists: state.customLists.filter(list => list.id !== listId)
      })),

      addToList: (listId, showId) => set((state) => ({
        customLists: state.customLists.map(list => {
          if (list.id === listId && !list.shows.includes(showId)) {
            return { ...list, shows: [...list.shows, showId] };
          }
          return list;
        })
      })),

      removeFromList: (listId, showId) => set((state) => ({
        customLists: state.customLists.map(list => {
          if (list.id === listId) {
            return { ...list, shows: list.shows.filter(id => id !== showId) };
          }
          return list;
        })
      })),

      toggleListRanked: (listId) => set((state) => ({
        customLists: state.customLists.map(list => 
          list.id === listId ? { ...list, isRanked: !list.isRanked } : list
        )
      })),

      addShowPlaylist: (showId, playlist) => { set((state) => ({ showPlaylists: { ...state.showPlaylists, [showId]: [...(state.showPlaylists[showId] || []), playlist] } })); }, removeShowPlaylist: (showId, playlistId) => { set((state) => ({ showPlaylists: { ...state.showPlaylists, [showId]: (state.showPlaylists[showId] || []).filter(p => p.id !== playlistId) } })); }, updatePlaylistProgress: (showId, playlistId, index) => { set((state) => ({ showPlaylists: { ...state.showPlaylists, [showId]: (state.showPlaylists[showId] || []).map(p => p.id === playlistId ? { ...p, lastWatchedIndex: index } : p) } })); }, setStoreData: (watchlist, watchedEpisodes, customLists = [], movieReviews = {}) => set({ 
        watchlist, 
        watchedEpisodes, 
        customLists,
        movieReviews
      })
    }),
    {
      name: 'tvtime-storage', // key in local storage
    }
  )
);
