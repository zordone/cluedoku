import type { Landmark, ObjectKind, Person, PersonId, Scene, Statement } from '../engine/types';
import { inReadingOrder } from './order';

const landmarks: Record<Landmark, string> = {
  chair: 'chair', sofa: 'sofa', bed: 'bed', rug: 'rug', table: 'table', bookshelf: 'bookshelf',
  plant: 'plant', tv: 'TV', lamp: 'lamp', stove: 'stove', sink: 'sink', piano: 'piano',
  barrel: 'barrel', clock: 'clock', statue: 'statue', safe: 'safe', window: 'window',
};
const a = (x: Landmark) => `a ${landmarks[x]}`;
const ON_VERB: Partial<Record<ObjectKind, string>> = { chair: 'sitting', sofa: 'sitting', bed: 'lying', rug: 'standing' };
const inRoom = (room: string) => `in the ${room.charAt(0).toLowerCase()}${room.slice(1)}`;

/** The part after "He was" / "She was". */
const phrase = (s: Statement, scene: Scene, people: readonly Person[]): string => {
  switch (s.type) {
    case 'inRoom': return inRoom(scene.rooms[s.room].name);
    case 'inRow': return `in row ${s.row + 1}`;
    case 'inCol': return `in column ${s.col + 1}`;
    case 'corner': return 'in a corner of a room';
    case 'on': return `${ON_VERB[s.kind]} on ${a(s.kind)}`;
    case 'onFloor': return 'not on any furniture or rug';
    case 'beside': return `beside ${a(s.what)}`;
    case 'notBeside': return `not beside ${a(s.what)}`;
    case 'onlyOn': return `the only person on ${a(s.kind)}`;
    case 'onlyBeside': return `the only person beside ${a(s.what)}`;
    case 'sameRoom': return `in the same room as ${people[s.who].name}`;
    case 'notSameRoom': return `not in the same room as ${people[s.who].name}`;
    case 'aloneWith': return `alone in a room with ${people[s.who].name}`;
    case 'direction': return `further ${s.dir} than ${people[s.who].name}`;
    case 'exactDirection': {
      const unit = s.dir === 'north' || s.dir === 'south' ? 'row' : 'column';
      return `exactly ${s.distance} ${unit}${s.distance > 1 ? 's' : ''} ${s.dir} of ${people[s.who].name}`;
    }
    case 'alone': return 'alone in a room';
    case 'roomCount': return `one of exactly ${s.count} people in a room`;
    case 'sharesWithOn': return `sharing a room with someone on ${a(s.kind)}`;
    case 'sharesWithBeside': return `sharing a room with someone beside ${a(s.what)}`;
  }
};

/**
 * Puzzles store names, rooms, titles and themes in English. `person`, `room`, `title` and
 * `theme` turn those into what is shown; every other function takes the stored English form.
 */
export const en = {
  person: (name: string): string => name,
  room: (name: string): string => name,
  title: (title: string): string => title,
  theme: (theme: string): string => theme,
  landmarks,
  bands: ['Beginner', 'Easy', 'Intermediate', 'Hard', 'Expert'],

  clue: (p: PersonId, clue: readonly Statement[], scene: Scene, people: readonly Person[]): string =>
    `${people[p].pronoun === 'he' ? 'He' : 'She'} was ${inReadingOrder(clue).map((s) => phrase(s, scene, people)).join(', and ')}.`,
  victimClue: 'The victim. Alone in a room with the murderer.',
  tickClue: (name: string): string => `Tick off ${name}'s clue`,

  rulesTitle: 'Rules',
  rules: [
    'Every row and every column has exactly one person in it.',
    'The murderer is the only other person in the victim\'s room.',
    '"Beside" means directly left, right, above or below, in the same room. Two halves of the same piece don\'t count.',
    '"Beside a window" means in the cell that has the window.',
    '"Alone" means nobody else is in the room, not even the victim.',
    '"Further north" is any row above. North is up.',
    'A corner is a cell with walls on two touching sides.',
  ],
  openObjects: 'People can be on these',
  blockedObjects: 'Nobody can be on these',
  keys: 'Right-click crosses out a cell. On the board, use the arrow keys, a letter to place that person, '
    + 'Shift and a letter for a note, X to cross out, and Backspace to clear.',

  board: 'Puzzle board. Move with the arrow keys, press a letter to place that person, X to cross out.',
  cell: (row: number, col: number): string => `Row ${row}, column ${col}`,
  crossedOut: 'crossed out',

  designConcept: 'Design concept',
  looks: { dollhouse: 'Dollhouse', stickers: 'Sticker book', toybox: 'Toy box' },
  language: 'Language',
  toLight: 'Switch to light mode',
  toDark: 'Switch to dark mode',
  print: 'Print',
  newPuzzle: 'New puzzle',
  cancel: 'Cancel',

  needsGuessing: 'Needs guessing',
  seed: 'Seed',
  tools: 'Tools',
  crossOut: 'Cross out',
  erase: 'Erase',
  notes: 'Notes',
  history: 'History',
  undo: 'Undo',
  redo: 'Redo',
  reset: 'Reset',
  resetQuestion: 'Clear all?',
  help: 'Help',
  check: 'Check',
  reveal: 'Reveal',
  revealQuestion: 'Give up?',
  autoX: 'Cross out rows and columns for me',

  mistakes: (n: number): string => `${n} ${n === 1 ? 'cell is' : 'cells are'} wrong.`,
  noMistakes: 'All good so far.',
  wrongAccusation: 'That doesn\'t add up. Either the board or the accusation is off.',
  whoDidIt: 'Everyone is placed. Who did it?',
  caseClosed: 'Case closed.',
  verdict: (murderer: string, victim: string, room: string): string => `${murderer} murdered ${victim} ${inRoom(room)}.`,
  solved: 'Solved',
  itWas: (murderer: string): string => `It was ${murderer}!`,
  winDetails: (victim: string, room: string, time: string): string => {
    const where = inRoom(room);
    return `${where.charAt(0).toUpperCase()}${where.slice(1)}, alone with ${victim}. You solved it in ${time}.`;
  },
  lookAtBoard: 'Look at the board',

  failed: 'Generating the puzzle failed. Please try again.',
  generating: 'Planning the perfect crime',
  difficulty: 'Difficulty',
  allowGuessing: 'Allow puzzles that need guessing',
  guessingOn: 'Some hard puzzles may need trial and error. There is still only one solution.',
  guessingOff: 'Every puzzle can be solved by logic alone.',
  randomSeed: 'Random',
  seedHint: 'The same seed and settings always give the same puzzle.',
  generate: 'Generate',
  printIntro: 'A blank copy of this puzzle on one page, black and white and light on ink.',
  printSolution: 'Add the solution on a second page',

  paper: {
    openObjects: 'People can be on',
    blockedObjects: 'Nobody can be on',
    rating: (band: string, score: number): string => `${band}, difficulty ${score}`,
    murdererWas: 'The murderer was',
    solution: (title: string): string => `Solution: ${title}`,
    answer: (murderer: string, room: string): string => `The murderer was ${murderer}, ${inRoom(room)}.`,
    footer: (seed: string, target: number, guessing: boolean): string =>
      `Seed ${seed} · set to ${target}${guessing ? ' · guessing allowed' : ''}`,
  },
};

/** What every language has to provide. */
export type Text = typeof en;
