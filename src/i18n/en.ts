import type { Axis, Plain, Said, WhatIf, Why } from '../engine/hints';
import { type Landmark, type ObjectKind, type Person, type PersonId, type Puzzle, type Scene, type Statement } from '../engine/types';
import { inReadingOrder } from './order';

const landmarks: Record<Landmark, string> = {
  chair: 'chair', sofa: 'sofa', bed: 'bed', rug: 'rug', table: 'table', bookshelf: 'bookshelf',
  plant: 'plant', tv: 'TV', lamp: 'lamp', stove: 'stove', sink: 'sink', piano: 'piano',
  barrel: 'barrel', clock: 'clock', statue: 'statue', safe: 'safe', window: 'window',
  bathtub: 'bathtub', toilet: 'toilet', car: 'car', treadmill: 'treadmill', deckchair: 'deckchair',
  rockingHorse: 'rocking horse', lifeboat: 'lifeboat', wheelchair: 'wheelchair', washer: 'washing machine',
  fridge: 'fridge', fireplace: 'fireplace', poolTable: 'pool table', chest: 'treasure chest', armour: 'suit of armour',
  workbench: 'workbench', aquarium: 'aquarium', fountain: 'fountain', telescope: 'telescope',
  sarcophagus: 'sarcophagus', skeleton: 'dinosaur skeleton', spotlight: 'spotlight', costumes: 'costume rack',
  wheel: "ship's wheel", medicine: 'medicine cabinet',
};
const a = (x: Landmark) => `${/^[aeiou]/.test(landmarks[x]) ? 'an' : 'a'} ${landmarks[x]}`;
const VERB: Partial<Record<ObjectKind, string>> = {
  chair: 'sitting', sofa: 'sitting', bed: 'lying', rug: 'standing', bathtub: 'lying', toilet: 'sitting', car: 'sitting',
  treadmill: 'standing', deckchair: 'lying', rockingHorse: 'sitting', lifeboat: 'sitting', wheelchair: 'sitting',
};
/** "on a chair", but "in a car". */
const on = (x: ObjectKind) => `${['bathtub', 'car', 'lifeboat', 'wheelchair'].includes(x) ? 'in' : 'on'} ${a(x)}`;
const OUTSIDE = ['Stage', 'Bridge', 'Sun deck', 'Boat deck', 'Terrace'];
const inRoom = (room: string) =>
  `${OUTSIDE.includes(room) ? 'on' : 'in'} the ${/^(Egyptian|X-)/.test(room) ? room : room.charAt(0).toLowerCase() + room.slice(1)}`;

/** The part after "He was" / "She was". */
const phrase = (s: Statement, scene: Scene, people: readonly Person[]): string => {
  switch (s.type) {
    case 'inRoom': return inRoom(scene.rooms[s.room].name);
    case 'inRow': return `in row ${s.row + 1}`;
    case 'inCol': return `in column ${s.col + 1}`;
    case 'corner': return 'in a corner of a room';
    case 'on': return `${VERB[s.kind]} ${on(s.kind)}`;
    case 'onFloor': return 'standing on the bare floor';
    case 'beside': return `beside ${a(s.what)}`;
    case 'notBeside': return `not beside ${a(s.what)}`;
    case 'onlyOn': return `the only person ${on(s.kind)}`;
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
    case 'sharesWithOn': return `sharing a room with someone ${on(s.kind)}`;
    case 'sharesWithBeside': return `sharing a room with someone beside ${a(s.what)}`;
  }
};

const clueText = (p: PersonId, clue: readonly Statement[], scene: Scene, people: readonly Person[]): string =>
  `${people[p].pronoun === 'he' ? 'He' : 'She'} was ${inReadingOrder(clue).map((s) => phrase(s, scene, people)).join(', and ')}.`;
const victimClue = 'The victim. Alone in a room with the murderer.';

const list = (items: (string | number)[], word = 'and'): string =>
  items.length < 2 ? items.join('') : `${items.slice(0, -1).join(', ')} ${word} ${items[items.length - 1]}`;
const lineName = (axis: Axis, lines: number[]): string =>
  `${axis === 'row' ? 'row' : 'column'}${lines.length > 1 ? 's' : ''} ${list(lines.map((l) => l + 1))}`;
