import { expect, test } from 'vitest';
import { LOOKS } from '../engine/generate';
import { PEOPLE } from '../engine/types';
import { STYLES } from './Avatar';

test('every style of person is used, by either men or women', () => {
  expect([...LOOKS.he, ...LOOKS.she].sort((a, b) => a - b)).toEqual(STYLES.map((_, i) => i));
});

test('there are enough styles for everyone in a puzzle to look different', () => {
  expect(Math.min(LOOKS.he.length, LOOKS.she.length)).toBeGreaterThanOrEqual(PEOPLE);
});
