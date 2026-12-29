import { expect, test } from 'vitest';
import type { Settings } from './generate';
import { fromCode, isMistyped, toCode, toCore } from './seed';

const all: Settings[] = ['000000', 'w4q03b', 'zzzzzz', 'a1b2c3'].flatMap((seed) =>
  Array.from({ length: 101 }, (_, difficulty) => [false, true].map((allowGuessing) => ({ seed, difficulty, allowGuessing }))).flat());

test('a code holds the seed, the difficulty and the guessing setting', () => {
  const codes = all.map(toCode);
  expect(codes.map(fromCode)).toEqual(all);
  expect(new Set(codes).size).toBe(all.length);
  expect(codes.every((x) => /^[0-9a-z]{9}$/.test(x))).toBe(true);
  expect(fromCode(` ${codes[5].toUpperCase()} `)).toEqual(all[5]);
});

test('codes never change, so that shared ones keep working', () => {
  expect(toCode({ seed: 'w4q03b', difficulty: 0, allowGuessing: false })).toBe('m0zekuexo');
  expect(toCode({ seed: 'zzzzzz', difficulty: 100, allowGuessing: true })).toBe('0v5jsyjgi');
});

test('the settings are not readable: one step of difficulty changes most of the code', () => {
  const same = all.slice(2).map((x, i) => {
    const [a, b] = [toCode(all[i]), toCode(x)];
    return [...a].filter((c, j) => c === b[j]).length;
  });
  expect(same.reduce((a, b) => a + b) / same.length).toBeLessThan(1.5);
});

test('typos are recognised', () => {
  let missed = 0;
  let tried = 0;
  for (const code of all.slice(0, 60).map(toCode)) {
    const typos = [...code].flatMap((x, i) => [
      ...['0', 'o', '1', 'l', '7', 'q'].filter((y) => y !== x).map((y) => code.slice(0, i) + y + code.slice(i + 1)),
      ...(i && x !== code[i - 1] ? [code.slice(0, i - 1) + x + code[i - 1] + code.slice(i + 1)] : []),
    ]);
    tried += typos.length;
    missed += typos.filter(fromCode).length;
  }
  expect(missed / tried).toBeLessThan(0.01);
  expect(isMistyped(toCode(all[1]))).toBe(false);
  expect(['', 'birthday', 'chocolate', 'w4q03b'].some(isMistyped)).toBe(false);
});

test('any other text can be a seed too', () => {
  expect(toCore('W4q03b')).toBe('w4q03b');
  expect(toCore('Birthday')).toBe(toCore(' birthday '));
  expect(toCore('birthday')).not.toBe(toCore('birthdaz'));
  for (const text of ['', 'x', 'birthday', 'árvíztűrő tükörfúrógép']) expect(toCore(text)).toMatch(/^[0-9a-z]{6}$/);
  expect(toCode({ seed: 'an old one', difficulty: 5, allowGuessing: false })).toBe('an old one');
});
