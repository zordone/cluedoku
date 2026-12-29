import { test } from 'vitest';
import { checkBatch } from './testing';

test('difficulty 50', () => checkBatch(50, false, 4));
test('difficulty 75', () => checkBatch(75, false, 4));
