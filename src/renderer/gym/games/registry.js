// Every game in the catalog. Metadata (and small pure logic) loads up front; each game's UI
// module loads only when you open it, so the app starts fast.
import { meta as mentalMath } from './mental-math/logic.js';
import { meta as stroop } from './stroop/logic.js';
import { meta as nback } from './nback/logic.js';
import { meta as schulte } from './schulte/logic.js';
import { meta as wordLadder } from './word-ladder/logic.js';
import { meta as zebra } from './zebra/logic.js';
import { meta as knights } from './knights/logic.js';
import { meta as mastermind } from './mastermind/logic.js';
import { meta as hanoi } from './hanoi/logic.js';
import { meta as syllogism } from './syllogism/logic.js';
import { meta as fallacy } from './fallacy/logic.js';
import { meta as countdownNumbers } from './countdown-numbers/logic.js';
import { meta as game24 } from './game-24/logic.js';
import { meta as fermi } from './fermi/logic.js';
import { meta as sequences } from './sequences/logic.js';
import { meta as kakuro } from './kakuro/logic.js';
import { meta as probability } from './probability/logic.js';
import { meta as magnitude } from './magnitude/logic.js';
import { meta as higherLower } from './higher-lower/logic.js';
import { meta as countdownLetters } from './countdown-letters/logic.js';
import { meta as anagram } from './anagram/logic.js';
import { meta as wordle } from './wordle/logic.js';
import { meta as cryptogram } from './cryptogram/logic.js';
import { meta as crossword } from './crossword/logic.js';
import { meta as etymology } from './etymology/logic.js';
import { meta as digitSpan } from './digit-span/logic.js';
import { meta as corsi } from './corsi/logic.js';
import { meta as cardPairs } from './card-pairs/logic.js';
import { meta as kimsGame } from './kims-game/logic.js';
import { meta as memoryPalace } from './memory-palace/logic.js';
import { meta as yesterday } from './yesterday/logic.js';
import { meta as flanker } from './flanker/logic.js';
import { meta as goNoGo } from './go-no-go/logic.js';
import { meta as reactionTime } from './reaction-time/logic.js';
import { meta as visualSearch } from './visual-search/logic.js';
import { meta as rsvp } from './rsvp/logic.js';
import { meta as mentalRotation } from './mental-rotation/logic.js';
import { meta as fifteen } from './fifteen/logic.js';
import { meta as rushHour } from './rush-hour/logic.js';
import { meta as mapQuiz } from './map-quiz/logic.js';
import { meta as chessPuzzles } from './chess-puzzles/logic.js';
import { meta as chessEngine } from './chess-engine/logic.js';
import { meta as connectFour } from './connect-four/logic.js';
import { meta as nim } from './nim/logic.js';
import { meta as trivia } from './trivia/logic.js';
import { meta as guessArticle } from './guess-article/logic.js';
import { meta as chronology } from './chronology/logic.js';
import { meta as flags } from './flags/logic.js';
import { meta as capitals } from './capitals/logic.js';
import { meta as explainBack } from './explain-back/logic.js';
import { meta as steelman } from './steelman/logic.js';
import { meta as firstPrinciples } from './first-principles/logic.js';
import { meta as noAiChallenge } from './no-ai-challenge/logic.js';
import { meta as riddles } from './riddles/logic.js';
import { meta as situationPuzzles } from './situation-puzzles/logic.js';
import { meta as rebus } from './rebus/logic.js';
import { meta as artQuiz } from './art-quiz/logic.js';
import { meta as speciesQuiz } from './species-quiz/logic.js';
import { meta as apodQuiz } from './apod-quiz/logic.js';
import { meta as taskSwitch } from './task-switch/logic.js';
import { meta as dotCompare } from './dot-compare/logic.js';
import { meta as trailMaking } from './trail-making/logic.js';
import { meta as simon } from './simon/logic.js';
import { meta as setGame } from './set-game/logic.js';
import { meta as remoteAssociates } from './remote-associates/logic.js';
import { meta as sudoku } from './sudoku/logic.js';
import { meta as reversi } from './reversi/logic.js';
import { meta as checkers } from './checkers/logic.js';
import { meta as mancala } from './mancala/logic.js';
import { meta as killerSudoku } from './killer-sudoku/logic.js';
import { meta as starBattle } from './star-battle/logic.js';
import { meta as nurikabe } from './nurikabe/logic.js';
import { meta as hitori } from './hitori/logic.js';
import { meta as shikaku } from './shikaku/logic.js';
import { meta as numberlink } from './numberlink/logic.js';
import { meta as battleships } from './battleships/logic.js';
import { meta as yajilin } from './yajilin/logic.js';
import { meta as heyawake } from './heyawake/logic.js';
import { meta as sokoban } from './sokoban/logic.js';
import { meta as lightsOut } from './lights-out/logic.js';
import { meta as pegSolitaire } from './peg-solitaire/logic.js';
import { meta as riverCrossing } from './river-crossing/logic.js';
import { meta as waterJugs } from './water-jugs/logic.js';
import { meta as twenty48 } from './twenty48/logic.js';
import { meta as magicSquares } from './magic-squares/logic.js';
import { meta as numberPyramid } from './number-pyramid/logic.js';
import { meta as brokenCalculator } from './broken-calculator/logic.js';
import { meta as percentSprint } from './percent-sprint/logic.js';
import { meta as fractionDuel } from './fraction-duel/logic.js';
import { meta as primeOrNot } from './prime-or-not/logic.js';
import { meta as guessAngle } from './guess-angle/logic.js';
import { meta as makeChange } from './make-change/logic.js';
import { meta as tangram } from './tangram/logic.js';
import { meta as pentominoes } from './pentominoes/logic.js';
import { meta as blockFit } from './block-fit/logic.js';
import { meta as jigsaw } from './jigsaw/logic.js';
import { meta as laserMirrors } from './laser-mirrors/logic.js';
import { meta as paperFolding } from './paper-folding/logic.js';
import { meta as cubeNets } from './cube-nets/logic.js';
import { meta as crossSections } from './cross-sections/logic.js';
import { meta as namesFaces } from './names-faces/logic.js';
import { meta as shoppingList } from './shopping-list/logic.js';
import { meta as storyRecall } from './story-recall/logic.js';
import { meta as whatChanged } from './what-changed/logic.js';
import { meta as melodyMemory } from './melody-memory/logic.js';
import { meta as darkPath } from './dark-path/logic.js';
import { meta as orderScenes } from './order-scenes/logic.js';
import { meta as whereWasIt } from './where-was-it/logic.js';
import { meta as trackDots } from './track-dots/logic.js';
import { meta as oddOneOut } from './odd-one-out/logic.js';
import { meta as stopSignal } from './stop-signal/logic.js';
import { meta as tenSeconds } from './ten-seconds/logic.js';
import { meta as rhythmTap } from './rhythm-tap/logic.js';
import { meta as hueSort } from './hue-sort/logic.js';
import { meta as doubleTask } from './double-task/logic.js';
import { meta as countCrowd } from './count-crowd/logic.js';
import { meta as wordSearch } from './word-search/logic.js';
import { meta as spellingHive } from './spelling-hive/logic.js';
import { meta as letterGrid } from './letter-grid/logic.js';
import { meta as hangman } from './hangman/logic.js';
import { meta as wordGroups } from './word-groups/logic.js';
import { meta as synonymSprint } from './synonym-sprint/logic.js';
import { meta as sentenceScramble } from './sentence-scramble/logic.js';
import { meta as idioms } from './idioms/logic.js';
import { meta as spotTypo } from './spot-typo/logic.js';
import { meta as spanishPairs } from './spanish-pairs/logic.js';
import { meta as go9 } from './go9/logic.js';
import { meta as gomoku } from './gomoku/logic.js';
import { meta as hex } from './hex/logic.js';
import { meta as dotsBoxes } from './dots-boxes/logic.js';
import { meta as ultimateTtt } from './ultimate-ttt/logic.js';
import { meta as morris } from './morris/logic.js';
import { meta as battleship } from './battleship/logic.js';
import { meta as quarto } from './quarto/logic.js';
import { meta as backgammon } from './backgammon/logic.js';
import { meta as foxHounds } from './fox-hounds/logic.js';
import { meta as freecell } from './freecell/logic.js';
import { meta as klondike } from './klondike/logic.js';
import { meta as countryShapes } from './country-shapes/logic.js';
import { meta as elements } from './elements/logic.js';
import { meta as bonesOrgans } from './bones-organs/logic.js';
import { meta as constellations } from './constellations/logic.js';
import { meta as inventors } from './inventors/logic.js';
import { meta as currencies } from './currencies/logic.js';
import { meta as worldLanguages } from './world-languages/logic.js';
import { meta as landmarks } from './landmarks/logic.js';
import { meta as howSure } from './how-sure/logic.js';
import { meta as spotBias } from './spot-bias/logic.js';
import { meta as fiveWhys } from './five-whys/logic.js';
import { meta as preMortem } from './pre-mortem/logic.js';
import { meta as thoughtExperiments } from './thought-experiments/logic.js';
import { meta as decisionLab } from './decision-lab/logic.js';
import { TATHAM } from './tatham/logic.js';

