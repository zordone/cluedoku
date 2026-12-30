import { test } from 'vitest';
import { checkBatch } from './testing';

test('difficulty 90', () => checkBatch(90, 3));
test('difficulty 100', () => checkBatch(100, 3));
