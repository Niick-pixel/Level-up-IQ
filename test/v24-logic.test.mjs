// 2.4, logic: every puzzle can be solved, has one answer where it promises one, and the screen's own
// "solved" check accepts that answer and refuses an unfinished one.
import test from 'node:test';
import assert from 'node:assert/strict';
import { makeRng } from '../src/shared/rng.js';
import { scorePuzzle } from '../src/renderer/gym/games/_engine/puzzle.js';
import * as star from '../src/renderer/gym/games/star-battle/logic.js';
import * as hitori from '../src/renderer/gym/games/hitori/logic.js';
import * as heyawake from '../src/renderer/gym/games/heyawake/logic.js';
import * as nurikabe from '../src/renderer/gym/games/nurikabe/logic.js';
import { NURIKABE_7 } from '../src/renderer/gym/games/_data/nurikabe.js';
import * as shikaku from '../src/renderer/gym/games/shikaku/logic.js';
import * as link from '../src/renderer/gym/games/numberlink/logic.js';
import * as ships from '../src/renderer/gym/games/battleships/logic.js';
import * as yajilin from '../src/renderer/gym/games/yajilin/logic.js';
import * as killer from '../src/renderer/gym/games/killer-sudoku/logic.js';
import * as lights from '../src/renderer/gym/games/lights-out/logic.js';
import * as pegs from '../src/renderer/gym/games/peg-solitaire/logic.js';
import * as soko from '../src/renderer/gym/games/sokoban/logic.js';
import * as jugs from '../src/renderer/gym/games/water-jugs/logic.js';
import * as river from '../src/renderer/gym/games/river-crossing/logic.js';

const each = (id, fn, levels = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10], n = 2) => { for (const d of levels) for (let k = 0; k < n; k++) fn(makeRng(`${id} ${d} ${k}`), d, `${id} level ${d} seed ${k}`); };

