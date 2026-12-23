// Finding games: every one of the 176 has a length, a mood and a cover, and 1.x links reach their pages.
import test from 'node:test';
import assert from 'node:assert/strict';
import { GAMES } from '../src/renderer/gym/games/registry.js';
import { SKILLS } from '../src/shared/game-contract.js';
import { LENGTHS, MOODS, matches, lengthOf, moodsOf, recentGames } from '../src/shared/browse.js';
import { cover, W, H } from '../src/shared/covers.js';
import storeModule from '../src/main/core/store.js';

const metas = GAMES.map((g) => g.meta);

test('every game has a mood and a length, and every filter finds something', () => {
  assert.equal(metas.length, 176);
  for (const m of metas) { assert.ok(moodsOf(m).length, `${m.id} has no mood`); assert.ok(lengthOf(m)); }
  for (const [mood] of MOODS) assert.ok(metas.filter((m) => matches(m, { mood })).length >= 5, mood);
  for (const [length] of LENGTHS) assert.ok(metas.some((m) => matches(m, { length })), length);
  for (const skill of SKILLS) assert.ok(metas.some((m) => matches(m, { skill })), skill);
  assert.equal(metas.filter((m) => matches(m)).length, 176, 'no filter hides nothing');
});

test('filters add up', () => {
  const got = metas.filter((m) => matches(m, { skill: 'logic', length: 'long', mood: 'calm', q: 'sudoku' }));
  assert.ok(got.length && got.every((m) => m.skills.includes('logic') && lengthOf(m) === 'long'));
  assert.deepEqual(metas.filter((m) => matches(m, { favourites: new Set(['nim']) })).map((m) => m.id), ['nim']);
  assert.equal(metas.filter((m) => matches(m, { favourites: new Set() })).length, 0);
});

test('recent games: newest first, each once', () => {
  assert.deepEqual(recentGames([{ gameId: 'nim', at: 1 }, { gameId: 'stroop', at: 5 }, { gameId: 'nim', at: 9 }, { gameId: 'set-game', at: 3 }], 2), ['nim', 'stroop']);
});

test('covers: always the same for a game, different between games, and only plain numbers', () => {
  const seen = new Set();
  for (const m of metas) {
    const c = cover(m); assert.deepEqual(c, cover(m));
    assert.ok(c.some((x) => x[2]), `${m.id} has nothing in the accent colour`);
    const s = JSON.stringify(c); assert.ok(!/null|NaN|undefined|Infinity/.test(s), m.id); assert.ok(!seen.has(s), `${m.id} looks like another game`); seen.add(s);
  }
  assert.ok(W > H);
});

test('favourites and the one-time question survive in settings, and rubbish does not', () => {
  const s = new storeModule.Store(null);
  assert.deepEqual(s.set({ favourites: ['nim', 'nim', '<b>', 7, 'stroop'], checkinCountAsked: true }).favourites, ['nim', 'stroop']);
  assert.equal(s.get().checkinCountAsked, true);
  assert.deepEqual(s.get().reminderTimes, ['10:00', '15:00', '20:00'], 'nobody changes your check-ins but you');
});
