import {
  CustomList,
  LibraryStatus,
  MovieReview,
  ShowPlaylist,
  ThemePreference,
  WatchedEpisode,
  WatchedMovieEntry,
  WatchlistShow,
} from '@/store/useStore';
import { canonicalEpisodeId, getMediaKey } from '@/lib/utils';

export type ImportFormat = 'bingepulse' | 'trakt' | 'letterboxd' | 'tvtime';

export interface UnresolvedImportTitle {
  title: string;
  year?: string;
  rating?: number;
  watchedDate?: string;
  isRewatch?: boolean;
  review?: string;
}

export interface ParsedImportResult {
  format: ImportFormat;
  summary: string;
  watchlist: Record<string, WatchlistShow>;
  watchedEpisodes: Record<number, WatchedEpisode[]>;
  watchedMovies: Record<number, WatchedMovieEntry>;
  customLists: CustomList[];
  movieReviews: Record<number, MovieReview>;
  showPlaylists?: Record<number, ShowPlaylist[]>;
  libraryStatuses?: Record<string, LibraryStatus>;
  rewatchCounts?: Record<number, number>;
  watchHistory?: Record<number, any>;
  movieWatchLogs?: Record<number, any>;
  showRatings?: Record<string, any>;
  themePreference?: ThemePreference;
  hideSpoilers?: boolean;
  myProviders?: number[];
  unresolvedTitles?: UnresolvedImportTitle[];
}

const FORBIDDEN_KEYS = new Set(['__proto__', 'constructor', 'prototype']);
const MAX_IMPORT_BYTES = 10 * 1024 * 1024;
const MAX_CSV_ROWS = 10_000;
const MAX_MAP_KEYS = 5_000;

function isPlainRecord(val: unknown): val is Record<string, any> {
  return typeof val === 'object' && val !== null && !Array.isArray(val);
}

function stripForbiddenKeysDeep(val: unknown, depth = 0): unknown {
  if (depth > 8) return undefined;
  if (Array.isArray(val)) {
    return val.map((item) => stripForbiddenKeysDeep(item, depth + 1));
  }
  if (!isPlainRecord(val)) return val;
  const clean: Record<string, unknown> = {};
  for (const key of Object.keys(val)) {
    if (FORBIDDEN_KEYS.has(key)) continue;
    clean[key] = stripForbiddenKeysDeep(val[key], depth + 1);
  }
  return clean;
}

function sanitizeRecord<T = any>(input: unknown, maxKeys = MAX_MAP_KEYS): Record<string, T> {
  if (!isPlainRecord(input)) return {};
  const out: Record<string, T> = {};
  let count = 0;
  for (const key of Object.keys(input)) {
    if (FORBIDDEN_KEYS.has(key)) continue;
    if (count >= maxKeys) break;
    out[key] = stripForbiddenKeysDeep(input[key], 1) as T;
    count += 1;
  }
  return out;
}

function parseCsvRows(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = '';
  let inQuotes = false;

  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (inQuotes) {
      if (ch === '"' && text[i + 1] === '"') {
        cell += '"';
        i++;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        cell += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ',') {
      row.push(cell.trim().slice(0, 2000));
      cell = '';
    } else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && text[i + 1] === '\n') i++;
      row.push(cell.trim().slice(0, 2000));
      if (row.some((c) => c !== '')) {
        rows.push(row);
        if (rows.length >= MAX_CSV_ROWS) return rows;
      }
      row = [];
      cell = '';
    } else {
      cell += ch;
    }
  }
  if ((cell.length > 0 || row.length > 0) && rows.length < MAX_CSV_ROWS) {
    row.push(cell.trim().slice(0, 2000));
    if (row.some((c) => c !== '')) rows.push(row);
  }
  return rows;
}

/**
 * Parses BingePulse JSON, Trakt JSON, TV Time GDPR JSON/CSV, or Letterboxd CSV backups
 * into canonical BingePulse v2 store snapshots.
 */
