import {
  type Candidate, type Geometry, VICTIM_RULE, buildGeometry, trueStatements,
} from './clues';
import { type Cell, N, and, cellAt, has, size } from './grid';
import { isWithin } from './hints';
import { WHAT_IF, limitsFor, rate, toScore } from './rating';
import { Rng } from './rng';
import { generateScene } from './scene';
import { buildProblem, solve } from './solver';
import { PEOPLE, type Person, type Puzzle, type Rating, type Scene, type Statement, SUSPECTS, VICTIM } from './types';

export interface Settings {
  seed: string;
  /** 0-100 */
  difficulty: number;
}

/** Search budget. Counted in attempts rather than time, so a seed always gives the same puzzle. */
const MAX_SCENES = 14;
const TRIES_PER_SCENE = 700;
/** Candidates that take the exact solver longer than this are dropped without an answer. */
const MAX_NODES = 150;
/** How far off target is fine for the first scene. Grows with every further scene tried. */
const GOOD_ENOUGH = 2.5;
/** How far off target each "what if" round is worth that should be there but isn't. */
const MISSING_COST = 8;
/** What a unique puzzle costs at least, if it needs more "what if" than its difficulty allows. */
const OVER_LIMITS = 500;

/** Stored in puzzles as they are here. Other languages map them, see src/i18n. */
export const NAMES: Record<string, { he: string[]; she: string[] }> = {
  A: { he: ['Arthur', 'Albert', 'Angus'], she: ['Agatha', 'Alice', 'Audrey'] },
  B: { he: ['Bernard', 'Boris', 'Basil'], she: ['Beatrice', 'Bella', 'Bridget'] },
  C: { he: ['Conrad', 'Cecil', 'Cedric'], she: ['Clara', 'Celeste', 'Cora'] },
  D: { he: ['Desmond', 'Duncan', 'Dexter'], she: ['Daphne', 'Dorothy', 'Delia'] },
  E: { he: ['Edgar', 'Edmund', 'Elliot'], she: ['Edith', 'Eleanor', 'Esther'] },
  F: { he: ['Felix', 'Franklin', 'Fergus'], she: ['Florence', 'Fiona', 'Frida'] },
  G: { he: ['Gilbert', 'George', 'Gordon'], she: ['Greta', 'Gloria', 'Gwen'] },
  H: { he: ['Horace', 'Hugo', 'Humphrey'], she: ['Harriet', 'Hazel', 'Helena'] },
  V: { he: ['Victor', 'Vincent', 'Virgil'], she: ['Victoria', 'Violet', 'Vera'] },
};
/** Who can get which of the STYLES in icons/Avatar.tsx. At least nine each, so that nobody in a puzzle looks like somebody else. */
export const LOOKS = {
  he: [0, 1, 2, 3, 8, 9, 10, 11, 12, 13],
  she: [4, 5, 6, 7, 14, 15, 16, 17, 18, 19],
};

const generatePeople = (rng: Rng): Person[] => {
  const taken = new Set<number>();
  return Object.entries(NAMES).map(([initial, names]) => {
    const pronoun = rng.chance(0.5) ? 'he' : 'she';
    const name = rng.pick(names[pronoun]);
    // One pick each, however many there are to pick from, so that new looks don't change the puzzles of existing seeds.
    const look = rng.pick(LOOKS[pronoun].filter((x) => !taken.has(x)));
    taken.add(look);
    return { initial, pronoun, name, look };
  });
};

