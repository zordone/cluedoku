import { type Geometry, type Prim, VICTIM_RULE, buildGeometry, compile } from './clues';
import { CELLS, type Cell, N, colOf, has, rowOf } from './grid';
import { type Direction, PEOPLE, type PersonId, type Puzzle, type Statement } from './types';

/** Rows or columns. */
export type Axis = 'row' | 'col';

/** Why some cells are ruled out. The texts are in src/i18n. `clue` is the part of p's clue it relies on, null for the rule about the victim. */
export type Reason =
  /** p's own clue leaves only some cells. */
  | { type: 'clue'; p: PersonId; clue: Said }
  /** p's clue says nobody else was at a kind of place. */
  | { type: 'onlyOne'; p: PersonId; clue: Said }
  /** These people are on the board already, so their rows and columns are taken. */
  | { type: 'taken'; who: PersonId[] }
  /** p's clue links two people, `about` and `other`. If `other` is on the board, that says it all. If not, `why` tells what is wrong with the cells. */
  | { type: 'pair'; p: PersonId; clue: Said; about: PersonId; other: PersonId; placed: boolean; why: Why[] }
  /** Only one cell is left for p, so nobody else is in that row or column. */
  | { type: 'sure'; p: PersonId; cell: Cell }
  /** p is certainly in this line, so nobody else is. */
  | { type: 'line'; p: PersonId; axis: Axis; line: number }
  /** Only p can still be in this line. */
  | { type: 'onlyInLine'; p: PersonId; axis: Axis; line: number }
  /** p's room has as many people as p's clue allows, so nobody else is there. */
  | { type: 'roomFull'; p: PersonId; clue: Said; room: number; count: number }
  /** p's room needs everybody who can still be there. */
  | { type: 'roomNeeds'; p: PersonId; clue: Said; room: number; who: PersonId[] }
  /** p can't be in a room with too many or too few people. */
  | { type: 'notInRoom'; p: PersonId; clue: Said; room: number; because: 'many' | 'few' }
  /** p shares a room with somebody at a kind of place, and nobody can be that in these rooms. */
  | { type: 'noPartner'; p: PersonId; clue: Said; rooms: number[] }
  /** ... and only `who` can be that somebody. */
  | { type: 'partner'; p: PersonId; clue: Said; who: PersonId }
  /** These people fill these lines, so nobody else is there. */
  | { type: 'groupFills'; who: PersonId[]; axis: Axis; lines: number[] }
  /** Only these people can be in these lines, so they are nowhere else. */
  | { type: 'groupOnly'; who: PersonId[]; axis: Axis; lines: number[] }
  /** All open cells of `lines` are in the crossing lines, which are then full. */
  | { type: 'crossing'; axis: Axis; lines: number[]; crossing: number[] }
  | WhatIf
  /** No deduction left: of p's cells, only this one leads to a solution. */
  | { type: 'try'; p: PersonId; cell: Cell };

/** Putting p in any of these cells leads to the same contradiction, by way of the `then` steps. `blocked` are the cells that shows on. */
export interface WhatIf { type: 'whatIf'; p: PersonId; cells: Cell[]; then: Plain[]; clash: Clash; blocked: Cell[] }
/** Any reason that isn't about trying something out. */
export type Plain = Exclude<Reason, WhatIf>;

export type Said = Statement | null;
/** Why no cell for `other` goes with some cells for `about`. Being in one of the lines `mine` puts `other` in the matching one of `theirs`. */
export type Why =
  | { type: 'offBoard'; axis: Axis; mine: number[] }
  /** The people `by` are on the board, in these lines. */
  | { type: 'filled'; axis: Axis; mine: number[]; theirs: number[]; by: PersonId[] }
  | { type: 'cannot'; axis: Axis; mine: number[]; theirs: number[] }
  /** `other` can't be further in this direction than this line, and `about` has to be on the opposite side of them. */
  | { type: 'limit'; dir: Direction; line: number }
  | { type: 'notInRooms'; rooms: number[] }
  | { type: 'inRoom'; room: number }
  /** Whatever is left for `other` is in the same row or column as the cell. */
  | { type: 'sameLine'; cells: Cell[] };
export type Clash = { type: 'nowhere'; p: PersonId } | { type: 'emptyLine'; axis: Axis; line: number };

/** What changes for one person. */
export interface Change {
  about: PersonId;
  /** Cells left for them after this, and cells it rules out. For other people than the one to place, `gone` is only what matters. */
  open: Cell[];
  gone: Cell[];
}
/** Something that rules out cells for one person. */
export interface Finding extends Change { reasons: Reason[] }
/** The same, but the reasons can go for several people. */
export interface Fact { reasons: Reason[]; people: Change[] }
/** One step of placing somebody. `basis` is what has to be known about other people first, each reason only once. */
export interface HintStep extends Finding { basis: Fact[] }

/** Everything it takes to place one person, given who is on the board already. The last step leaves one cell. */
export interface Placement { person: PersonId; steps: HintStep[] }

