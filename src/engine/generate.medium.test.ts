import { test } from 'vitest';
import { checkBatch } from './testing';

test('difficulty 50', () => checkBatch(50, 4));
// Either side of where "what if" starts.
test('difficulty 51', () => checkBatch(51, 4));
test('difficulty 75', () => checkBatch(75, 4));
