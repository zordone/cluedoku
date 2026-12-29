import { type Geometry, type Prim, VICTIM_RULE, buildGeometry, compile } from './clues';
import { CELLS, type Cell, N, colOf, has, rowOf } from './grid';
import { PEOPLE, type PersonId, type Puzzle, VICTIM } from './types';

/** Rows or columns. */
export type Axis = 'row' | 'col';

/** Why a step is right. The texts are in src/i18n. */
export type Reason =
  /** p's own clue leaves only some cells. */
  | { type: 'clue'; p: PersonId }
  /** p's clue says nobody else was at a kind of place. */
  | { type: 'onlyOne'; p: PersonId }
  /** p's clue links two people. `x` loses cells that have no match for `other`. */
  | { type: 'pair'; p: PersonId; x: PersonId; other: PersonId }
  /** p is certainly in this line, so nobody else is. */
  | { type: 'line'; p: PersonId; axis: Axis; line: number }
  /** Only p can still be in this line. */
  | { type: 'onlyInLine'; p: PersonId; axis: Axis; line: number }
  /** p's room has as many people as p's clue allows, so nobody else is there. */
  | { type: 'roomFull'; p: PersonId; room: number; count: number }
  /** p's room needs everybody who can still be there. */
  | { type: 'roomNeeds'; p: PersonId; room: number; who: PersonId[] }
  /** p can't be in a room with too many or too few people. */
  | { type: 'notInRoom'; p: PersonId; room: number; because: 'many' | 'few' }
  /** p shares a room with somebody at a kind of place, and nobody can be that in these rooms. */
  | { type: 'noPartner'; p: PersonId; rooms: number[] }
  /** ... and only `who` can be that somebody. */
  | { type: 'partner'; p: PersonId; who: PersonId }
  /** These people fill these lines, so nobody else is there. */
  | { type: 'groupFills'; who: PersonId[]; axis: Axis; lines: number[] }
  /** Only these people can be in these lines, so they are nowhere else. */
  | { type: 'groupOnly'; who: PersonId[]; axis: Axis; lines: number[] }
  /** All open cells of `lines` are in the crossing lines, which are then full. */
  | { type: 'crossing'; axis: Axis; lines: number[]; crossing: number[] }
  /** Putting p in any of these cells leads to the same contradiction, by way of the `then` steps. */
  | { type: 'whatIf'; p: PersonId; cells: Cell[]; then: Reason[]; clash: Clash }
  /** Only one cell is left for p. */
  | { type: 'place'; p: PersonId; cell: Cell }
  /** No deduction left: of p's cells, only this one leads to a solution. */
  | { type: 'try'; p: PersonId; cell: Cell }
  | { type: 'murderer'; p: PersonId };

export type Clash = { type: 'nowhere'; p: PersonId } | { type: 'emptyLine'; axis: Axis; line: number };

export interface HintStep {
  reason: Reason;
  /** Who is on the board after this step. */
  at: (Cell | null)[];
  /** Cells the step is about, and cells it rules out. */
  marked: Cell[];
  out: Cell[];
}

type Spot = readonly [PersonId, Cell];
interface Entry { reason: Reason; removed: Spot[]; needs: Set<number> }
interface State {
  /** 1 while person p may be in cell c, at p * 81 + c. */
  can: Uint8Array;
  /** Which entry ruled that out, or -1. */
  by: Int16Array;
  placed: boolean[];
  log: Entry[];
}

const ALL_PEOPLE = Array.from({ length: PEOPLE }, (_, p) => p);
const ALL_CELLS = Array.from({ length: CELLS }, (_, c) => c);
const LINES = Array.from({ length: N }, (_, i) => i);
const AXES: Axis[] = ['row', 'col'];
const other = (axis: Axis): Axis => (axis === 'row' ? 'col' : 'row');
const lineOf = (axis: Axis, c: Cell) => (axis === 'row' ? rowOf(c) : colOf(c));
const LINE_CELLS = { row: LINES.map((l) => ALL_CELLS.filter((c) => rowOf(c) === l)), col: LINES.map((l) => ALL_CELLS.filter((c) => colOf(c) === l)) };
const isPlacing = (r: Reason): r is Extract<Reason, { cell: Cell }> => r.type === 'place' || r.type === 'try';