export function parseLibraryImport(rawContent: string, fileName = ''): ParsedImportResult {
  if (rawContent.length > MAX_IMPORT_BYTES) {
    throw new Error('Import file is too large (max 10 MB).');
  }
  const trimmed = rawContent.trim();
  const lowerName = fileName.toLowerCase();

  if (trimmed.startsWith('{') || trimmed.startsWith('[')) {
    const json = JSON.parse(trimmed);

    // 1. Trakt JSON array export (watched history or watchlist items with show/movie.ids.tmdb)
    if (Array.isArray(json)) {
      const watchlist: Record<string, WatchlistShow> = {};
      const watchedEpisodes: Record<number, WatchedEpisode[]> = {};
      const watchedMovies: Record<number, WatchedMovieEntry> = {};

      for (const entry of json) {
        if (!isPlainRecord(entry)) continue;
        const showTmdb = entry.show?.ids?.tmdb;
        const movieTmdb = entry.movie?.ids?.tmdb;

        if (typeof showTmdb === 'number' && showTmdb > 0) {
          const k = getMediaKey(showTmdb, 'tv');
          if (!watchlist[k]) {
            watchlist[k] = {
              id: showTmdb,
              name: String(entry.show.title || `Show #${showTmdb}`),
              poster_path: null,
              backdrop_path: null,
              number_of_seasons: 1,
              type: 'tv',
              updatedAt: Date.now(),
            };
          }
          if (entry.episode && typeof entry.episode.season === 'number' && typeof entry.episode.number === 'number') {
            watchedEpisodes[showTmdb] = watchedEpisodes[showTmdb] || [];
            watchedEpisodes[showTmdb].push({
              id: canonicalEpisodeId(entry.episode.season, entry.episode.number),
              season: entry.episode.season,
              episode: entry.episode.number,
              watchedAt: entry.watched_at || new Date().toISOString(),
            });
          } else if (Array.isArray(entry.seasons)) {
            watchedEpisodes[showTmdb] = watchedEpisodes[showTmdb] || [];
            for (const s of entry.seasons) {
              if (typeof s?.number !== 'number' || !Array.isArray(s.episodes)) continue;
              for (const ep of s.episodes) {
                if (typeof ep?.number !== 'number') continue;
                watchedEpisodes[showTmdb].push({
                  id: canonicalEpisodeId(s.number, ep.number),
                  season: s.number,
                  episode: ep.number,
                  watchedAt: ep.last_watched_at || entry.last_watched_at || new Date().toISOString(),
                });
              }
            }
          }
        } else if (typeof movieTmdb === 'number' && movieTmdb > 0) {
          const k = getMediaKey(movieTmdb, 'movie');
          if (!watchlist[k]) {
            watchlist[k] = {
              id: movieTmdb,
              name: String(entry.movie.title || `Movie #${movieTmdb}`),
              poster_path: null,
              backdrop_path: null,
              number_of_seasons: 0,
              number_of_episodes: 1,
              type: 'movie',
              updatedAt: Date.now(),
            };
          }
          if (entry.watched_at || entry.last_watched_at || entry.plays) {
            watchedMovies[movieTmdb] = {
              watchedAt: entry.watched_at || entry.last_watched_at || new Date().toISOString(),
              ...(typeof entry.plays === 'number' && entry.plays > 1 ? { rewatchCount: entry.plays - 1 } : {}),
            };
          }
        }
      }

      const showCount = Object.values(watchlist).filter((w) => w.type === 'tv').length;
      const movieCount = Object.values(watchlist).filter((w) => w.type === 'movie').length;
      if (showCount === 0 && movieCount === 0) {
        throw new Error('No TMDB-linked items found in Trakt JSON.');
      }

      return {
        format: 'trakt',
        summary: `Trakt JSON: ${showCount} shows, ${movieCount} movies`,
        watchlist,
        watchedEpisodes,
        watchedMovies,
        customLists: [],
        movieReviews: {},
      };
    }

    // 2. TV Time GDPR JSON export ({ shows: [...] } or { tracking: [...] })
    if (isPlainRecord(json) && Array.isArray(json.shows)) {
      const watchlist: Record<string, WatchlistShow> = {};
      const watchedEpisodes: Record<number, WatchedEpisode[]> = {};

      for (const s of json.shows) {
        const id = Number(s?.tmdb_id || s?.id);
        if (!Number.isInteger(id) || id <= 0) continue;
        watchlist[getMediaKey(id, 'tv')] = {
          id,
          name: String(s.name || s.title || `Show #${id}`),
          poster_path: null,
          backdrop_path: null,
          number_of_seasons: Number(s.number_of_seasons) || 1,
          type: 'tv',
          updatedAt: Date.now(),
        };
        if (Array.isArray(s.episodes)) {
          watchedEpisodes[id] = s.episodes
            .filter((ep: any) => typeof ep?.season_number === 'number' && typeof ep?.episode_number === 'number')
            .map((ep: any) => ({
              id: canonicalEpisodeId(ep.season_number, ep.episode_number),
              season: ep.season_number,
              episode: ep.episode_number,
              watchedAt: ep.watched_at || new Date().toISOString(),
            }));
        }
      }

      const count = Object.keys(watchlist).length;
      if (count === 0) throw new Error('No valid shows found in TV Time JSON.');
      return {
        format: 'tvtime',
        summary: `TV Time JSON: ${count} shows`,
        watchlist,
        watchedEpisodes,
        watchedMovies: {},
        customLists: [],
        movieReviews: {},
      };
    }

    // 3. BingePulse JSON backup
    if (
      isPlainRecord(json) &&
      (isPlainRecord(json.watchlist) || isPlainRecord(json.watchedEpisodes) || isPlainRecord(json.watchedMovies))
    ) {
      const watchlist = sanitizeRecord<WatchlistShow>(json.watchlist);
      const watchedEpisodes = sanitizeRecord<WatchedEpisode[]>(json.watchedEpisodes);
      const watchedMovies = sanitizeRecord<WatchedMovieEntry>(json.watchedMovies);
      const customLists = Array.isArray(json.customLists) ? json.customLists.slice(0, 200) : [];
      const movieReviews = sanitizeRecord<MovieReview>(json.movieReviews);
      const showCount = Object.keys(watchlist).length;

      return {
        format: 'bingepulse',
        summary: `BingePulse Backup: ${showCount} library titles, ${customLists.length} lists`,
        watchlist,
        watchedEpisodes,
        watchedMovies,
        customLists,
        movieReviews,
        showPlaylists: isPlainRecord(json.showPlaylists) ? sanitizeRecord<ShowPlaylist[]>(json.showPlaylists) : undefined,
        libraryStatuses: isPlainRecord(json.libraryStatuses) ? sanitizeRecord<LibraryStatus>(json.libraryStatuses) : undefined,
        rewatchCounts: isPlainRecord(json.rewatchCounts) ? sanitizeRecord<number>(json.rewatchCounts) : undefined,
        watchHistory: isPlainRecord(json.watchHistory) ? sanitizeRecord(json.watchHistory) : undefined,
        movieWatchLogs: isPlainRecord(json.movieWatchLogs) ? sanitizeRecord(json.movieWatchLogs) : undefined,
        showRatings: isPlainRecord(json.showRatings) ? sanitizeRecord(json.showRatings) : undefined,
        themePreference:
          json.themePreference === 'dark' || json.themePreference === 'light' || json.themePreference === 'system'
            ? json.themePreference
            : undefined,
        hideSpoilers: typeof json.hideSpoilers === 'boolean' ? json.hideSpoilers : undefined,
        myProviders: Array.isArray(json.myProviders)
          ? json.myProviders.filter((id: unknown): id is number => typeof id === 'number' && Number.isInteger(id)).slice(0, 100)
          : undefined,
      };
    }

    throw new Error('Unrecognized JSON backup structure.');
  }

  // 4. CSV exports (TV Time GDPR CSV or Letterboxd CSV with TMDB ID column)
  if (lowerName.endsWith('.csv') || trimmed.includes(',')) {
    const rows = parseCsvRows(trimmed);
    if (rows.length < 2) throw new Error('CSV file has no data rows.');

    const header = rows[0].map((h) => h.toLowerCase());
    const tmdbIdx = header.findIndex((h) => h.includes('tmdb'));
    const titleIdx = header.findIndex((h) => h === 'name' || h === 'title' || h === 'show_name');
    const yearIdx = header.findIndex((h) => h === 'year');
    const dateIdx = header.findIndex((h) => h === 'watched date' || h === 'date');
    const rewatchIdx = header.findIndex((h) => h === 'rewatch');
    const reviewIdx = header.findIndex((h) => h === 'review');
    const seasonIdx = header.findIndex((h) => h.includes('season'));
    const epIdx = header.findIndex((h) => h.includes('episode'));
    const ratingIdx = header.findIndex((h) => h === 'rating');
    const typeIdx = header.findIndex((h) => h === 'type' || h === 'media_type' || h === 'media type');
    const statusIdx = header.findIndex((h) => h === 'status');

    if (tmdbIdx === -1 && titleIdx === -1) {
      throw new Error('CSV must include a TMDB ID column or Title/Name column.');
    }

    const watchlist: Record<string, WatchlistShow> = {};
    const watchedEpisodes: Record<number, WatchedEpisode[]> = {};
    const watchedMovies: Record<number, WatchedMovieEntry> = {};
    const movieReviews: Record<number, MovieReview> = {};
    const libraryStatuses: Record<string, LibraryStatus> = {};
    const isLetterboxd = header.includes('letterboxd uri') || (typeIdx === -1 && seasonIdx === -1 && epIdx === -1);
    const unresolvedTitles: UnresolvedImportTitle[] = [];
    const validStatuses = new Set<LibraryStatus>(['watching', 'completed', 'plan_to_watch', 'on_hold', 'dropped']);

    for (let i = 1; i < rows.length; i++) {
      const r = rows[i];
      const id = tmdbIdx >= 0 ? Number(r[tmdbIdx]) : NaN;
      const title = (titleIdx >= 0 ? r[titleIdx] : '') || (Number.isInteger(id) ? `Title #${id}` : '');
      const rawDate = dateIdx >= 0 ? r[dateIdx]?.trim() : '';
      const watchedDate = rawDate && !Number.isNaN(Date.parse(rawDate)) ? new Date(rawDate).toISOString() : new Date().toISOString();
      const isRewatch = rewatchIdx >= 0 ? ['yes', 'true', '1'].includes((r[rewatchIdx] || '').trim().toLowerCase()) : false;
      const reviewText = reviewIdx >= 0 ? r[reviewIdx]?.trim().slice(0, 500) : undefined;
      const rating = ratingIdx >= 0 ? Number(r[ratingIdx]) : 0;

      if (!Number.isInteger(id) || id <= 0) {
        if (title) {
          unresolvedTitles.push({
            title,
            year: yearIdx >= 0 ? r[yearIdx]?.trim() : undefined,
            rating: rating > 0 && rating <= 5 ? rating : undefined,
            watchedDate,
            isRewatch,
            review: reviewText,
          });
        }
        continue;
      }

      const rawType = typeIdx >= 0 ? (r[typeIdx] || '').trim().toLowerCase() : '';
      const isRowMovie =
        rawType === 'movie' || rawType === 'film'
          ? true
          : rawType === 'tv' || rawType === 'show' || rawType === 'series'
            ? false
            : isLetterboxd;
      const rawStatus = statusIdx >= 0 ? (r[statusIdx] || '').trim().toLowerCase() : '';

      if (isRowMovie) {
        const movieKey = getMediaKey(id, 'movie');
        watchlist[movieKey] = {
          id,
          name: title,
          poster_path: null,
          backdrop_path: null,
          number_of_seasons: 0,
          number_of_episodes: 1,
          type: 'movie',
          updatedAt: Date.now(),
        };
        if (validStatuses.has(rawStatus as LibraryStatus)) {
          libraryStatuses[movieKey] = rawStatus as LibraryStatus;
        }
        if (rawDate || (rating > 0 && rating <= 5) || reviewText || isLetterboxd) {
          watchedMovies[id] = { watchedAt: watchedDate, ...(isRewatch ? { rewatchCount: 1 } : {}) };
        }
        if ((rating > 0 && rating <= 5) || reviewText) {
          movieReviews[id] = {
            rating: rating > 0 && rating <= 5 ? rating : 4,
            watchedDate,
            ...(reviewText ? { review: reviewText } : {}),
            ...(isRewatch ? { isRewatch: true } : {}),
          };
        }
      } else {
        const tvKey = getMediaKey(id, 'tv');
        watchlist[tvKey] = {
          id,
          name: title,
          poster_path: null,
          backdrop_path: null,
          number_of_seasons: 1,
          type: 'tv',
          updatedAt: Date.now(),
        };
        if (validStatuses.has(rawStatus as LibraryStatus)) {
          libraryStatuses[tvKey] = rawStatus as LibraryStatus;
        }
        const s = seasonIdx >= 0 ? Number(r[seasonIdx]) : NaN;
        const e = epIdx >= 0 ? Number(r[epIdx]) : NaN;
        if (Number.isInteger(s) && s >= 0 && Number.isInteger(e) && e > 0) {
          watchedEpisodes[id] = watchedEpisodes[id] || [];
          watchedEpisodes[id].push({
            id: canonicalEpisodeId(s, e),
            season: s,
            episode: e,
            watchedAt: watchedDate,
          });
        }
      }
    }

    const total = Object.keys(watchlist).length;
    if (total === 0 && unresolvedTitles.length === 0) {
      throw new Error('No valid titles or TMDB IDs found in CSV.');
    }

    return {
      format: isLetterboxd ? 'letterboxd' : typeIdx >= 0 ? 'bingepulse' : 'tvtime',
      summary: `${isLetterboxd ? 'Letterboxd' : typeIdx >= 0 ? 'BingePulse' : 'TV Time'} CSV: ${total} titles`,
      watchlist,
      watchedEpisodes,
      watchedMovies,
      customLists: [],
      movieReviews,
      ...(Object.keys(libraryStatuses).length > 0 ? { libraryStatuses } : {}),
      ...(unresolvedTitles.length > 0 ? { unresolvedTitles } : {}),
    };
  }

  throw new Error('Unsupported file format. Please upload JSON or CSV.');
}
