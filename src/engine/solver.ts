import type { Geometry, Prim } from './clues';
import { type Cell, CELLS, FULL_WORD, N, popcount } from './grid';
import { PEOPLE } from './types';

/**
 * Candidate cells for all 9 people: 3 words per person (see Mask).
 * Every deduction function below only removes impossible candidates. It returns how
 * many separate deductions made progress, or CONTRADICTION.
 */
export type Domains = Int32Array;
export const CONTRADICTION = -1;

export interface Problem {
  rooms: Geometry['rooms'];
  pairs: Extract<Prim, { t: 'pair' }>[];
  counts: Extract<Prim, { t: 'count' }>[];
  shares: Extract<Prim, { t: 'shares' }>[];
  /** Candidates after applying every clue that is only about cells. */
  start: Domains;
}

export const buildProblem = (g: Geometry, prims: readonly Prim[]): Problem => {
  const start = new Int32Array(PEOPLE * 3);
  for (let p = 0; p < PEOPLE; p++) for (let w = 0; w < 3; w++) start[p * 3 + w] = g.free[w];
  const problem: Problem = { rooms: g.rooms, pairs: [], counts: [], shares: [], start };
  for (const prim of prims) {
    if (prim.t === 'cells') for (let w = 0; w < 3; w++) start[prim.p * 3 + w] &= prim.mask[w];
    else if (prim.t === 'others') {
      for (let p = 0; p < PEOPLE; p++) {
        if (p !== prim.p) for (let w = 0; w < 3; w++) start[p * 3 + w] &= ~prim.mask[w];
      }
    } else if (prim.t === 'pair') problem.pairs.push(prim);
    else if (prim.t === 'count') problem.counts.push(prim);
    else problem.shares.push(prim);
  }
  return problem;
};

export const countOf = (d: Domains, p: number): number =>
  popcount(d[p * 3]) + popcount(d[p * 3 + 1]) + popcount(d[p * 3 + 2]);
export const isSolved = (d: Domains): boolean => {
  for (let p = 0; p < PEOPLE; p++) if (countOf(d, p) !== 1) return false;
  return true;
};
export const cellsOf = (d: Domains, p: number): Cell[] => {
  const out: Cell[] = [];
  for (let w = 0; w < 3; w++) {
    for (let bits = d[p * 3 + w]; bits; bits &= bits - 1) out.push(w * 27 + 31 - Math.clz32(bits & -bits));
  }
  return out;
};
export const assign = (d: Domains, p: number, c: Cell): void => {
  d[p * 3] = d[p * 3 + 1] = d[p * 3 + 2] = 0;
  d[p * 3 + Math.floor(c / 27)] = 1 << (c % 27);
};
export const removeCell = (d: Domains, p: number, c: Cell): void => {
  d[p * 3 + Math.floor(c / 27)] &= ~(1 << (c % 27));
};

const colWord = (cols: number): number => cols | (cols << 9) | (cols << 18);
/** The bits of word w that belong to the given set of rows. */
const rowWord = (rows: number, w: number): number => {
  const x = (rows >>> (w * 3)) & 7;
  return (x & 1 ? 511 : 0) | (x & 2 ? 511 << 9 : 0) | (x & 4 ? 511 << 18 : 0);
};
const rowsOf = (d: Domains, p: number): number => {
  let rows = 0;
  for (let w = 0; w < 3; w++) {
    const x = d[p * 3 + w];
    if (x & 511) rows |= 1 << (w * 3);
    if (x & (511 << 9)) rows |= 2 << (w * 3);
    if (x & (511 << 18)) rows |= 4 << (w * 3);
  }
  return rows;
};
const colsOf = (d: Domains, p: number): number => {
  const x = d[p * 3] | d[p * 3 + 1] | d[p * 3 + 2];
  return (x | (x >>> 9) | (x >>> 18)) & 511;
};
const linesOf = (d: Domains, p: number, byRow: boolean) => (byRow ? rowsOf(d, p) : colsOf(d, p));

