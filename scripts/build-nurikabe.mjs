// Finds 7 by 7 Nurikabe boards with exactly one answer: node scripts/build-nurikabe.mjs SECONDS SEED
// Prints "steps board" lines; more steps means harder. The bank is src/renderer/gym/games/_data/nurikabe.js.
import { makeRng } from '../src/shared/rng.js';
import { draft, solutions } from '../src/renderer/gym/games/nurikabe/logic.js';

const until = Date.now() + Number(process.argv[2] || 60) * 1000; const rng = makeRng(`bank ${process.argv[3] || 1}`);
while (Date.now() < until) {
  const clue = draft(rng, 7, rng.int(5, 8)); if (solutions(7, clue, 2, 800)?.length !== 1) continue;
  let steps = 1; while (!solutions(7, clue, 2, steps)) steps = Math.ceil(steps * 1.3) + 1; console.log(steps, clue.join(''));
}
