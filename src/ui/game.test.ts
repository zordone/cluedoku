import { expect, test } from 'vitest';
import type { Puzzle } from '../engine/types';
import { type Game, beatsRecord, newGame, reduce } from './game';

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

test('notes leave the X alone', () => {
  const spot = { kind: 'cell', index: 40 } as const;
  const noted = run({ type: 'x', cell: 40 }, { type: 'note', person: 2, spot });
  expect([noted.marks.notes[40], crosses(noted)]).toEqual([4, [40]]);
  const removed = reduce(noted, { type: 'note', person: 2, spot })!;
  expect([removed.marks.notes[40], crosses(removed)]).toEqual([0, [40]]);
});

test('a double click in notes places somebody for certain, or takes them away, in one go', () => {
  const spot = { kind: 'cell', index: 40 } as const;
  const note = { type: 'note', person: 2, spot } as const;
  const settle = { type: 'settle', person: 2, cell: 40 } as const;
  const before = run({ type: 'note', person: 5, spot }, { type: 'x', cell: 40 });
  const placed = [note, settle].reduce<Game>((g, a) => reduce(g, a)!, before);
  expect([placed.marks.at[2], placed.marks.ticks[2], placed.marks.notes[40], placed.marks.x[40]]).toEqual([40, true, 32, false]);
  expect(crosses(placed)).toHaveLength(16);
  expect(reduce(placed, { type: 'undo' })!.marks).toEqual(before.marks);
  // The same as placing them and clicking the check mark.
  const byHand = [{ type: 'person', person: 2, cell: 40 }, { type: 'tick', person: 2 }] as const;
  expect(placed.marks).toEqual(byHand.reduce<Game>((g, a) => reduce(g, a)!, before).marks);

  const removed = [note, settle].reduce<Game>((g, a) => reduce(g, a)!, placed);
  expect([removed.marks.at[2], removed.marks.ticks[2], removed.marks.notes[40]]).toEqual([null, false, 32]);
  expect(reduce(removed, { type: 'undo' })!.marks).toEqual(placed.marks);
  // Somewhere else: they move, and are certain there.
  const moved = [{ ...note, spot: { kind: 'cell', index: 0 } }, { ...settle, cell: 0 }].reduce<Game>((g, a) => reduce(g, a as typeof note)!, placed);
  expect([moved.marks.at[2], moved.marks.ticks[2], moved.marks.notes[0]]).toEqual([0, true, 0]);
});

test('a record is a harder puzzle than ever, or the same difficulty in less time', () => {
  const record = { difficulty: 50, seconds: 600 };
  expect(beatsRecord({ difficulty: 0, seconds: 9999 }, null)).toBe(true);
  expect(beatsRecord({ difficulty: 51, seconds: 9999 }, record)).toBe(true);
  expect(beatsRecord({ difficulty: 50, seconds: 599 }, record)).toBe(true);
  expect(beatsRecord({ difficulty: 50, seconds: 600 }, record)).toBe(false);
  expect(beatsRecord({ difficulty: 50, seconds: 601 }, record)).toBe(false);
  expect(beatsRecord({ difficulty: 49, seconds: 1 }, record)).toBe(false);
});