const subsets = (items: number[], k: number): number[][] =>
  k === 0 ? [[]] : items.flatMap((x, i) => subsets(items.slice(i + 1), k - 1).map((rest) => [x, ...rest]));
const PAIRS = subsets(LINES, 2);
const TRIPLES = subsets(LINES, 3);

const cellsFor = (s: State, p: PersonId): Cell[] => ALL_CELLS.filter((c) => s.can[p * CELLS + c]);
const spots = (people: PersonId[], cells: Cell[]): Spot[] => people.flatMap((p) => cells.map((c): Spot => [p, c]));

/** Log a deduction if it rules out anything new. `because` are the ruled out spots it relies on. */
const deduce = (s: State, reason: Reason, out: Spot[], because: Spot[]): boolean => {
  const removed = out.filter(([p, c]) => s.can[p * CELLS + c]);
  if (!removed.length && !isPlacing(reason)) return false;
  const needs = new Set<number>();
  for (const [p, c] of because) if (s.by[p * CELLS + c] >= 0) needs.add(s.by[p * CELLS + c]);
  for (const [p, c] of removed) {
    s.can[p * CELLS + c] = 0;
    s.by[p * CELLS + c] = s.log.length;
  }
  s.log.push({ reason, removed, needs });
  return true;
};

/** Everything that follows from p being in this cell. */
const consequences = (p: PersonId, cell: Cell): Spot[] => [
  ...spots([p], ALL_CELLS.filter((c) => c !== cell)),
  ...spots(ALL_PEOPLE.filter((q) => q !== p), ALL_CELLS.filter((c) => rowOf(c) === rowOf(cell) || colOf(c) === colOf(cell))),
];

const findClash = (s: State): { clash: Clash; because: Spot[] } | null => {
  for (const p of ALL_PEOPLE) {
    if (!cellsFor(s, p).length) return { clash: { type: 'nowhere', p }, because: spots([p], ALL_CELLS) };
  }
  for (const axis of AXES) {
    for (const line of LINES) {
      const all = spots(ALL_PEOPLE, LINE_CELLS[axis][line]);
      if (!all.some(([p, c]) => s.can[p * CELLS + c])) return { clash: { type: 'emptyLine', axis, line }, because: all };
    }
  }
  return null;
};

export type Clue = Prim & { from: PersonId };

const roomDeduction = (s: State, g: Geometry, clues: Clue[]): boolean => {
  const inside = g.rooms.map((m) => ALL_CELLS.filter((c) => has(m, c)));
  const outside = inside.map((cells) => ALL_CELLS.filter((c) => !cells.includes(c)));
  const canBeIn = (p: PersonId, r: number) => inside[r].some((c) => s.can[p * CELLS + c]);
  const mustBeIn = (p: PersonId, r: number) => canBeIn(p, r) && !outside[r].some((c) => s.can[p * CELLS + c]);
  for (const clue of clues) {
    if (clue.t !== 'count' && clue.t !== 'shares') continue;
    const { p } = clue;
    const rest = ALL_PEOPLE.filter((q) => q !== p);
    for (const room of g.rooms.keys()) {
      if (!canBeIn(p, room)) continue;
      const sure = mustBeIn(p, room);
      if (clue.t === 'count') {
        const definite = rest.filter((q) => mustBeIn(q, room));
        const never = rest.filter((q) => !canBeIn(q, room));
        const open = rest.filter((q) => canBeIn(q, room) && !definite.includes(q));
        const wanted = clue.count - 1;
        if (definite.length > wanted) {
          return deduce(s, { type: 'notInRoom', p, room, because: 'many' }, spots([p], inside[room]), spots(definite.slice(0, wanted + 1), outside[room]));
        }
        if (definite.length + open.length < wanted) {
          return deduce(s, { type: 'notInRoom', p, room, because: 'few' }, spots([p], inside[room]), spots(never, inside[room]));
        }
        if (!sure || !open.length) continue;
        if (definite.length === wanted) {
          return deduce(s, { type: 'roomFull', p, room, count: clue.count }, spots(open, inside[room]), spots([p, ...definite], outside[room]));
        }
        if (definite.length + open.length === wanted) {
          return deduce(s, { type: 'roomNeeds', p, room, who: [...definite, ...open].sort((a, b) => a - b) }, spots(open, outside[room]),
            [...spots([p], outside[room]), ...spots(never, inside[room])]);
        }
      } else {
        const rightIn = (r: number) => inside[r].filter((c) => has(clue.mask, c));
        const partnersIn = (r: number) => rest.filter((q) => rightIn(r).some((c) => s.can[q * CELLS + c]));
        const right = rightIn(room);
        const partners = partnersIn(room);
        if (!partners.length) {
          const rooms = [...g.rooms.keys()].filter((r) => canBeIn(p, r) && !partnersIn(r).length);
          return deduce(s, { type: 'noPartner', p, rooms }, spots([p], rooms.flatMap((r) => inside[r])), spots(rest, rooms.flatMap(rightIn)));
        }
        if (partners.length === 1 && sure) {
          const who = partners[0];
          if (deduce(s, { type: 'partner', p, who }, spots([who], ALL_CELLS.filter((c) => !right.includes(c))),
            [...spots([p], outside[room]), ...spots(rest.filter((q) => q !== who), right)])) return true;
        }
      }
    }
  }
  return false;
};

