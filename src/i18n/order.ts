import type { Statement } from '../engine/types';

const aboutSomeoneElse = (s: Statement) => s.type === 'sharesWithOn' || s.type === 'sharesWithBeside';

/**
 * "With someone beside a plant, and beside a table" leaves open who is beside the table.
 * Saying the part about the other person last avoids that.
 */
export const inReadingOrder = (clue: readonly Statement[]): Statement[] =>
  [...clue.filter((s) => !aboutSomeoneElse(s)), ...clue.filter(aboutSomeoneElse)];
