import { expect } from 'vitest';
import { TEXTS } from '../i18n';
import { type Prim, allPrims, buildGeometry, holds } from './clues';
import { type Cell, CELLS, colOf, has, rowOf } from './grid';
import { generatePuzzle } from './generate';
import { type Axis, type Finding, type Reason, type WhatIf, isWithin, placeNext } from './hints';
import { WHAT_IF, limitsFor } from './rating';
import { buildProblem, solve } from './solver';
import { PEOPLE, type Puzzle, VICTIM } from './types';

/**
 * Plain search that shares no deduction code with the real solver: it tries people one
 * by one and only uses the definition of each clue. Returns the number of solutions.
 */
const countPlainly = (puzzle: Puzzle): number => {
  const g = buildGeometry(puzzle.scene);
  const prims = allPrims(g, puzzle.clues);
  const candidates = Array.from({ length: PEOPLE }, (_, p) =>
    Array.from({ length: CELLS }, (_, c) => c).filter((c) => has(g.free, c) && prims.every((x) =>
      x.t === 'cells' && x.p === p ? has(x.mask, c) : x.t === 'others' && x.p !== p ? !has(x.mask, c) : true)));
  const pairs = prims.filter((x): x is Extract<Prim, { t: 'pair' }> => x.t === 'pair');
  const at = new Array<Cell>(PEOPLE).fill(-1);
  let count = 0;
  const place = (left: number[]): void => {
    if (!left.length) {
      if (prims.every((x) => holds(g, x, at))) count++;
      return;
    }
    const open = left.map((p) => ({
      p,
      cells: candidates[p].filter((c) => at.every((o, q) => {
        if (o < 0) return true;
        if (rowOf(o) === rowOf(c) || colOf(o) === colOf(c)) return false;
        return pairs.every((x) =>
          x.p === p && x.q === q ? has(x.fwd[c], o) : x.p === q && x.q === p ? has(x.fwd[o], c) : true);
      })),
    })).sort((a, b) => a.cells.length - b.cells.length)[0];
    for (const c of open.cells) {
      at[open.p] = c;
      place(left.filter((x) => x !== open.p));
      at[open.p] = -1;
    }
  };
  place(Array.from({ length: PEOPLE }, (_, p) => p));
  return count;
};

/** Everything that must be true of any generated puzzle. */
export const expectValid = (puzzle: Puzzle, plainCheck: boolean): void => {
  const { scene, solution, murderer, clues, rating } = puzzle;
  const g = buildGeometry(scene);
  expect(new Set(solution.map(rowOf)).size).toBe(9);
  expect(new Set(solution.map(colOf)).size).toBe(9);
  expect(solution.every((c) => has(g.free, c))).toBe(true);
  const crimeScene = solution.flatMap((c, p) => (scene.roomOf[c] === scene.roomOf[solution[VICTIM]] ? [p] : []));
  expect(crimeScene).toEqual([murderer, VICTIM]);

  const prims = allPrims(g, clues);
  expect(prims.every((x) => holds(g, x, solution))).toBe(true);
  expect(clues).toHaveLength(8);
  expect(clues.every((c) => c.length === 1 || c.length === 2)).toBe(true);
  expect(solve(buildProblem(g, prims), 2)).toEqual([solution]);
  if (plainCheck) expect(countPlainly(puzzle)).toBe(1);

  // Never more trial and error than the difficulty allows.
  const limits = limitsFor(puzzle.target);
  expect(rating.techniques[WHAT_IF]).toBeLessThanOrEqual(limits.rounds);
  expect(isWithin(puzzle, limits)).toBe(true);
  expect(Math.abs(rating.score - puzzle.target)).toBeLessThanOrEqual(8);
};

export const checkBatch = (difficulty: number, count: number, plainCheck = true): void => {
  for (let i = 0; i < count; i++) {
    expectValid(generatePuzzle({ seed: `test-${i}`, difficulty }), plainCheck);
  }
};