const G = (meta, load) => ({ meta, load });

export const GAMES = [
  // attention and speed
  G(stroop, () => import('./stroop/index.js')),
  G(schulte, () => import('./schulte/index.js')),
  G(flanker, () => import('./flanker/index.js')),
  G(goNoGo, () => import('./go-no-go/index.js')),
  G(reactionTime, () => import('./reaction-time/index.js')),
  G(visualSearch, () => import('./visual-search/index.js')),
  G(rsvp, () => import('./rsvp/index.js')),
  G(taskSwitch, () => import('./task-switch/index.js')),
  G(trailMaking, () => import('./trail-making/index.js')),
  G(setGame, () => import('./set-game/index.js')),
  G(trackDots, () => import('./track-dots/index.js')),
  G(oddOneOut, () => import('./odd-one-out/index.js')),
  G(stopSignal, () => import('./stop-signal/index.js')),
  G(tenSeconds, () => import('./ten-seconds/index.js')),
  G(rhythmTap, () => import('./rhythm-tap/index.js')),
  G(hueSort, () => import('./hue-sort/index.js')),
  G(doubleTask, () => import('./double-task/index.js')),
  G(countCrowd, () => import('./count-crowd/index.js')),
  // memory
  G(nback, () => import('./nback/index.js')),
  G(digitSpan, () => import('./digit-span/index.js')),
  G(corsi, () => import('./corsi/index.js')),
  G(cardPairs, () => import('./card-pairs/index.js')),
  G(kimsGame, () => import('./kims-game/index.js')),
  G(memoryPalace, () => import('./memory-palace/index.js')),
  G(yesterday, () => import('./yesterday/index.js')),
  G(simon, () => import('./simon/index.js')),
  G(namesFaces, () => import('./names-faces/index.js')),
  G(shoppingList, () => import('./shopping-list/index.js')),
  G(storyRecall, () => import('./story-recall/index.js')),
  G(whatChanged, () => import('./what-changed/index.js')),
  G(melodyMemory, () => import('./melody-memory/index.js')),
  G(darkPath, () => import('./dark-path/index.js')),
  G(orderScenes, () => import('./order-scenes/index.js')),
  G(whereWasIt, () => import('./where-was-it/index.js')),
  // math
  G(mentalMath, () => import('./mental-math/index.js')),
  G(countdownNumbers, () => import('./countdown-numbers/index.js')),
  G(game24, () => import('./game-24/index.js')),
  G(fermi, () => import('./fermi/index.js')),
  G(sequences, () => import('./sequences/index.js')),
  G(kakuro, () => import('./kakuro/index.js')),
  G(probability, () => import('./probability/index.js')),
  G(dotCompare, () => import('./dot-compare/index.js')),
  G(twenty48, () => import('./twenty48/index.js')),
  G(magicSquares, () => import('./magic-squares/index.js')),
  G(numberPyramid, () => import('./number-pyramid/index.js')),
  G(brokenCalculator, () => import('./broken-calculator/index.js')),
  G(percentSprint, () => import('./percent-sprint/index.js')),
  G(fractionDuel, () => import('./fraction-duel/index.js')),
  G(primeOrNot, () => import('./prime-or-not/index.js')),
  G(guessAngle, () => import('./guess-angle/index.js')),
  G(makeChange, () => import('./make-change/index.js')),
  // logic
  G(sudoku, () => import('./sudoku/index.js')),
  G(zebra, () => import('./zebra/index.js')),
  G(knights, () => import('./knights/index.js')),
  G(mastermind, () => import('./mastermind/index.js')),
  G(hanoi, () => import('./hanoi/index.js')),
  G(syllogism, () => import('./syllogism/index.js')),
  G(fallacy, () => import('./fallacy/index.js')),
  G(killerSudoku, () => import('./killer-sudoku/index.js')),
  G(starBattle, () => import('./star-battle/index.js')),
  G(nurikabe, () => import('./nurikabe/index.js')),
  G(hitori, () => import('./hitori/index.js')),
  G(shikaku, () => import('./shikaku/index.js')),
  G(numberlink, () => import('./numberlink/index.js')),
  G(battleships, () => import('./battleships/index.js')),
  G(yajilin, () => import('./yajilin/index.js')),
  G(heyawake, () => import('./heyawake/index.js')),
  G(sokoban, () => import('./sokoban/index.js')),
  G(lightsOut, () => import('./lights-out/index.js')),
  G(pegSolitaire, () => import('./peg-solitaire/index.js')),
  G(riverCrossing, () => import('./river-crossing/index.js')),
  G(waterJugs, () => import('./water-jugs/index.js')),
  // language
  G(wordLadder, () => import('./word-ladder/index.js')),
  G(countdownLetters, () => import('./countdown-letters/index.js')),
  G(anagram, () => import('./anagram/index.js')),
  G(wordle, () => import('./wordle/index.js')),
  G(cryptogram, () => import('./cryptogram/index.js')),
  G(crossword, () => import('./crossword/index.js')),
  G(etymology, () => import('./etymology/index.js')),
  G(remoteAssociates, () => import('./remote-associates/index.js')),
  G(wordSearch, () => import('./word-search/index.js')),
  G(spellingHive, () => import('./spelling-hive/index.js')),
  G(letterGrid, () => import('./letter-grid/index.js')),
  G(hangman, () => import('./hangman/index.js')),
  G(wordGroups, () => import('./word-groups/index.js')),
  G(synonymSprint, () => import('./synonym-sprint/index.js')),
  G(sentenceScramble, () => import('./sentence-scramble/index.js')),
  G(idioms, () => import('./idioms/index.js')),
  G(spotTypo, () => import('./spot-typo/index.js')),
  G(spanishPairs, () => import('./spanish-pairs/index.js')),
  // spatial
  G(mentalRotation, () => import('./mental-rotation/index.js')),
  G(fifteen, () => import('./fifteen/index.js')),
  G(rushHour, () => import('./rush-hour/index.js')),
  G(mapQuiz, () => import('./map-quiz/index.js')),
  G(tangram, () => import('./tangram/index.js')),
  G(pentominoes, () => import('./pentominoes/index.js')),
  G(blockFit, () => import('./block-fit/index.js')),
  G(jigsaw, () => import('./jigsaw/index.js')),
  G(laserMirrors, () => import('./laser-mirrors/index.js')),
  G(paperFolding, () => import('./paper-folding/index.js')),
  G(cubeNets, () => import('./cube-nets/index.js')),
  G(crossSections, () => import('./cross-sections/index.js')),
  // strategy
  G(chessPuzzles, () => import('./chess-puzzles/index.js')),
  G(chessEngine, () => import('./chess-engine/index.js')),
  G(connectFour, () => import('./connect-four/index.js')),
  G(nim, () => import('./nim/index.js')),
  G(reversi, () => import('./reversi/index.js')),
  G(checkers, () => import('./checkers/index.js')),
  G(mancala, () => import('./mancala/index.js')),
  G(go9, () => import('./go9/index.js')),
  G(gomoku, () => import('./gomoku/index.js')),
  G(hex, () => import('./hex/index.js')),
  G(dotsBoxes, () => import('./dots-boxes/index.js')),
  G(ultimateTtt, () => import('./ultimate-ttt/index.js')),
  G(morris, () => import('./morris/index.js')),
  G(battleship, () => import('./battleship/index.js')),
  G(quarto, () => import('./quarto/index.js')),
  G(backgammon, () => import('./backgammon/index.js')),
  G(foxHounds, () => import('./fox-hounds/index.js')),
  G(freecell, () => import('./freecell/index.js')),
  G(klondike, () => import('./klondike/index.js')),
  // knowledge
  G(magnitude, () => import('./magnitude/index.js')),
  G(higherLower, () => import('./higher-lower/index.js')),
  G(trivia, () => import('./trivia/index.js')),
  G(guessArticle, () => import('./guess-article/index.js')),
  G(chronology, () => import('./chronology/index.js')),
  G(flags, () => import('./flags/index.js')),
  G(capitals, () => import('./capitals/index.js')),
  G(artQuiz, () => import('./art-quiz/index.js')),
  G(speciesQuiz, () => import('./species-quiz/index.js')),
  G(apodQuiz, () => import('./apod-quiz/index.js')),
  G(countryShapes, () => import('./country-shapes/index.js')),
  G(elements, () => import('./elements/index.js')),
  G(bonesOrgans, () => import('./bones-organs/index.js')),
  G(constellations, () => import('./constellations/index.js')),
  G(inventors, () => import('./inventors/index.js')),
  G(currencies, () => import('./currencies/index.js')),
  G(worldLanguages, () => import('./world-languages/index.js')),
  G(landmarks, () => import('./landmarks/index.js')),
  // deep thinking
  G(explainBack, () => import('./explain-back/index.js')),
  G(steelman, () => import('./steelman/index.js')),
  G(firstPrinciples, () => import('./first-principles/index.js')),
  G(noAiChallenge, () => import('./no-ai-challenge/index.js')),
  G(howSure, () => import('./how-sure/index.js')),
  G(spotBias, () => import('./spot-bias/index.js')),
  G(fiveWhys, () => import('./five-whys/index.js')),
  G(preMortem, () => import('./pre-mortem/index.js')),
  G(thoughtExperiments, () => import('./thought-experiments/index.js')),
  G(decisionLab, () => import('./decision-lab/index.js')),
  // riddles and lateral thinking
  G(riddles, () => import('./riddles/index.js')),
  G(situationPuzzles, () => import('./situation-puzzles/index.js')),
  G(rebus, () => import('./rebus/index.js')),
  // Simon Tatham's Portable Puzzle Collection
  ...TATHAM.map((t) => G(t.meta, () => import('./tatham/index.js'))),
];

export const byId = (id) => GAMES.find((g) => g.meta.id === id) || null;

export function searchGames(query) {
  const q = query.trim().toLowerCase();
  if (!q) return [];
  return GAMES.filter(({ meta }) =>
    meta.name.toLowerCase().includes(q) || meta.id.includes(q) || meta.skills.some((s) => s.startsWith(q)));
}
