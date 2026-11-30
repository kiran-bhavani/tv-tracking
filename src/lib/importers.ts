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
  themePreference?: ThemePreference;
  hideSpoilers?: boolean;
  myProviders?: number[];
}

function isPlainRecord(val: unknown): val is Record<string, any> {
  return typeof val === 'object' && val !== null && !Array.isArray(val);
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
      row.push(cell.trim());
      cell = '';
    } else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && text[i + 1] === '\n') i++;
      row.push(cell.trim());
      if (row.some((c) => c !== '')) rows.push(row);
      row = [];
      cell = '';
    } else {
      cell += ch;
    }
  }
  if (cell.length > 0 || row.length > 0) {
    row.push(cell.trim());
    if (row.some((c) => c !== '')) rows.push(row);
  }
  return rows;
}

/**
 * Parses BingePulse JSON, Trakt JSON, TV Time GDPR JSON/CSV, or Letterboxd CSV backups
 * into canonical BingePulse v2 store snapshots.
 */
export function parseLibraryImport(rawContent: string, fileName = ''): ParsedImportResult {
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
          if (entry.watched_at || entry.plays) {
            watchedMovies[movieTmdb] = { watchedAt: entry.watched_at || new Date().toISOString() };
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
      const watchlist = isPlainRecord(json.watchlist) ? json.watchlist : {};
      const watchedEpisodes = isPlainRecord(json.watchedEpisodes) ? json.watchedEpisodes : {};
      const watchedMovies = isPlainRecord(json.watchedMovies) ? json.watchedMovies : {};
      const customLists = Array.isArray(json.customLists) ? json.customLists : [];
      const movieReviews = isPlainRecord(json.movieReviews) ? json.movieReviews : {};
      const showCount = Object.keys(watchlist).length;

      return {
        format: 'bingepulse',
        summary: `BingePulse Backup: ${showCount} library titles, ${customLists.length} lists`,
        watchlist,
        watchedEpisodes,
        watchedMovies,
        customLists,
        movieReviews,
        showPlaylists: isPlainRecord(json.showPlaylists) ? json.showPlaylists : undefined,
        libraryStatuses: isPlainRecord(json.libraryStatuses) ? json.libraryStatuses : undefined,
        rewatchCounts: isPlainRecord(json.rewatchCounts) ? json.rewatchCounts : undefined,
        themePreference:
          json.themePreference === 'dark' || json.themePreference === 'light' || json.themePreference === 'system'
            ? json.themePreference
            : undefined,
        hideSpoilers: typeof json.hideSpoilers === 'boolean' ? json.hideSpoilers : undefined,
        myProviders: Array.isArray(json.myProviders)
          ? json.myProviders.filter((id: unknown): id is number => typeof id === 'number' && Number.isInteger(id))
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
    const seasonIdx = header.findIndex((h) => h.includes('season'));
    const epIdx = header.findIndex((h) => h.includes('episode'));
    const ratingIdx = header.findIndex((h) => h === 'rating');

    if (tmdbIdx === -1) {
      throw new Error('CSV must include a TMDB ID column (e.g. tmdb_id).');
    }

    const watchlist: Record<string, WatchlistShow> = {};
    const watchedEpisodes: Record<number, WatchedEpisode[]> = {};
    const watchedMovies: Record<number, WatchedMovieEntry> = {};
    const movieReviews: Record<number, MovieReview> = {};
    const isLetterboxd = header.includes('letterboxd uri') || (seasonIdx === -1 && epIdx === -1);

    for (let i = 1; i < rows.length; i++) {
      const r = rows[i];
      const id = Number(r[tmdbIdx]);
      if (!Number.isInteger(id) || id <= 0) continue;
      const title = (titleIdx >= 0 ? r[titleIdx] : '') || `Title #${id}`;

      if (isLetterboxd) {
        watchlist[getMediaKey(id, 'movie')] = {
          id,
          name: title,
          poster_path: null,
          backdrop_path: null,
          number_of_seasons: 0,
          number_of_episodes: 1,
          type: 'movie',
          updatedAt: Date.now(),
        };
        watchedMovies[id] = { watchedAt: new Date().toISOString() };
        const rating = ratingIdx >= 0 ? Number(r[ratingIdx]) : 0;
        if (rating > 0 && rating <= 5) {
          movieReviews[id] = { rating, watchedDate: new Date().toISOString() };
        }
      } else {
        watchlist[getMediaKey(id, 'tv')] = {
          id,
          name: title,
          poster_path: null,
          backdrop_path: null,
          number_of_seasons: 1,
          type: 'tv',
          updatedAt: Date.now(),
        };
        const s = seasonIdx >= 0 ? Number(r[seasonIdx]) : NaN;
        const e = epIdx >= 0 ? Number(r[epIdx]) : NaN;
        if (Number.isInteger(s) && s >= 0 && Number.isInteger(e) && e > 0) {
          watchedEpisodes[id] = watchedEpisodes[id] || [];
          watchedEpisodes[id].push({
            id: canonicalEpisodeId(s, e),
            season: s,
            episode: e,
            watchedAt: new Date().toISOString(),
          });
        }
      }
    }

    const total = Object.keys(watchlist).length;
    if (total === 0) throw new Error('No valid TMDB IDs found in CSV.');

    return {
      format: isLetterboxd ? 'letterboxd' : 'tvtime',
      summary: `${isLetterboxd ? 'Letterboxd' : 'TV Time'} CSV: ${total} titles`,
      watchlist,
      watchedEpisodes,
      watchedMovies,
      customLists: [],
      movieReviews,
    };
  }

  throw new Error('Unsupported file format. Please upload JSON or CSV.');
}
