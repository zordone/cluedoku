import { type Settings, generatePuzzle } from './generate';
import type { Puzzle } from './types';

export type WorkerMessage = { type: 'progress'; fraction: number } | { type: 'done'; puzzle: Puzzle };

const post = (message: WorkerMessage) => self.postMessage(message);

self.onmessage = (e: MessageEvent<Settings>) => {
  const puzzle = generatePuzzle(e.data, (fraction) => post({ type: 'progress', fraction }));
  post({ type: 'done', puzzle });
};
