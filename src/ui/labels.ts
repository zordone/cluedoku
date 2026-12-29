import { OCCUPIABLE } from '../engine/scene';
import { toCode } from '../engine/seed';
import type { Landmark, Puzzle, Scene } from '../engine/types';

/** Which fifth of the 0-100 scale a score is in, as an index into `bands`. */
export const bandOf = (score: number): number => Math.min(4, Math.floor(score / 20));

/** The seed to show, which gives this same puzzle again. */
export const codeOf = ({ seed, target, allowGuessing }: Puzzle): string => toCode({ seed, difficulty: target, allowGuessing });

export const formatTime = (s: number): string =>
  `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;

/** The objects in this scene, split by whether people can be on them. */
export const objectsIn = (scene: Scene): { open: Landmark[]; blocked: Landmark[] } => {
  const kinds = [...new Set(scene.furniture.map((f) => f.kind))];
  return {
    open: kinds.filter((k) => OCCUPIABLE.includes(k)),
    blocked: kinds.filter((k) => !OCCUPIABLE.includes(k)),
  };
};