/** One person per row and column, with exactly two people in the victim's room. */
const generateSolution = (rng: Rng, g: Geometry): Cell[] | null => {
  for (let attempt = 0; attempt < 60; attempt++) {
    const cells: Cell[] = [];
    const used = new Set<number>();
    const place = (r: number): boolean => {
      if (r === N) return true;
      for (const c of rng.shuffle([0, 1, 2, 3, 4, 5, 6, 7, 8])) {
        if (used.has(c) || !has(g.free, cellAt(r, c))) continue;
        used.add(c);
        cells.push(cellAt(r, c));
        if (place(r + 1)) return true;
        used.delete(c);
        cells.pop();
      }
      return false;
    };
    if (!place(0)) return null;
    const roomOf = g.scene.roomOf;
    const crimeRooms = g.scene.rooms.map((_, i) => i).filter((i) => cells.filter((c) => roomOf[c] === i).length === 2);
    if (!crimeRooms.length) continue;
    const crimeRoom = rng.pick(crimeRooms);
    const victimCell = rng.pick(cells.filter((c) => roomOf[c] === crimeRoom));
    return [...rng.shuffle(cells.filter((c) => c !== victimCell)), victimCell];
  }
  return null;
};

const TYPE_WEIGHT: Record<Statement['type'], number> = {
  inRoom: 5, inRow: 1, inCol: 1, corner: 4, on: 8, onFloor: 1.5, beside: 8, notBeside: 0.6, onlyOn: 5, onlyBeside: 3,
  sameRoom: 2.5, notSameRoom: 0.4, aloneWith: 5, direction: 0.8, exactDirection: 1.2, alone: 7, roomCount: 3,
  sharesWithOn: 3, sharesWithBeside: 1.5,
};
/** Too weak to be somebody's only clue. */
const WEAK = new Set<Statement['type']>(['notBeside', 'notSameRoom', 'onFloor']);

type Card = Candidate[];

/** Puzzles are nicer with varied clues, so repeats and long cards count against a candidate. */
const stylePenalty = (cards: readonly Card[]): number => {
  const perType = new Map<string, number>();
  const pairs = new Set<string>();
  let penalty = 0;
  cards.forEach((card, p) => {
    if (card.length > 1) penalty += 0.6;
    for (const { statement: s } of card) {
      const group = s.type === 'inCol' ? 'inRow' : s.type;
      perType.set(group, (perType.get(group) ?? 0) + 1);
      if ('who' in s) {
        // "A is north of B" plus "B is south of A" (or the same for rooms) says the same thing twice.
        const axis = 'dir' in s ? (s.dir === 'north' || s.dir === 'south' ? 'ns' : 'ew') : 'room';
        const key = `${Math.min(p, s.who)}-${Math.max(p, s.who)}-${axis}`;
        if (pairs.has(key)) penalty += 6;
        pairs.add(key);
      }
    }
  });
  for (const n of perType.values()) penalty += Math.max(0, n - 2) * 1.5;
  return penalty;
};

interface Best { cost: number; scene: Scene; solution: Cell[]; clues: Statement[][]; rating: Rating }

