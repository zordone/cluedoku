import { test } from 'vitest';
import { generatePuzzle } from './generate';
import { checkHints } from './testing';

test('hints for the hardest puzzles lead to the solution', () => {
  for (const seed of ['one', 'two', 'three']) checkHints(generatePuzzle({ seed, difficulty: 95, allowGuessing: false }));
});
