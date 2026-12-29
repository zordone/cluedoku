import { test } from 'vitest';
import { generatePuzzle } from './generate';
import { checkHints } from './testing';

test('hints for puzzles that need guessing lead to the solution', () => {
  for (const seed of ['one', 'two', 'three']) checkHints(generatePuzzle({ seed, difficulty: 100, allowGuessing: true }));
});