type Spot = readonly [PersonId, Cell];
/** Why one person can't be in some cells. */
interface Entry {
  about: PersonId;
  reason: Reason;
  /** What it can rule out, and which of these cells it does, given what is known. */
  out: Cell[];
  applies: (can: Uint8Array) => (cell: Cell) => boolean;
  /** The reason when only these cells matter, and the ruled out spots it then relies on. */
  focus: (can: Uint8Array, cells: Cell[]) => { reason: Reason; because: Spot[] };
}
interface State {
  /** 1 while person p may be in cell c, at p * 81 + c. */
  can: Uint8Array;
  /** Who is on the board. */
  at: readonly (Cell | null)[];
  /** People and single deductions to leave out, to see if it works without them. See `keyOf`. */
  skip: ReadonlySet<string>;
  log: Entry[];
}

const ALL_PEOPLE = Array.from({ length: PEOPLE }, (_, p) => p);
const ALL_CELLS = Array.from({ length: CELLS }, (_, c) => c);
const LINES = Array.from({ length: N }, (_, i) => i);
const AXES: Axis[] = ['row', 'col'];
const other = (axis: Axis): Axis => (axis === 'row' ? 'col' : 'row');
const lineOf = (axis: Axis, c: Cell) => (axis === 'row' ? rowOf(c) : colOf(c));
const LINE_CELLS = { row: LINES.map((l) => ALL_CELLS.filter((c) => rowOf(c) === l)), col: LINES.map((l) => ALL_CELLS.filter((c) => colOf(c) === l)) };

const subsets = (items: number[], k: number): number[][] =>
  k === 0 ? [[]] : items.flatMap((x, i) => subsets(items.slice(i + 1), k - 1).map((rest) => [x, ...rest]));
const PAIRS = subsets(LINES, 2);
const TRIPLES = subsets(LINES, 3);

const cellsOf = (can: Uint8Array, p: PersonId): Cell[] => ALL_CELLS.filter((c) => can[p * CELLS + c]);
const cellsFor = (s: State, p: PersonId): Cell[] => cellsOf(s.can, p);
const allOut = (can: Uint8Array, list: Spot[]) => list.every(([p, c]) => !can[p * CELLS + c]);
const spots = (people: PersonId[], cells: Cell[]): Spot[] => people.flatMap((p) => cells.map((c): Spot => [p, c]));

/** Leaves out `why`, which depends on what else is known. */
const keyOf = (about: PersonId, reason: Reason): string => `${about} ${JSON.stringify(reason, (key, x) => (key === 'why' ? undefined : x))}`;

/** Log a deduction, if it rules out anything new. Returns whether it did. */
const add = (s: State, entry: Entry): boolean => {
  const { about, reason, out, applies } = entry;
  if (s.skip.has(`${about}`)) return false;
  const fits = applies(s.can);
  const cells = out.filter((c) => s.can[about * CELLS + c] && fits(c));
  if (!cells.length || (s.skip.size && s.skip.has(keyOf(about, reason)))) return false;
  for (const c of cells) s.can[about * CELLS + c] = 0;
  s.log.push(entry);
  return true;
};

/**
 * A deduction that rules out all these cells for all these people for the same reason, separately for each person.
 * `relyOn` gives the ruled out spots it relies on. Most calls have nothing new to rule out, so it's only worked out if needed.
 */
const deduce = (s: State, reason: Reason, people: PersonId[], cells: Cell[], relyOn: () => Spot[] = () => []): boolean => {
  if (!people.some((p) => cells.some((c) => s.can[p * CELLS + c]))) return false;
  const because = relyOn();
  const applies = (can: Uint8Array) => {
    const all = allOut(can, because);
    return () => all;
  };
  const focus = () => ({ reason, because });
  return people.map((about) => add(s, { about, reason, out: cells, applies, focus })).some(Boolean);
};

const othersThan = (p: PersonId) => ALL_PEOPLE.filter((q) => q !== p);
const sameLines = (cell: Cell) => ALL_CELLS.filter((c) => rowOf(c) === rowOf(cell) || colOf(c) === colOf(cell));

/** Somebody without a cell, or a line without anybody, and the ruled out spots that show it. */
const findClash = (s: State): { clash: Clash; because: Spot[] } | null => {
  for (const p of ALL_PEOPLE) {
    if (!cellsFor(s, p).length) return { clash: { type: 'nowhere', p }, because: spots([p], ALL_CELLS) };
  }
  for (const axis of AXES) {
    for (const line of LINES) {
      const cells = LINE_CELLS[axis][line];
      if (!ALL_PEOPLE.some((p) => cells.some((c) => s.can[p * CELLS + c]))) return { clash: { type: 'emptyLine', axis, line }, because: spots(ALL_PEOPLE, cells) };
    }
  }
  return null;
};

type Clue = Prim & { said: Said };

