import { useCallback, useEffect, useReducer, useRef, useState } from 'react';
import { type Cell, CELLS, N, colOf, rowOf } from '../engine/grid';
import type { Settings } from '../engine/generate';
import { PEOPLE, type PersonId, type Puzzle, SUSPECTS } from '../engine/types';
import type { WorkerMessage } from '../engine/worker';
import type { Marks, Spot } from './Board';

/** What a hint can show: where somebody was, or if everyone is placed already, who did it. */
export type HintPage = PersonId | 'murderer';

/** The help used for a puzzle. Undo and Reset don't take it back. */
export interface Help {
  /** Everything seen in hints, each listed once. */
  hints: HintPage[];
  checks: number;
  /** How many of the checks found mistakes. */
  failedChecks: number;
  /** How the solution was seen before the current attempt, if it was. Giving up counts more than solving it. */
  seen: 'revealed' | 'solved' | null;
}

export interface Game {
  puzzle: Puzzle;
  marks: Marks;
  past: Marks[];
  future: Marks[];
  /** The player's own notes, free text. */
  memo: string;
  seconds: number;
  /** The clock runs from the first click on the board. */
  started: boolean;
  status: 'playing' | 'solved' | 'revealed';
  /** Null if unknown, in games saved before this was counted. */
  help: Help | null;
}

const NO_HELP: Help = { hints: [], checks: 0, failedChecks: 0, seen: null };

const emptyMarks = (): Marks => ({
  at: new Array(PEOPLE).fill(null),
  x: new Array(CELLS).fill(false),
  notes: new Array(CELLS).fill(0),
  rows: new Array(N).fill(0),
  cols: new Array(N).fill(0),
  ticks: new Array(PEOPLE).fill(false),
});

export const newGame = (puzzle: Puzzle): Game => ({
  puzzle, marks: emptyMarks(), past: [], future: [], memo: '', seconds: 0, started: false, status: 'playing', help: NO_HELP,
});

export type Action =
  | { type: 'load'; game: Game }
  | { type: 'person'; person: PersonId; cell: Cell }
  | { type: 'note'; person: PersonId; spot: Spot }
  /**
   * A double click: the person is there for certain, or if they already were, take them away.
   * `replaces` tells if the first click has already changed something, which this then takes the place of.
   */
  | { type: 'settle'; person: PersonId; cell: Cell; replaces: boolean }
  | { type: 'x'; cell: Cell }
  | { type: 'erase'; spot: Spot }
  | { type: 'undo' } | { type: 'redo' } | { type: 'reset' }
  | { type: 'tick'; person: PersonId }
  | { type: 'memo'; text: string }
  | { type: 'start' } | { type: 'second' }
  | { type: 'hint'; page: HintPage } | { type: 'check'; failed: boolean }
  | { type: 'solved' } | { type: 'reveal' };

const edit = (game: Game, marks: Marks): Game => ({
  ...game,
  // Whoever leaves their cell isn't certain any more.
  marks: { ...marks, ticks: marks.ticks.map((on, p) => on && marks.at[p] !== null && marks.at[p] === game.marks.at[p]) },
  past: [...game.past.slice(-300), game.marks],
  future: [],
});
const replaceAt = <T,>(list: T[], i: number, value: T): T[] => list.map((x, j) => (j === i ? value : x));

/** Another cell in the same row or column? */
export const inLineWith = (a: Cell, b: Cell): boolean => a !== b && (rowOf(a) === rowOf(b) || colOf(a) === colOf(b));

/** Where the notes of each kind of spot are kept. */
export const NOTES_OF = { cell: 'notes', row: 'rows', col: 'cols' } as const;

const place = (marks: Marks, person: PersonId, cell: Cell): Marks => {
  const lift = marks.at[person] === cell;
  return {
    ...marks,
    // Whoever stood there makes room.
    at: marks.at.map((c, p) => (p === person ? (lift ? null : cell) : c === cell ? null : c)),
    x: lift ? marks.x : replaceAt(marks.x, cell, false),
  };
};

/** Mark a person on the board as certain, which crosses out the rest of their row and column. */
const tick = (marks: Marks, person: PersonId, cell: Cell): Marks => ({
  ...marks,
  ticks: replaceAt(marks.ticks, person, true),
  x: marks.x.map((x, c) => x || (inLineWith(cell, c) && !marks.at.includes(c))),
});

