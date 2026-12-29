import { describe, expect, test } from 'vitest';
import { buildGeometry, compile, holds, trueStatements } from './clues';
import { CELLS, cellAt, has, rowOf, colOf } from './grid';
import type { Scene, Statement } from './types';

/**
 * Left half (columns 1-4) is room 0, right half is room 1.
 * Sofa on (0,0)-(0,1), table at (1,0), chair at (2,3), chair at (2,4) in the other room.
 */
const scene: Scene = {
  theme: 'Test', title: 'Test', rooms: [{ name: 'Left' }, { name: 'Right' }],
  roomOf: Array.from({ length: CELLS }, (_, c) => (colOf(c) < 4 ? 0 : 1)),
  furniture: [
    { kind: 'sofa', r: 0, c: 0, h: 1, w: 2 },
    { kind: 'table', r: 1, c: 0, h: 1, w: 1 },
    { kind: 'chair', r: 2, c: 3, h: 1, w: 1 },
    { kind: 'chair', r: 2, c: 4, h: 1, w: 1 },
  ],
  windows: [{ cell: cellAt(5, 0), side: 'W' }],
};
const g = buildGeometry(scene);
const cellsFor = (s: Statement) => {
  const prim = compile(g, 0, s)[0];
  if (prim.t !== 'cells') throw new Error('not a cell clue');
  return Array.from({ length: CELLS }, (_, c) => c).filter((c) => has(prim.mask, c)).map((c) => [rowOf(c), colOf(c)]);
};

describe('cell clues', () => {
  test('tables block, sofas do not', () => {
    expect(has(g.free, cellAt(1, 0))).toBe(false);
    expect(has(g.free, cellAt(0, 0))).toBe(true);
  });
  test('beside needs a shared side and the same room', () => {
    // (2,4) touches the chair at (2,3), but there is a wall in between.
    expect(cellsFor({ type: 'beside', what: 'chair' })).toEqual([[1, 3], [1, 4], [2, 2], [2, 5], [3, 3], [3, 4]]);
  });
  test('the other half of the same sofa does not count as beside it', () => {
    // (1,0) is the table, so only (0,2) and (1,1) are left.
    expect(cellsFor({ type: 'beside', what: 'sofa' })).toEqual([[0, 2], [1, 1]]);
  });
  test('corners have walls on two touching sides', () => {
    expect(cellsFor({ type: 'corner' })).toEqual([[0, 0], [0, 3], [0, 4], [0, 8], [8, 0], [8, 3], [8, 4], [8, 8]]);
  });
  test('windows count for their own cell', () => {
    expect(cellsFor({ type: 'beside', what: 'window' })).toEqual([[5, 0]]);
  });
});

describe('clues about other people', () => {
  // Person i in row i. Person 0 on the sofa, person 2 on the left chair, 8 is the victim.
  const at = [[0, 1], [1, 5], [2, 3], [3, 0], [4, 4], [5, 2], [6, 6], [7, 7], [8, 8]].map(([r, c]) => cellAt(r, c));
  const isTrue = (p: number, s: Statement) => compile(g, p, s).every((x) => holds(g, x, at));
  test.each<[string, number, Statement, boolean]>([
    ['north is any row above', 0, { type: 'direction', who: 4, dir: 'north' }, true],
    ['south is the reverse', 0, { type: 'direction', who: 4, dir: 'south' }, false],
    ['exact distance', 2, { type: 'exactDirection', who: 0, dir: 'south', distance: 2 }, true],
    ['wrong distance', 2, { type: 'exactDirection', who: 0, dir: 'south', distance: 1 }, false],
    ['east counts columns', 4, { type: 'exactDirection', who: 2, dir: 'east', distance: 1 }, true],
    ['same room', 0, { type: 'sameRoom', who: 3 }, true],
    ['different room', 0, { type: 'sameRoom', who: 1 }, false],
    ['room count includes the person', 0, { type: 'roomCount', count: 4 }, true],
    ['not alone', 0, { type: 'alone' }, false],
    ['not alone with someone when others are there', 0, { type: 'aloneWith', who: 2 }, false],
    ['shares with someone on a chair', 0, { type: 'sharesWithOn', kind: 'chair' }, true],
    ['does not count yourself', 2, { type: 'sharesWithOn', kind: 'chair' }, false],
    ['only person on a chair', 2, { type: 'onlyOn', kind: 'chair' }, true],
  ])('%s', (_, p, s, expected) => expect(isTrue(p, s)).toBe(expected));

  test('candidate clues never tie anyone to the victim\'s room', () => {
    for (let p = 0; p < 8; p++) {
      for (const { statement: s } of trueStatements(g, p, at)) {
        if (s.type === 'sameRoom' || s.type === 'notSameRoom' || s.type === 'aloneWith') expect(s.who).not.toBe(8);
      }
    }
  });
});
