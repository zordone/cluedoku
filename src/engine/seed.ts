import type { Settings } from './generate';

/**
 * The seed people see: everything it takes to generate a puzzle again, as one code that looks
 * random. Inside are the generator's own seed, the difficulty, the guessing setting, and a check
 * that recognises typos. Changing any of this makes the codes people have already shared useless.
 */
const CODE_LENGTH = 9;
const CORE_LENGTH = 6;
const CODES = 36n ** BigInt(CODE_LENGTH);
/** Difficulties 0-100, with and without guessing. */
const SETTINGS = 202n;
/** As many different checks as there is room for. */
const CHECKS = CODES / (36n ** BigInt(CORE_LENGTH) * SETTINGS);
const FACTOR = 62_839_457_212_373n;
const SHIFT = 31_415_926_535_897n;

const isCore = (text: string): boolean => /^[0-9a-z]{6}$/.test(text);
const parse = (text: string): bigint => [...text].reduce((n, x) => n * 36n + BigInt(parseInt(x, 36)), 0n);
const write = (n: bigint, length: number): string => n.toString(36).padStart(length, '0');
const reverse = (n: bigint): bigint => parse([...write(n, CODE_LENGTH)].reverse().join(''));
const checkOf = (n: bigint): bigint => ((n * 2_654_435_761n) >> 13n) % CHECKS;

const inverse = (a: bigint, m: bigint): bigint => {
  let [r, next, x, y] = [a, m, 1n, 0n];
  while (next) [r, next, x, y] = [next, r % next, y, x - (r / next) * y];
  return ((x % m) + m) % m;
};
const BACK = inverse(FACTOR, CODES);
// Multiplying only spreads a change towards the front, so do it once in each direction.
const mix = (n: bigint): bigint => (n * FACTOR + SHIFT) % CODES;
const unmix = (n: bigint): bigint => ((n - SHIFT + CODES) * BACK) % CODES;
const scramble = (n: bigint): bigint => mix(reverse(mix(n)));
const unscramble = (n: bigint): bigint => unmix(reverse(unmix(n)));

/** Puzzles saved before there were codes can have another kind of seed. Those stay as they are. */
export const toCode = ({ seed, difficulty, allowGuessing }: Settings): string => {
  if (!isCore(seed)) return seed;
  const n = (parse(seed) * 101n + BigInt(difficulty)) * 2n + (allowGuessing ? 1n : 0n);
  return write(scramble(n * CHECKS + checkOf(n)), CODE_LENGTH);
};

const looksLikeCode = (text: string): boolean => text.length === CODE_LENGTH && /^[0-9a-z]+$/.test(text);

/** What a code stands for, or null if it isn't one. */
export const fromCode = (text: string): Settings | null => {
  const code = text.trim().toLowerCase();
  if (!looksLikeCode(code)) return null;
  const all = unscramble(parse(code));
  const n = all / CHECKS;
  const core = n / SETTINGS;
  if (all % CHECKS !== checkOf(n) || core >= 36n ** BigInt(CORE_LENGTH)) return null;
  return { seed: write(core, CORE_LENGTH), difficulty: Number((n % SETTINGS) / 2n), allowGuessing: n % 2n === 1n };
};

/** Probably meant to be a code, but not a valid one. */
export const isMistyped = (text: string): boolean => {
  const code = text.trim().toLowerCase();
  return looksLikeCode(code) && /\d/.test(code) && !fromCode(code);
};

const randomCore = (): string => Array.from({ length: CORE_LENGTH }, () => Math.floor(Math.random() * 36).toString(36)).join('');

/** The generator's seed for whatever somebody typed that isn't a code. Any text will do, and nothing means random. */
export const toCore = (text: string): string => {
  const typed = text.trim().toLowerCase();
  if (!typed) return randomCore();
  if (isCore(typed)) return typed;
  const hash = [...typed].reduce((h, x) => BigInt.asUintN(64, (h ^ BigInt(x.codePointAt(0)!)) * 1_099_511_628_211n), 14_695_981_039_346_656_037n);
  return write((hash >> 7n) % 36n ** BigInt(CORE_LENGTH), CORE_LENGTH);
};
