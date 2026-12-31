import { expect, test } from 'vitest';
import type { Puzzle } from '../engine/types';
import { type Game, beatsRecord, canBeRecord, newGame, reduce } from './game';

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

test('a double click places somebody for certain, or takes them away, in one go', () => {
  const spot = { kind: 'cell', index: 40 } as const;
  const settle = { type: 'settle', person: 2, cell: 40, replaces: false } as const;
  const before = run({ type: 'note', person: 5, spot }, { type: 'person', person: 6, cell: 40 }, { type: 'person', person: 2, cell: 0 }, { type: 'x', cell: 80 });
  const placed = reduce(before, settle)!;
  expect([placed.marks.at[2], placed.marks.at[6], placed.marks.ticks[2], placed.marks.notes[40]]).toEqual([40, null, true, 32]);
  expect(crosses(placed)).toHaveLength(17);
  expect(reduce(placed, { type: 'undo' })!.marks).toEqual(before.marks);
  // The same as placing them and clicking the check mark.
  const byHand = [{ type: 'person', person: 2, cell: 40 }, { type: 'tick', person: 2 }] as const;
  expect(placed.marks).toEqual(byHand.reduce<Game>((g, a) => reduce(g, a)!, before).marks);

  const removed = reduce(placed, settle)!;
  expect([removed.marks.at[2], removed.marks.ticks[2], removed.marks.notes[40]]).toEqual([null, false, 32]);
  expect(reduce(removed, { type: 'undo' })!.marks).toEqual(placed.marks);
});

test('a double click on somebody who is not certain yet makes them certain', () => {
  const placed = run({ type: 'person', person: 2, cell: 40 });
  const sure = reduce(placed, { type: 'settle', person: 2, cell: 40, replaces: false })!;
  expect(sure.marks).toEqual(reduce(placed, { type: 'tick', person: 2 })!.marks);
  expect(reduce(sure, { type: 'undo' })!.marks).toEqual(placed.marks);
});

test('a double click takes the place of what its first click did', () => {
  const spot = { kind: 'cell', index: 40 } as const;
  const first = [{ type: 'person', person: 2, cell: 40 }, { type: 'note', person: 2, spot }] as const;
  const free = run({ type: 'x', cell: 40 }, { type: 'person', person: 2, cell: 0 });
  const there = run({ type: 'x', cell: 0 }, { type: 'person', person: 2, cell: 40 });
  const sure = reduce(there, { type: 'tick', person: 2 })!;
  for (const [before, clicks] of [[free, first], [there, [first[0]]], [sure, [first[0]]]] as const) {
    const direct = reduce(before, { type: 'settle', person: 2, cell: 40, replaces: false })!;
    for (const click of clicks) {
      const after = reduce(reduce(before, click), { type: 'settle', person: 2, cell: 40, replaces: true })!;
      expect(after).toEqual(direct);
    }
  }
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

test('hints count once per person, and checks every time', () => {
  const { help } = run(
    { type: 'hint', page: 3 }, { type: 'hint', page: 5 }, { type: 'hint', page: 3 }, { type: 'hint', page: 'murderer' },
    { type: 'check', failed: false }, { type: 'check', failed: true }, { type: 'check', failed: false },
  );
  expect(help).toEqual({ hints: [3, 5, 'murderer'], checks: 3, failedChecks: 1, seen: null });
});

test('Undo and Reset do not take back the help used, but a new puzzle does', () => {
  const helped = run({ type: 'x', cell: 0 }, { type: 'hint', page: 3 }, { type: 'check', failed: true });
  for (const type of ['undo', 'reset'] as const) expect(reduce(helped, { type })!.help).toEqual(helped.help);
  expect(reduce(helped, { type: 'load', game: start })!.help).toEqual({ hints: [], checks: 0, failedChecks: 0, seen: null });
});

test('starting over after the solution was seen does not look like a first try', () => {
  const puzzle = { solution: [0, 10, 20, 30, 40, 50, 60, 70, 80] } as Puzzle;
  const first: Game = { ...newGame(puzzle), help: { hints: [3], checks: 0, failedChecks: 0, seen: null } };
  const again = (game: Game, type: 'reveal' | 'solved') => {
    const over = reduce(game, { type })!;
    // Looking at hints is free once the puzzle is over.
    expect(reduce(over, { type: 'hint', page: 5 })).toBe(over);
    return reduce(over, { type: 'reset' })!;
  };
  const [revealed, solved] = [again(first, 'reveal'), again(first, 'solved')];
  expect(revealed).toMatchObject({ status: 'playing', seconds: 0, help: { hints: [3], seen: 'revealed' } });
  expect(solved).toMatchObject({ status: 'playing', seconds: 0, help: { hints: [3], seen: 'solved' } });
  // Solving it later doesn't hide having given up.
  expect(again(revealed, 'solved').help!.seen).toBe('revealed');
  expect(again(solved, 'reveal').help!.seen).toBe('revealed');
});

test('help stays unknown in games from before it was counted', () => {
  const old: Game = { ...start, help: null };
  expect(reduce(reduce(old, { type: 'hint', page: 3 }), { type: 'check', failed: false })!.help).toBe(null);
});

test('only a win without hints and mistakes found by checks can be a record', () => {
  const none = { hints: [], checks: 0, failedChecks: 0, seen: null };
  expect(canBeRecord(none)).toBe(true);
  expect(canBeRecord({ ...none, checks: 9 })).toBe(true);
  expect(canBeRecord({ ...none, checks: 9, failedChecks: 1 })).toBe(false);
  expect(canBeRecord({ ...none, hints: [3] })).toBe(false);
  for (const seen of ['revealed', 'solved'] as const) expect(canBeRecord({ ...none, seen })).toBe(false);
  expect(canBeRecord(null)).toBe(false);
});
