import { type CSSProperties, type KeyboardEvent, type ReactNode, useEffect, useRef, useState } from 'react';
import { LANDMARK_NAMES, VICTIM_TEXT, clueText } from '../engine/clues';
import type { Cell } from '../engine/grid';
import { type Landmark, type PersonId, type Puzzle, VICTIM } from '../engine/types';
import { Avatar, PERSON_COLORS } from '../icons/Avatar';
import { ObjectIcon } from '../icons/Furniture';
import { LOOKS, type Look, LookContext } from '../icons/look';
import { PrintSheet } from '../print/PrintSheet';
import { Board, blockedCells, moveCursor } from './Board';
import { UiIcon } from './UiIcon';
import { type Action, type Game, SUSPECT_IDS, findMistakes, isSolvedBy, newGame, useGame, useGenerator, useStored } from './game';
import { RULES, bandOf, formatTime, objectsIn } from './labels';

type Tool = { kind: 'person'; id: PersonId } | { kind: 'x' } | { kind: 'erase' };
interface Preferences { difficulty: number; allowGuessing: boolean; autoX: boolean; printSolution: boolean }

const randomSeed = () => Math.random().toString(36).slice(2, 8);

const Dialog = ({ open, onClose, className, label, children }: {
  open: boolean; onClose: () => void; className?: string; label: string; children: ReactNode;
}) => {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    if (open && !ref.current?.open) ref.current?.showModal();
    if (!open && ref.current?.open) ref.current.close();
  }, [open]);
  return (
    <dialog ref={ref} className={className} aria-label={label} onClose={onClose}
      onClick={(e) => { if (e.target === ref.current) onClose(); }}>
      <div className="dialog-body">{children}</div>
    </dialog>
  );
};

const Toggle = ({ checked, onChange, children }: { checked: boolean; onChange: (v: boolean) => void; children: ReactNode }) => (
  <label className="toggle">
    <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} />
    <span className="track" /><span>{children}</span>
  </label>
);

/** A button that asks once more before doing something you can't easily take back. */
const ConfirmButton = ({ onConfirm, question, children }: { onConfirm: () => void; question: string; children: ReactNode }) => {
  const [asking, setAsking] = useState(false);
  useEffect(() => {
    if (!asking) return;
    const timer = setTimeout(() => setAsking(false), 3000);
    return () => clearTimeout(timer);
  }, [asking]);
  return (
    <button className={asking ? 'asking' : ''} onClick={() => { if (asking) onConfirm(); setAsking(!asking); }}>
      {asking ? question : children}
    </button>
  );
};

const Clues = ({ game, selected, onSelect, onTick }: {
  game: Game; selected: PersonId | null; onSelect: (p: PersonId) => void; onTick: (p: PersonId) => void;
}) => {
  const { puzzle: { people, clues, scene }, ticks, marks } = game;
  return (
    <ul className="clues">
      {people.map((person, p) => (
        <li
          key={person.initial} style={{ '--person': PERSON_COLORS[p], '--i': p } as CSSProperties}
          className={`clue${selected === p ? ' selected' : ''}${ticks[p] ? ' ticked' : ''}${marks.at[p] !== null ? ' placed' : ''}`}
        >
          <button className="clue-main" aria-pressed={selected === p} onClick={() => onSelect(p)}>
            <Avatar person={person} id={p} size={56} />
            <span><b>{person.name}</b>{p === VICTIM ? VICTIM_TEXT : clueText(p, clues[p], scene, people)}</span>
          </button>
          <button className="tick" aria-pressed={ticks[p]} aria-label={`Tick off ${person.name}'s clue`} onClick={() => onTick(p)}>
            <UiIcon name="check" size={16} />
          </button>
        </li>
      ))}
    </ul>
  );
};

const Confetti = () => (
  <div className="confetti" aria-hidden="true">
    {Array.from({ length: 36 }, (_, i) => (
      <i key={i} style={{
        '--x': `${(i * 37) % 100}%`, '--d': `${(i % 9) * 0.12}s`, '--r': `${(i * 97) % 360}deg`, background: PERSON_COLORS[i % 8],
      } as CSSProperties} />
    ))}
  </div>
);

