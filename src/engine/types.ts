import type { Cell, Side } from './grid';

export type ObjectKind =
  | 'chair' | 'sofa' | 'bed' | 'rug'
  | 'table' | 'bookshelf' | 'plant' | 'tv' | 'lamp' | 'stove'
  | 'sink' | 'piano' | 'barrel' | 'clock' | 'statue' | 'safe'
  | 'bathtub' | 'toilet' | 'car' | 'treadmill' | 'deckchair' | 'rockingHorse' | 'lifeboat' | 'wheelchair'
  | 'washer' | 'fridge' | 'fireplace' | 'poolTable' | 'chest' | 'armour' | 'workbench' | 'aquarium'
  | 'fountain' | 'telescope' | 'sarcophagus' | 'skeleton' | 'spotlight' | 'costumes' | 'wheel' | 'medicine';

/** Anything a clue can say someone is beside. */
export type Landmark = ObjectKind | 'window';

export interface Furniture {
  kind: ObjectKind;
  /** Top-left cell position, and size in cells. */
  r: number;
  c: number;
  h: number;
  w: number;
}

export interface Scene {
  theme: string;
  title: string;
  rooms: { name: string }[];
  /** Room index for each of the 81 cells. */
  roomOf: number[];
  furniture: Furniture[];
  windows: { cell: Cell; side: Side }[];
}

export interface Person {
  name: string;
  initial: string;
  pronoun: 'he' | 'she';
  /** Which hairstyle the icon uses. */
  look: number;
}

/** Index into Puzzle.people: 0-7 are the suspects, 8 is the victim. */
export type PersonId = number;
export const SUSPECTS = 8;
export const VICTIM: PersonId = 8;
export const PEOPLE = 9;

export type Direction = 'north' | 'south' | 'east' | 'west';

/** One machine-readable statement about a suspect. */
export type Statement =
  | { type: 'inRoom'; room: number }
  | { type: 'inRow'; row: number }
  | { type: 'inCol'; col: number }
  | { type: 'corner' }
  | { type: 'on'; kind: ObjectKind }
  | { type: 'onFloor' }
  | { type: 'beside'; what: Landmark }
  | { type: 'notBeside'; what: Landmark }
  | { type: 'onlyOn'; kind: ObjectKind }
  | { type: 'onlyBeside'; what: Landmark }
  | { type: 'sameRoom'; who: PersonId }
  | { type: 'notSameRoom'; who: PersonId }
  | { type: 'aloneWith'; who: PersonId }
  | { type: 'direction'; who: PersonId; dir: Direction }
  | { type: 'exactDirection'; who: PersonId; dir: Direction; distance: number }
  | { type: 'alone' }
  | { type: 'roomCount'; count: number }
  | { type: 'sharesWithOn'; kind: ObjectKind }
  | { type: 'sharesWithBeside'; what: Landmark };

export interface Rating {
  /** 0-100. */
  score: number;
  /** Unscaled effort, kept for calibration. */
  raw: number;
  needsGuessing: boolean;
  /** How often each technique was needed, by technique index. */
  techniques: number[];
}

export interface Puzzle {
  seed: string;
  target: number;
  allowGuessing: boolean;
  scene: Scene;
  people: Person[];
  /** Statements for each of the 8 suspects. */
  clues: Statement[][];
  /** Cell of each person. */
  solution: Cell[];
  murderer: PersonId;
  rating: Rating;
}
