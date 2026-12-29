import {
  CELLS, type Cell, type Mask, SIDES, and, colOf, emptyMask, has, maskOf, neighbour, not, rowOf, size,
} from './grid';
import { furnitureCells, isOccupiable } from './scene';
import {
  type Direction, type Landmark, type ObjectKind, PEOPLE, type PersonId, type Scene, type Statement,
  SUSPECTS, VICTIM,
} from './types';

/**
 * Every statement compiles to a few primitive constraints. Both solvers and the
 * truth check work on these, so a clue's meaning is defined in exactly one place.
 */
export type Prim =
  /** p stands in one of these cells. */
  | { t: 'cells'; p: PersonId; mask: Mask }
  /** Nobody except p stands in any of these cells. */
  | { t: 'others'; p: PersonId; mask: Mask }
  /** If p is in cell c, q is in fwd[c]; if q is in cell c, p is in back[c]. */
  | { t: 'pair'; p: PersonId; q: PersonId; fwd: Mask[]; back: Mask[] }
  /** p's room holds exactly this many people, p included. */
  | { t: 'count'; p: PersonId; count: number }
  /** Somebody else in p's room stands in one of these cells. */
  | { t: 'shares'; p: PersonId; mask: Mask };

/** Cell sets of a scene that clues refer to. */
export interface Geometry {
  scene: Scene;
  free: Mask;
  rooms: Mask[];
  corner: Mask;
  floor: Mask;
  on: Map<ObjectKind, Mask>;
  beside: Map<Landmark, Mask>;
}

export const buildGeometry = (scene: Scene): Geometry => {
  const objectAt = new Map<Cell, number>();
  scene.furniture.forEach((f, i) => furnitureCells(f).forEach((c) => objectAt.set(c, i)));
  const free = maskOf((c) => !objectAt.has(c) || isOccupiable(scene.furniture[objectAt.get(c)!].kind));
  const walled = (c: Cell, side: (typeof SIDES)[number]) => {
    const n = neighbour(c, side);
    return n < 0 || scene.roomOf[n] !== scene.roomOf[c];
  };

  const on = new Map<ObjectKind, Mask>();
  const beside = new Map<Landmark, Mask>();
  for (const kind of new Set(scene.furniture.map((f) => f.kind))) {
    if (isOccupiable(kind)) {
      on.set(kind, maskOf((c) => objectAt.has(c) && scene.furniture[objectAt.get(c)!].kind === kind));
    }
    // Being on one half of a sofa doesn't make you "beside a sofa"; another sofa next to you does.
    beside.set(kind, and(free, maskOf((c) => SIDES.some((s) => {
      if (walled(c, s)) return false;
      const other = objectAt.get(neighbour(c, s));
      return other !== undefined && other !== objectAt.get(c) && scene.furniture[other].kind === kind;
    }))));
  }
  if (scene.windows.length) {
    const cells = new Set(scene.windows.map((w) => w.cell));
    beside.set('window', and(free, maskOf((c) => cells.has(c))));
  }
  return {
    scene,
    free,
    rooms: scene.rooms.map((_, i) => and(free, maskOf((c) => scene.roomOf[c] === i))),
    corner: and(free, maskOf((c) => (walled(c, 'N') || walled(c, 'S')) && (walled(c, 'E') || walled(c, 'W')))),
    floor: and(free, maskOf((c) => !objectAt.has(c))),
    on,
    beside,
  };
};

const pairPrim = (g: Geometry, p: PersonId, q: PersonId, ok: (a: Cell, b: Cell) => boolean): Prim => {
  const allowed = (a: Cell, b: Cell) =>
    has(g.free, a) && has(g.free, b) && rowOf(a) !== rowOf(b) && colOf(a) !== colOf(b) && ok(a, b);
  const cells = Array.from({ length: CELLS }, (_, c) => c);
  return {
    t: 'pair', p, q,
    fwd: cells.map((a) => maskOf((b) => allowed(a, b))),
    back: cells.map((b) => maskOf((a) => allowed(a, b))),
  };
};

/** How far `a` lies in the given direction from `b` (negative: the other way). */
const offset = (a: Cell, b: Cell, dir: Direction): number => {
  switch (dir) {
    case 'north': return rowOf(b) - rowOf(a);
    case 'south': return rowOf(a) - rowOf(b);
    case 'east': return colOf(a) - colOf(b);
    case 'west': return colOf(b) - colOf(a);
  }
};