const ObjectList = ({ title, kinds }: { title: string; kinds: Landmark[] }) => (
  <div className="objects">
    <h3>{title}</h3>
    <ul>{kinds.map((k) => <li key={k}><ObjectIcon kind={k} size={36} />{LANDMARK_NAMES[k]}</li>)}</ul>
  </div>
);

const Play = ({ game, dispatch, prefs, setPrefs }: {
  game: Game; dispatch: (a: Action) => void; prefs: Preferences; setPrefs: (p: Preferences) => void;
}) => {
  const { puzzle, marks, status } = game;
  const { scene, people, murderer, rating } = puzzle;
  const [tool, setTool] = useState<Tool>({ kind: 'person', id: 0 });
  const [noting, setNoting] = useState(false);
  const [cursor, setCursor] = useState<Cell | null>(null);
  const [wrong, setWrong] = useState<Set<Cell>>(new Set());
  const [message, setMessage] = useState<{ text: string; bad: boolean } | null>(null);
  const [celebrate, setCelebrate] = useState(false);
  const blocked = blockedCells(scene);
  const playing = status === 'playing';

  // Any change to the board makes the last check outdated.
  useEffect(() => { setWrong(new Set()); setMessage(null); }, [marks]);

  const act = (cell: Cell, how: Tool, note = noting) => {
    if (blocked.has(cell) || !playing) return;
    if (how.kind === 'person') dispatch({ type: note ? 'note' : 'person', person: how.id, cell });
    else dispatch({ type: how.kind === 'x' ? 'x' : 'erase', cell });
  };

  const onKey = (e: KeyboardEvent) => {
    const next = moveCursor(cursor, e.key);
    if (next !== null) {
      e.preventDefault();
      setCursor(next);
      return;
    }
    if (e.metaKey || e.ctrlKey || e.altKey || cursor === null) return;
    const person = people.findIndex((p) => p.initial === e.key.toUpperCase());
    if (person >= 0) act(cursor, { kind: 'person', id: person }, noting !== e.shiftKey);
    else if (e.key === 'x' || e.key === 'X') act(cursor, { kind: 'x' });
    else if (e.key === 'Backspace' || e.key === 'Delete') act(cursor, { kind: 'erase' });
    else if (e.key === 'Enter' || e.key === ' ') act(cursor, tool);
    else return;
    e.preventDefault();
  };

  useEffect(() => {
    const onUndo = (e: globalThis.KeyboardEvent) => {
      if (!(e.metaKey || e.ctrlKey) || e.key.toLowerCase() !== 'z' || (e.target as HTMLElement).matches('input[type=text]')) return;
      e.preventDefault();
      dispatch({ type: e.shiftKey ? 'redo' : 'undo' });
    };
    window.addEventListener('keydown', onUndo);
    return () => window.removeEventListener('keydown', onUndo);
  }, [dispatch]);

  const check = () => {
    const mistakes = findMistakes(game);
    setWrong(mistakes);
    setMessage(mistakes.size
      ? { text: `${mistakes.size} ${mistakes.size === 1 ? 'cell is' : 'cells are'} wrong.`, bad: true }
      : { text: 'All good so far.', bad: false });
  };
  const accuse = (p: PersonId) => {
    if (isSolvedBy(game, p)) {
      setMessage(null);
      dispatch({ type: 'solved' });
      setCelebrate(true);
    } else {
      setMessage({ text: 'That doesn\'t add up. Either the board or the accusation is off.', bad: true });
    }
  };

  const allPlaced = marks.at.every((c) => c !== null);
  const objects = objectsIn(scene);
  const crimeRoom = scene.rooms[scene.roomOf[puzzle.solution[VICTIM]]].name.toLowerCase();

  return (
    <>
      <main className="play">
        <section className="stage">
          <div className="case">
            <h2>{scene.title}</h2>
            <p>
              <span>{bandOf(rating.score)}, {rating.score}</span>
              {rating.needsGuessing && <span>Needs guessing</span>}
              <span>Seed <code>{puzzle.seed}</code></span>
              <span className="time">{formatTime(game.seconds)}</span>
            </p>
          </div>
          <div className="board-frame">
            <Board
              scene={scene} people={people} marks={marks} autoX={prefs.autoX} wrong={wrong} cursor={cursor}
              selected={tool.kind === 'person' ? tool.id : null} locked={!playing}
              onCell={(c) => { setCursor(c); act(c, tool); }} onToggleX={(c) => act(c, { kind: 'x' })} onKey={onKey}
            />
          </div>
          <div className="tools">
            <div className="group" role="group" aria-label="Tools">
              <button aria-pressed={tool.kind === 'x'} onClick={() => setTool({ kind: 'x' })}><UiIcon name="x" />Cross out</button>
              <button aria-pressed={tool.kind === 'erase'} onClick={() => setTool({ kind: 'erase' })}><UiIcon name="eraser" />Erase</button>
              <button aria-pressed={noting} onClick={() => setNoting(!noting)}><UiIcon name="pencil" />Notes</button>
            </div>
            <div className="group" role="group" aria-label="History">
              <button disabled={!game.past.length || !playing} onClick={() => dispatch({ type: 'undo' })} aria-label="Undo"><UiIcon name="undo" /></button>
              <button disabled={!game.future.length || !playing} onClick={() => dispatch({ type: 'redo' })} aria-label="Redo"><UiIcon name="redo" /></button>
              <ConfirmButton question="Clear all?" onConfirm={() => dispatch({ type: 'reset' })}><UiIcon name="reset" />Reset</ConfirmButton>
            </div>
            <div className="group" role="group" aria-label="Help">
              <button disabled={!playing} onClick={check}><UiIcon name="check" />Check</button>
              {playing && <ConfirmButton question="Give up?" onConfirm={() => dispatch({ type: 'reveal' })}><UiIcon name="eye" />Reveal</ConfirmButton>}
            </div>
            <Toggle checked={prefs.autoX} onChange={(autoX) => setPrefs({ ...prefs, autoX })}>Cross out rows and columns for me</Toggle>
          </div>
          <div aria-live="polite">
            {message && <p key={message.text} className={`message${message.bad ? ' bad' : ''}`}>{message.text}</p>}
            {!playing && (
              <p className="message">
                {status === 'solved' ? 'Case closed. ' : ''}{people[murderer].name} murdered {people[VICTIM].name} in the {crimeRoom}.
              </p>
            )}
          </div>
          {playing && allPlaced && (
            <div className="accuse">
              <h3>Everyone is placed. Who did it?</h3>
              <div>
                {SUSPECT_IDS.map((p) => (
                  <button key={p} onClick={() => accuse(p)}><Avatar person={people[p]} id={p} size={52} />{people[p].name}</button>
                ))}
              </div>
            </div>
          )}
        </section>
        <Clues game={game} selected={tool.kind === 'person' ? tool.id : null}
          onSelect={(id) => setTool({ kind: 'person', id })} onTick={(person) => dispatch({ type: 'tick', person })} />
        <section className="help">
          <div>
            <h3>Rules</h3>
            <ul className="rules">{RULES.map((r) => <li key={r}>{r}</li>)}</ul>
          </div>
          <ObjectList title="People can be on these" kinds={objects.open} />
          <ObjectList title="Nobody can be on these" kinds={objects.blocked} />
          <p className="keys">
            Right-click crosses out a cell. On the board, use the arrow keys, a letter to place that person,
            Shift and a letter for a note, X to cross out, and Backspace to clear.
          </p>
        </section>
      </main>
      <Dialog open={celebrate} onClose={() => setCelebrate(false)} className="win" label="Solved">
        <Confetti />
        <Avatar person={people[murderer]} id={murderer} size={128} />
        <h2>It was {people[murderer].name}!</h2>
        <p>In the {crimeRoom}, alone with {people[VICTIM].name}. You solved it in {formatTime(game.seconds)}.</p>
        <button className="primary" onClick={() => setCelebrate(false)}>Look at the board</button>
      </Dialog>
    </>
  );
};