const groupDeduction = (s: State, sets: number[][]): boolean => {
  const size = sets[0].length;
  const own = ALL_PEOPLE.map((p) => cellsFor(s, p));
  const open = [...new Set(own.flat())];
  const union = (cells: Cell[], axis: Axis) => LINES.filter((l) => cells.some((c) => lineOf(axis, c) === l));
  for (const axis of AXES) {
    const linesOf = own.map((cells) => union(cells, axis));
    const cellsIn = (lines: number[]) => lines.flatMap((l) => LINE_CELLS[axis][l]);
    const cellsOut = (lines: number[]) => ALL_CELLS.filter((c) => !lines.includes(lineOf(axis, c)));
    for (const set of sets) {
      const lines = LINES.filter((l) => set.some((p) => linesOf[p].includes(l)));
      const rest = (group: number[]) => ALL_PEOPLE.filter((p) => !group.includes(p));
      if (lines.length === size
        && deduce(s, { type: 'groupFills', who: set, axis, lines }, spots(rest(set), cellsIn(lines)), spots(set, cellsOut(lines)))) return true;
      const who = ALL_PEOPLE.filter((p) => set.some((l) => linesOf[p].includes(l)));
      if (who.length === size
        && deduce(s, { type: 'groupOnly', who, axis, lines: set }, spots(who, cellsOut(set)), spots(rest(who), cellsIn(set)))) return true;
    }
  }
  for (const axis of AXES) {
    for (const set of size === 2 ? [...LINES.map((l) => [l]), ...sets] : sets) {
      const crossing = union(open.filter((c) => set.includes(lineOf(axis, c))), other(axis));
      if (crossing.length !== set.length) continue;
      const inCrossing = (c: Cell) => crossing.includes(lineOf(other(axis), c));
      const inSet = (c: Cell) => set.includes(lineOf(axis, c));
      if (deduce(s, { type: 'crossing', axis, lines: set, crossing },
        spots(ALL_PEOPLE, ALL_CELLS.filter((c) => inCrossing(c) && !inSet(c))),
        spots(ALL_PEOPLE, ALL_CELLS.filter((c) => inSet(c) && !inCrossing(c))))) return true;
    }
  }
  return false;
};

