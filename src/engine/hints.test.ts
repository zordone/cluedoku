import { expect, test } from 'vitest';
import { generatePuzzle } from './generate';
import type { Cell } from './grid';
import { placeNext } from './hints';
import { checkHints } from './testing';
import { PEOPLE } from './types';

test.each([5, 35, 70])('hints for difficulty %i lead to the solution', (difficulty) => {
  for (const seed of ['one', 'two', 'three']) checkHints(generatePuzzle({ seed, difficulty, allowGuessing: false }));
});

test('two conditions in one clue are two steps, each about its own cells', () => {
  let seen = 0;
  for (const seed of ['one', 'two', 'three', 'four']) {
    const puzzle = generatePuzzle({ seed, difficulty: 20, allowGuessing: false });
    const at: (Cell | null)[] = new Array(PEOPLE).fill(null);
    while (at.includes(null)) {
      const { person, steps } = placeNext(puzzle, at);
      const own = steps.flatMap(({ reasons }) => reasons.filter((r) => r.type === 'clue'));
      expect(own.every((r) => r.p === person)).toBe(true);
      expect(new Set(own.map((r) => JSON.stringify(r.clue))).size).toBe(own.length);
      if (own.length > 1) seen++;
      at[person] = puzzle.solution[person];
    }
  }
  expect(seen).toBeGreaterThan(0);
});
