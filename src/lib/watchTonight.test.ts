import test from 'node:test';
import assert from 'node:assert/strict';
import {
  lastWatchedEpisode,
  pickTonight,
  shouldShowPreviouslyOn,
} from './watchTonight.ts';

test('lastWatchedEpisode returns the latest non-skipped episode', () => {
  const last = lastWatchedEpisode([
    { id: 1, season: 1, episode: 1, watchedAt: '2026-12-01T00:00:00.000Z' },
    { id: 2, season: 1, episode: 2, skipped: true },
    { id: 3, season: 1, episode: 3, watchedAt: '2026-12-10T00:00:00.000Z' },
  ]);
  assert.equal(last?.episode, 3);
});

test('shouldShowPreviouslyOn waits a week after the last watch', () => {
  const last = { id: 1, season: 1, episode: 2, watchedAt: '2026-12-18T12:00:00.000Z' };
  assert.equal(shouldShowPreviouslyOn(last, undefined, Date.parse('2026-12-20T12:00:00.000Z')), false);
  assert.equal(shouldShowPreviouslyOn(last, undefined, Date.parse('2026-12-25T12:00:00.000Z')), true);
});

test('pickTonight prefers a next episode that fits the budget', () => {
  const result = pickTonight({
    titles: [
      {
        id: 10,
        name: 'Short Show',
        poster_path: null,
        type: 'tv',
        runtime: 28,
        number_of_episodes: 8,
        seasons: [{ season_number: 1, episode_count: 8 }],
        updatedAt: 20,
      },
      {
        id: 11,
        name: 'Long Movie',
        poster_path: null,
        type: 'movie',
        runtime: 148,
        updatedAt: 30,
      },
      {
        id: 12,
        name: 'Night Movie',
        poster_path: null,
        type: 'movie',
        runtime: 88,
        updatedAt: 10,
      },
    ],
    watchedEpisodes: { 10: [{ id: 1, season: 1, episode: 1 }] },
    watchedMovies: {},
    budgetMinutes: 90,
    prefer: 'tv',
  });

  assert.equal(result.primary?.title.name, 'Short Show');
  assert.equal(result.primary?.episode, 2);
  assert.equal(result.alternative?.title.name, 'Night Movie');
});
