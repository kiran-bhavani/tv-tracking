import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildYouTubeSearchQuery,
  formatSecondsToDuration,
  parseIsoDurationSeconds,
  scoreMovieCandidate,
  scorePlaylistCandidate,
} from './youtubeLinks.ts';

test('parseIsoDurationSeconds and formatSecondsToDuration handle hours and minutes', () => {
  assert.equal(parseIsoDurationSeconds('PT2H14M5S'), 8045);
  assert.equal(parseIsoDurationSeconds('PT42M10S'), 2530);
  assert.equal(formatSecondsToDuration(8045), '2h 14m');
  assert.equal(formatSecondsToDuration(2530), '42:10');
});

test('buildYouTubeSearchQuery includes language and subtitle mode', () => {
  const q = buildYouTubeSearchQuery({
    title: 'Kurulus Osman',
    mediaType: 'tv',
    language: 'ur',
    mode: 'dub',
  });
  assert.match(q, /kurulus osman full episodes urdu dubbed/i);

  const subQ = buildYouTubeSearchQuery({
    title: 'Dirilis Ertugrul',
    mediaType: 'tv',
    language: 'original',
    originalLanguage: 'tr',
    mode: 'sub',
  });
  assert.match(subQ, /english subtitles/i);
});

test('scoreMovieCandidate rejects short trailers and rewards full HD captioned movie', () => {
  const trailer = scoreMovieCandidate({
    candidateTitle: 'Interstellar Official Trailer',
    durationSeconds: 180,
    hasCaptions: true,
    isHd: true,
    title: 'Interstellar',
    year: '2014',
    runtimeMinutes: 169,
    language: 'en',
    mode: 'any',
  });
  assert.equal(trailer.accepted, false);

  const full = scoreMovieCandidate({
    candidateTitle: 'Interstellar (2014) Full Movie HD',
    durationSeconds: 169 * 60,
    hasCaptions: true,
    isHd: true,
    title: 'Interstellar',
    year: '2014',
    runtimeMinutes: 169,
    language: 'en',
    mode: 'sub',
  });
  assert.equal(full.accepted, true);
  assert.ok(full.score >= 70);
  assert.match(full.reason, /CC/);
});

test('scorePlaylistCandidate rewards split dubbed Turkish dizi playlists (2x-3x episodes)', () => {
  const splitDub = scorePlaylistCandidate({
    candidateTitle: 'Ertugrul Ghazi Urdu Dubbed Full Episodes',
    itemCount: 448,
    title: 'Dirilis Ertugrul',
    originalTitle: 'Ertugrul Ghazi',
    episodeCount: 150,
    averageRuntimeMinutes: 120,
    language: 'ur',
    mode: 'dub',
  });
  assert.equal(splitDub.accepted, true);
  assert.match(splitDub.reason, /Split\/Dubbed cut/);
});
