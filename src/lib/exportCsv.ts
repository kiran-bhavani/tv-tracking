import { dedupeWatchedEpisodes, getMediaKey } from '@/lib/utils';
import type { useStore } from '@/store/useStore';

type StoreState = ReturnType<typeof useStore.getState>;

function csvCell(value: string) {
  const neutralized = /^[=+\-@\t\r]/.test(value) ? `'${value}` : value;
  return `"${neutralized.replace(/"/g, '""')}"`;
}

export function buildLibraryCsv(state: StoreState): string {
  const rows = [['tmdb_id', 'Type', 'Name', 'Season', 'Episode', 'Status', 'Rating', 'Watched Date']];
  Object.values(state.watchlist || {}).forEach((item) => {
    const st = state.libraryStatuses?.[getMediaKey(item.id, item.type)] || '';
    const rev = item.type === 'movie' ? state.movieReviews?.[item.id] : undefined;
    const watched = item.type === 'movie' ? state.watchedMovies?.[item.id]?.watchedAt || '' : '';
    rows.push([
      String(item.id),
      item.type,
      csvCell(String(item.name || '')),
      '',
      '',
      st,
      rev?.rating ? String(rev.rating) : '',
      rev?.watchedDate || watched,
    ]);
    if (item.type === 'tv') {
      dedupeWatchedEpisodes(state.watchedEpisodes?.[item.id]).forEach((episode) => {
        rows.push([
          String(item.id),
          'episode',
          csvCell(String(item.name || '')),
          String(episode.season),
          String(episode.episode),
          episode.skipped ? 'skipped' : 'watched',
          episode.rating ? String(episode.rating) : '',
          episode.watchedAt || '',
        ]);
      });
    }
  });
  return rows.map((row) => row.join(',')).join('\n');
}

export function downloadLibraryCsv(state: StoreState) {
  const blob = new Blob([buildLibraryCsv(state)], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `bingepulse_library_${new Date().toISOString().split('T')[0]}.csv`;
  a.click();
  URL.revokeObjectURL(url);
}
