import { type CSSProperties, type KeyboardEvent, type ReactNode, useEffect, useRef, useState } from 'react';
import type { Cell } from '../engine/grid';
import { type Landmark, type PersonId, type Puzzle, VICTIM } from '../engine/types';
import { LANGUAGES, type Language, TEXTS, TextContext, useText } from '../i18n';
import { Avatar, PERSON_COLORS } from '../icons/Avatar';
import { Flag } from '../icons/Flag';
import { ObjectIcon } from '../icons/Furniture';
import { LOOKS, type Look, LookContext, useLook } from '../icons/look';
import { PrintSheet } from '../print/PrintSheet';
import { Board, type Ping, blockedCells, moveCursor } from './Board';
import { UiIcon } from './UiIcon';
import { type Action, type Game, SUSPECT_IDS, findMistakes, isSolvedBy, newGame, useGame, useGenerator, useStored } from './game';
import { bandOf, formatTime, objectsIn } from './labels';

type Tool = { kind: 'person'; id: PersonId } | { kind: 'x' } | { kind: 'erase' };
interface Preferences { difficulty: number; allowGuessing: boolean; autoX: boolean; printSolution: boolean }

const EVERYONE: PersonId[] = [...SUSPECT_IDS, VICTIM];

const randomSeed = () => Math.random().toString(36).slice(2, 8);