const cellName = (c: number): string => `row ${Math.floor(c / 9) + 1}, column ${(c % 9) + 1}`;

const OPPOSITE = { north: 'south', south: 'north', east: 'west', west: 'east' };

/** Why some cells for x don't go with any cell for y. */
const whyText = (w: Why, x: string, y: string, { scene, people }: Puzzle): string => {
  const either = (axis: Axis, lines: number[]) => `${axis === 'row' ? 'row' : 'column'} ${list(lines.map((l) => l + 1), 'or')}`;
  switch (w.type) {
    case 'offBoard': return `${x} in ${either(w.axis, w.mine)} would put ${y} outside the board.`;
    case 'filled': return `${x} in ${either(w.axis, w.mine)} would put ${y} in ${either(w.axis, w.theirs)}, but ${list(w.by.map((p) => people[p].name))} ${w.by.length > 1 ? 'are' : 'is'} already there.`;
    case 'cannot': return `${x} in ${either(w.axis, w.mine)} would put ${y} in ${either(w.axis, w.theirs)}, but ${y} can't be there.`;
    case 'limit': return `${y} can't be further ${w.dir} than ${lineName(w.dir === 'north' || w.dir === 'south' ? 'row' : 'col', [w.line])}, so ${x} has to be further ${OPPOSITE[w.dir]} than that.`;
    case 'notInRooms': return `${y} can't be ${list(w.rooms.map((r) => inRoom(scene.rooms[r].name)), 'or')}, so ${x} can't be there either.`;
    case 'inRoom': return `${y} is certainly ${inRoom(scene.rooms[w.room].name)}, so ${x} can't be there.`;
    case 'sameLine': return w.cells.length > 2 ? `Some cells don't work because every cell left that would fit ${y} is in the same row or column.`
      : `With ${x} in ${list(w.cells.map(cellName), 'or')}, every cell left that would fit ${y} is in that same row or column.`;
  }
};

/** One reason in the solution. */
const hint = (r: Plain, puzzle: Puzzle): string => {
  const { scene, people } = puzzle;
  const name = (p: PersonId) => people[p].name;
  const said = (p: PersonId, clue: Said) => `${name(p)} was ${clue ? phrase(clue, scene, people) : 'alone in a room with the murderer'}`;
  const room = (i: number) => inRoom(scene.rooms[i].name);
  switch (r.type) {
    case 'clue':
    case 'onlyOne': return `${said(r.p, r.clue)}.`;
    case 'pair': return [`${said(r.p, r.clue)}.`, ...r.why.map((w) => whyText(w, name(r.about), name(r.other), puzzle))].join(' ');
    case 'taken': return `${list(r.who.map(name))} ${r.who.length > 1 ? 'are placed, so their rows and columns are' : 'is placed, so that row and column are'} taken.`;
    case 'sure': return `The only cell left for ${name(r.p)} is ${cellName(r.cell)}, so nobody else can be in that row or column.`;
    case 'line': return `${name(r.p)} is certainly in ${lineName(r.axis, [r.line])}, so nobody else can be there.`;
    case 'onlyInLine': return `Somebody has to be in ${lineName(r.axis, [r.line])}, and only ${name(r.p)} still can be.`;
    case 'roomFull': return r.count === 1 ? `${name(r.p)} was alone ${room(r.room)}, so nobody else can be there.`
      : `${said(r.p, r.clue)}. That was ${room(r.room)}, and everyone who was there is already known, so nobody else can be there.`;
    case 'roomNeeds': return `${said(r.p, r.clue)}. That was ${room(r.room)}. Only ${list(r.who.map(name))} can still be there too, so ${r.who.length > 1 ? 'they all were' : 'that is who it was'}.`;
    case 'notInRoom': return `${said(r.p, r.clue)}. That can't be ${room(r.room)}: ${r.because === 'many' ? 'too many other people are certainly there' : 'not enough other people can be there'}.`;
    case 'noPartner': return `${said(r.p, r.clue)}. Nobody else could be that someone ${list(r.rooms.map(room))}, so ${name(r.p)} wasn't there.`;
    case 'partner': return `${said(r.p, r.clue)}. That someone can only be ${name(r.who)}.`;
    case 'groupFills': return `${list(r.who.map(name))} are certainly in ${lineName(r.axis, r.lines)}. They fill them, so nobody else can be there.`;
    case 'groupOnly': return `Only ${list(r.who.map(name))} can still be in ${lineName(r.axis, r.lines)}. It takes all of them to fill those, so they are nowhere else.`;
    case 'crossing': {
      const crossing = lineName(r.axis === 'row' ? 'col' : 'row', r.crossing);
      return `In ${lineName(r.axis, r.lines)}, the only cells left are in ${crossing}. Whoever is there fills ${crossing}, so nobody can be anywhere else in ${r.crossing.length > 1 ? 'those' : 'it'}.`;
    }
    case 'try': return `This is where guessing starts: logic alone leaves several cells for ${name(r.p)}, and only one of them leads to a solution.`;
  }
};

