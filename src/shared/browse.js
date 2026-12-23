// Finding a game: by skill, by how long it takes, and by what you're in the mood for.
// Pure: test/gym-browse.test.mjs checks that every game can be found each way.
import { estimateSec } from './mix-plan.js';

export const LENGTHS = [['quick', 'Under 2 min', 0, 120], ['medium', '2 to 5 min', 120, 300], ['long', 'Over 5 min', 300, Infinity]];
export const MOODS = [
  ['awake', 'Wake me up'], ['calm', 'Something calm'], ['play', 'Just for fun'], ['push', 'Challenge me'],
  ['curious', 'Teach me something'], ['think', 'Think it over'], ['versus', 'Beat someone'],
];
const IN = {
  awake: 'stroop schulte flanker go-no-go reaction-time visual-search rsvp task-switch trail-making dot-compare mental-math simon higher-lower nback track-dots odd-one-out stop-signal ten-seconds rhythm-tap double-task count-crowd fraction-duel prime-or-not synonym-sprint melody-memory make-change percent-sprint',
  calm: 'sudoku card-pairs kims-game fifteen memory-palace crossword hanoi mastermind word-ladder hue-sort jigsaw freecell klondike twenty48 word-search shikaku nurikabe hitori numberlink battleships yajilin heyawake killer-sudoku star-battle peg-solitaire tangram sentence-scramble constellations',
  play: 'anagram wordle countdown-letters rebus card-pairs simon connect-four word-ladder set-game game-24 flags higher-lower trivia riddles twenty48 spelling-hive letter-grid hangman word-groups shopping-list names-faces what-changed order-scenes where-was-it dark-path guess-angle ultimate-ttt dots-boxes lights-out rhythm-tap klondike block-fit melody-memory ten-seconds',
  push: 'nback digit-span corsi zebra knights kakuro countdown-numbers game-24 sequences cryptogram remote-associates mental-rotation rush-hour set-game probability syllogism chess-puzzles tatham-keen tatham-towers tatham-unequal tatham-loopy tatham-undead tatham-mines tatham-pearl tatham-magnets tatham-bridges killer-sudoku star-battle magic-squares number-pyramid broken-calculator sokoban river-crossing water-jugs pentominoes laser-mirrors paper-folding cube-nets cross-sections go9 double-task story-recall freecell lights-out word-groups heyawake',
  curious: 'trivia flags capitals chronology guess-article magnitude art-quiz species-quiz apod-quiz map-quiz etymology yesterday country-shapes elements bones-organs constellations inventors currencies world-languages landmarks idioms spanish-pairs spot-typo story-recall how-sure spot-bias',
  think: 'explain-back steelman first-principles no-ai-challenge riddles situation-puzzles fallacy fermi probability how-sure spot-bias five-whys pre-mortem thought-experiments decision-lab',
  versus: 'chess-engine connect-four nim reversi checkers mancala go9 gomoku hex dots-boxes ultimate-ttt morris battleship quarto backgammon fox-hounds',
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