/** Every cell a clue about two people rules out has a reason, and that follows from who is placed and what was shown about the other person. */
const checkWhy = (r: Extract<Reason, { type: 'pair' }>, gone: Cell[], at: (Cell | null)[], theirs: Cell[], { scene }: Puzzle): void => {
  const line = (axis: Axis, c: Cell) => (axis === 'row' ? rowOf(c) : colOf(c));
  const explained = new Set<Cell>();
  const explain = (test: (c: Cell) => boolean) => gone.filter(test).forEach((c) => explained.add(c));
  const { clue } = r;
  if (clue?.type === 'exactDirection' || clue?.type === 'direction') {
    const axis = clue.dir === 'north' || clue.dir === 'south' ? 'row' : 'col';
    // Where `other` is, seen from `about`.
    const sign = (clue.dir === 'north' || clue.dir === 'west' ? 1 : -1) * (r.about === r.p ? 1 : -1);
    for (const w of r.why) {
      if (w.type === 'offBoard') {
        expect(w.axis).toBe(axis);
        for (const l of w.mine) expect([-1, 9]).toContain(Math.min(9, Math.max(-1, l + sign * (clue as { distance: number }).distance)));
        explain((c) => w.mine.includes(line(axis, c)));
      } else if (w.type === 'filled' || w.type === 'cannot') {
        expect(w.axis).toBe(axis);
        expect(w.theirs).toEqual(w.mine.map((l) => l + sign * (clue as { distance: number }).distance));
        if (w.type === 'filled') expect(w.by.map((q) => line(axis, at[q]!))).toEqual(w.theirs);
        else expect(theirs.filter((d) => w.theirs.includes(line(axis, d)))).toEqual([]);
        explain((c) => w.mine.includes(line(axis, c)));
      } else if (w.type === 'limit') {
        expect(theirs.filter((d) => (line(axis, d) - w.line) * sign > 0)).toEqual([]);
        explain((c) => (w.line - line(axis, c)) * sign <= 0);
      }
    }
  }
  for (const w of r.why) {
    if (w.type === 'notInRooms') {
      expect(theirs.filter((d) => w.rooms.includes(scene.roomOf[d]))).toEqual([]);
      explain((c) => w.rooms.includes(scene.roomOf[c]));
    } else if (w.type === 'inRoom') {
      expect(theirs.every((d) => scene.roomOf[d] === w.room)).toBe(true);
      explain((c) => scene.roomOf[c] === w.room);
    } else if (w.type === 'sameLine') {
      const fits = (c: Cell, d: Cell) => {
        if (!clue || !('who' in clue)) return false;
        if (clue.type === 'direction' || clue.type === 'exactDirection') {
          const axis = clue.dir === 'north' || clue.dir === 'south' ? 'row' : 'col';
          const by = (line(axis, d) - line(axis, c)) * (clue.dir === 'north' || clue.dir === 'west' ? 1 : -1) * (r.about === r.p ? 1 : -1);
          return clue.type === 'direction' ? by > 0 : by === clue.distance;
        }
        return (scene.roomOf[c] === scene.roomOf[d]) === (clue.type !== 'notSameRoom');
      };
      for (const c of w.cells) for (const d of theirs.filter((x) => fits(c, x))) expect(rowOf(c) === rowOf(d) || colOf(c) === colOf(d)).toBe(true);
      explain((c) => w.cells.includes(c));
    }
  }
  expect([...explained].sort((a, b) => a - b)).toEqual([...gone].sort((a, b) => a - b));
};