const roomDeduction = (s: State, g: Geometry, clues: Clue[]): boolean => {
  const inside = g.rooms.map((m) => ALL_CELLS.filter((c) => has(m, c)));
  const outside = inside.map((cells) => ALL_CELLS.filter((c) => !cells.includes(c)));
  const canBeIn = (p: PersonId, r: number) => inside[r].some((c) => s.can[p * CELLS + c]);
  const mustBeIn = (p: PersonId, r: number) => canBeIn(p, r) && !outside[r].some((c) => s.can[p * CELLS + c]);
  for (const clue of clues) {
    if (clue.t !== 'count' && clue.t !== 'shares') continue;
    const { p, said } = clue;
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
          return deduce(s, { type: 'notInRoom', p, clue: said, room, because: 'many' }, [p], inside[room], () => spots(definite.slice(0, wanted + 1), outside[room]));
        }
        if (definite.length + open.length < wanted) {
          return deduce(s, { type: 'notInRoom', p, clue: said, room, because: 'few' }, [p], inside[room], () => spots(never, inside[room]));
        }
        if (!sure || !open.length) continue;
        if (definite.length === wanted) {
          return deduce(s, { type: 'roomFull', p, clue: said, room, count: clue.count }, open, inside[room], () => spots([p, ...definite], outside[room]));
        }
        if (definite.length + open.length === wanted) {
          return deduce(s, { type: 'roomNeeds', p, clue: said, room, who: [...definite, ...open].sort((a, b) => a - b) }, open, outside[room],
            () => [...spots([p], outside[room]), ...spots(never, inside[room])]);
        }
      } else {
        const rightIn = (r: number) => inside[r].filter((c) => has(clue.mask, c));
        const partnersIn = (r: number) => rest.filter((q) => rightIn(r).some((c) => s.can[q * CELLS + c]));
        const right = rightIn(room);
        const partners = partnersIn(room);
        if (!partners.length) {
          const rooms = [...g.rooms.keys()].filter((r) => canBeIn(p, r) && !partnersIn(r).length);
          const because = (r: number) => spots(rest, rightIn(r));
          return add(s, {
            about: p, reason: { type: 'noPartner', p, clue: said, rooms }, out: rooms.flatMap((r) => inside[r]),
            applies: (can) => (c) => allOut(can, because(g.scene.roomOf[c])),
            focus: (_, cells) => {
              const used = rooms.filter((r) => cells.some((c) => g.scene.roomOf[c] === r));
              return { reason: { type: 'noPartner', p, clue: said, rooms: used }, because: used.flatMap(because) };
            },
          });
        }
        if (partners.length === 1 && sure) {
          const who = partners[0];
          if (deduce(s, { type: 'partner', p, clue: said, who }, [who], ALL_CELLS.filter((c) => !right.includes(c)),
            () => [...spots([p], outside[room]), ...spots(rest.filter((q) => q !== who), right)])) return true;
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
        && deduce(s, { type: 'groupFills', who: set, axis, lines }, rest(set), cellsIn(lines), () => spots(set, cellsOut(lines)))) return true;
      const who = ALL_PEOPLE.filter((p) => set.some((l) => linesOf[p].includes(l)));
      if (who.length === size
        && deduce(s, { type: 'groupOnly', who, axis, lines: set }, who, cellsOut(set), () => spots(rest(who), cellsIn(set)))) return true;
    }
  }
  for (const axis of AXES) {
    for (const set of size === 2 ? [...LINES.map((l) => [l]), ...sets] : sets) {
      const crossing = union(open.filter((c) => set.includes(lineOf(axis, c))), other(axis));
      if (crossing.length !== set.length) continue;
      const inCrossing = (c: Cell) => crossing.includes(lineOf(other(axis), c));
      const inSet = (c: Cell) => set.includes(lineOf(axis, c));
      if (deduce(s, { type: 'crossing', axis, lines: set, crossing },
        ALL_PEOPLE, ALL_CELLS.filter((c) => inCrossing(c) && !inSet(c)),
        () => spots(ALL_PEOPLE, ALL_CELLS.filter((c) => inSet(c) && !inCrossing(c))))) return true;
    }
  }
  return false;
};

const OPPOSITE: Record<Direction, Direction> = { north: 'south', south: 'north', east: 'west', west: 'east' };

type PairClue = Extract<Clue, { t: 'pair' }>;

/** For a clue with a distance: the row or column where that puts `other`. */
const jump = ({ p, said }: PairClue, other: PersonId): { axis: Axis; to: (line: number) => number } | null => {
  if (said?.type !== 'exactDirection') return null;
  const dir = other === p ? said.dir : OPPOSITE[said.dir];
  const by = dir === 'south' || dir === 'east' ? said.distance : -said.distance;
  return { axis: dir === 'north' || dir === 'south' ? 'row' : 'col', to: (line) => line + by };
};
const placedIn = (at: State['at'], axis: Axis, line: number) => ALL_PEOPLE.filter((q) => at[q] !== null && lineOf(axis, at[q]) === line);