export const reduce = (game: Game | null, action: Action): Game | null => {
  if (action.type === 'load') return action.game;
  if (!game) return null;
  if (action.type === 'memo') return { ...game, memo: action.text };
  // Their own text is theirs to delete.
  if (game.status !== 'playing') {
    if (action.type !== 'reset') return game;
    const help = game.help ?? NO_HELP;
    return { ...newGame(game.puzzle), memo: game.memo, help: { ...help, seen: help.seen === 'revealed' ? 'revealed' : game.status } };
  }
  const { marks, past, future, help } = game;
  switch (action.type) {
    case 'person': return edit(game, place(marks, action.person, action.cell));
    case 'settle': {
      const { person, cell, replaces } = action;
      const before = replaces && past.length ? { ...game, marks: past[past.length - 1], past: past.slice(0, -1) } : game;
      const isThere = before.marks.at[person] === cell;
      if (isThere && before.marks.ticks[person]) return edit(before, place(before.marks, person, cell));
      const placed = edit(before, isThere ? before.marks : place(before.marks, person, cell));
      return { ...placed, marks: tick(placed.marks, person, cell) };
    }
    case 'note': {
      const { person, spot: { kind, index } } = action;
      if (kind === 'cell' && marks.at.includes(index)) return game;
      const list = NOTES_OF[kind];
      return edit(game, {
        ...marks,
        [list]: replaceAt(marks[list], index, marks[list][index] ^ (1 << person)),
      });
    }
    case 'x':
      if (marks.at.includes(action.cell)) return game;
      return edit(game, { ...marks, x: replaceAt(marks.x, action.cell, !marks.x[action.cell]) });
    case 'erase': {
      const { kind, index: cell } = action.spot;
      if (kind !== 'cell') {
        const list = NOTES_OF[kind];
        return marks[list][cell] ? edit(game, { ...marks, [list]: replaceAt(marks[list], cell, 0) }) : game;
      }
      if (!marks.at.includes(cell) && !marks.x[cell] && !marks.notes[cell]) return game;
      return edit(game, {
        ...marks,
        at: marks.at.map((c) => (c === cell ? null : c)),
        x: replaceAt(marks.x, cell, false),
        notes: replaceAt(marks.notes, cell, 0),
      });
    }
    case 'tick': {
      const { person } = action;
      const cell = marks.at[person];
      if (cell === null) return game;
      return edit(game, marks.ticks[person] ? { ...marks, ticks: replaceAt(marks.ticks, person, false) } : tick(marks, person, cell));
    }
    case 'undo':
      return past.length ? { ...game, marks: past[past.length - 1], past: past.slice(0, -1), future: [marks, ...future] } : game;
    case 'redo':
      return future.length ? { ...game, marks: future[0], past: [...past, marks], future: future.slice(1) } : game;
    case 'reset':
      return edit(game, emptyMarks());
    case 'start': return game.started ? game : { ...game, started: true };
    case 'second': return { ...game, seconds: game.seconds + 1 };
    case 'hint':
      return !help || help.hints.includes(action.page) ? game : { ...game, help: { ...help, hints: [...help.hints, action.page] } };
    case 'check':
      return help ? { ...game, help: { ...help, checks: help.checks + 1, failedChecks: help.failedChecks + (action.failed ? 1 : 0) } } : game;
    case 'solved': return { ...game, status: 'solved' };
    case 'reveal': return { ...game, status: 'revealed', marks: { ...emptyMarks(), at: [...game.puzzle.solution] } };
  }
};

/** Cells where a person or an X contradicts the solution. */
export const findMistakes = ({ puzzle, marks }: Game): Set<Cell> => new Set([
  ...marks.at.flatMap((c, p) => (c !== null && c !== puzzle.solution[p] ? [c] : [])),
  ...puzzle.solution.filter((c) => marks.x[c] && !marks.at.includes(c)),
]);

/** Does the board follow every clue, and is the accused the murderer? */
export const isSolvedBy = ({ puzzle, marks }: Game, accused: PersonId): boolean =>
  accused === puzzle.murderer && puzzle.solution.every((c, p) => marks.at[p] === c);

export const SUSPECT_IDS = Array.from({ length: SUSPECTS }, (_, p) => p);

// ---------------------------------------------------------------------------

export const useStored = <T,>(key: string, initial: T | (() => T)) => {
  const [value, setValue] = useState<T>(() => {
    try {
      const raw = localStorage.getItem(key);
      if (raw !== null) return JSON.parse(raw) as T;
    } catch { /* unreadable: start fresh */ }
    return initial instanceof Function ? initial() : initial;
  });
  useEffect(() => {
    try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* storage full or off */ }
  }, [key, value]);
  return [value, setValue] as const;
};