/** Attempts that need no more than one step really are impossible, given what was told about the others. */
const checkAttempt = (r: WhatIf, left: (p: number) => Cell[], { scene }: Puzzle): void => {
  const others = Array.from({ length: PEOPLE }, (_, q) => q).filter((q) => q !== r.p);
  for (const cell of r.cells) {
    const after = (q: number) => left(q).filter((c) => rowOf(c) !== rowOf(cell) && colOf(c) !== colOf(cell));
    const [only] = r.then;
    if (!only && r.clash.type === 'nowhere') expect(after(r.clash.p)).toEqual([]);
    if (!only && r.clash.type === 'emptyLine') {
      const { axis, line } = r.clash;
      const inLine = (c: Cell) => (axis === 'row' ? rowOf(c) : colOf(c)) === line;
      expect([cell, ...others.flatMap(after)].filter(inLine)).toEqual([]);
    }
    if (r.then.length === 1 && only.type === 'noPartner' && only.p === r.p) {
      const { clue } = only;
      const g = buildGeometry(scene);
      const right = clue?.type === 'sharesWithOn' ? g.on.get(clue.kind) : clue?.type === 'sharesWithBeside' ? g.beside.get(clue.what) : undefined;
      const there = (c: Cell) => has(right!, c) && scene.roomOf[c] === scene.roomOf[cell];
      expect(others.flatMap(after).filter(there)).toEqual([]);
      expect(r.blocked).toEqual(Array.from({ length: CELLS }, (_, c) => c).filter(there));
    }
  }
};

/** Follow the hints from an empty board to the solution. */
export const checkHints = (puzzle: Puzzle): void => {
  const free = Array.from({ length: CELLS }, (_, c) => c).filter((c) => has(buildGeometry(puzzle.scene).free, c));
  const at: (Cell | null)[] = new Array(PEOPLE).fill(null);
  while (at.includes(null)) {
    const { person, steps } = placeNext(puzzle, at);
    expect(at[person]).toBeNull();

    // Everything follows from what was told before. `left` is what that leaves for each person.
    const left = new Map<number, Cell[]>();
    const follow = ({ about, open, gone, reasons }: Finding) => {
      const before = left.get(about) ?? free;
      const after = before.filter((c) => !gone.includes(c));
      expect(after).toHaveLength(before.length - gone.length);
      // Others may have fewer cells left than was told, but nobody has more.
      if (about === person) expect(open).toEqual(after);
      for (const c of open) expect(after).toContain(c);
      expect(gone.length).toBeGreaterThan(0);
      expect(open).toContain(puzzle.solution[about]);
      left.set(about, after);
      const [r] = reasons;
      if (reasons.length === 1 && r.type === 'pair' && !r.placed) checkWhy(r, gone, at, left.get(r.other) ?? free, puzzle);
      for (const text of Object.values(TEXTS)) {
        for (const r of reasons) {
          const { start, steps, end } = r.type === 'whatIf' ? text.hintAttempt(r, puzzle) : { start: text.hintText(r, puzzle), steps: [], end: '' };
          expect([start, ...steps, end].join(' ')).not.toMatch(/undefined|NaN|\[object/);
        }
      }
      for (const r of reasons) {
        expect(r.type).not.toBe('try');
        if (r.type !== 'whatIf') continue;
        expect(r.then.length).toBeLessThanOrEqual(limitsFor(puzzle.target).steps);
        checkAttempt(r, (p) => (at[p] !== null ? [at[p]] : left.get(p) ?? free), puzzle);
      }
    };
    for (const step of steps) {
      expect(step.about).toBe(person);
      for (const { reasons, people } of step.basis) {
        expect(new Set(people.map((x) => x.about)).size).toBe(people.length);
        for (const x of people) {
          expect(x.about).not.toBe(person);
          follow({ ...x, reasons });
        }
      }
      // Nothing is told twice.
      const facts = step.basis.flatMap(({ reasons }) => reasons.map((r) => (r.type === 'whatIf' ? JSON.stringify(r) : TEXTS.en.hintText(r, puzzle))));
      expect(new Set(facts).size).toBe(facts.length);
      follow(step);
    }
    // Exactly one cell is left at the end, and not earlier.
    expect(steps.map(({ open }) => open.length === 1)).toEqual(steps.map((_, i) => i === steps.length - 1));
    expect(steps[steps.length - 1].open).toEqual([puzzle.solution[person]]);
    at[person] = puzzle.solution[person];
  }
};