export const compile = (g: Geometry, p: PersonId, s: Statement): Prim[] => {
  const inMask = (mask: Mask | undefined): Prim => ({ t: 'cells', p, mask: mask ?? emptyMask() });
  const onlyIn = (mask: Mask | undefined): Prim[] =>
    [inMask(mask), { t: 'others', p, mask: mask ?? emptyMask() }];
  const roomOf = g.scene.roomOf;
  switch (s.type) {
    case 'inRoom': return [inMask(g.rooms[s.room])];
    case 'inRow': return [inMask(and(g.free, maskOf((c) => rowOf(c) === s.row)))];
    case 'inCol': return [inMask(and(g.free, maskOf((c) => colOf(c) === s.col)))];
    case 'corner': return [inMask(g.corner)];
    case 'on': return [inMask(g.on.get(s.kind))];
    case 'onFloor': return [inMask(g.floor)];
    case 'beside': return [inMask(g.beside.get(s.what))];
    case 'notBeside': return [inMask(and(g.free, not(g.beside.get(s.what) ?? emptyMask())))];
    case 'onlyOn': return onlyIn(g.on.get(s.kind));
    case 'onlyBeside': return onlyIn(g.beside.get(s.what));
    case 'sameRoom': return [pairPrim(g, p, s.who, (a, b) => roomOf[a] === roomOf[b])];
    case 'notSameRoom': return [pairPrim(g, p, s.who, (a, b) => roomOf[a] !== roomOf[b])];
    case 'aloneWith':
      return [pairPrim(g, p, s.who, (a, b) => roomOf[a] === roomOf[b]), { t: 'count', p, count: 2 }];
    case 'direction': return [pairPrim(g, p, s.who, (a, b) => offset(a, b, s.dir) > 0)];
    case 'exactDirection': return [pairPrim(g, p, s.who, (a, b) => offset(a, b, s.dir) === s.distance)];
    case 'alone': return [{ t: 'count', p, count: 1 }];
    case 'roomCount': return [{ t: 'count', p, count: s.count }];
    case 'sharesWithOn': return [{ t: 'shares', p, mask: g.on.get(s.kind) ?? emptyMask() }];
    case 'sharesWithBeside': return [{ t: 'shares', p, mask: g.beside.get(s.what) ?? emptyMask() }];
  }
};

/** The rule that the victim was alone with the murderer. */
export const VICTIM_RULE: Prim = { t: 'count', p: VICTIM, count: 2 };

/** Direct truth check against a full placement, with no solver logic involved. */
export const holds = (g: Geometry, prim: Prim, at: readonly Cell[]): boolean => {
  const room = (p: PersonId) => g.scene.roomOf[at[p]];
  switch (prim.t) {
    case 'cells': return has(prim.mask, at[prim.p]);
    case 'others': return at.every((c, p) => p === prim.p || !has(prim.mask, c));
    case 'pair': return has(prim.fwd[at[prim.p]], at[prim.q]);
    case 'count': return at.filter((_, q) => room(q) === room(prim.p)).length === prim.count;
    case 'shares': return at.some((c, q) => q !== prim.p && room(q) === room(prim.p) && has(prim.mask, c));
  }
};

export interface Candidate {
  statement: Statement;
  prims: Prim[];
  /** Cells left for the suspect by this statement alone, or null if it isn't about cells. */
  cells: Mask | null;
}

/** Every statement from the templates that is true for suspect p in this solution. */
export const trueStatements = (g: Geometry, p: PersonId, solution: readonly Cell[]): Candidate[] => {
  const me = solution[p];
  const statements: Statement[] = [
    { type: 'inRoom', room: g.scene.roomOf[me] },
    { type: 'inRow', row: rowOf(me) },
    { type: 'inCol', col: colOf(me) },
    { type: 'corner' },
    { type: 'onFloor' },
    { type: 'alone' },
    { type: 'roomCount', count: 3 },
    { type: 'roomCount', count: 4 },
  ];
  for (const kind of g.on.keys()) {
    statements.push({ type: 'on', kind }, { type: 'onlyOn', kind }, { type: 'sharesWithOn', kind });
  }
  for (const what of g.beside.keys()) {
    statements.push(
      { type: 'beside', what }, { type: 'notBeside', what },
      { type: 'onlyBeside', what }, { type: 'sharesWithBeside', what },
    );
  }
  for (let who = 0; who < PEOPLE; who++) {
    if (who === p) continue;
    // Room clues about the victim would give the murderer away (or rule people out too cheaply).
    if (who !== VICTIM) {
      statements.push({ type: 'sameRoom', who }, { type: 'notSameRoom', who }, { type: 'aloneWith', who });
    }
    for (const dir of ['north', 'south', 'east', 'west'] as const) {
      statements.push({ type: 'direction', who, dir });
      for (const distance of [1, 2, 3]) statements.push({ type: 'exactDirection', who, dir, distance });
    }
  }
  return statements
    .map((statement): Candidate => {
      const prims = compile(g, p, statement);
      const own = prims.find((x) => x.t === 'cells');
      return { statement, prims, cells: own?.t === 'cells' ? own.mask : null };
    })
    .filter(({ prims, cells }) => prims.every((x) => holds(g, x, solution))
      // Statements that rule nothing out are noise.
      && (!cells || size(cells) < size(g.free)));
};

export const allPrims = (g: Geometry, clues: readonly (readonly Statement[])[]): Prim[] => [
  VICTIM_RULE,
  ...clues.slice(0, SUSPECTS).flatMap((clue, p) => clue.flatMap((s) => compile(g, p, s))),
];