const RETRY_KEY = 'cluedoku.retry';

/** Remembers the typed seed while the page reloads, so that the same puzzle can be tried again. Empty means random. */
export const keepForRetry = (seed: string) => {
  try { sessionStorage.setItem(RETRY_KEY, seed); } catch { /* storage full or off */ }
};
export const readRetry = (): string | null => {
  try { return sessionStorage.getItem(RETRY_KEY); } catch { return null; }
};
export const clearRetry = () => {
  try { sessionStorage.removeItem(RETRY_KEY); } catch { /* storage off */ }
};

const RECORD_KEY = 'cluedoku.record.v1';

export interface Win { difficulty: number; seconds: number }

/** Only a win without real help can be a record. Checks are fine as long as they don't find anything. */
export const canBeRecord = (help: Help | null): boolean =>
  help !== null && !help.seen && !help.hints.length && !help.failedChecks;

/** Harder than anything solved before, or as hard as the record but faster. */
export const beatsRecord = (win: Win, record: Win | null): boolean =>
  !record || win.difficulty > record.difficulty || (win.difficulty === record.difficulty && win.seconds < record.seconds);

/** Keeps this win if it's a new record, and tells whether it was. */
export const saveIfRecord = ({ difficulty, seconds }: Win): boolean => {
  let record: Win | null = null;
  // Read it every time, because it may have changed in another tab.
  try { record = JSON.parse(localStorage.getItem(RECORD_KEY) ?? 'null') as Win | null; } catch { /* unreadable: start fresh */ }
  if (!beatsRecord({ difficulty, seconds }, record)) return false;
  try { localStorage.setItem(RECORD_KEY, JSON.stringify({ difficulty, seconds })); } catch { /* storage full or off */ }
  return true;
};

const GAME_KEY = 'cluedoku.game.v1';

export const useGame = () => {
  const [game, dispatch] = useReducer(reduce, null, (): Game | null => {
    try {
      const saved = JSON.parse(localStorage.getItem(GAME_KEY) ?? 'null') as Game | null;
      // Games saved by older versions lack some of this.
      return saved && { ...saved, memo: saved.memo ?? '', started: saved.started ?? saved.seconds > 0, help: saved.help ?? null, marks: { ...emptyMarks(), ...saved.marks } };
    } catch {
      return null;
    }
  });
  useEffect(() => {
    if (!game) return;
    try {
      // The undo history is not worth keeping across reloads.
      localStorage.setItem(GAME_KEY, JSON.stringify({ ...game, past: [], future: [] }));
    } catch { /* storage full or off */ }
  }, [game]);
  const ticking = game?.status === 'playing' && game.started;
  useEffect(() => {
    if (!ticking) return;
    const timer = setInterval(() => { if (!document.hidden) dispatch({ type: 'second' }); }, 1000);
    return () => clearInterval(timer);
  }, [ticking]);
  return [game, dispatch] as const;
};

/**
 * Why there is no puzzle. `load`: the generator itself isn't there, because the player is offline, or the page is
 * from before an update that replaced it. Only a reload helps with that. `run`: it was there, but something went wrong.
 */
export type Failure = 'load' | 'run';

/** Runs the generator in the background. `progress` is null when idle. */
export const useGenerator = (onDone: (puzzle: Puzzle) => void) => {
  const worker = useRef<Worker | null>(null);
  const [progress, setProgress] = useState<number | null>(null);
  const [failed, setFailed] = useState<Failure | null>(null);
  const done = useRef(onDone);
  done.current = onDone;

  const cancel = useCallback(() => {
    worker.current?.terminate();
    worker.current = null;
    setProgress(null);
  }, []);
  const generate = useCallback((settings: Settings) => {
    cancel();
    setFailed(null);
    setProgress(0);
    const w = new Worker(new URL('../engine/worker.ts', import.meta.url), { type: 'module' });
    worker.current = w;
    // It reports progress right at the start, so silence means that it never loaded.
    let loaded = false;
    w.onmessage = ({ data }: MessageEvent<WorkerMessage>) => {
      loaded = true;
      if (data.type === 'progress') setProgress(data.fraction);
      else {
        cancel();
        done.current(data.puzzle);
      }
    };
    w.onerror = () => {
      cancel();
      setFailed(loaded ? 'run' : 'load');
    };
    w.postMessage(settings);
  }, [cancel]);
  useEffect(() => cancel, [cancel]);
  return { progress, failed, generate, cancel };
};