/** What is wrong with the cells `gone` for one person of a clue, the cells where `other` can't be according to that, and the `gone` cells which that doesn't explain. */
const explain = (can: Uint8Array, at: State['at'], g: Geometry, clue: PairClue, other: PersonId, gone: Cell[]): { why: Why[]; ruledOut: Cell[]; rest: Cell[] } => {
  const { said } = clue;
  const theirs = cellsOf(can, other);
  const roomOf = (c: Cell) => g.scene.roomOf[c];
  const why: Why[] = [];
  let ruledOut: Cell[] = [];
  /** Cells that nothing below explains. */
  let rest = gone;

  const exact = jump(clue, other);
  if (exact) {
    const { axis, to } = exact;
    const groups = { offBoard: [] as number[], filled: [] as number[], cannot: [] as number[] };
    for (const l of LINES.filter((x) => gone.some((c) => lineOf(axis, c) === x))) {
      if (!LINES.includes(to(l))) groups.offBoard.push(l);
      else if (placedIn(at, axis, to(l)).length) groups.filled.push(l);
      else if (!theirs.some((d) => lineOf(axis, d) === to(l))) groups.cannot.push(l);
    }
    const { offBoard, filled, cannot } = groups;
    if (offBoard.length) why.push({ type: 'offBoard', axis, mine: offBoard });
    if (filled.length) why.push({ type: 'filled', axis, mine: filled, theirs: filled.map(to), by: filled.flatMap((l) => placedIn(at, axis, to(l))) });
    if (cannot.length) why.push({ type: 'cannot', axis, mine: cannot, theirs: cannot.map(to) });
    rest = gone.filter((c) => !Object.values(groups).flat().includes(lineOf(axis, c)));
    // Lines with somebody on the board need no further proof.
    ruledOut = cannot.flatMap((l) => LINE_CELLS[axis][to(l)]);
  } else if (said?.type === 'direction') {
    const axis: Axis = said.dir === 'north' || said.dir === 'south' ? 'row' : 'col';
    // Which way `other` is from here.
    const dir = other === clue.p ? said.dir : OPPOSITE[said.dir];
    const sign = dir === 'south' || dir === 'east' ? 1 : -1;
    const isBeyond = (l: number, from: number) => (l - from) * sign > 0;
    const impossible = LINES.filter((l) => gone.some((c) => lineOf(axis, c) === l) && !theirs.some((d) => isBeyond(lineOf(axis, d), l)));
    if (impossible.length) {
      const line = sign > 0 ? Math.min(...impossible) : Math.max(...impossible);
      why.push({ type: 'limit', dir, line });
      rest = gone.filter((c) => !impossible.includes(lineOf(axis, c)));
      ruledOut = ALL_CELLS.filter((d) => isBeyond(lineOf(axis, d), line));
    }
  } else {
    const rooms = [...new Set(gone.map(roomOf))].sort((a, b) => a - b);
    const together = said?.type !== 'notSameRoom';
    const impossible = rooms.filter((r) => (together ? !theirs.some((d) => roomOf(d) === r) : theirs.every((d) => roomOf(d) === r)));
    if (impossible.length) {
      why.push(together ? { type: 'notInRooms', rooms: impossible } : { type: 'inRoom', room: impossible[0] });
      rest = gone.filter((c) => !impossible.includes(roomOf(c)));
      ruledOut = ALL_CELLS.filter((d) => impossible.includes(roomOf(d)) === together);
    }
  }
  if (rest.length) why.push({ type: 'sameLine', cells: rest });
  return { why, ruledOut, rest };
};

/** Clues about two people, one of whom is on the board or not. */
const pairDeduction = (s: State, g: Geometry, clues: Clue[], placed: boolean): boolean => {
  for (const clue of clues) {
    if (clue.t !== 'pair') continue;
    for (const [x, other, match] of [[clue.p, clue.q, clue.fwd], [clue.q, clue.p, clue.back]] as const) {
      if ((s.at[other] !== null) !== placed) continue;
      const exact = placed ? null : jump(clue, other);
      const isFilled = (c: Cell) => exact !== null && placedIn(s.at, exact.axis, exact.to(lineOf(exact.axis, c))).length > 0;
      const reason = { type: 'pair', p: clue.p, clue: clue.said, about: x, other, placed, why: [] as Why[] } as const;
      if (add(s, {
        about: x, reason, out: ALL_CELLS,
        applies: (can) => {
          const theirs = cellsOf(can, other);
          return (c) => isFilled(c) || !theirs.some((d) => has(match[c], d));
        },
        focus: (can, cells) => {
          if (placed) return { reason, because: [] };
          const { why, ruledOut, rest } = explain(can, s.at, g, clue, other, cells);
          return { reason: { ...reason, why }, because: spots([other], ALL_CELLS.filter((d) => ruledOut.includes(d) || rest.some((c) => has(match[c], d)))) };
        },
      })) return true;
    }
  }
  return false;
};

