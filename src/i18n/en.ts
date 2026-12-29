import type { Axis, Reason } from '../engine/hints';
import { type Landmark, type ObjectKind, type Person, type PersonId, type Puzzle, type Scene, type Statement, VICTIM } from '../engine/types';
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

const clueText = (p: PersonId, clue: readonly Statement[], scene: Scene, people: readonly Person[]): string =>
  `${people[p].pronoun === 'he' ? 'He' : 'She'} was ${inReadingOrder(clue).map((s) => phrase(s, scene, people)).join(', and ')}.`;
const victimClue = 'The victim. Alone in a room with the murderer.';

const list = (items: (string | number)[]): string =>
  items.length < 2 ? items.join('') : `${items.slice(0, -1).join(', ')} and ${items[items.length - 1]}`;
const lineName = (axis: Axis, lines: number[]): string =>
  `${axis === 'row' ? 'row' : 'column'}${lines.length > 1 ? 's' : ''} ${list(lines.map((l) => l + 1))}`;
const cellName = (c: number): string => `row ${Math.floor(c / 9) + 1}, column ${(c % 9) + 1}`;

/** One step of the solution. The board next to it shows which cells are marked and crossed out. */
const hint = (r: Reason, { scene, people, clues }: Puzzle): string => {
  const name = (p: PersonId) => people[p].name;
  const quote = (p: PersonId) => `${name(p)}: "${p === VICTIM ? victimClue : clueText(p, clues[p], scene, people)}"`;
  const room = (i: number) => inRoom(scene.rooms[i].name);
  switch (r.type) {
    case 'clue': return `${quote(r.p)} Only the marked cells fit that.`;
    case 'onlyOne': return `${quote(r.p)} So nobody else can be in the crossed-out cells.`;
    case 'pair': return `${quote(r.p)} If ${name(r.x)} were in a crossed-out cell, there would be no cell for ${name(r.other)} that makes this true.`;
    case 'line': return `${name(r.p)} is certainly in ${lineName(r.axis, [r.line])}, so nobody else can be there.`;
    case 'onlyInLine': return `Somebody has to be in ${lineName(r.axis, [r.line])}, and only ${name(r.p)} still can be.`;
    case 'roomFull': return r.count === 1 ? `${name(r.p)} was alone ${room(r.room)}, so nobody else can be there.`
      : `${quote(r.p)} That was ${room(r.room)}, and everyone who was there is already known. Nobody else can be in that room.`;
    case 'roomNeeds': return `${quote(r.p)} That was ${room(r.room)}. Only ${list(r.who.map(name))} can still be there too, so ${r.who.length > 1 ? 'they all were' : 'that is who it was'}.`;
    case 'notInRoom': return `${quote(r.p)} That can't be ${room(r.room)}: ${r.because === 'many' ? 'too many other people are certainly there' : 'not enough other people can be there'}.`;
    case 'noPartner': return `${quote(r.p)} Nobody else could be that someone ${list(r.rooms.map(room))}, so ${name(r.p)} wasn't there.`;
    case 'partner': return `${quote(r.p)} That someone can only be ${name(r.who)}, who must then be in a marked cell.`;
    case 'groupFills': return `${list(r.who.map(name))} are certainly in ${lineName(r.axis, r.lines)}. They fill them, so nobody else can be there.`;
    case 'groupOnly': return `Only ${list(r.who.map(name))} can still be in ${lineName(r.axis, r.lines)}. It takes all of them to fill those, so they are nowhere else.`;
    case 'crossing': return `In ${lineName(r.axis, r.lines)}, the only cells left are in ${lineName(r.axis === 'row' ? 'col' : 'row', r.crossing)}. `
      + `Whoever is there fills ${r.crossing.length > 1 ? 'those' : 'that'}, so the crossed-out cells are impossible.`;
    case 'whatIf': {
      const where = r.cells.length > 1 ? 'in one of the crossed-out cells' : `in ${cellName(r.cells[0])}`;
      const clash = r.clash.type === 'nowhere' ? `there would be no cell left for ${name(r.clash.p)}`
        : `nobody could be in ${lineName(r.clash.axis, [r.clash.line])}`;
      return `Suppose ${name(r.p)} was ${where}. Then ${r.then.length ? 'sooner or later ' : ''}${clash}. So ${name(r.p)} wasn't there.`;
    }
    case 'place': return `Only one cell is left for ${name(r.p)}: ${cellName(r.cell)}.`;
    case 'try': return `This is where guessing starts. Of the cells left for ${name(r.p)}, only ${cellName(r.cell)} leads to a solution.`;
    case 'murderer': return `Everyone is placed. ${name(r.p)} was alone with ${name(VICTIM)}, so ${name(r.p)} is the murderer!`;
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

  clue: clueText,
  victimClue,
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
    + 'Shift and a letter for a note, X to cross out, and Backspace to clear. '
    + 'Click the number of a row or column to note who is in it.',

  board: 'Puzzle board. Move with the arrow keys, press a letter to place that person, X to cross out.',
  cell: (row: number, col: number): string => `Row ${row}, column ${col}`,
  line: (axis: Axis, n: number): string => `${axis === 'row' ? 'Row' : 'Column'} ${n}`,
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
  whoToNote: 'Who could be here?',
  memo: 'Your own notes',
  history: 'History',
  undo: 'Undo',
  redo: 'Redo',
  reset: 'Reset',
  resetQuestion: 'Clear all?',
  help: 'Help',
  check: 'Check',
  hint: 'Hint',
  hintTitle: 'Step by step',
  hintStep: (n: number, total: number): string => `Step ${n} of ${total}`,
  hintHow: (n: number): string => `Show how (${n} ${n === 1 ? 'step' : 'steps'})`,
  back: 'Back',
  next: 'Next',
  close: 'Close',
  hintText: hint,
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
