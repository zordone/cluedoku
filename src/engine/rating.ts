import type { Cell } from './grid';
import {
  type Domains, type Problem, assign, basicPass, cellsOf, countOf, isSolved, lockedGroups, pairClues, removeCell,
  roomClues, singles,
} from './solver';
import { PEOPLE, type Rating, SUSPECTS } from './types';

/** Techniques from easiest to hardest. Costs are per step, and are the main tuning knobs. */
export const TECHNIQUES = [
  { name: 'Row and column exclusion', cost: 2 },
  { name: 'Clues linking two people', cost: 4 },
  { name: 'Room occupancy', cost: 5 },
  { name: 'Locked pairs', cost: 9 },
  { name: 'Locked triples', cost: 14 },
  { name: 'Short "what if"', cost: 16 },
  { name: 'Guessing', cost: 45 },
] as const;
const WHAT_IF = 5;
const GUESS = 6;

/** A "what if" counts as short when it breaks within this many passes of the basic techniques. */
const SHORT_PASSES = 1;

/** Raw effort to 0-100, piecewise linear. Measured over a large batch of generated puzzles. */
const SCALE: [raw: number, score: number][] = [[20, 0], [45, 20], [70, 40], [100, 60], [150, 80], [230, 100]];

/** Not capped at 100, so the generator can tell "just right" from "far too much work". */
export const toScore = (raw: number): number => {
  if (raw <= SCALE[0][0]) return 0;
  for (let i = 1; i < SCALE.length; i++) {
    const [x0, y0] = SCALE[i - 1];
    const [x1, y1] = SCALE[i];
    if (raw <= x1 || i === SCALE.length - 1) return y0 + ((raw - x0) / (x1 - x0)) * (y1 - y0);
  }
  return 100;
};

const breaks = (from: Domains, p: number, c: Cell, problem: Problem, deep: boolean): boolean => {
  const d = from.slice();
  assign(d, p, c);
  for (let pass = 0; deep || pass < SHORT_PASSES; pass++) {
    let n = basicPass(d, problem);
    if (n === 0 && deep) n = lockedGroups(d, 2) || lockedGroups(d, 3);
    if (n < 0) return true;
    if (n === 0) return false;
  }
  return false;
};

/** Refute candidates of the person where that is easiest. Returns whether anything was removed. */
const whatIf = (d: Domains, problem: Problem, deep: boolean): boolean => {
  const order = Array.from({ length: PEOPLE }, (_, p) => p)
    .filter((p) => countOf(d, p) > 1)
    .sort((x, y) => countOf(d, x) - countOf(d, y));
  for (const p of order) {
    const broken = cellsOf(d, p).filter((c) => breaks(d, p, c, problem, deep));
    if (broken.length) {
      broken.forEach((c) => removeCell(d, p, c));
      return true;
    }
  }
  return false;
};

/**
 * Solve like a person would, always using the easiest technique that makes progress.
 * With `stopAtGuess`, returns as soon as guessing turns out to be necessary (raw is then incomplete).
 */
export const rate = (problem: Problem, solution: readonly Cell[], stopAtGuess = false): Rating => {
  const d = problem.start.slice();
  const techniques = TECHNIQUES.map(() => 0);
  // Reading the clues: the more cells a clue leaves open, the more there is to keep track of.
  let raw = 0;
  for (let p = 0; p < SUSPECTS; p++) raw += Math.log2(Math.max(1, countOf(d, p)));

  while (!isSolved(d)) {
    const steps = [
      () => singles(d),
      () => pairClues(d, problem),
      () => roomClues(d, problem),
      () => lockedGroups(d, 2),
      () => lockedGroups(d, 3),
      () => (whatIf(d, problem, false) ? 1 : 0),
    ];
    let used = steps.findIndex((step) => step() > 0);
    if (used < 0) {
      used = GUESS;
      if (stopAtGuess) {
        techniques[GUESS]++;
        break;
      }
      if (!whatIf(d, problem, true)) {
        // Not even a full contradiction chain helps: a person would have to pick and hope.
        const p = Array.from({ length: PEOPLE }, (_, i) => i)
          .filter((i) => countOf(d, i) > 1)
          .sort((x, y) => countOf(d, x) - countOf(d, y))[0];
        assign(d, p, solution[p]);
        raw += TECHNIQUES[GUESS].cost;
      }
    }
    // Reusing a hard technique gets a little easier each time.
    raw += TECHNIQUES[used].cost * (used >= WHAT_IF ? Math.max(0.5, 1 - techniques[used] * 0.1) : 1);
    techniques[used]++;
  }
  return { raw, score: Math.min(100, Math.round(toScore(raw))), needsGuessing: techniques[GUESS] > 0, techniques };
};
