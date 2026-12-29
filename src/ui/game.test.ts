import { expect, test } from 'vitest';
import type { Puzzle } from '../engine/types';
import { type Game, newGame, reduce } from './game';

const start = newGame({} as Puzzle);
const run = (...actions: Parameters<typeof reduce>[1][]): Game => actions.reduce<Game | null>(reduce, start)!;
const crosses = ({ marks }: Game) => marks.x.flatMap((x, c) => (x ? [c] : []));

test('being certain crosses out the rest of the row and column, in one go', () => {
  const placed = run({ type: 'person', person: 2, cell: 40 }, { type: 'person', person: 3, cell: 37 }, { type: 'x', cell: 0 });
  const sure = reduce(placed, { type: 'tick', person: 2 })!;
  expect(sure.marks.ticks[2]).toBe(true);
  // Row 5 and column 5, except where people are.
  expect(crosses(sure)).toEqual([0, 4, 13, 22, 31, 36, 38, 39, 41, 42, 43, 44, 49, 58, 67, 76]);
  const undone = reduce(sure, { type: 'undo' })!;
  expect(crosses(undone)).toEqual([0]);
  expect(undone.marks.ticks[2]).toBe(false);
});

test('only somebody on the board can be certain', () => {
  expect(run({ type: 'tick', person: 2 })).toBe(start);
  const sure = run({ type: 'person', person: 2, cell: 40 }, { type: 'tick', person: 2 });
  for (const action of [
    { type: 'person', person: 2, cell: 10 }, { type: 'person', person: 5, cell: 40 },
    { type: 'erase', spot: { kind: 'cell', index: 40 } }, { type: 'reset' },
  ] as const) expect(reduce(sure, action)!.marks.ticks).not.toContain(true);
  expect(reduce(sure, { type: 'person', person: 5, cell: 0 })!.marks.ticks[2]).toBe(true);
});

test('the clock waits for the first click, and Reset does not stop it', () => {
  expect(start.started).toBe(false);
  const on = run({ type: 'start' }, { type: 'second' });
  expect(on).toMatchObject({ started: true, seconds: 1 });
  expect(reduce(on, { type: 'reset' })).toMatchObject({ started: true, seconds: 1 });
});
