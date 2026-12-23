import { meta, generate } from './logic.js';
import { piecesGame } from '../_engine/pieces.js';

export { meta };
export const game = piecesGame({ meta, make: generate, par: (p) => p.pieces.length ** 1.5 * 9 });
export const start = game.start;