const Dialog = ({ open, onClose, className, label, children }: {
  open: boolean; onClose: () => void; className?: string; label: string; children: ReactNode;
}) => {
  const ref = useRef<HTMLDialogElement>(null);
  // A drag that starts inside (the slider, selecting text) and ends outside also counts as a click
  // on the backdrop, so only close if the press started there too.
  const pressedOutside = useRef(false);
  useEffect(() => {
    if (open && !ref.current?.open) ref.current?.showModal();
    if (!open && ref.current?.open) ref.current.close();
  }, [open]);
  return (
    <dialog ref={ref} className={className} aria-label={label} onClose={onClose}
      onPointerDown={(e) => { pressedOutside.current = e.target === ref.current; }}
      onClick={(e) => { if (e.target === ref.current && pressedOutside.current) onClose(); }}>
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

const Clues = ({ game, ids, selected, onSelect, onTick }: {
  game: Game; ids: PersonId[]; selected: PersonId | null; onSelect: (p: PersonId) => void; onTick: (p: PersonId) => void;
}) => {
  const t = useText();
  const { puzzle: { people, clues, scene }, ticks, marks, status } = game;
  return (
    <div className="people"><ul className="clues">
      {ids.map((p) => ({ p, person: people[p] })).map(({ p, person }) => (
        <li
          key={person.initial} style={{ '--person': PERSON_COLORS[p], '--i': p } as CSSProperties}
          className={`clue${selected === p ? ' selected' : ''}${ticks[p] ? ' ticked' : ''}${status === 'playing' && marks.at[p] !== null ? ' placed' : ''}`}
        >
          <button className="clue-main" aria-pressed={selected === p} onClick={() => onSelect(p)}>
            <Avatar person={person} id={p} />
            <span><b>{t.person(person.name)}</b>{p === VICTIM ? t.victimClue : t.clue(p, clues[p], scene, people)}</span>
          </button>
          <button className="tick" aria-pressed={ticks[p]} aria-label={t.tickClue(person.name)} onClick={() => onTick(p)}>
            <UiIcon name="check" size={16} />
          </button>
        </li>
      ))}
    </ul></div>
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

const ObjectList = ({ title, kinds }: { title: string; kinds: Landmark[] }) => {
  const t = useText();
  return (
    <div className="objects">
      <h3>{title}</h3>
      <ul>{kinds.map((k) => <li key={k}><ObjectIcon kind={k} size={36} />{t.landmarks[k]}</li>)}</ul>
    </div>
  );
};

type Message = { kind: 'mistakes'; count: number } | { kind: 'wrongAccusation' };

const Play = ({ game, dispatch, prefs, setPrefs }: {
  game: Game; dispatch: (a: Action) => void; prefs: Preferences; setPrefs: (p: Preferences) => void;
}) => {
  const t = useText();
  const { puzzle, marks, status } = game;
  const { scene, people, murderer, rating } = puzzle;
  const [tool, setTool] = useState<Tool>({ kind: 'person', id: 0 });
  const [noting, setNoting] = useState(false);
  const [cursor, setCursor] = useState<Cell | null>(null);
  const [wrong, setWrong] = useState<Set<Cell>>(new Set());
  const [message, setMessage] = useState<Message | null>(null);
  const [celebrate, setCelebrate] = useState(false);
  const [ping, setPing] = useState<Ping | null>(null);
  const look = useLook();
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
    setMessage({ kind: 'mistakes', count: mistakes.size });
  };
  const accuse = (p: PersonId) => {
    if (isSolvedBy(game, p)) {
      setMessage(null);
      dispatch({ type: 'solved' });
      setCelebrate(true);
    } else {
      setMessage({ kind: 'wrongAccusation' });
    }
  };

  const allPlaced = marks.at.every((c) => c !== null);
  const objects = objectsIn(scene);
  const crimeRoom = scene.rooms[scene.roomOf[puzzle.solution[VICTIM]]].name;
  const allGood = message?.kind === 'mistakes' && message.count === 0;
  const messageText = message && (message.kind === 'wrongAccusation' ? t.wrongAccusation
    : allGood ? t.noMistakes : t.mistakes(message.count));

  // Toy box puts people on both sides of the board.
  const split = look === 'toybox';
  const select = (id: PersonId) => {
    setTool({ kind: 'person', id });
    if (marks.at[id] !== null) setPing({ person: id });
  };
  const clueList = (ids: PersonId[]) => (
    <Clues game={game} ids={ids} selected={tool.kind === 'person' ? tool.id : null}
      onSelect={select} onTick={(person) => dispatch({ type: 'tick', person })} />
  );

  return (
    <>
      <main className="play">
        {split && clueList(EVERYONE.slice(0, 5))}
        <section className="stage">
          <div className="board-frame">
            <Board
              scene={scene} people={people} marks={marks} autoX={prefs.autoX} wrong={wrong} cursor={cursor} ping={ping}
              selected={tool.kind === 'person' ? tool.id : null} locked={!playing}
              onCell={(c) => { setCursor(c); act(c, tool); }} onToggleX={(c) => act(c, { kind: 'x' })} onKey={onKey}
            />
          </div>
        </section>
        <section className="side">
          <div className="case">
            <h2>{t.title(scene.title)}</h2>
            <p>
              <span>{t.bands[bandOf(rating.score)]}, {rating.score}</span>
              {rating.needsGuessing && <span>{t.needsGuessing}</span>}
              <span>{t.seed} <code>{puzzle.seed}</code></span>
              <span className="time">{formatTime(game.seconds)}</span>
            </p>
          </div>
          <div className="tools">
            <div className="group" role="group" aria-label={t.tools}>
              <button aria-pressed={tool.kind === 'x'} onClick={() => setTool({ kind: 'x' })}><UiIcon name="x" />{t.crossOut}</button>
              <button aria-pressed={tool.kind === 'erase'} onClick={() => setTool({ kind: 'erase' })}><UiIcon name="eraser" />{t.erase}</button>
              <button aria-pressed={noting} onClick={() => setNoting(!noting)}><UiIcon name="pencil" />{t.notes}</button>
            </div>
            <div className="group" role="group" aria-label={t.history}>
              <button disabled={!game.past.length || !playing} onClick={() => dispatch({ type: 'undo' })} aria-label={t.undo}><UiIcon name="undo" /></button>
              <button disabled={!game.future.length || !playing} onClick={() => dispatch({ type: 'redo' })} aria-label={t.redo}><UiIcon name="redo" /></button>
              <ConfirmButton question={t.resetQuestion} onConfirm={() => dispatch({ type: 'reset' })}><UiIcon name="reset" />{t.reset}</ConfirmButton>
            </div>
            <div className="group" role="group" aria-label={t.help}>
              <button disabled={!playing} onClick={check}><UiIcon name="check" />{t.check}</button>
              {playing && <ConfirmButton question={t.revealQuestion} onConfirm={() => dispatch({ type: 'reveal' })}><UiIcon name="eye" />{t.reveal}</ConfirmButton>}
            </div>
            <Toggle checked={prefs.autoX} onChange={(autoX) => setPrefs({ ...prefs, autoX })}>{t.autoX}</Toggle>
          </div>
          <div className="status">
            <div aria-live="polite">
              {message && <p key={messageText} className={`message${allGood ? '' : ' bad'}`}>{messageText}</p>}
              {!playing && (
                <p className="message">
                  {status === 'solved' && `${t.caseClosed} `}{t.verdict(people[murderer].name, people[VICTIM].name, crimeRoom)}
                </p>
              )}
            </div>
            {playing && allPlaced && (
              <div className="accuse">
                <h3>{t.whoDidIt}</h3>
                <div>
                  {SUSPECT_IDS.map((p) => (
                    <button key={p} onClick={() => accuse(p)}><Avatar person={people[p]} id={p} size={52} />{t.person(people[p].name)}</button>
                  ))}
                </div>
              </div>
            )}
          </div>
          {clueList(split ? EVERYONE.slice(5) : EVERYONE)}
        </section>
        <section className="help">
          <div>
            <h3>{t.rulesTitle}</h3>
            <ul className="rules">{t.rules.map((r) => <li key={r}>{r}</li>)}</ul>
          </div>
          <ObjectList title={t.openObjects} kinds={objects.open} />
          <ObjectList title={t.blockedObjects} kinds={objects.blocked} />
          <p className="keys">{t.keys}</p>
        </section>
      </main>
      <Dialog open={celebrate} onClose={() => setCelebrate(false)} className="win" label={t.solved}>
        <Confetti />
        <Avatar person={people[murderer]} id={murderer} size={128} />
        <h2>{t.itWas(people[murderer].name)}</h2>
        <p>{t.winDetails(people[VICTIM].name, crimeRoom, formatTime(game.seconds))}</p>
        <button className="primary" onClick={() => setCelebrate(false)}>{t.lookAtBoard}</button>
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
  const [language, setLanguage] = useStored<Language>('murdoku.language', 'en');
  const t = TEXTS[language] ?? TEXTS.en;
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
    document.documentElement.lang = language;
  }, [theme, look, language]);

  return (
    <TextContext.Provider value={t}><LookContext.Provider value={look}>
      <div className="app">
        <header className="top">
          <h1>Murdoku</h1>
          <div className="looks" role="group" aria-label={t.designConcept}>
            {LOOKS.map((l) => <button key={l} aria-pressed={look === l} onClick={() => setLook(l)}>{t.looks[l]}</button>)}
          </div>
          <div className="top-actions">
            <div className="languages" role="group" aria-label={t.language}>
              {LANGUAGES.map(({ id, name }) => (
                <button key={id} aria-pressed={language === id} aria-label={name} title={name} lang={id} onClick={() => setLanguage(id)}>
                  <Flag language={id} />
                </button>
              ))}
            </div>
            <button className="round" aria-label={theme === 'dark' ? t.toLight : t.toDark}
              onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}>
              <span key={theme} className="spin-in"><UiIcon name={theme === 'dark' ? 'sun' : 'moon'} /></span>
            </button>
            <button disabled={!game} onClick={() => setPanel('print')}><UiIcon name="print" />{t.print}</button>
            <button className="primary" onClick={() => setPanel('new')}><UiIcon name="plus" />{t.newPuzzle}</button>
          </div>
        </header>
        {failed && <p className="message bad">{t.failed}</p>}
        {game && <Play key={`${game.puzzle.seed}-${game.puzzle.target}-${game.puzzle.allowGuessing}`} game={game} dispatch={dispatch} prefs={prefs} setPrefs={setPrefs} />}
        {busy && (
          <div className="busy" role="status">
            <div>
              <span className="magnifier"><UiIcon name="search" size={72} /></span>
              <p>{t.generating}</p>
              <div className="bar"><i style={{ width: `${8 + progress * 92}%` }} /></div>
              {game && <button onClick={cancel}>{t.cancel}</button>}
            </div>
          </div>
        )}
        <Dialog open={panel === 'new'} onClose={() => setPanel(null)} label={t.newPuzzle}>
          <form onSubmit={(e) => { e.preventDefault(); start(); }}>
            <h2>{t.newPuzzle}</h2>
            <label className="difficulty">
              <span>{t.difficulty} <b>{prefs.difficulty}</b> {t.bands[bandOf(prefs.difficulty)]}</span>
              <input type="range" min="0" max="100" value={prefs.difficulty}
                onChange={(e) => setPrefs({ ...prefs, difficulty: Number(e.target.value) })} />
            </label>
            <Toggle checked={prefs.allowGuessing} onChange={(allowGuessing) => setPrefs({ ...prefs, allowGuessing })}>
              {t.allowGuessing}
            </Toggle>
            <p className="hint">{prefs.allowGuessing ? t.guessingOn : t.guessingOff}</p>
            <label className="seed"><span>{t.seed}</span>
              <input type="text" value={seed} placeholder={t.randomSeed} maxLength={40} onChange={(e) => setSeed(e.target.value)} />
            </label>
            <p className="hint">{t.seedHint}</p>
            <div className="dialog-actions">
              <button type="button" onClick={() => setPanel(null)}>{t.cancel}</button>
              <button className="primary" type="submit">{t.generate}</button>
            </div>
          </form>
        </Dialog>
        <Dialog open={panel === 'print'} onClose={() => setPanel(null)} label={t.print}>
          <h2>{t.print}</h2>
          <p>{t.printIntro}</p>
          <Toggle checked={prefs.printSolution} onChange={(printSolution) => setPrefs({ ...prefs, printSolution })}>
            {t.printSolution}
          </Toggle>
          <div className="dialog-actions">
            <button onClick={() => setPanel(null)}>{t.cancel}</button>
            <button className="primary" onClick={() => { setPanel(null); setTimeout(() => window.print(), 50); }}>{t.print}</button>
          </div>
        </Dialog>
      </div>
      {game && <PrintSheet puzzle={game.puzzle} withSolution={prefs.printSolution} />}
    </LookContext.Provider></TextContext.Provider>
  );
};
