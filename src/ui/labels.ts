import { OCCUPIABLE } from '../engine/scene';
import type { Landmark, Scene } from '../engine/types';

const BANDS: [number, string][] = [[20, 'Beginner'], [40, 'Easy'], [60, 'Intermediate'], [80, 'Hard'], [101, 'Expert']];
export const bandOf = (score: number): string => BANDS.find(([below]) => score < below)![1];

export const formatTime = (s: number): string =>
  `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;

export const RULES = [
  'Every row and every column has exactly one person in it.',
  'The murderer is the only other person in the victim\'s room.',
  '"Beside" means directly left, right, above or below, in the same room. Two halves of the same piece don\'t count.',
  '"Beside a window" means in the cell that has the window.',
  '"Alone" means nobody else is in the room, not even the victim.',
  '"Further north" is any row above. North is up.',
  'A corner is a cell with walls on two touching sides.',
];

/** The objects in this scene, split by whether people can be on them. */
export const objectsIn = (scene: Scene): { open: Landmark[]; blocked: Landmark[] } => {
  const kinds = [...new Set(scene.furniture.map((f) => f.kind))];
  return {
    open: kinds.filter((k) => OCCUPIABLE.includes(k)),
    blocked: kinds.filter((k) => !OCCUPIABLE.includes(k)),
  };
};