/** Make the easiest deduction there is. Returns false when there is none. */
const advance = (s: State, g: Geometry, clues: Clue[]): boolean => {
  for (const p of ALL_PEOPLE) {
    if (s.placed[p]) continue;
    const cells = cellsFor(s, p);
    if (cells.length !== 1) continue;
    s.placed[p] = true;
    return deduce(s, { type: 'place', p, cell: cells[0] }, consequences(p, cells[0]), spots([p], ALL_CELLS));
  }
  for (const clue of clues) {
    if (clue.t !== 'cells' && clue.t !== 'others') continue;
    const { p, mask } = clue;
    if (clue.t === 'cells' ? deduce(s, { type: 'clue', p }, spots([p], ALL_CELLS.filter((c) => !has(mask, c))), [])
      : deduce(s, { type: 'onlyOne', p }, spots(ALL_PEOPLE.filter((q) => q !== p), ALL_CELLS.filter((c) => has(mask, c))), [])) return true;
  }
  for (const axis of AXES) {
    for (const p of ALL_PEOPLE) {
      const lines = new Set(cellsFor(s, p).map((c) => lineOf(axis, c)));
      if (lines.size !== 1) continue;
      const [line] = lines;
      if (deduce(s, { type: 'line', p, axis, line }, spots(ALL_PEOPLE.filter((q) => q !== p), LINE_CELLS[axis][line]),
        spots([p], ALL_CELLS.filter((c) => lineOf(axis, c) !== line)))) return true;
    }
    for (const line of LINES) {
      const who = ALL_PEOPLE.filter((p) => LINE_CELLS[axis][line].some((c) => s.can[p * CELLS + c]));
      if (who.length === 1 && deduce(s, { type: 'onlyInLine', p: who[0], axis, line },
        spots(who, ALL_CELLS.filter((c) => lineOf(axis, c) !== line)),
        spots(ALL_PEOPLE.filter((q) => q !== who[0]), LINE_CELLS[axis][line]))) return true;
    }
  }
  for (const clue of clues) {
    if (clue.t !== 'pair') continue;
    for (const [x, y, match] of [[clue.p, clue.q, clue.fwd], [clue.q, clue.p, clue.back]] as const) {
      const theirs = cellsFor(s, y);
      const gone = cellsFor(s, x).filter((c) => !theirs.some((d) => has(match[c], d)));
      if (deduce(s, { type: 'pair', p: clue.p, x, other: y }, spots([x], gone),
        spots([y], ALL_CELLS.filter((d) => gone.some((c) => has(match[c], d)))))) return true;
    }
  }
  return roomDeduction(s, g, clues) || groupDeduction(s, PAIRS) || groupDeduction(s, TRIPLES);
};

/** All entries that these ones rely on, in order, down to (not including) entry `from`. */
const trace = (log: Entry[], start: Iterable<number>, skip: (i: number) => boolean): number[] => {
  const found = new Set<number>();
  const visit = (i: number) => {
    if (found.has(i) || skip(i)) return;
    found.add(i);
    log[i].needs.forEach(visit);
  };
  for (const i of start) visit(i);
  return [...found].sort((a, b) => a - b);
};

interface Refuted { cell: Cell; then: Reason[]; clash: Clash; needs: Set<number> }

/** What goes wrong when p is in this cell, or null if nothing does as far as the deductions above can tell. */
const refute = (s: State, g: Geometry, clues: Clue[], p: PersonId, cell: Cell): Refuted | null => {
  const base = s.log.length;
  const t: State = { can: s.can.slice(), by: s.by.slice(), placed: s.placed.slice(), log: s.log.slice() };
  t.placed[p] = true;
  deduce(t, { type: 'place', p, cell }, consequences(p, cell), []);
  let found = findClash(t);
  while (!found && advance(t, g, clues)) found = findClash(t);
  if (!found) return null;
  const start = new Set(found.because.map(([q, c]) => t.by[q * CELLS + c]).filter((i) => i >= 0));
  const chain = trace(t.log, start, (i) => i < base);
  const needs = new Set([...start, ...chain.flatMap((i) => [...t.log[i].needs])].filter((i) => i < base));
  return { cell, then: chain.filter((i) => i > base).map((i) => t.log[i].reason), clash: found.clash, needs };
};