/** Keep only these words for p. Returns whether anything was removed. */
const keep = (d: Domains, p: number, m0: number, m1: number, m2: number): boolean => {
  const i = p * 3;
  const changed = (d[i] & ~m0) | (d[i + 1] & ~m1) | (d[i + 2] & ~m2);
  if (!changed) return false;
  d[i] &= m0; d[i + 1] &= m1; d[i + 2] &= m2;
  return true;
};
const keepLines = (d: Domains, p: number, lines: number, byRow: boolean): boolean => {
  if (byRow) return keep(d, p, rowWord(lines, 0), rowWord(lines, 1), rowWord(lines, 2));
  const w = colWord(lines);
  return keep(d, p, w, w, w);
};
const isEmpty = (d: Domains, p: number): boolean => !(d[p * 3] | d[p * 3 + 1] | d[p * 3 + 2]);

/** Row/column exclusion: a person confined to one line, or a line that only one person can fill. */
export const singles = (d: Domains): number => {
  let found = 0;
  for (const byRow of [true, false]) {
    for (let p = 0; p < PEOPLE; p++) {
      const lines = linesOf(d, p, byRow);
      if (!lines) return CONTRADICTION;
      if (lines & (lines - 1)) continue;
      let changed = false;
      for (let q = 0; q < PEOPLE; q++) {
        if (q === p) continue;
        if (keepLines(d, q, 511 & ~lines, byRow)) {
          changed = true;
          if (isEmpty(d, q)) return CONTRADICTION;
        }
      }
      if (changed) found++;
    }
    let once = 0;
    let more = 0;
    for (let p = 0; p < PEOPLE; p++) {
      const lines = linesOf(d, p, byRow);
      more |= once & lines;
      once |= lines;
    }
    if (once !== 511) return CONTRADICTION;
    const unique = once & ~more;
    if (!unique) continue;
    for (let p = 0; p < PEOPLE; p++) {
      const mine = linesOf(d, p, byRow) & unique;
      if (!mine) continue;
      if (mine & (mine - 1)) return CONTRADICTION; // one person can't fill two lines
      if (keepLines(d, p, mine, byRow)) found++;
    }
  }
  return found;
};

/** Clues that link two people: drop cells with no matching cell for the other person. */
export const pairClues = (d: Domains, problem: Problem): number => {
  let found = 0;
  for (const { p, q, fwd, back } of problem.pairs) {
    for (const [x, y, support] of [[p, q, fwd], [q, p, back]] as const) {
      const y0 = d[y * 3];
      const y1 = d[y * 3 + 1];
      const y2 = d[y * 3 + 2];
      let changed = false;
      for (let w = 0; w < 3; w++) {
        for (let bits = d[x * 3 + w]; bits; bits &= bits - 1) {
          const low = bits & -bits;
          const s = support[w * 27 + 31 - Math.clz32(low)];
          if (!((s[0] & y0) | (s[1] & y1) | (s[2] & y2))) {
            d[x * 3 + w] &= ~low;
            changed = true;
          }
        }
      }
      if (changed) {
        found++;
        if (isEmpty(d, x)) return CONTRADICTION;
      }
    }
  }
  return found;
};