/** What goes wrong when somebody is in a cell: where that is, what follows from it, and why it's impossible. */
const attempt = ({ p, cells, then, clash }: WhatIf, puzzle: Puzzle): { start: string; steps: string[]; end: string } => {
  const { scene, people } = puzzle;
  const { name } = people[p];
  const step = (r: Plain): string => {
    if (r.type !== 'noPartner' || !r.clue) return hint(r, puzzle);
    const where = r.clue.type === 'sharesWithOn' ? on(r.clue.kind) : r.clue.type === 'sharesWithBeside' ? `beside ${a(r.clue.what)}` : '';
    return `Then nobody else could be ${where} ${list(r.rooms.map((i) => inRoom(scene.rooms[i].name)), 'or')}, but ${people[r.p].name}'s clue needs somebody there${r.p === p ? '' : `. So ${people[r.p].name} couldn't be there either`}.`;
  };
  const end = (): string => {
    const so = `${name} wasn't there.`;
    if (clash.type === 'emptyLine') return `Then nobody could be in ${lineName(clash.axis, [clash.line])}, so ${so}`;
    if (clash.p !== p) return `Then there would be no cell left for ${people[clash.p].name}, so ${so}`;
    // The last step is about their own cell. Some of them say it all.
    return ['noPartner', 'pair', 'notInRoom'].includes(then[then.length - 1]?.type) ? `So ${so}`
      : `That rules out the very cell${cells.length > 1 ? 's' : ''} we tried, so ${so}`;
  };
  const steps = then.map(step);
  // Without this, what follows would read like something we know.
  const lead = steps.length && !steps[0].startsWith('Then') ? ' Then this would follow:' : '';
  return { start: `Suppose ${name} was in ${cells.map(cellName).join(' or ')}.${lead}`, steps, end: end() };
};

/**
 * Puzzles store names, rooms and titles in English. `person`, `room` and `title` turn
 * those into what is shown; every other function takes the stored English form.
 */