test('star battle: one answer, accepted; same seed, same board', () => {
  each('star', (r, d, m) => { const p = star.generate(r, d); assert.equal(star.solutions(p.area, p.n, 3).length, 1, m); const s = new Array(p.n ** 2).fill(0); assert.ok(!star.solved(p, s)); p.stars.forEach((i) => { s[i] = 1; }); assert.ok(star.solved(p, s), m); assert.deepEqual(star.wrong(p, s), []); });
  assert.deepEqual(star.generate(makeRng('x'), 6), star.generate(makeRng('x'), 6));
});
test('hitori, heyawake and nurikabe: one answer, accepted', () => {
  each('hitori', (r, d, m) => { const p = hitori.generate(r, d); assert.deepEqual(hitori.solutions(p.num, p.n, 3), [p.shade], m); assert.ok(hitori.solved(p, p.shade) && !hitori.solved(p, p.shade.map(() => 0)), m); });
  each('hey', (r, d, m) => { const p = heyawake.generate(r, d); assert.equal(heyawake.solutions(p)?.length, 1, m); assert.ok(heyawake.solved(p, p.shade), m); assert.deepEqual(heyawake.wrong(p, p.shade), []); });
  each('nuri', (r, d, m) => { const p = nurikabe.generate(r, d); assert.equal(nurikabe.solutions(p.n, p.clue, 2)?.length, 1, m); assert.ok(nurikabe.solved(p, p.sea) && !nurikabe.solved(p, p.sea.map(() => 0)), m); });
});
test('the nurikabe bank: every board has exactly one answer', () => { assert.ok(NURIKABE_7.length >= 90); for (const b of NURIKABE_7) assert.equal(nurikabe.solutions(7, [...b].map(Number), 2)?.length, 1, b); });
test('shikaku: one way to cut it', () => each('shi', (r, d, m) => { const p = shikaku.generate(r, d); assert.equal(shikaku.solutions(p.n, p.clue, 3)?.length, 1, m); const s = p.own.map((k) => p.own.indexOf(k)); assert.ok(shikaku.solved(p, s), m); assert.deepEqual(shikaku.wrong(p, s), []); assert.ok(!shikaku.solved(p, s.map(() => -1))); }));
test('numberlink: the lines fill the grid; drawing, shortening and crossing', () => {
  each('link', (r, d, m) => { const p = link.generate(r, d); assert.equal(p.lines.flat().length, p.n ** 2, m); assert.equal(new Set(p.lines.flat()).size, p.n ** 2); assert.ok(link.solved(p, p.lines), m); let s = link.init(p); for (const l of p.lines) for (let i = 1; i < l.length; i++) s = link.step(p, s, l[i - 1], l[i]); assert.ok(link.solved(p, s), `${m}: can be drawn`); });
  const p = link.generate(makeRng('draw'), 3); const l = p.lines[0]; let s = link.step(p, link.init(p), l[0], l[1]); s = link.step(p, s, l[1], l[0]); assert.deepEqual(s[0], [l[0]], 'dragging back shortens'); assert.equal(link.step(p, s, l[0], l[0] + p.n * 3), null, 'only neighbours');
});
test('battleships: one fleet fits the counts', () => each('ships', (r, d, m) => { const p = ships.generate(r, d); assert.equal(ships.solutions(p)?.length, 1, m); assert.ok(ships.solved(p, p.ships), m); assert.ok(!ships.solved(p, p.given), m); assert.equal(p.ships.reduce((a, b) => a + b, 0), p.fleet.reduce((a, b) => a + b, 0)); }));
test('yajilin: one shading and one loop', () => each('yaj', (r, d, m) => { const p = yajilin.generate(r, d); assert.equal(yajilin.solutions(p.n, p.clues)?.length, 1, m); assert.ok(yajilin.solved(p, p), m); assert.ok(!yajilin.solved(p, { ...p, shade: p.shade.map(() => 0) }), m); }));
test('killer sudoku: cages add up, no repeats inside, one answer, fewer digits as it gets harder', () => {
  const shown = []; each('kill', (r, d, m) => { const p = killer.generate(r, d); assert.equal(p.cages.flatMap((c) => c.cells).length, 81); for (const c of p.cages) { const v = c.cells.map((i) => p.solution[i]); assert.equal(new Set(v).size, v.length, m); assert.equal(v.reduce((a, b) => a + b, 0), c.sum); } assert.equal(killer.solutions(p.cages, p.givens, 2, 30000)?.length, 1, m); shown[d] = p.givens.filter(Boolean).length; }, [1, 4, 7, 10], 1); assert.ok(shown[1] > shown[4] && shown[4] > shown[7]);
});
test('lights out: the shown number of presses works, and unsolvable patterns are recognised', () => { each('lamp', (r, d, m) => { const p = lights.generate(r, d); let s = p.lights; for (const i of p.press) s = lights.press(p.n, s, i); assert.ok(lights.solved(p, s), m); assert.equal(p.press.length, p.best); }); assert.equal(lights.solve(5, [1, ...new Array(24).fill(0)]), null); });
test('peg solitaire: the way back to one peg is legal', () => { each('peg', (r, d, m) => { const p = pegs.generate(r, d); assert.equal(pegs.left(p.pegs), pegs.pegsFor(d), m); if (!p.moves) return; let s = p.pegs; for (const j of p.moves) { assert.ok(pegs.jumps(s).some((x) => x.join() === j.join()), m); s = pegs.play(s, j); } assert.equal(pegs.left(s), 1, m); }); assert.equal(pegs.jumps(pegs.generate(makeRng('a'), 10).pegs).length, 4, 'four opening jumps on the full board'); });
test('sokoban: solvable, and the push count is the shortest', () => { each('soko', (r, d, m) => { const p = soko.generate(r, d); assert.equal(soko.fewest(p), p.pushes, m); assert.ok(p.pushes >= 2 && !soko.solved(p, soko.init(p)), m); }, [1, 3, 5, 7, 10], 2); const p = { w: 5, wall: [...'#####', ...'#   #', ...'#####'].map((c) => c === '#'), goals: [8], boxes: [7], me: 6 }; const s = soko.move(p, soko.init(p), 'right'); assert.ok(soko.solved(p, s)); assert.equal(soko.move(p, s, 'right'), null, 'a box can’t enter a wall'); });
test('water jugs: 5 and 3 make 4 in six steps; every puzzle can be done', () => { assert.equal(jugs.distances([5, 3])[4], 6); each('jug', (r, d, m) => { const p = jugs.generate(r, d); assert.equal(jugs.distances(p.jugs)[p.goal], p.best, m); assert.ok(p.best >= 2); }); });
test('river crossing: the classics take their known number of trips', () => { const want = { wolf: 7, fox: 7, hens2: 5, hens3: 11, guards3: 11, hens4: 9, hens5: 11, onerows: 13 }; for (const p of river.PUZZLES) { const n = river.fewest(p); assert.ok(n > 0, p.id); if (want[p.id]) assert.equal(n, want[p.id], p.id); } const p = river.PUZZLES[0]; assert.match(river.cross(p, { ...river.init(p), on: [0, 3] }).why, /goat/); assert.match(river.cross(p, { ...river.init(p), on: [1] }).why, /row/); });
test('puzzle scores: solving counts most, speed and few moves add to it', () => { const q = (o) => scorePuzzle({ solved: true, d: 5, seconds: 60, moves: 10, par: 120, ...o }).performance; assert.equal(scorePuzzle({ solved: false, d: 5 }).performance, 0); assert.ok(q({}) > q({ seconds: 900 })); assert.ok(q({ best: 10 }) > q({ best: 5 })); assert.ok(q({ checks: 3 }) < q({})); });