export const App = () => {
  const [game, dispatch] = useGame();
  const [prefs, setPrefs] = useStored<Preferences>('murdoku.preferences.v1',
    { difficulty: 30, allowGuessing: false, autoX: true, printSolution: false });
  const [theme, setTheme] = useStored<'light' | 'dark'>('murdoku.theme', () =>
    (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'));
  const [look, setLook] = useStored<Look>('murdoku.look', 'dollhouse');
  const [seed, setSeed] = useState('');
  const [panel, setPanel] = useState<'new' | 'print' | null>(null);
  const { progress, failed, generate, cancel } = useGenerator((puzzle: Puzzle) =>
    dispatch({ type: 'load', game: newGame(puzzle) }));
  const busy = progress !== null;

  const start = () => {
    generate({ seed: seed.trim() || randomSeed(), difficulty: prefs.difficulty, allowGuessing: prefs.allowGuessing });
    setPanel(null);
  };
  // First visit: have a puzzle ready without asking anything.
  useEffect(() => { if (!game) start(); }, []);
  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    document.documentElement.dataset.look = look;
  }, [theme, look]);

  return (
    <LookContext.Provider value={look}>
      <div className="app">
        <header className="top">
          <h1>Murdoku</h1>
          <div className="looks" role="group" aria-label="Design concept">
            {LOOKS.map((l) => <button key={l.id} aria-pressed={look === l.id} onClick={() => setLook(l.id)}>{l.name}</button>)}
          </div>
          <div className="top-actions">
            <button className="round" aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
              onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}>
              <span key={theme} className="spin-in"><UiIcon name={theme === 'dark' ? 'sun' : 'moon'} /></span>
            </button>
            <button disabled={!game} onClick={() => setPanel('print')}><UiIcon name="print" />Print</button>
            <button className="primary" onClick={() => setPanel('new')}><UiIcon name="plus" />New puzzle</button>
          </div>
        </header>
        {failed && <p className="message bad">Generating the puzzle failed. Please try again.</p>}
        {game && <Play key={`${game.puzzle.seed}-${game.puzzle.target}-${game.puzzle.allowGuessing}`} game={game} dispatch={dispatch} prefs={prefs} setPrefs={setPrefs} />}
        {busy && (
          <div className="busy" role="status">
            <div>
              <span className="magnifier"><UiIcon name="search" size={72} /></span>
              <p>Planning the perfect crime</p>
              <div className="bar"><i style={{ width: `${8 + progress * 92}%` }} /></div>
              {game && <button onClick={cancel}>Cancel</button>}
            </div>
          </div>
        )}
        <Dialog open={panel === 'new'} onClose={() => setPanel(null)} label="New puzzle">
          <form onSubmit={(e) => { e.preventDefault(); start(); }}>
            <h2>New puzzle</h2>
            <label className="difficulty">
              <span>Difficulty <b>{prefs.difficulty}</b> {bandOf(prefs.difficulty)}</span>
              <input type="range" min="0" max="100" value={prefs.difficulty}
                onChange={(e) => setPrefs({ ...prefs, difficulty: Number(e.target.value) })} />
            </label>
            <Toggle checked={prefs.allowGuessing} onChange={(allowGuessing) => setPrefs({ ...prefs, allowGuessing })}>
              Allow puzzles that need guessing
            </Toggle>
            <p className="hint">
              {prefs.allowGuessing
                ? 'Some hard puzzles may need trial and error. There is still only one solution.'
                : 'Every puzzle can be solved by logic alone.'}
            </p>
            <label className="seed"><span>Seed</span>
              <input type="text" value={seed} placeholder="Random" maxLength={40} onChange={(e) => setSeed(e.target.value)} />
            </label>
            <p className="hint">The same seed and settings always give the same puzzle.</p>
            <div className="dialog-actions">
              <button type="button" onClick={() => setPanel(null)}>Cancel</button>
              <button className="primary" type="submit">Generate</button>
            </div>
          </form>
        </Dialog>
        <Dialog open={panel === 'print'} onClose={() => setPanel(null)} label="Print">
          <h2>Print</h2>
          <p>A blank copy of this puzzle on one page, black and white and light on ink.</p>
          <Toggle checked={prefs.printSolution} onChange={(printSolution) => setPrefs({ ...prefs, printSolution })}>
            Add the solution on a second page
          </Toggle>
          <div className="dialog-actions">
            <button onClick={() => setPanel(null)}>Cancel</button>
            <button className="primary" onClick={() => { setPanel(null); setTimeout(() => window.print(), 50); }}>Print</button>
          </div>
        </Dialog>
      </div>
      {game && <PrintSheet puzzle={game.puzzle} withSolution={prefs.printSolution} />}
    </LookContext.Provider>
  );
};
