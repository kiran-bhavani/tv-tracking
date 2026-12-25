import test from 'node:test';
import assert from 'node:assert/strict';
import { computeNextEpisode, getMediaKey, getLocalIsoDate } from './utils.ts';

test('getMediaKey namespaces tv and movie ids', () => {
  assert.equal(getMediaKey(1396, 'tv'), 'tv:1396');
  assert.equal(getMediaKey(1396, 'movie'), 'movie:1396');
});

test('computeNextEpisode returns the first unwatched episode', () => {
  const next = computeNextEpisode(
    [
      { season_number: 1, episode_count: 2 },
      { season_number: 2, episode_count: 2 },
    ],
    [{ id: 1, season: 1, episode: 1 }]
  );
  assert.deepEqual(next, { season: 1, episode: 2, isCaughtUp: false });
});

test('getLocalIsoDate formats YYYY-MM-DD', () => {
  assert.match(getLocalIsoDate(new Date('2026-12-25T12:00:00')), /^\d{4}-\d{2}-\d{2}$/);
});
