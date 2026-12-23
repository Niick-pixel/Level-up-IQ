// Finding a game: by skill, by how long it takes, and by what you're in the mood for.
// Pure: test/gym-browse.test.mjs checks that every game can be found each way.
import { estimateSec } from './mix-plan.js';

export const LENGTHS = [['quick', 'Under 2 min', 0, 120], ['medium', '2 to 5 min', 120, 300], ['long', 'Over 5 min', 300, Infinity]];
export const MOODS = [
  ['awake', 'Wake me up'], ['calm', 'Something calm'], ['play', 'Just for fun'], ['push', 'Challenge me'],
  ['curious', 'Teach me something'], ['think', 'Think it over'], ['versus', 'Beat someone'],
];
const IN = {
  awake: 'stroop schulte flanker go-no-go reaction-time visual-search rsvp task-switch trail-making dot-compare mental-math simon higher-lower nback',
  calm: 'sudoku card-pairs kims-game fifteen memory-palace crossword hanoi mastermind word-ladder',
  play: 'anagram wordle countdown-letters rebus card-pairs simon connect-four word-ladder set-game game-24 flags higher-lower trivia riddles',
  push: 'nback digit-span corsi zebra knights kakuro countdown-numbers game-24 sequences cryptogram remote-associates mental-rotation rush-hour set-game probability syllogism chess-puzzles tatham-keen tatham-towers tatham-unequal tatham-loopy tatham-undead tatham-mines tatham-pearl tatham-magnets tatham-bridges',
  curious: 'trivia flags capitals chronology guess-article magnitude art-quiz species-quiz apod-quiz map-quiz etymology yesterday',
  think: 'explain-back steelman first-principles no-ai-challenge riddles situation-puzzles fallacy fermi probability',
  versus: 'chess-engine connect-four nim reversi checkers mancala',
};
const SETS = Object.fromEntries(Object.entries(IN).map(([m, ids]) => [m, new Set(ids.split(' '))]));

export const moodsOf = (meta) => MOODS.map(([m]) => m).filter((m) => SETS[m].has(meta.id) || (m === 'calm' && meta.id.startsWith('tatham-')));
export const lengthOf = (meta) => { const s = estimateSec(meta); return LENGTHS.find(([, , lo, hi]) => s >= lo && s < hi)[0]; };
export const minutesOf = (meta) => { const s = estimateSec(meta); return s < 90 ? 'About a minute' : `About ${Math.round(s / 60)} min`; };

/** @param {{ q?, skill?, length?, mood?, favourites?: Set|null }} f  empty values mean "any" */
export function matches(meta, { q = '', skill = '', length = '', mood = '', favourites = null } = {}) {
  if (skill && !meta.skills.includes(skill)) return false;
  if (length && lengthOf(meta) !== length) return false;
  if (mood && !moodsOf(meta).includes(mood)) return false;
  if (favourites && !favourites.has(meta.id)) return false;
  const text = `${meta.name} ${meta.blurb} ${meta.skills.join(' ')}`.toLowerCase();
  return q.toLowerCase().split(/\s+/).filter(Boolean).every((w) => text.includes(w));
}

/** The last different games you played, newest first. history: [{ gameId, at }] in any order. */
export function recentGames(history, n = 6) {
  const last = new Map();
  for (const x of history) if (x.at > (last.get(x.gameId) ?? 0)) last.set(x.gameId, x.at);
  return [...last].sort((a, b) => b[1] - a[1]).slice(0, n).map(([id]) => id);
}
