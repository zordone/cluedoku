import { expect, test } from 'vitest';
import { linkTo, seedInUrl } from './share';

test('a link to a puzzle', () => {
  expect(linkTo('http://localhost:5199/?seed=old#x', 'm0zekuexo', '192.168.0.38'))
    .toEqual({ url: 'http://192.168.0.38:5199/?seed=m0zekuexo', reach: 'network' });
  expect(linkTo('http://localhost:5199/', 'm0zekuexo', '').reach).toBe('computer');
  expect(linkTo('http://192.168.0.38:5199/', 'm0zekuexo', '10.0.0.1').url).toBe('http://192.168.0.38:5199/?seed=m0zekuexo');
  expect(linkTo('https://example.com/cluedoku/', 'm0zekuexo', '10.0.0.1'))
    .toEqual({ url: 'https://example.com/cluedoku/?seed=m0zekuexo', reach: 'everyone' });
});
test('the seed in a link', () => {
  expect(seedInUrl('?seed=m0zekuexo')).toBe('m0zekuexo');
  expect(seedInUrl('')).toBe('');
});