/** Try out one person's cells: whoever ends up with the fewest cells, by the shortest reasoning. */
const whatIfDeduction = (s: State, g: Geometry, clues: Clue[]): boolean => {
  let best: { p: PersonId; refuted: Refuted[]; cost: number } | null = null;
  for (const p of ALL_PEOPLE) {
    if (s.placed[p]) continue;
    const cells = cellsFor(s, p);
    const refuted = cells.map((c) => refute(s, g, clues, p, c)).filter((x) => x !== null);
    if (!refuted.length) continue;
    const cost = refuted.reduce((sum, x) => sum + 1 + x.then.length, 0) + (cells.length - refuted.length - 1) * 100;
    if (!best || cost < best.cost) best = { p, refuted, cost };
  }
  if (!best) return false;
  const { p, refuted } = best;
  const groups = new Map<string, Refuted[]>();
  for (const x of refuted) {
    const key = JSON.stringify([x.clash, x.then]);
    groups.set(key, [...groups.get(key) ?? [], x]);
  }
  for (const group of [...groups.values()].sort((a, b) => a[0].then.length - b[0].then.length)) {
    const cells = group.map((x) => x.cell);
    deduce(s, { type: 'whatIf', p, cells, then: group[0].then, clash: group[0].clash }, spots([p], cells), []);
    s.log[s.log.length - 1].needs = new Set(group.flatMap((x) => [...x.needs]));
  }
  return true;
};

/** Solve the puzzle the way a person would, and explain every step that turned out to matter. */
export const explain = (puzzle: Puzzle): HintStep[] => {
  const g = buildGeometry(puzzle.scene);
  const clues: Clue[] = [
    ...puzzle.clues.flatMap((clue, p) => clue.flatMap((x) => compile(g, p, x)).map((x) => ({ ...x, from: p }))),
    { ...VICTIM_RULE, from: VICTIM },
  ];
  const s: State = { can: new Uint8Array(PEOPLE * CELLS), by: new Int16Array(PEOPLE * CELLS).fill(-1), placed: ALL_PEOPLE.map(() => false), log: [] };
  for (const [p, c] of spots(ALL_PEOPLE, ALL_CELLS)) s.can[p * CELLS + c] = has(g.free, c) ? 1 : 0;
  const free = s.can.slice();

  while (s.placed.includes(false)) {
    if (advance(s, g, clues) || whatIfDeduction(s, g, clues)) continue;
    const p = ALL_PEOPLE.filter((q) => !s.placed[q]).sort((a, b) => cellsFor(s, a).length - cellsFor(s, b).length)[0];
    s.placed[p] = true;
    deduce(s, { type: 'try', p, cell: puzzle.solution[p] }, consequences(p, puzzle.solution[p]), spots([p], ALL_CELLS));
  }

  // Everything up to each placement that it relies on. The rest never mattered.
  const shown = new Set<number>();
  s.log.forEach(({ reason }, i) => {
    if (isPlacing(reason)) trace(s.log, [i], (j) => shown.has(j)).forEach((j) => shown.add(j));
  });

  const can = free;
  const at: (Cell | null)[] = ALL_PEOPLE.map(() => null);
  const steps = [...shown].map((i): HintStep => {
    const { reason, removed } = s.log[i];
    for (const [p, c] of removed) can[p * CELLS + c] = 0;
    if (isPlacing(reason)) at[reason.p] = reason.cell;
    const about: PersonId[] = 'who' in reason ? [reason.who].flat() : reason.type === 'pair' ? [reason.x]
      : reason.type === 'crossing' ? ALL_PEOPLE : 'p' in reason ? [reason.p] : [];
    const marked = ALL_CELLS.filter((c) => about.some((p) => can[p * CELLS + c])
      && (reason.type !== 'crossing' || reason.lines.includes(lineOf(reason.axis, c))));
    const out = isPlacing(reason) ? [] : [...new Set(removed.map(([, c]) => c))].filter((c) => !marked.includes(c));
    return { reason, at: [...at], marked, out };
  });
  return [...steps, { reason: { type: 'murderer', p: puzzle.murderer }, at: [...at], marked: [puzzle.solution[puzzle.murderer], puzzle.solution[VICTIM]], out: [] }];
};

/** Where to start for somebody who already has these people in the right place. */
export const firstUseful = (steps: HintStep[], at: readonly (Cell | null)[]): number => {
  let start = 0;
  for (const [i, { reason }] of steps.entries()) {
    if (!isPlacing(reason)) continue;
    if (at[reason.p] !== reason.cell) return start;
    start = i + 1;
  }
  return steps.length - 1;
};