/** Hill climbing: keep changing one suspect's card, first towards uniqueness, then towards the target. */
const searchClues = (rng: Rng, g: Geometry, solution: Cell[], settings: Settings, tolerance: number): Best | null => {
  const limits = limitsFor(settings.difficulty);
  // Positive when aiming for easy puzzles: favours clues that leave few cells.
  const bias = settings.difficulty < 50 ? (50 - settings.difficulty) / 60 : (50 - settings.difficulty) / 200;
  const pools = Array.from({ length: SUSPECTS }, (_, p) => {
    const items = trueStatements(g, p, solution);
    const weights = items.map((x) =>
      TYPE_WEIGHT[x.statement.type] * Math.exp(-bias * Math.log2(x.cells ? size(x.cells) : 20)));
    return { items, weights, total: weights.reduce((sum, w) => sum + w, 0) };
  });
  const draw = (p: number): Candidate => {
    const { items, weights, total } = pools[p];
    let x = rng.next() * total;
    for (let i = 0; i < items.length; i++) if ((x -= weights[i]) <= 0) return items[i];
    return items[items.length - 1];
  };
  const drawCard = (p: number): Card => {
    for (;;) {
      const first = draw(p);
      const wantsTwo = WEAK.has(first.statement.type) || rng.chance(settings.difficulty < 25 ? 0.4 : 0.15);
      if (!wantsTwo) return [first];
      const second = draw(p);
      if (WEAK.has(first.statement.type) && WEAK.has(second.statement.type)) continue;
      if (first.cells && second.cells) {
        const both = size(and(first.cells, second.cells));
        if (both === size(first.cells) || both === size(second.cells)) continue; // one implies the other
      } else if (!first.cells && !second.cells) continue;
      // Weak statement last reads better.
      return WEAK.has(first.statement.type) ? [second, first] : [first, second];
    }
  };

  const evaluate = (cards: readonly Card[], mustBeUnique: boolean): { cost: number; rating: Rating | null } => {
    const problem = buildProblem(g, [VICTIM_RULE, ...cards.flat().flatMap((x) => x.prims)]);
    // The number of solutions only matters while still searching for a unique puzzle.
    const found = solve(problem, mustBeUnique ? 2 : 12, MAX_NODES)?.length ?? 13;
    if (found !== 1) return { cost: 1000 + found * 10, rating: null };
    const rating = rate(problem, limits);
    if (typeof rating === 'number') return { cost: OVER_LIMITS + rating * 5 + stylePenalty(cards), rating: null };
    const missing = Math.max(0, limits.wanted - rating.techniques[WHAT_IF]);
    return { cost: Math.abs(toScore(rating.raw) - settings.difficulty) + stylePenalty(cards) + missing * MISSING_COST, rating };
  };

  let cards = Array.from({ length: SUSPECTS }, (_, p) => drawCard(p));
  let current = evaluate(cards, false);
  /** Each one better than the one before. */
  const found: Best[] = [];
  // The rating only estimates how long the "what if" chains are. Checking them is slow, so do it as rarely as possible.
  const isFine = ({ clues, rating }: Best) => !rating.techniques[WHAT_IF] || isWithin({ scene: g.scene, clues }, limits);
  for (let i = 0; i < TRIES_PER_SCENE; i++) {
    if (current.rating && current.cost < (found.at(-1)?.cost ?? Infinity)) {
      const better: Best = {
        cost: current.cost, scene: g.scene, solution, rating: current.rating,
        clues: cards.map((card) => card.map((x) => x.statement)),
      };
      if (better.cost > tolerance) found.push(better);
      else if (isFine(better)) return better;
      else current = { cost: OVER_LIMITS, rating: null };
    }
    const p = rng.int(SUSPECTS);
    const next = cards.slice();
    next[p] = drawCard(p);
    const result = evaluate(next, current.cost < 1000);
    if (result.cost <= current.cost || (result.cost < OVER_LIMITS && rng.chance(Math.exp((current.cost - result.cost) / 1.5)))) {
      cards = next;
      current = result;
    }
  }
  return found.reverse().find(isFine) ?? null;
};

export const generatePuzzle = (settings: Settings, onProgress?: (fraction: number) => void): Puzzle => {
  const rng = new Rng(`${settings.seed}|${settings.difficulty}`);
  const people = generatePeople(rng);
  let best: Best | null = null;
  // Keep going past the budget only in the unlikely case that nothing valid was found at all.
  for (let i = 0; i < MAX_SCENES || !best; i++) {
    const tolerance = GOOD_ENOUGH + i * 0.75;
    if (best && best.cost <= tolerance) break;
    onProgress?.(Math.min(0.95, i / MAX_SCENES));
    const g = buildGeometry(generateScene(rng));
    const solution = generateSolution(rng, g);
    if (!solution) continue;
    const found = searchClues(rng, g, solution, settings, tolerance);
    if (found && (!best || found.cost < best.cost)) best = found;
  }
  const { scene, solution, clues, rating } = best!;
  const murderer = Array.from({ length: PEOPLE }, (_, p) => p)
    .find((p) => p !== VICTIM && scene.roomOf[solution[p]] === scene.roomOf[solution[VICTIM]])!;
  return {
    seed: settings.seed, target: settings.difficulty,
    scene, people, clues, solution, murderer, rating,
  };
};
