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
  /** Putting p in any of these cells leads to the same contradiction, by way of the `then` steps. */
  | { type: 'whatIf'; p: PersonId; cells: Cell[]; then: Reason[]; clash: Clash }
  /** No deduction left: of p's cells, only this one leads to a solution. */
  | { type: 'try'; p: PersonId; cell: Cell };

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

/** Something that rules out cells for one person. */
export interface Finding {
  about: PersonId;
  reasons: Reason[];
  /** Cells left for them after this, and cells it rules out. */
  open: Cell[];
  gone: Cell[];
}
/** One step of placing somebody. `basis` is what has to be known about other people first. */
export interface HintStep extends Finding { basis: Finding[] }

/** Everything it takes to place one person, given who is on the board already. The last step leaves one cell. */
export interface Placement { person: PersonId; steps: HintStep[] }

type Spot = readonly [PersonId, Cell];
/** One person can't be in some cells, for one reason. */
interface Entry { reason: Reason; about: PersonId; cells: Cell[]; needs: Set<number> }
interface State {
  /** 1 while person p may be in cell c, at p * 81 + c. */
  can: Uint8Array;
  /** Which entry ruled that out, or -1 if it is given. */
  by: Int16Array;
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

const cellsFor = (s: State, p: PersonId): Cell[] => ALL_CELLS.filter((c) => s.can[p * CELLS + c]);
const spots = (people: PersonId[], cells: Cell[]): Spot[] => people.flatMap((p) => cells.map((c): Spot => [p, c]));

/** Leaves out `why`, which depends on what else is known. */
const keyOf = (about: PersonId, reason: Reason): string => `${about} ${JSON.stringify(reason, (key, x) => (key === 'why' ? undefined : x))}`;

/** Log what a deduction newly rules out, separately for each person. `because` are the ruled out spots it relies on. */
const deduce = (s: State, reason: Reason, out: Spot[], because: Spot[]): boolean => {
  const removed = out.filter(([p, c]) => s.can[p * CELLS + c] && !s.skip.has(`${p}`));
  const before = s.log.length;
  const needs = new Set(because.map(([p, c]) => s.by[p * CELLS + c]).filter((i) => i >= 0));
  for (const about of new Set(removed.map(([p]) => p))) {
    if (s.skip.size && s.skip.has(keyOf(about, reason))) continue;
    const cells = removed.filter(([p]) => p === about).map(([, c]) => c);
    for (const c of cells) {
      s.can[about * CELLS + c] = 0;
      s.by[about * CELLS + c] = s.log.length;
    }
    s.log.push({ reason, about, cells, needs });
  }
  return s.log.length > before;
};

const othersThan = (p: PersonId) => ALL_PEOPLE.filter((q) => q !== p);
const sameLines = (cell: Cell) => ALL_CELLS.filter((c) => rowOf(c) === rowOf(cell) || colOf(c) === colOf(cell));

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
          return deduce(s, { type: 'notInRoom', p, clue: said, room, because: 'many' }, spots([p], inside[room]), spots(definite.slice(0, wanted + 1), outside[room]));
        }
        if (definite.length + open.length < wanted) {
          return deduce(s, { type: 'notInRoom', p, clue: said, room, because: 'few' }, spots([p], inside[room]), spots(never, inside[room]));
        }
        if (!sure || !open.length) continue;
        if (definite.length === wanted) {
          return deduce(s, { type: 'roomFull', p, clue: said, room, count: clue.count }, spots(open, inside[room]), spots([p, ...definite], outside[room]));
        }
        if (definite.length + open.length === wanted) {
          return deduce(s, { type: 'roomNeeds', p, clue: said, room, who: [...definite, ...open].sort((a, b) => a - b) }, spots(open, outside[room]),
            [...spots([p], outside[room]), ...spots(never, inside[room])]);
        }
      } else {
        const rightIn = (r: number) => inside[r].filter((c) => has(clue.mask, c));
        const partnersIn = (r: number) => rest.filter((q) => rightIn(r).some((c) => s.can[q * CELLS + c]));
        const right = rightIn(room);
        const partners = partnersIn(room);
        if (!partners.length) {
          const rooms = [...g.rooms.keys()].filter((r) => canBeIn(p, r) && !partnersIn(r).length);
          return deduce(s, { type: 'noPartner', p, clue: said, rooms }, spots([p], rooms.flatMap((r) => inside[r])), spots(rest, rooms.flatMap(rightIn)));
        }
        if (partners.length === 1 && sure) {
          const who = partners[0];
          if (deduce(s, { type: 'partner', p, clue: said, who }, spots([who], ALL_CELLS.filter((c) => !right.includes(c))),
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

const OPPOSITE: Record<Direction, Direction> = { north: 'south', south: 'north', east: 'west', west: 'east' };

/** What is wrong with the cells `gone` for one person of a clue, and the cells where `other` can't be according to that. */
const explain = (s: State, g: Geometry, clue: Extract<Clue, { t: 'pair' }>, other: PersonId, gone: Cell[]): { why: Why[]; ruledOut: Cell[] } => {
  const { said } = clue;
  const theirs = cellsFor(s, other);
  const roomOf = (c: Cell) => g.scene.roomOf[c];
  const why: Why[] = [];
  let ruledOut: Cell[] = [];
  /** Cells that nothing below explains. */
  let rest = gone;

  if (said?.type === 'exactDirection' || said?.type === 'direction') {
    const axis: Axis = said.dir === 'north' || said.dir === 'south' ? 'row' : 'col';
    // Which way `other` is from here.
    const dir = other === clue.p ? said.dir : OPPOSITE[said.dir];
    const sign = dir === 'south' || dir === 'east' ? 1 : -1;
    const mine = LINES.filter((l) => gone.some((c) => lineOf(axis, c) === l));
    if (said.type === 'exactDirection') {
      const groups = { offBoard: [] as number[], filled: [] as number[], cannot: [] as number[] };
      const to = (l: number) => l + sign * said.distance;
      const placedIn = (l: number) => ALL_PEOPLE.filter((q) => s.at[q] !== null && lineOf(axis, s.at[q]) === l);
      for (const l of mine) {
        if (!LINES.includes(to(l))) groups.offBoard.push(l);
        else if (placedIn(to(l)).length) groups.filled.push(l);
        else if (!theirs.some((d) => lineOf(axis, d) === to(l))) groups.cannot.push(l);
      }
      const { offBoard, filled, cannot } = groups;
      if (offBoard.length) why.push({ type: 'offBoard', axis, mine: offBoard });
      if (filled.length) why.push({ type: 'filled', axis, mine: filled, theirs: filled.map(to), by: filled.flatMap((l) => placedIn(to(l))) });
      if (cannot.length) why.push({ type: 'cannot', axis, mine: cannot, theirs: cannot.map(to) });
      rest = gone.filter((c) => !Object.values(groups).flat().includes(lineOf(axis, c)));
      ruledOut = [...filled, ...cannot].flatMap((l) => LINE_CELLS[axis][to(l)]);
    } else {
      const isBeyond = (l: number, from: number) => (l - from) * sign > 0;
      const impossible = mine.filter((l) => !theirs.some((d) => isBeyond(lineOf(axis, d), l)));
      if (impossible.length) {
        const line = sign > 0 ? Math.min(...impossible) : Math.max(...impossible);
        why.push({ type: 'limit', dir, line });
        rest = gone.filter((c) => !impossible.includes(lineOf(axis, c)));
        ruledOut = ALL_CELLS.filter((d) => isBeyond(lineOf(axis, d), line));
      }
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
  return { why, ruledOut };
};

/** Clues about two people, one of whom is on the board or not. */
const pairDeduction = (s: State, g: Geometry, clues: Clue[], placed: boolean): boolean => {
  for (const clue of clues) {
    if (clue.t !== 'pair') continue;
    for (const [x, other, match] of [[clue.p, clue.q, clue.fwd], [clue.q, clue.p, clue.back]] as const) {
      if ((s.at[other] !== null) !== placed) continue;
      const theirs = cellsFor(s, other);
      const gone = cellsFor(s, x).filter((c) => !theirs.some((d) => has(match[c], d)));
      if (!gone.length) continue;
      const { why, ruledOut } = placed ? { why: [], ruledOut: [] } : explain(s, g, clue, other, gone);
      if (deduce(s, { type: 'pair', p: clue.p, clue: clue.said, about: x, other, placed, why }, spots([x], gone),
        spots([other], ALL_CELLS.filter((d) => ruledOut.includes(d) || gone.some((c) => has(match[c], d)))))) return true;
    }
  }
  return false;
};

/** Make the easiest deduction there is. Returns false when there is none. */
const advance = (s: State, g: Geometry, clues: Clue[]): boolean => {
  for (const clue of clues) {
    if (clue.t === 'cells' && deduce(s, { type: 'clue', p: clue.p, clue: clue.said },
      spots([clue.p], ALL_CELLS.filter((c) => !has(clue.mask, c))), [])) return true;
  }
  for (const p of ALL_PEOPLE) {
    if (s.at[p] !== null) continue;
    const mine = cellsFor(s, p);
    const taken = ALL_PEOPLE.flatMap((q) => {
      const c = s.at[q];
      return c === null ? [] : [{ q, cells: sameLines(c).filter((x) => mine.includes(x)) }];
    }).filter(({ cells }) => cells.length);
    if (taken.length && deduce(s, { type: 'taken', who: taken.map(({ q }) => q) }, spots([p], taken.flatMap(({ cells }) => cells)), [])) return true;
  }
  for (const clue of clues) {
    if (clue.t === 'others' && deduce(s, { type: 'onlyOne', p: clue.p, clue: clue.said },
      spots(othersThan(clue.p), ALL_CELLS.filter((c) => has(clue.mask, c))), [])) return true;
  }
  if (pairDeduction(s, g, clues, true)) return true;
  for (const p of ALL_PEOPLE) {
    const cells = cellsFor(s, p);
    if (cells.length === 1 && deduce(s, { type: 'sure', p, cell: cells[0] }, spots(othersThan(p), sameLines(cells[0])), spots([p], ALL_CELLS))) return true;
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
  if (pairDeduction(s, g, clues, false)) return true;
  return roomDeduction(s, g, clues) || groupDeduction(s, PAIRS) || groupDeduction(s, TRIPLES);
};

/** These entries and everything they rely on, in order. */
const trace = (log: Entry[], start: Iterable<number>): number[] => {
  const found = new Set<number>();
  const visit = (i: number) => {
    if (found.has(i)) return;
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
  const t: State = { ...s, can: s.can.slice(), by: s.by.slice(), log: s.log.slice() };
  const start: Reason = { type: 'sure', p, cell };
  deduce(t, start, [...spots([p], ALL_CELLS.filter((c) => c !== cell)), ...spots(othersThan(p), sameLines(cell))], []);
  let found = findClash(t);
  while (!found && advance(t, g, clues)) found = findClash(t);
  if (!found) return null;
  const used = trace(t.log, found.because.map(([q, c]) => t.by[q * CELLS + c]).filter((i) => i >= 0));
  return {
    cell, clash: found.clash, needs: new Set(used.filter((i) => i < base)),
    then: [...new Set(used.filter((i) => i >= base).map((i) => t.log[i].reason))].filter((r) => r !== start),
  };
};

/** Try out one person's cells: whoever ends up with the fewest cells, by the shortest reasoning. */
const whatIfDeduction = (s: State, g: Geometry, clues: Clue[]): boolean => {
  let best: { p: PersonId; refuted: Refuted[]; cost: number } | null = null;
  for (const p of ALL_PEOPLE) {
    if (s.at[p] !== null) continue;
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

/** Follows from a clue and the people on the board, without knowing anything else. */
const isDirect = (r: Reason): boolean =>
  r.type === 'clue' || r.type === 'taken' || r.type === 'onlyOne' || (r.type === 'pair' && r.placed);

/** The entries that leave only one cell for a person, and how hard they are to follow. */
interface Proof { person: PersonId; log: Entry[]; used: number[]; cost: number }

const prove = ({ log, by }: State, person: PersonId): Proof => {
  const used = trace(log, ALL_CELLS.map((c) => by[person * CELLS + c]).filter((i) => i >= 0));
  const cost = used.map((i) => log[i]).reduce((sum, { about, reason }) =>
    sum + (isDirect(reason) ? 1 : 2) + (about === person ? 1 : 0) + (reason.type === 'whatIf' ? 5 + reason.then.length : 0), 0);
  return { person, log, used, cost };
};

const arrange = ({ person, log, used }: Proof, free: Cell[]): HintStep[] => {
  const left = new Map<PersonId, Cell[]>();
  const find = (i: number): Finding => {
    const { reason, about, cells } = log[i];
    const before = left.get(about) ?? free;
    const open = before.filter((c) => !cells.includes(c));
    left.set(about, open);
    return { about, reasons: [reason], open, gone: before.filter((c) => cells.includes(c)) };
  };
  const join = (a: Finding, b: Finding) => {
    a.reasons.push(...b.reasons);
    a.open = b.open;
    a.gone.push(...b.gone);
  };
  const steps: HintStep[] = [];
  const done = new Set<number>();
  // Start with what follows from the person's own clue and the board.
  const mine = used.filter((i) => log[i].about === person);
  for (const goal of [...mine.filter((i) => isDirect(log[i].reason)), ...mine.filter((i) => !isDirect(log[i].reason))]) {
    const todo = new Set(trace(log, [goal]).filter((i) => i !== goal && !done.has(i)));
    const basis: Finding[] = [];
    while (todo.size) {
      // Stay with the same person as long as possible.
      const ready = [...todo].filter((i) => ![...log[i].needs].some((j) => todo.has(j)));
      const last = basis.at(-1);
      const next = ready.find((i) => log[i].about === last?.about) ?? ready[0];
      todo.delete(next);
      done.add(next);
      const finding = find(next);
      if (last?.about === finding.about) join(last, finding);
      else basis.push(finding);
    }
    done.add(goal);
    const step = find(goal);
    const last = steps.at(-1);
    if (last && step.reasons[0].type === 'whatIf' && last.reasons[0].type === 'whatIf') {
      join(last, step);
      last.basis.push(...basis);
    } else {
      steps.push({ ...step, basis });
    }
  }
  return steps;
};

/** The person who is easiest to place next, and why they go there. `at` must be right, and not complete. */
export const placeNext = (puzzle: Puzzle, at: readonly (Cell | null)[]): Placement => {
  const g = buildGeometry(puzzle.scene);
  const clues: Clue[] = [
    ...puzzle.clues.flatMap((clue, p) => clue.flatMap((said) => compile(g, p, said).map((x) => ({ ...x, said })))),
    { ...VICTIM_RULE, said: null },
  ];
  const missing = ALL_PEOPLE.filter((p) => at[p] === null);
  const isKnown = (s: State, p: PersonId) => cellsFor(s, p).length === 1;
  const begin = (skip: string[]): State => {
    const s: State = { can: new Uint8Array(PEOPLE * CELLS), by: new Int16Array(PEOPLE * CELLS).fill(-1), at, skip: new Set(skip), log: [] };
    for (const [p, c] of spots(ALL_PEOPLE, ALL_CELLS)) s.can[p * CELLS + c] = has(g.free, c) && (at[p] === null || at[p] === c) ? 1 : 0;
    return s;
  };

  const s = begin([]);
  do while (advance(s, g, clues));
  while (!missing.some((p) => isKnown(s, p)) && whatIfDeduction(s, g, clues));
  if (!missing.some((p) => isKnown(s, p))) {
    const p = [...missing].sort((a, b) => cellsFor(s, a).length - cellsFor(s, b).length)[0];
    deduce(s, { type: 'try', p, cell: puzzle.solution[p] }, spots([p], ALL_CELLS.filter((c) => c !== puzzle.solution[p])), []);
  }

  /** Leave out one thing after the other, as long as that makes it easier. */
  const simplify = (proof: Proof, keysOf: (e: Entry) => string): Proof => {
    let best = proof;
    const skip: string[] = [];
    for (const key of new Set(proof.used.map((i) => proof.log[i]).filter((e) => e.about !== proof.person).map(keysOf))) {
      if (!best.used.some((i) => best.log[i].about !== best.person && keysOf(best.log[i]) === key)) continue;
      const t = begin([...skip, key]);
      while (!isKnown(t, proof.person) && advance(t, g, clues));
      if (!isKnown(t, proof.person)) continue;
      const shorter = prove(t, proof.person);
      if (shorter.cost >= best.cost) continue;
      best = shorter;
      skip.push(key);
    }
    return best;
  };
  const easiest = (proofs: Proof[]) => proofs.sort((a, b) => a.cost - b.cost)[0];
  const proofs = missing.filter((p) => isKnown(s, p)).map((p) => prove(s, p));
  let best = easiest(proofs);
  if (!s.log.some(({ reason }) => reason.type === 'whatIf' || reason.type === 'try')) {
    best = simplify(easiest(proofs.slice(0, 4).map((x) => simplify(x, (e) => `${e.about}`))), (e) => keyOf(e.about, e.reason));
  }
  return { person: best.person, steps: arrange(best, ALL_CELLS.filter((c) => has(g.free, c))) };
};
