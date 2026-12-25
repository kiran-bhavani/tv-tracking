import test from 'node:test';
import assert from 'node:assert/strict';
import { mergeWatchlists, mergeWatchedEpisodes } from './libraryMerge.ts';

test('keeps a local-only watchlist title when the other device wrote later', () => {
  const merged = mergeWatchlists(
    { 'tv:1': { id: 1, name: 'Local', poster_path: null, backdrop_path: null, number_of_seasons: 1, type: 'tv', updatedAt: 10 } },
    { 'tv:2': { id: 2, name: 'Remote', poster_path: null, backdrop_path: null, number_of_seasons: 1, type: 'tv', updatedAt: 20 } },
    {},
    {}
  );
  assert.equal(merged['tv:1']?.name, 'Local');
  assert.equal(merged['tv:2']?.name, 'Remote');
});

test('drops a watchlist title when a newer tombstone exists', () => {
  const merged = mergeWatchlists(
    { 'tv:1': { id: 1, name: 'Show', poster_path: null, backdrop_path: null, number_of_seasons: 1, type: 'tv', updatedAt: 10 } },
    {},
    {},
    { 'tv:1': 50 }
  );
  assert.equal(merged['tv:1'], undefined);
});

test('does not resurrect an episode after a newer unwatch tombstone', () => {
  const merged = mergeWatchedEpisodes(
    {},
    { 1396: [{ id: 1, season: 1, episode: 1, watchedAt: '2026-01-01T00:00:00.000Z' }] },
    { '1396_1_1': Date.parse('2026-02-01T00:00:00.000Z') },
    {}
  );
  assert.equal(merged[1396], undefined);
});

test('keeps an episode rewatched after its tombstone', () => {
  const merged = mergeWatchedEpisodes(
    { 1396: [{ id: 1, season: 1, episode: 1, watchedAt: '2026-03-01T00:00:00.000Z' }] },
    {},
    {},
    { '1396_1_1': Date.parse('2026-02-01T00:00:00.000Z') }
  );
  assert.equal(merged[1396]?.length, 1);
});