/** Make the easiest deduction there is. Returns false when there is none. */
const advance = (s: State, g: Geometry, clues: Clue[]): boolean => {
  for (const clue of clues) {
    if (clue.t === 'cells' && deduce(s, { type: 'clue', p: clue.p, clue: clue.said },
      [clue.p], ALL_CELLS.filter((c) => !has(clue.mask, c)))) return true;
  }
  for (const p of ALL_PEOPLE) {
    if (s.at[p] !== null) continue;
    const taken = ALL_PEOPLE.flatMap((q) => (s.at[q] === null ? [] : [{ q, cells: sameLines(s.at[q]) }]));
    if (add(s, {
      about: p, reason: { type: 'taken', who: taken.map(({ q }) => q) }, out: [...new Set(taken.flatMap(({ cells }) => cells))], applies: () => () => true,
      focus: (_, cells) => {
        // As few people as possible.
        const who: PersonId[] = [];
        for (let left = cells; left.length;) {
          const count = (x: { cells: Cell[] }) => left.filter((c) => x.cells.includes(c)).length;
          const best = taken.reduce((a, b) => (count(b) > count(a) ? b : a));
          who.push(best.q);
          left = left.filter((c) => !best.cells.includes(c));
        }
        return { reason: { type: 'taken', who: who.sort((a, b) => a - b) }, because: [] };
      },
    })) return true;
  }
  for (const clue of clues) {
    if (clue.t === 'others' && deduce(s, { type: 'onlyOne', p: clue.p, clue: clue.said },
      othersThan(clue.p), ALL_CELLS.filter((c) => has(clue.mask, c)))) return true;
  }
  if (pairDeduction(s, g, clues, true)) return true;
  for (const p of ALL_PEOPLE) {
    const cells = cellsFor(s, p);
    if (cells.length === 1 && deduce(s, { type: 'sure', p, cell: cells[0] }, othersThan(p), sameLines(cells[0]), () => spots([p], ALL_CELLS))) return true;
  }
  for (const axis of AXES) {
    for (const p of ALL_PEOPLE) {
      const lines = new Set(cellsFor(s, p).map((c) => lineOf(axis, c)));
      if (lines.size !== 1) continue;
      const [line] = lines;
      if (deduce(s, { type: 'line', p, axis, line }, othersThan(p), LINE_CELLS[axis][line],
        () => spots([p], ALL_CELLS.filter((c) => lineOf(axis, c) !== line)))) return true;
    }
    for (const line of LINES) {
      const who = ALL_PEOPLE.filter((p) => LINE_CELLS[axis][line].some((c) => s.can[p * CELLS + c]));
      if (who.length === 1 && deduce(s, { type: 'onlyInLine', p: who[0], axis, line },
        who, ALL_CELLS.filter((c) => lineOf(axis, c) !== line),
        () => spots(othersThan(who[0]), LINE_CELLS[axis][line]))) return true;
    }
  }
  if (pairDeduction(s, g, clues, false)) return true;
  return roomDeduction(s, g, clues) || groupDeduction(s, PAIRS) || groupDeduction(s, TRIPLES);
};

/** Follows from a clue and the people on the board, without knowing anything else. */
const isDirect = (r: Reason): boolean =>
  r.type === 'clue' || r.type === 'taken' || r.type === 'onlyOne' || (r.type === 'pair' && r.placed);

/** An entry that is part of a proof, down to what matters there. */
interface Used {
  entry: Entry;
  reason: Reason;
  /** The cells that matter. */
  cells: Cell[];
  /** The ruled out spots it relies on, and which others in the list rule those out. */
  because: Spot[];
  needs: Set<number>;
}
/** The spots that have to be ruled out, or null if they aren't yet. */
type Goal = (can: Uint8Array) => Spot[] | null;

/** Go through the entries again, and keep only what leads to the goal. `given` is what they rely on besides each other. */
const trim = (start: Uint8Array, entries: Entry[], goal: Goal): { used: Used[]; given: Spot[] } | null => {
  const can = start.slice();
  const by = new Int16Array(can.length).fill(-1);
  const runs = entries.map((entry, i) => {
    const before = can.slice();
    const at = entry.about * CELLS;
    const fits = entry.applies(before);
    for (const c of entry.out.filter((x) => before[at + x] && fits(x))) {
      can[at + c] = 0;
      by[at + c] = i;
    }
    return { entry, before };
  });
  const wanted = goal(can);
  if (!wanted) return null;

  const cells = entries.map(() => new Set<Cell>());
  const given = new Map<number, Spot>();
  const want = (list: Spot[]): Set<number> => {
    const from = new Set<number>();
    for (const spot of list) {
      const i = by[spot[0] * CELLS + spot[1]];
      if (i < 0) given.set(spot[0] * CELLS + spot[1], spot);
      else {
        cells[i].add(spot[1]);
        from.add(i);
      }
    }
    return from;
  };
  want(wanted);
  const found = new Map<number, Used>();
  for (let i = runs.length - 1; i >= 0; i--) {
    if (!cells[i].size) continue;
    const { entry, before } = runs[i];
    const mine = [...cells[i]].sort((a, b) => a - b);
    const { reason, because } = entry.focus(before, mine);
    found.set(i, { entry, reason, cells: mine, because, needs: want(because) });
  }
  const order = [...found.keys()].sort((a, b) => a - b);
  const used = order.map((i) => ({ ...found.get(i)!, needs: new Set([...found.get(i)!.needs].map((j) => order.indexOf(j))) }));
  return { used, given: [...given.values()] };
};

/** Reasons that read the same are the same fact, whoever it is that they rule out cells for. */
const factKey = (r: Reason): string => JSON.stringify(r.type === 'onlyOne' ? { ...r, type: 'clue' } : r);

