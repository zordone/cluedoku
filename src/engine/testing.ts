import { expect } from 'vitest';
import { type Prim, allPrims, buildGeometry, holds } from './clues';
import { type Cell, CELLS, colOf, has, rowOf } from './grid';
import { generatePuzzle } from './generate';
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

  if (!puzzle.allowGuessing) expect(rating.needsGuessing).toBe(false);
  expect(Math.abs(rating.score - puzzle.target)).toBeLessThanOrEqual(8);
};

export const checkBatch = (difficulty: number, allowGuessing: boolean, count: number, plainCheck = true): void => {
  for (let i = 0; i < count; i++) {
    expectValid(generatePuzzle({ seed: `test-${i}`, difficulty, allowGuessing }), plainCheck);
  }
};
