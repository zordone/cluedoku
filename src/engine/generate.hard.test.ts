import { test } from 'vitest';
import { checkBatch } from './testing';

test('difficulty 100 without guessing', () => checkBatch(100, false, 3));
test('difficulty 100 with guessing', () => checkBatch(100, true, 3));