/** Room occupancy: "alone", "exactly k people", the victim's room, and shared-room clues. */
export const roomClues = (d: Domains, problem: Problem): number => {
  if (!problem.counts.length && !problem.shares.length) return 0;
  const { rooms } = problem;
  let found = 0;
  const possible = new Int32Array(PEOPLE);
  const refresh = (p: number) => {
    let bits = 0;
    for (let r = 0; r < rooms.length; r++) {
      const m = rooms[r];
      if ((d[p * 3] & m[0]) | (d[p * 3 + 1] & m[1]) | (d[p * 3 + 2] & m[2])) bits |= 1 << r;
    }
    possible[p] = bits;
  };
  for (let p = 0; p < PEOPLE; p++) refresh(p);
  const leaveRoom = (p: number, r: number): boolean => {
    const m = rooms[r];
    const changed = keep(d, p, FULL_WORD & ~m[0], FULL_WORD & ~m[1], FULL_WORD & ~m[2]);
    if (changed) refresh(p);
    return changed;
  };

  for (const { p, count } of problem.counts) {
    for (let r = 0; r < rooms.length; r++) {
      const bit = 1 << r;
      if (!(possible[p] & bit)) continue;
      let definite = 0;
      let maybe = 0;
      for (let q = 0; q < PEOPLE; q++) {
        if (q === p || !(possible[q] & bit)) continue;
        maybe++;
        if (possible[q] === bit) definite++;
      }
      if (definite > count - 1 || maybe < count - 1) {
        if (leaveRoom(p, r)) found++;
        if (!possible[p]) return CONTRADICTION;
        continue;
      }
      if (possible[p] !== bit || definite === maybe) continue;
      const full = definite === count - 1;
      if (!full && maybe !== count - 1) continue;
      let changed = false;
      for (let q = 0; q < PEOPLE; q++) {
        if (q === p || !(possible[q] & bit) || possible[q] === bit) continue;
        if (full) changed = leaveRoom(q, r) || changed;
        else {
          changed = keep(d, q, rooms[r][0], rooms[r][1], rooms[r][2]) || changed;
          refresh(q);
        }
      }
      if (changed) found++;
    }
  }

  for (const { p, mask } of problem.shares) {
    for (let r = 0; r < rooms.length; r++) {
      const bit = 1 << r;
      if (!(possible[p] & bit)) continue;
      const m0 = rooms[r][0] & mask[0];
      const m1 = rooms[r][1] & mask[1];
      const m2 = rooms[r][2] & mask[2];
      let partner = -1;
      let partners = 0;
      for (let q = 0; q < PEOPLE; q++) {
        if (q !== p && (d[q * 3] & m0) | (d[q * 3 + 1] & m1) | (d[q * 3 + 2] & m2)) {
          partners++;
          partner = q;
        }
      }
      if (!partners) {
        if (leaveRoom(p, r)) found++;
        if (!possible[p]) return CONTRADICTION;
      } else if (partners === 1 && possible[p] === bit && keep(d, partner, m0, m1, m2)) {
        refresh(partner);
        found++;
      }
    }
  }
  return found;
};

const combos = (k: number): number[] => {
  const out: number[] = [];
  for (let x = 0; x < 1 << N; x++) if (popcount(x) === k) out.push(x);
  return out;
};
const COMBOS: Record<number, number[]> = { 1: combos(1), 2: combos(2), 3: combos(3) };

const unionOver = (set: number, values: ArrayLike<number>): number => {
  let u = 0;
  for (let i = 0; i < N; i++) if (set & (1 << i)) u |= values[i];
  return u;
};

/**
 * Locked groups of size k, first one found only:
 * k people confined to k lines; k lines only k people can fill;
 * k lines whose open cells all lie in the same k crossing lines.
 */