/** How hard one part of a proof is to follow. */
const effort = ({ reason }: Used): number =>
  (isDirect(reason) ? 1 : 2) + (reason.type === 'whatIf' ? 5 + reason.then.length : 0);

/** Leave out every entry that the goal can be reached without, the hardest ones first. */
const shorten = (start: Uint8Array, entries: Entry[], goal: Goal) => {
  let best = trim(start, entries, goal)!;
  for (const { entry } of [...best.used].reverse().sort((a, b) => effort(b) - effort(a))) {
    const rest = best.used.map((x) => x.entry).filter((x) => x !== entry);
    if (rest.length < best.used.length) best = trim(start, rest, goal) ?? best;
  }
  return best;
};

interface Refuted { cell: Cell; then: Plain[]; clash: Clash; blocked: Cell[]; because: Spot[] }

/** What goes wrong when p is in this cell, or null if nothing does as far as the deductions above can tell. Only looks for a shorter chain if it's longer than `fine`, as that is slow. */
const refute = (s: State, g: Geometry, clues: Clue[], p: PersonId, cell: Cell, fine = 0): Refuted | null => {
  const t: State = { ...s, can: s.can.slice(), log: [] };
  const start: Reason = { type: 'sure', p, cell };
  deduce(t, start, [p], ALL_CELLS.filter((c) => c !== cell));
  deduce(t, start, othersThan(p), sameLines(cell));
  let found = findClash(t);
  while (!found && advance(t, g, clues)) found = findClash(t);
  if (!found) return null;
  const { clash, because } = found;
  const goal: Goal = (can) => (allOut(can, because) ? because : null);
  const thenOf = (used: Used[]) => [...new Set(used.map((x) => x.reason))].filter((r): r is Plain => r !== start && r.type !== 'whatIf');
  let { used, given } = trim(s.can, t.log, goal)!;
  if (thenOf(used).length > fine) ({ used, given } = shorten(s.can, used.map((x) => x.entry), goal));

  /** Where it shows that something is impossible. */
  const blocked = (): Cell[] => {
    if (clash.type === 'emptyLine') return LINE_CELLS[clash.axis][clash.line].filter((c) => ALL_PEOPLE.some((q) => s.can[q * CELLS + c]));
    if (clash.p !== p) return cellsFor(s, clash.p);
    // Their own cell was ruled out, by the last thing that is about them.
    const last = used.filter((x) => x.entry.about === p).at(-1)!;
    const matters = last.reason.type === 'noPartner' ? ([, c]: Spot) => has(g.free, c)
      : last.reason.type === 'pair' ? ([q, c]: Spot) => s.can[q * CELLS + c] : () => false;
    return [...new Set(last.because.filter(matters).map(([, c]) => c))].sort((a, b) => a - b);
  };
  // What follows from p being there needs no other proof, even if there is one.
  const isGiven = ([q, c]: Spot) => (q === p ? c === cell : rowOf(c) !== rowOf(cell) && colOf(c) !== colOf(cell));
  return { cell, clash, blocked: blocked(), because: given.filter(isGiven), then: thenOf(used) };
};

/** Chains up to this length are easy enough to follow. */
const EASY_STEPS = 3;
/** What every cell that stays open counts for, compared to one more thing to read. */
const OPEN_COST = 5;

/**
 * Try out one person's cells: whoever ends up with few cells after the least to read, including what has to be known first.
 * Longer chains only count if there is nothing shorter anywhere. `start` is what was open before anything in the log. Returns whether anything breaks.
 */
const whatIfDeduction = (s: State, g: Geometry, clues: Clue[], start: Uint8Array): boolean => {
  const people = ALL_PEOPLE.map((p) => ({ p, cells: cellsFor(s, p) })).filter(({ cells }) => cells.length > 1);
  const tryAll = (fine: number) => people.map(({ p, cells }) => ({ p, cells, all: cells.map((c) => refute(s, g, clues, p, c, fine)).filter((x) => x !== null) }));
  const shortest = (list: ReturnType<typeof tryAll>) => Math.min(...list.flatMap(({ all }) => all.map((x) => x.then.length)));
  let tried = tryAll(Infinity);
  // Most of the time there is an easy one right away.
  if (shortest(tried) > EASY_STEPS) tried = tryAll(EASY_STEPS);
  const longest = Math.max(EASY_STEPS, shortest(tried));
  let best: { p: PersonId; refuted: Refuted[]; cost: number } | null = null;
  for (const { p, cells, all } of tried) {
    const refuted = all.filter((x) => x.then.length <= longest).map(({ cell }) => refute(s, g, clues, p, cell)!);
    if (!refuted.length) continue;
    const because = refuted.flatMap((x) => x.because);
    const facts = new Set(shorten(start, s.log, (can) => (allOut(can, because) ? because : null)).used.map((x) => factKey(x.reason)));
    const cost = facts.size + refuted.reduce((sum, x) => sum + 1 + x.then.length, 0) + (cells.length - refuted.length - 1) * OPEN_COST;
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
    const tried = (cells: Cell[]) => group.filter((x) => cells.includes(x.cell));
    const because = (cells: Cell[]) => tried(cells).flatMap((x) => x.because);
    const reason = (cells: Cell[]): Reason => ({
      type: 'whatIf', p, cells, then: group[0].then, clash: group[0].clash,
      blocked: [...new Set(tried(cells).flatMap((x) => x.blocked))].sort((a, b) => a - b),
    });
    const out = group.map((x) => x.cell);
    add(s, { about: p, reason: reason(out), out, applies: (can) => (c) => allOut(can, because([c])), focus: (_, cells) => ({ reason: reason(cells), because: because(cells) }) });
  }
  return true;
};

