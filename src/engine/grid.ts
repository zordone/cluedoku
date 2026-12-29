/** The board is always 9×9. Cells are numbered 0-80, row by row. */
export const N = 9;
export const CELLS = N * N;

export type Cell = number;
export type Side = 'N' | 'E' | 'S' | 'W';

export const rowOf = (c: Cell): number => Math.floor(c / N);
export const colOf = (c: Cell): number => c % N;
export const cellAt = (r: number, c: number): Cell => r * N + c;

export const SIDES: readonly Side[] = ['N', 'E', 'S', 'W'];
const DELTA: Record<Side, [number, number]> = { N: [-1, 0], E: [0, 1], S: [1, 0], W: [0, -1] };

/** The neighbouring cell on that side, or -1 outside the board. */
export const neighbour = (c: Cell, side: Side): Cell => {
  const r = rowOf(c) + DELTA[side][0];
  const k = colOf(c) + DELTA[side][1];
  return r < 0 || k < 0 || r >= N || k >= N ? -1 : cellAt(r, k);
};

/** A set of cells: 81 bits in three 27-bit words (three rows per word). */
export type Mask = [number, number, number];

export const FULL_WORD = (1 << 27) - 1;
export const emptyMask = (): Mask => [0, 0, 0];

export const maskOf = (test: (c: Cell) => boolean): Mask => {
  const m = emptyMask();
  for (let c = 0; c < CELLS; c++) if (test(c)) m[Math.floor(c / 27)] |= 1 << (c % 27);
  return m;
};
export const has = (m: Mask, c: Cell): boolean => ((m[Math.floor(c / 27)] >>> (c % 27)) & 1) === 1;
export const and = (a: Mask, b: Mask): Mask => [a[0] & b[0], a[1] & b[1], a[2] & b[2]];
export const not = (a: Mask): Mask => [~a[0] & FULL_WORD, ~a[1] & FULL_WORD, ~a[2] & FULL_WORD];

export const popcount = (x: number): number => {
  x -= (x >>> 1) & 0x55555555;
  x = (x & 0x33333333) + ((x >>> 2) & 0x33333333);
  return Math.imul((x + (x >>> 4)) & 0x0f0f0f0f, 0x01010101) >>> 24;
};
export const size = (m: Mask): number => popcount(m[0]) + popcount(m[1]) + popcount(m[2]);