export const lockedGroups = (d: Domains, k: 2 | 3): number => {
  for (const byRow of [true, false]) {
    const lines = Array.from({ length: PEOPLE }, (_, p) => linesOf(d, p, byRow));
    const fillers = Array.from({ length: N }, (_, l) => lines.reduce((m, x, p) => (x & (1 << l) ? m | (1 << p) : m), 0));
    for (const set of COMBOS[k]) {
      const union = unionOver(set, lines);
      const size = popcount(union);
      if (size < k) return CONTRADICTION;
      if (size === k) {
        let changed = false;
        for (let q = 0; q < PEOPLE; q++) {
          if (!(set & (1 << q)) && keepLines(d, q, 511 & ~union, byRow)) {
            changed = true;
            if (isEmpty(d, q)) return CONTRADICTION;
          }
        }
        if (changed) return 1;
      }
      const people = unionOver(set, fillers);
      const count = popcount(people);
      if (count < k) return CONTRADICTION;
      if (count === k) {
        let changed = false;
        for (let q = 0; q < PEOPLE; q++) {
          if (people & (1 << q) && keepLines(d, q, set, byRow)) {
            changed = true;
            if (isEmpty(d, q)) return CONTRADICTION;
          }
        }
        if (changed) return 1;
      }
    }
  }
  // Open cells per line, over everybody's candidates.
  let any0 = 0;
  let any1 = 0;
  let any2 = 0;
  for (let p = 0; p < PEOPLE; p++) {
    any0 |= d[p * 3];
    any1 |= d[p * 3 + 1];
    any2 |= d[p * 3 + 2];
  }
  const words = [any0, any1, any2];
  const openInRow = Array.from({ length: N }, (_, r) => (words[Math.floor(r / 3)] >>> ((r % 3) * 9)) & 511);
  const openInCol = Array.from({ length: N }, (_, c) => openInRow.reduce((m, x, r) => (x & (1 << c) ? m | (1 << r) : m), 0));
  for (const byRow of [true, false]) {
    for (const sizeNow of k === 2 ? [1, 2] : [3]) {
      for (const set of COMBOS[sizeNow]) {
        const crossing = unionOver(set, byRow ? openInRow : openInCol);
        const count = popcount(crossing);
        if (count < sizeNow) return CONTRADICTION;
        if (count > sizeNow) continue;
        let changed = false;
        for (let p = 0; p < PEOPLE; p++) {
          // Allowed: inside the set of lines, or outside the crossing lines.
          const m = [0, 1, 2].map((w) => {
            const inSet = byRow ? rowWord(set, w) : colWord(set);
            const inCrossing = byRow ? colWord(crossing) : rowWord(crossing, w);
            return inSet | (FULL_WORD & ~inCrossing);
          });
          if (keep(d, p, m[0], m[1], m[2])) {
            changed = true;
            if (isEmpty(d, p)) return CONTRADICTION;
          }
        }
        if (changed) return 1;
      }
    }
  }
  return 0;
};

/** One pass of the basic techniques. */
export const basicPass = (d: Domains, problem: Problem): number => {
  const x = singles(d);
  if (x < 0) return CONTRADICTION;
  const y = pairClues(d, problem);
  if (y < 0) return CONTRADICTION;
  const z = roomClues(d, problem);
  return z < 0 ? CONTRADICTION : x + y + z;
};

/**
 * Exact solver: basic deductions plus backtracking. Returns up to `limit` solutions,
 * so `limit: 2` is enough to tell whether a puzzle is unique. Returns null if it would
 * need more than `maxNodes` search steps, in which case nothing is known.
 */
export function solve(problem: Problem, limit: number): Cell[][];
export function solve(problem: Problem, limit: number, maxNodes: number): Cell[][] | null;
export function solve(problem: Problem, limit: number, maxNodes = Infinity): Cell[][] | null {
  const solutions: Cell[][] = [];
  let nodes = 0;
  const search = (d: Domains): void => {
    nodes++;
    for (;;) {
      const n = basicPass(d, problem);
      if (n < 0) return;
      if (n === 0) break;
    }
    let best = -1;
    let fewest = CELLS + 1;
    for (let p = 0; p < PEOPLE; p++) {
      const n = countOf(d, p);
      if (n > 1 && n < fewest) {
        fewest = n;
        best = p;
      }
    }
    if (best < 0) {
      solutions.push(Array.from({ length: PEOPLE }, (_, p) => cellsOf(d, p)[0]));
      return;
    }
    for (const c of cellsOf(d, best)) {
      const next = d.slice();
      assign(next, best, c);
      search(next);
      if (solutions.length >= limit || nodes > maxNodes) return;
    }
  };
  search(problem.start.slice());
  return nodes > maxNodes ? null : solutions;
}
