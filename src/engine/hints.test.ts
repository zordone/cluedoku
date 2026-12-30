import { expect, test } from 'vitest';
// Puzzles from earlier versions, kept because the generator would make different ones now.
import fixtures from './fixtures.json';
import { generatePuzzle } from './generate';
import { en } from '../i18n/en';
import { hu } from '../i18n/hu';
import type { Cell } from './grid';
import { placeNext } from './hints';
import { checkHints } from './testing';
import { PEOPLE, type Puzzle } from './types';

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

test('a clue about somebody who is not placed says what is wrong with the red cells', () => {
  const puzzle = fixtures.cecil as Puzzle;
  const at = puzzle.solution.map((c, p) => ('BDGH'.includes(puzzle.people[p].initial) ? c : null));
  const { person, steps } = placeNext(puzzle, at);
  expect(puzzle.people[person].name).toBe('Cecil');
  const { reasons, gone } = steps[steps.length - 1];
  expect(gone).toEqual([64, 66]);
  expect(reasons.map((r) => en.hintText(r, puzzle)))
    .toEqual(['Cecil was exactly 1 row south of Victoria. Cecil in row 8 would put Victoria in row 7, but Gloria is already there.']);
  expect(reasons.map((r) => hu.hintText(r, puzzle)))
    .toEqual(['Cirill: „Pontosan 1 sorral délre volt Viktóriától.” Ha Cirill a 8. sorban lenne, akkor Viktória a 7. sorban lenne, de ott már Gizella van.']);
});

test('only what matters for the step is explained', () => {
  const puzzle = fixtures.celeste as Puzzle;
  const { person, steps } = placeNext(puzzle, new Array(PEOPLE).fill(null));
  expect(puzzle.people[person].name).toBe('Celeste');
  expect(steps[1].basis.map((x) => x.reasons.map((r) => en.hintText(r, puzzle)))).toEqual([
    ['Felix was exactly 2 columns east of Helena. Helena in column 8 would put Felix outside the board.'],
    ["Helena was exactly 3 columns east of Victoria. Victoria in column 5 would put Helena in column 8, but Helena can't be there."],
  ]);
});