/** What leaves only one cell for a person, and how hard that is to follow. */
interface Proof { person: PersonId; used: Used[]; cost: number }

const onlyOneCell = (person: PersonId): Goal => (can) => {
  const out = ALL_CELLS.filter((c) => !can[person * CELLS + c]);
  return out.length === CELLS - 1 ? spots([person], out) : null;
};

const prove = (start: Uint8Array, log: Entry[], person: PersonId): Proof => {
  const { used } = shorten(start, log, onlyOneCell(person));
  return { person, used, cost: used.reduce((sum, x) => sum + effort(x) + (x.entry.about === person ? 1 : 0), 0) };
};

/**
 * One group for each fact, in an order that is easy to follow: the same people as long as possible, but nothing before what it relies on.
 * The same reason always relies on the same things, so groups can't wait for each other.
 */
const byFact = (used: Used[]): Used[][] => {
  const groups = new Map<string, number[]>();
  used.forEach(({ reason }, i) => groups.set(factKey(reason), [...groups.get(factKey(reason)) ?? [], i]));
  const todo = new Set(used.keys());
  const waiting = new Set(groups.values());
  const order: Used[][] = [];
  const peopleOf = (group: Used[] = []) => group.map((x) => x.entry.about).join();
  while (waiting.size) {
    const ready = [...waiting].filter((group) => !group.some((i) => [...used[i].needs].some((j) => todo.has(j))));
    const next = ready.find((group) => peopleOf(group.map((i) => used[i])) === peopleOf(order.at(-1))) ?? ready[0];
    waiting.delete(next);
    for (const i of next) todo.delete(i);
    order.push(next.map((i) => used[i]));
  }
  return order;
};

const joinChange = (a: Change, b: Change) => {
  a.open = b.open;
  a.gone.push(...b.gone);
};
/** Add a fact to the others, or to the same one from earlier. */
const addFact = (basis: Fact[], fact: Fact) => {
  const key = factKey(fact.reasons[0]);
  const same = basis.find((x) => factKey(x.reasons[0]) === key);
  if (!same) basis.push(fact);
  for (const x of same ? fact.people : []) {
    const known = same!.people.find(({ about }) => about === x.about);
    if (known) joinChange(known, x);
    else same!.people.push(x);
  }
};
/** Facts in a row that are about the same people read better together. */
const joinFacts = (basis: Fact[]): Fact[] => {
  // What was added to a fact later is also known in the ones after it.
  const out = new Set<number>();
  for (const x of basis.flatMap(({ people }) => people)) {
    for (const c of x.gone) out.add(x.about * CELLS + c);
    x.open = x.open.filter((c) => !out.has(x.about * CELLS + c));
  }
  const joined: Fact[] = [];
  const peopleOf = (fact?: Fact) => fact?.people.map((x) => x.about).join();
  for (const fact of basis) {
    const last = joined.at(-1);
    if (last && peopleOf(last) === peopleOf(fact)) {
      last.reasons.push(...fact.reasons);
      last.people.forEach((x, i) => joinChange(x, fact.people[i]));
    } else {
      joined.push(fact);
    }
  }
  return joined;
};

/** Turn a proof into steps. Each one tells about the others only what it needs, and what wasn't told before. */
const arrange = (start: Uint8Array, { person, used }: Proof): HintStep[] => {
  /** What was told so far, and what follows from that without being worth a mention. */
  const told = start.slice();
  const known = start.slice();
  const tell = ({ entry: { about, out, applies }, reason, cells }: Used): Finding => {
    const at = about * CELLS;
    // Cells without room for anybody are not worth a mention either.
    const gone = cells.filter((c) => told[at + c]);
    const fits = applies(known);
    if (about !== person) for (const c of out.filter(fits)) known[at + c] = 0;
    for (const c of gone) told[at + c] = known[at + c] = 0;
    return { about, reasons: [reason], open: cellsOf(known, about), gone };
  };
  const others = used.map((x) => x.entry).filter((x) => x.about !== person);
  const mine = used.filter((x) => x.entry.about === person);
  const steps: HintStep[] = [];
  // Start with what follows from the person's own clue and the board.
  for (const { entry, cells } of [...mine.filter((x) => isDirect(x.reason)), ...mine.filter((x) => !isDirect(x.reason))]) {
    const goal: Goal = (can) => (cells.every(entry.applies(can)) ? entry.focus(can, cells).because : null);
    const last = steps.at(-1);
    // Two attempts in a row are one step, unless the second relies on the first.
    const apart = told.slice();
    const isNextTry = last !== undefined && entry.reason.type === 'whatIf' && last.reasons[0].type === 'whatIf';
    if (isNextTry) for (const c of last.gone) apart[person * CELLS + c] = 1;
    const joined = isNextTry && trim(apart, others, goal) !== null;
    const basis = last && joined ? last.basis : [];
    for (const group of byFact(shorten(joined ? apart : told, others, goal).used)) {
      addFact(basis, { reasons: [group[0].reason], people: group.map(tell).map(({ about, open, gone }) => ({ about, open, gone })) });
    }
    const step = tell({ entry, cells, reason: entry.focus(told, cells).reason, because: [], needs: new Set() });
    if (last && joined) {
      last.reasons.push(...step.reasons);
      joinChange(last, step);
    } else {
      steps.push({ ...step, basis });
    }
  }
  return steps.map((step) => ({ ...step, basis: joinFacts(step.basis) }));
};

