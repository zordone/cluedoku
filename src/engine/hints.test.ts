import { expect, test } from 'vitest';
import { generatePuzzle } from './generate';
import { explain, firstUseful } from './hints';
import { PEOPLE } from './types';
import { TEXTS } from '../i18n';

test.each([[5, false], [35, false], [70, false], [95, false], [100, true]])('steps for difficulty %i lead to the solution', (difficulty, allowGuessing) => {
  for (const seed of ['one', 'two', 'three']) {
    const puzzle = generatePuzzle({ seed, difficulty, allowGuessing });
    const steps = explain(puzzle);

    const placed = steps.filter(({ reason }) => reason.type === 'place' || reason.type === 'try');
    expect(placed).toHaveLength(PEOPLE);
    // Whoever gets placed has exactly one cell left, going only by the steps that are shown.
    for (const { reason, marked } of placed) if ('cell' in reason) expect(marked).toEqual([reason.cell]);
    if (!allowGuessing) expect(steps.some(({ reason }) => reason.type === 'try')).toBe(false);
    for (const { reason } of steps) {
      if (reason.type === 'whatIf') expect(reason.cells).not.toContain(puzzle.solution[reason.p]);
    }
    for (const text of Object.values(TEXTS)) {
      for (const { reason } of steps) expect(text.hintText(reason, puzzle)).not.toMatch(/undefined|NaN|\[object/);
    }
    const last = steps[steps.length - 1];
    expect(last.at).toEqual(puzzle.solution);
    expect(last.reason).toEqual({ type: 'murderer', p: puzzle.murderer });

    expect(firstUseful(steps, new Array(PEOPLE).fill(null))).toBe(0);
    expect(firstUseful(steps, puzzle.solution)).toBe(steps.length - 1);
    const first = placed[0].at;
    expect(steps[firstUseful(steps, first) - 1]).toBe(placed[0]);
    expect(first.filter((c) => c !== null)).toHaveLength(1);
  }
});
