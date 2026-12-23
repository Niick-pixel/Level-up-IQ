import { meta, makeQuestions, seconds } from './logic.js';
import { quizGame } from '../_engine/quiz.js';

export { meta };
export const game = quizGame({ meta, makeQuestions, secondsPerQuestion: seconds });
export const start = game.start;