export const en = {
  person: (name: string): string => name,
  room: (name: string): string => name,
  title: (title: string): string => title,
  landmarks,
  bands: ['Beginner', 'Easy', 'Intermediate', 'Hard', 'Expert'],

  clue: clueText,
  victimClue,
  tickClue: (name: string): string => `${name} is certainly there: cross out the rest of the row and column`,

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
  openObjects: 'People can be here',
  blockedObjects: 'Nobody can be here',
  keys: 'Right-click crosses out a cell. On the board, use the arrow keys, a letter to place that person, '
    + 'Shift and a letter for a note, X to cross out, and Backspace to clear. '
    + 'The check mark next to somebody on the board crosses out the rest of their row and column. '
    + 'Click the number of a row or column to note who is in it. '
    + 'With somebody selected, double-click a cell to place them there for certain, also in Notes. Do it again to take them off.',

  board: 'Puzzle board. Move with the arrow keys, press a letter to place that person, X to cross out.',
  cell: (row: number, col: number): string => `Row ${row}, column ${col}`,
  line: (axis: Axis, n: number): string => `${axis === 'row' ? 'Row' : 'Column'} ${n}`,
  crossedOut: 'crossed out',

  look: 'Look',
  looks: { stickers: 'Stickers', arcade: 'Arcade', candy: 'Candy', chalk: 'Chalk', felt: 'Felt', haunted: 'Haunted' },
  language: 'Language',
  toLight: 'Switch to light mode',
  toDark: 'Switch to dark mode',
  print: 'Print',
  share: 'Share',
  newPuzzle: 'New puzzle',
  cancel: 'Cancel',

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
  hintPlacing: (name: string): string => `Placing ${name}`,
  hintCount: (person: number, people: number, step: number, steps: number): string =>
    `Person ${person} of ${people}, step ${step} of ${steps}`,
  hintOpen: (name: string): string => `${name} can be here`,
  hintGone: 'Just ruled out',
  hintGreen: (name: string): string => `So ${name} has to be in one of the green cells.`,
  hintRed: 'That rules out the red cells.',
  hintTry: (name: string): string => `${name} can't be in any of the red cells: each of them makes something impossible. Click a reason to see it on the board.`,
  hintBlocked: 'Would become impossible',
  hintPlaced: (name: string, cell: number): string => `Only one cell is left, so this is where ${name} was: ${cellName(cell)}.`,
  hintWhy: 'How do we know?',
  hintShow: 'Click somebody to see their cells on the board.',
  hintMurderer: (murderer: string, victim: string): string =>
    `Everyone is placed. ${murderer} was alone with ${victim}, so ${murderer} is the murderer!`,
  back: 'Back',
  next: 'Next',
  close: 'Close',
  hintText: hint,
  hintAttempt: attempt,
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
  winDetails: (victim: string, room: string): string => {
    const where = inRoom(room);
    return `${where.charAt(0).toUpperCase()}${where.slice(1)}, alone with ${victim}.`;
  },
  newRecord: 'New record!',
  solvedWith: (hints: number, checks: number, failed: number): string => {
    if (!hints && !checks) return 'Solved without any help!';
    const used = [[hints, 'hint'], [checks, 'check']].flatMap(([n, what]) => (n ? [`${n} ${what}${n === 1 ? '' : 's'}`] : [])).join(' and ');
    const found = checks === 1 ? (failed ? ', which found mistakes' : ', which found no mistakes')
      : !failed ? ', all clean' : `, ${failed === checks ? 'all' : failed} of them found mistakes`;
    return `Solved with ${used}${checks ? found : ''}.`;
  },
  usedReveal: 'Using the Reveal function.',
  solvedAgain: 'Solved again.',
  time: 'Time',
  samePuzzle: 'Send this seed to a friend, and they can play the same puzzle.',
  lookAtBoard: 'Look at the board',

  failed: 'Generating the puzzle failed. Please try again.',
  notLoaded: "The puzzle generator couldn't be loaded. The game may have been updated, or you may be offline.",
  reload: 'Reload',
  generating: 'Planning the perfect crime',
  difficulty: 'Difficulty',
  whatIfs: [
    'Every step follows from the clues. You never have to try out a cell.',
    "Now and then you have to try out a cell, and see that it can't work. That takes a few steps at most.",
    "More often, you have to try out a cell, and it can take a little longer to see that it can't work.",
  ],
  randomSeed: 'Random',
  seedHint: 'Got a seed from a friend? Enter it to play the same puzzle.',
  seedKnown: 'This seed includes the difficulty.',
  linkReplaces: 'You opened a link to this puzzle. Starting it replaces your current game.',
  seedMistyped: 'This looks like a seed, but something in it is mistyped.',
  generate: 'Generate',
  shareTitle: 'Share this puzzle',
  shareIntro: 'Whoever opens this link gets the same puzzle with an empty board. The clock starts with the first click on the board.',
  link: 'Link',
  shareReach: {
    network: 'It works for anyone on the same network, as long as the game is running.',
    computer: 'This address only works on this computer.',
  },
  copyLink: 'Copy link',
  copied: 'Copied!',
  printIntro: 'A blank copy of this puzzle on one page, black and white and light on ink.',
  printSolution: 'Add the solution on a second page',

  paper: {
    openObjects: 'People can be here',
    blockedObjects: 'Nobody can be here',
    murdererWas: 'The murderer was',
    solution: (title: string): string => `Solution: ${title}`,
    answer: (murderer: string, room: string): string => `The murderer was ${murderer}, ${inRoom(room)}.`,
  },
};

/** What every language has to provide. */
export type Text = typeof en;
