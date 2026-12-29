import { expect, test } from 'vitest';
import { generatePuzzle } from './generate';
import { checkBatch } from './testing';

test('difficulty 0', () => checkBatch(0, false, 4));
test('difficulty 25', () => checkBatch(25, false, 4));
test('the same seed and settings give the same puzzle', () => {
  const settings = { seed: 'again', difficulty: 30, allowGuessing: false };
  expect(generatePuzzle(settings)).toEqual(generatePuzzle(settings));
  expect(generatePuzzle({ ...settings, seed: 'other' }).solution).not.toEqual(generatePuzzle(settings).solution);
});
