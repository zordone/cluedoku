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
  // Suppose somebody is in a cell, and rule it out if that leads to a contradiction. One round is one person.
  { name: 'What if', cost: 8 },
] as const;
export const WHAT_IF = 5;
/** On top of that, for each cell to try before one breaks. Dead ends are what makes these tedious. */
const TRY_COST = 0.4;

/** How much "what if" a puzzle can ask for. */
export interface Limits {
  /** The most rounds, and how many there should be at least. */
  rounds: number;
  wanted: number;
  /** The longest chain of deductions from a wrong cell to the contradiction. */
  steps: number;
}
/** The first difficulties with short and with longer chains. */
export const SHORT_FROM = 51;
export const LONG_FROM = 76;
export const limitsFor = (difficulty: number): Limits => (difficulty < SHORT_FROM ? { rounds: 0, wanted: 0, steps: 0 } : {
  rounds: Math.ceil((difficulty - 50) / 10),
  wanted: Math.floor((difficulty - 50) / 12.5),
  steps: difficulty < LONG_FROM ? 3 : 5,
});

/** Raw effort to 0-100, piecewise linear. Measured over a large batch of generated puzzles. */
const SCALE: [raw: number, score: number][] = [[20, 0], [45, 20], [57.5, 30], [90, 50], [160, 100]];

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

/** Does putting p in this cell lead to a contradiction within this many passes of the basic techniques? */
const breaks = (from: Domains, p: number, c: Cell, problem: Problem, passes: number): boolean => {
  const d = from.slice();
  assign(d, p, c);
  for (let pass = 0; pass < passes; pass++) {
    const n = basicPass(d, problem);
    if (n <= 0) return n < 0;
  }
  return false;
};

/** Rule out cells of the person where that is easiest. Returns how many cells it took to try, or 0 if nothing breaks. */
const whatIf = (d: Domains, problem: Problem, passes: number): number => {
  const order = Array.from({ length: PEOPLE }, (_, p) => p)
    .filter((p) => countOf(d, p) > 1)
    .sort((x, y) => countOf(d, x) - countOf(d, y));
  let tried = 0;
  for (const p of order) {
    const cells = cellsOf(d, p);
    tried += cells.length;
    const broken = cells.filter((c) => breaks(d, p, c, problem, passes));
    if (broken.length) {
      broken.forEach((c) => removeCell(d, p, c));
      return tried;
    }
  }
  return 0;
};

/**
 * Solve like a person would, always using the easiest technique that makes progress.
 * If that takes more than the limits allow, returns how much is still open instead.
 */
export const rate = (problem: Problem, limits: Limits): Rating | number => {
  const d = problem.start.slice();
  const techniques = TECHNIQUES.map(() => 0);
  // Reading the clues: the more cells a clue leaves open, the more there is to keep track of.
  let raw = 0;
  for (let p = 0; p < SUSPECTS; p++) raw += Math.log2(Math.max(1, countOf(d, p)));

  const direct = [
    () => singles(d),
    () => pairClues(d, problem),
    () => roomClues(d, problem),
    () => lockedGroups(d, 2),
    () => lockedGroups(d, 3),
  ];
  while (!isSolved(d)) {
    let used = direct.findIndex((step) => step() > 0);
    if (used < 0) {
      used = WHAT_IF;
      const tried = techniques[WHAT_IF] < limits.rounds ? whatIf(d, problem, limits.steps > 3 ? 2 : 1) : 0;
      if (!tried) return Array.from({ length: PEOPLE }, (_, p) => Math.log2(countOf(d, p))).reduce((a, b) => a + b);
      raw += tried * TRY_COST;
    }
    raw += TECHNIQUES[used].cost;
    techniques[used]++;
  }
  return { raw, score: Math.min(100, Math.round(toScore(raw))), techniques };
};