const cluesOf = (g: Geometry, { clues }: Pick<Puzzle, 'clues'>): Clue[] => [
  ...clues.flatMap((clue, p) => clue.flatMap((said) => compile(g, p, said).map((x) => ({ ...x, said })))),
  { ...VICTIM_RULE, said: null },
];
const startWith = (g: Geometry, at: readonly (Cell | null)[], skip: string[] = []): State => {
  const can = new Uint8Array(PEOPLE * CELLS);
  for (const [p, c] of spots(ALL_PEOPLE, ALL_CELLS)) can[p * CELLS + c] = has(g.free, c) && (at[p] === null || at[p] === c) ? 1 : 0;
  return { can, at, skip: new Set(skip), log: [] };
};

/** Can the puzzle be solved with this many rounds of "what if", and chains of this length? */
export const isWithin = (puzzle: Pick<Puzzle, 'scene' | 'clues'>, limits: { rounds: number; steps: number }): boolean => {
  const g = buildGeometry(puzzle.scene);
  const clues = cluesOf(g, puzzle);
  const s = startWith(g, ALL_PEOPLE.map(() => null));
  for (let rounds = 0; ; rounds++) {
    while (advance(s, g, clues));
    const open = ALL_PEOPLE.filter((p) => cellsFor(s, p).length > 1).sort((a, b) => cellsFor(s, a).length - cellsFor(s, b).length);
    if (!open.length) return true;
    if (rounds === limits.rounds) return false;
    const isOut = open.some((p) => {
      const out = cellsFor(s, p).filter((c) => (refute(s, g, clues, p, c, limits.steps)?.then.length ?? Infinity) <= limits.steps);
      for (const c of out) s.can[p * CELLS + c] = 0;
      return out.length > 0;
    });
    if (!isOut) return false;
  }
};

/** The person who is easiest to place next, and why they go there. `at` must be right, and not complete. */
export const placeNext = (puzzle: Puzzle, at: readonly (Cell | null)[]): Placement => {
  const g = buildGeometry(puzzle.scene);
  const clues = cluesOf(g, puzzle);
  const missing = ALL_PEOPLE.filter((p) => at[p] === null);
  const isKnown = (s: State, p: PersonId) => cellsFor(s, p).length === 1;
  const begin = (skip: string[]) => startWith(g, at, skip);

  const s = begin([]);
  const start = s.can.slice();
  do while (advance(s, g, clues));
  while (!missing.some((p) => isKnown(s, p)) && whatIfDeduction(s, g, clues, start));
  // Can only happen with puzzles saved by older versions.
  if (!missing.some((p) => isKnown(s, p))) {
    const p = [...missing].sort((a, b) => cellsFor(s, a).length - cellsFor(s, b).length)[0];
    deduce(s, { type: 'try', p, cell: puzzle.solution[p] }, [p], cellsFor(s, p).filter((c) => c !== puzzle.solution[p]));
  }

  /** Leave out one thing after the other, as long as that makes it easier. */
  const simplify = (proof: Proof, keysOf: (e: Entry) => string): Proof => {
    let best = proof;
    const skip: string[] = [];
    for (const key of new Set(proof.used.map((x) => x.entry).filter((e) => e.about !== proof.person).map(keysOf))) {
      if (!best.used.some(({ entry }) => entry.about !== best.person && keysOf(entry) === key)) continue;
      const t = begin([...skip, key]);
      while (!isKnown(t, proof.person) && advance(t, g, clues));
      if (!isKnown(t, proof.person)) continue;
      const shorter = prove(start, t.log, proof.person);
      if (shorter.cost >= best.cost) continue;
      best = shorter;
      skip.push(key);
    }
    return best;
  };
  const easiest = (proofs: Proof[]) => proofs.sort((a, b) => a.cost - b.cost)[0];
  const proofs = missing.filter((p) => isKnown(s, p)).map((p) => prove(start, s.log, p));
  let best = easiest(proofs);
  if (!s.log.some(({ reason }) => reason.type === 'whatIf' || reason.type === 'try')) {
    best = simplify(easiest(proofs.slice(0, 4).map((x) => simplify(x, (e) => `${e.about}`))), (e) => keyOf(e.about, e.reason));
  }
  return { person: best.person, steps: arrange(start, best) };
};
