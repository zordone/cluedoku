import { type CSSProperties, type KeyboardEvent, type ReactNode, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { Cell } from '../engine/grid';
import { fromCode, isMistyped, toCore } from '../engine/seed';
import { type Landmark, type PersonId, type Puzzle, VICTIM } from '../engine/types';
import { LANGUAGES, type Language, TEXTS, TextContext, useText } from '../i18n';
import { Avatar, PERSON_COLORS } from '../icons/Avatar';
import { Flag } from '../icons/Flag';
import { ObjectIcon } from '../icons/Furniture';
import { LOOKS, type Look, LookContext } from '../icons/look';
import { PrintSheet } from '../print/PrintSheet';
import { Board, NotePicker, type Ping, type Spot, blockedCells, moveCursor } from './Board';
import { Dialog } from './Dialog';
import { HintDialog } from './HintDialog';
import { ShareDialog } from './ShareDialog';
import { UiIcon } from './UiIcon';
import {
  type Action, type Game, NOTES_OF, SUSPECT_IDS, type Win, canBeRecord, clearRetry, findMistakes, isSolvedBy, keepForRetry, newGame, readRetry,
  saveIfRecord, useGame, useGenerator, useStored,
} from './game';
import { bandOf, codeOf, formatTime, objectsIn, whatIfLevel } from './labels';
import { seedInUrl } from './share';

type Tool = { kind: 'person'; id: PersonId } | { kind: 'x' } | { kind: 'erase' }
  /** Notes for one person, or ask who on every click. */
  | { kind: 'note'; id: PersonId | null };
interface Preferences { difficulty: number; autoCross: boolean; printSolution: boolean }

const DEFAULTS: Preferences = { difficulty: 0, autoCross: false, printSolution: false };

const EVERYONE: PersonId[] = [...SUSPECT_IDS, VICTIM];

const Toggle = ({ checked, onChange, disabled, children }: { checked: boolean; onChange: (v: boolean) => void; disabled?: boolean; children: ReactNode }) => (
  <label className="toggle">
    <input type="checkbox" checked={checked} disabled={disabled} onChange={(e) => onChange(e.target.checked)} />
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

const Clues = ({ game, selected, onSelect, onTick, children }: {
  game: Game; selected: PersonId | null; onSelect: (p: PersonId) => void; onTick: (p: PersonId) => void; children: ReactNode;
}) => {
  const t = useText();
  const { puzzle: { people, clues, scene }, marks, status } = game;
  const { ticks } = marks;
  return (
    <div className="people"><ul className="clues">
      {EVERYONE.map((p) => ({ p, person: people[p] })).map(({ p, person }) => (
        <li
          key={person.initial} style={{ '--person': PERSON_COLORS[p], '--i': p } as CSSProperties}
          className={`clue${selected === p ? ' selected' : ''}${status === 'playing' && marks.at[p] !== null ? ' placed' : ''}`}
        >
          <button className="clue-main" aria-pressed={selected === p} onClick={() => onSelect(p)}>
            <Avatar person={person} id={p} />
            <span><b>{t.person(person.name)}</b>{p === VICTIM ? t.victimClue : t.clue(p, clues[p], scene, people)}</span>
          </button>
          <button className="tick" disabled={status !== 'playing' || marks.at[p] === null} aria-pressed={ticks[p]}
            aria-label={t.tickClue(person.name)} title={t.tickClue(person.name)} onClick={() => onTick(p)}>
            <UiIcon name="check" size={16} />
          </button>
        </li>
      ))}
    </ul>{children}</div>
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

/** How long a click waits for a second one, if that would mean something else. */
const CLICK_WAIT_MS = 150;
/** Clicks on the same cell within this time are a double click, even if the browser doesn't count them, like on some touch screens. */
const DOUBLE_CLICK_MS = 350;
/** Longer than any double click, so that the board doesn't move away between the two clicks. */
const SCROLL_WAIT_MS = 600;

const Play = ({ game, dispatch: send, prefs, setPrefs }: {
  game: Game; dispatch: (a: Action) => void; prefs: Preferences; setPrefs: (p: Preferences) => void;
}) => {
  const t = useText();
  const { puzzle, marks, status } = game;
  const { scene, people, murderer, rating } = puzzle;
  const [tool, setTool] = useState<Tool>({ kind: 'person', id: 0 });
  // Who gets selected again when leaving notes.
  const lastPerson = useRef<PersonId>(0);
  const [picking, setPicking] = useState<Spot | null>(null);
  const [hinting, setHinting] = useState(false);
  const stage = useRef<HTMLDivElement>(null);
  const [cursor, setCursor] = useState<Cell | null>(null);
  const [wrong, setWrong] = useState<Set<Cell>>(new Set());
  const [message, setMessage] = useState<Message | null>(null);
  /** What the win dialog shows, while it's open. */
  const [win, setWin] = useState<Win & { isRecord: boolean } | null>(null);
  const [ping, setPing] = useState<Ping | null>(null);
  const blocked = blockedCells(scene);
  const playing = status === 'playing';

  /** A click that waits to see if it becomes a double click. */
  const waiting = useRef<{ timer: number; run: () => void } | null>(null);
  const stopWaiting = () => {
    const click = waiting.current;
    if (click) clearTimeout(click.timer);
    waiting.current = null;
    return click;
  };
  useEffect(() => () => { stopWaiting(); }, []);
  // Whatever comes next, the waiting click goes first.
  const dispatch = useCallback((action: Action) => {
    stopWaiting()?.run();
    send(action);
  }, [send]);

  // Any change to the board makes the last check outdated.
  useEffect(() => { setWrong(new Set()); setMessage(null); }, [marks]);

  const selected = tool.kind === 'person' || tool.kind === 'note' ? tool.id : null;
  const note = (spot: Spot, person: PersonId) => dispatch({ type: 'note', person, spot });

  const act = (spot: Spot, how: Tool) => {
    const { kind, index } = spot;
    if (!playing) return;
    dispatch({ type: 'start' });
    // Nobody can be on some cells, but crossing them out is fine.
    if (kind === 'cell' && blocked.has(index) && how.kind !== 'x' && how.kind !== 'erase') return setPicking(null);
    if (how.kind === 'erase') dispatch({ type: 'erase', spot });
    else if (how.kind === 'note' && how.id !== null) note(spot, how.id);
    else if (how.kind === 'note' || kind !== 'cell') {
      // Numbers can only hold notes, so clicking one always asks who.
      const again = picking?.kind === kind && picking.index === index;
      setPicking(again || (kind === 'cell' && marks.at.includes(index)) ? null : spot);
      return;
    } else if (how.kind === 'person') dispatch({ type: 'person', person: how.id, cell: index });
    else dispatch({ type: 'x', cell: index });
    setPicking(null);
  };
  /** The last click that could be the first half of a double click. `acted`: has it changed anything yet? */
  const lastClick = useRef<{ cell: Cell; tool: Tool; time: number; acted: boolean; done: boolean } | null>(null);
  const click = (spot: Spot, clicks: number) => {
    const { kind, index } = spot;
    setCursor(kind === 'cell' ? index : null);
    const last = lastClick.current;
    const time = performance.now();
    if (last?.cell === index && kind === 'cell' && last.tool === tool && (clicks > 1 || time - last.time < DOUBLE_CLICK_MS)) {
      last.time = time;
      // Any further quick clicks are most likely by accident.
      if (last.done || selected === null) return;
      last.done = true;
      stopWaiting();
      dispatch({ type: 'start' });
      return dispatch({ type: 'settle', person: selected, cell: index, replaces: last.acted });
    }
    lastClick.current = null;
    if (kind !== 'cell' || selected === null || !playing || blocked.has(index)) return act(spot, tool);

    const first = { cell: index, tool, time, acted: false, done: false };
    // In notes, nothing happens where somebody stands.
    const changes = tool.kind === 'person' || !marks.at.includes(index);
    const run = () => {
      first.acted = changes;
      act(spot, tool);
    };
    stopWaiting()?.run();
    lastClick.current = first;
    // Placing somebody can't wait and doesn't have to: a second click only makes it certain.
    if (tool.kind === 'person' && marks.at[selected] !== index) return run();
    setPicking(null);
    waiting.current = { timer: window.setTimeout(() => stopWaiting()?.run(), CLICK_WAIT_MS), run };
  };
  const chooseTool = (kind: 'x' | 'erase' | 'note') => {
    if (tool.kind === kind) setTool({ kind: 'person', id: selected ?? lastPerson.current });
    else setTool(kind === 'note' ? { kind, id: selected } : { kind });
  };

  // Clicks on the board itself are handled above.
  useEffect(() => {
    if (!picking) return;
    const onPress = (e: PointerEvent) => { if (!(e.target as Element).closest('.board, .picker')) setPicking(null); };
    document.addEventListener('pointerdown', onPress);
    return () => document.removeEventListener('pointerdown', onPress);
  }, [picking]);

  const onKey = (e: KeyboardEvent) => {
    const next = moveCursor(cursor, e.key);
    if (next !== null) {
      e.preventDefault();
      setCursor(next);
      setPicking(null);
      return;
    }
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    if (e.key === 'Escape' && picking) {
      setPicking(null);
      stage.current?.querySelector<SVGElement>('.board')?.focus();
      return;
    }
    const person = people.findIndex((p) => p.initial === e.key.toUpperCase());
    if (picking) {
      if (person >= 0) note(picking, person);
      return;
    }
    if (cursor === null) return;
    const spot: Spot = { kind: 'cell', index: cursor };
    if (person >= 0) act(spot, { kind: (tool.kind === 'note') !== e.shiftKey ? 'note' : 'person', id: person });
    else if (e.key === 'x' || e.key === 'X') act(spot, { kind: 'x' });
    else if (e.key === 'Backspace' || e.key === 'Delete') act(spot, { kind: 'erase' });
    else if (e.key === 'Enter' || e.key === ' ') act(spot, tool);
    else return;
    e.preventDefault();
  };

  useEffect(() => {
    const onUndo = (e: globalThis.KeyboardEvent) => {
      if (!(e.metaKey || e.ctrlKey) || e.key.toLowerCase() !== 'z' || (e.target as HTMLElement).matches('input[type=text], textarea')) return;
      e.preventDefault();
      dispatch({ type: e.shiftKey ? 'redo' : 'undo' });
    };
    window.addEventListener('keydown', onUndo);
    return () => window.removeEventListener('keydown', onUndo);
  }, [dispatch]);

  /** The board at the last check. Checking the same one again tells nothing new, so it doesn't count. */
  const checked = useRef<Game['marks'] | null>(null);
  const check = () => {
    const mistakes = findMistakes(game);
    // Not through `dispatch`, which could change the board first.
    if (checked.current !== marks) send({ type: 'check', failed: mistakes.size > 0 });
    checked.current = marks;
    setWrong(mistakes);
    setMessage({ kind: 'mistakes', count: mistakes.size });
  };
  const accuse = (p: PersonId) => {
    if (isSolvedBy(game, p)) {
      setMessage(null);
      dispatch({ type: 'solved' });
      const result: Win = { difficulty: rating.score, seconds: game.seconds };
      setWin({ ...result, isRecord: canBeRecord(game.help) && saveIfRecord(result) });
    } else {
      setMessage({ kind: 'wrongAccusation' });
    }
  };

  const { help } = game;
  const helpText = help && (help.seen === 'revealed' ? t.usedReveal : help.seen === 'solved' ? t.solvedAgain
    : t.solvedWith(help.hints.length, help.checks, help.failedChecks));

  const allPlaced = marks.at.every((c) => c !== null);
  const asking = playing && allPlaced;
  // On a small screen, the question and the messages can appear outside of what's visible.
  const statusArea = useRef<HTMLDivElement>(null);
  const showStatus = () => statusArea.current?.scrollIntoView({
    block: 'nearest', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth',
  });
  useEffect(() => {
    if (!asking) return;
    const timer = setTimeout(showStatus, SCROLL_WAIT_MS);
    return () => clearTimeout(timer);
  }, [asking]);
  useEffect(() => { if (message) showStatus(); }, [message]);
  const objects = objectsIn(scene);
  const crimeRoom = scene.rooms[scene.roomOf[puzzle.solution[VICTIM]]].name;
  const allGood = message?.kind === 'mistakes' && message.count === 0;
  const messageText = message && (message.kind === 'wrongAccusation' ? t.wrongAccusation
    : allGood ? t.noMistakes : t.mistakes(message.count));

  const select = (id: PersonId) => {
    lastPerson.current = id;
    // In notes, a second click goes back to asking who.
    setTool(tool.kind === 'note' ? { kind: 'note', id: tool.id === id ? null : id } : { kind: 'person', id });
    setPing({ person: id });
  };

  return (
    <>
      <main className="play">
        <section className="stage">
          <div className="board-frame"><div className="board-wrap" ref={stage}>
            <Board
              scene={scene} people={people} marks={marks} autoX={prefs.autoCross} wrong={wrong} cursor={cursor} ping={ping}
              selected={selected} anywhere={tool.kind === 'x' || tool.kind === 'erase'} locked={!playing}
              onSpot={click}
              onToggleX={(c) => act({ kind: 'cell', index: c }, { kind: 'x' })} onKey={onKey}
            />
            {picking && playing && (
              <NotePicker spot={picking} people={people} mask={marks[NOTES_OF[picking.kind]][picking.index]}
                onToggle={(p) => note(picking, p)} onKey={onKey} />
            )}
          </div></div>
        </section>
        <section className="side">
          <div className="case">
            <h2>{t.title(scene.title)}</h2>
            <p>
              <span>{t.bands[bandOf(rating.score)]}: {rating.score}</span>
              <span>{t.seed}: <code>{codeOf(puzzle)}</code></span>
              <span className="time">{formatTime(game.seconds)}</span>
            </p>
          </div>
          <div className="tools">
            <div className="group" role="group" aria-label={t.tools}>
              <button aria-pressed={tool.kind === 'x'} onClick={() => chooseTool('x')}><UiIcon name="x" />{t.crossOut}</button>
              <button aria-pressed={tool.kind === 'erase'} onClick={() => chooseTool('erase')}><UiIcon name="eraser" />{t.erase}</button>
              <button aria-pressed={tool.kind === 'note'} onClick={() => chooseTool('note')}><UiIcon name="pencil" />{t.notes}</button>
            </div>
            <div className="group" role="group" aria-label={t.history}>
              <button disabled={!game.past.length || !playing} onClick={() => dispatch({ type: 'undo' })} aria-label={t.undo}><UiIcon name="undo" /></button>
              <button disabled={!game.future.length || !playing} onClick={() => dispatch({ type: 'redo' })} aria-label={t.redo}><UiIcon name="redo" /></button>
              <ConfirmButton question={t.resetQuestion} onConfirm={() => dispatch({ type: 'reset' })}><UiIcon name="reset" />{t.reset}</ConfirmButton>
            </div>
            <div className="group" role="group" aria-label={t.help}>
              <button disabled={!playing} onClick={check}><UiIcon name="check" />{t.check}</button>
              <button onClick={() => setHinting(true)}><UiIcon name="bulb" />{t.hint}</button>
              {playing && <ConfirmButton question={t.revealQuestion} onConfirm={() => dispatch({ type: 'reveal' })}><UiIcon name="eye" />{t.reveal}</ConfirmButton>}
            </div>
            <Toggle checked={prefs.autoCross} onChange={(autoCross) => setPrefs({ ...prefs, autoCross })}>{t.autoX}</Toggle>
          </div>
          <div className="status" ref={statusArea}>
            <div aria-live="polite">
              {message && <p key={messageText} className={`message${allGood ? '' : ' bad'}`}>{messageText}</p>}
              {!playing && (
                <p className="message">
                  {status === 'solved' && `${t.caseClosed} `}{t.verdict(people[murderer].name, people[VICTIM].name, crimeRoom)}
                  {status === 'solved' && helpText && ` ${helpText}`}
                </p>
              )}
            </div>
            {asking && (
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
          <Clues game={game} selected={selected} onSelect={select} onTick={(person) => dispatch({ type: 'tick', person })}>
            <textarea className="memo" rows={4} spellCheck={false} aria-label={t.memo} placeholder={t.memo}
              value={game.memo} onChange={(e) => dispatch({ type: 'memo', text: e.target.value })} />
          </Clues>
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
      {hinting && <HintDialog puzzle={puzzle} at={playing ? marks.at : null} onSee={(page) => send({ type: 'hint', page })} onClose={() => setHinting(false)} />}
      {win && (
        <Dialog open onClose={() => setWin(null)} className="win" label={t.solved}>
          <Confetti />
          <Avatar person={people[murderer]} id={murderer} size={128} />
          <h2>{t.itWas(people[murderer].name)}</h2>
          <p>{t.winDetails(people[VICTIM].name, crimeRoom)}</p>
          {win.isRecord && <p className="record"><UiIcon name="trophy" size={34} />{t.newRecord}</p>}
          <dl className="stats">
            <div><dt>{t.time}</dt><dd>{formatTime(win.seconds)}</dd></div>
            <div><dt>{t.difficulty}</dt><dd>{win.difficulty}<small>{t.bands[bandOf(win.difficulty)]}</small></dd></div>
            <div><dt>{t.seed}</dt><dd><code>{codeOf(puzzle)}</code></dd></div>
          </dl>
          {helpText && <p>{helpText}</p>}
          <p className="same">{t.samePuzzle}</p>
          <button className="primary" onClick={() => setWin(null)}>{t.lookAtBoard}</button>
        </Dialog>
      )}
    </>
  );
};

export const App = () => {
  const [game, dispatch] = useGame();
  const [storedPrefs, setPrefs] = useStored<Partial<Preferences>>('cluedoku.preferences.v1', DEFAULTS);
  const prefs: Preferences = { ...DEFAULTS, ...storedPrefs };
  const [theme, setTheme] = useStored<'light' | 'dark'>('cluedoku.theme', 'dark');
  const [storedLook, setLook] = useStored<Look>('cluedoku.look', 'stickers');
  // It may be one that no longer exists.
  const look = LOOKS.includes(storedLook) ? storedLook : 'stickers';
  const [language, setLanguage] = useStored<Language>('cluedoku.language', 'en');
  const t = TEXTS[language] ?? TEXTS.en;
  const [seed, setSeed] = useState('');
  /** What the typed seed stands for. Its settings go before the player's own. */
  const coded = useMemo(() => fromCode(seed), [seed]);
  const { difficulty } = coded ?? prefs;
  const [panel, setPanel] = useState<'new' | 'print' | 'share' | null>(null);
  /** The seed of a link that was opened, until that puzzle is there or turned down. */
  const [linked, setLinked] = useState<string | null>(() => {
    const typed = seedInUrl(location.search);
    return !typed || (game && typed.toLowerCase() === codeOf(game.puzzle)) ? null : typed;
  });
  const { progress, failed, generate, cancel } = useGenerator((puzzle: Puzzle) => {
    dispatch({ type: 'load', game: newGame(puzzle) });
    setLinked(null);
    setSeed('');
  });
  const busy = progress !== null;
  /** The seed from before a reload that was needed to try again. */
  const [retry] = useState(readRetry);

  const start = () => {
    generate(coded ?? { seed: toCore(seed), difficulty: prefs.difficulty });
    // The seed stays until the puzzle is there, so that nobody has to type it again if this fails.
    setPanel(null);
  };
  const reload = () => {
    // Otherwise the page tries again by itself: with the link, or because there is no game yet.
    if (seed || (game && !linked)) keepForRetry(seed);
    location.reload();
  };
  const closeNew = () => {
    setPanel(null);
    setSeed('');
    setLinked(null);
  };
  useEffect(() => {
    clearRetry();
    if (retry !== null) {
      setSeed(retry);
      setPanel('new');
    } else if (linked) {
      const settings = fromCode(linked);
      if (settings && !(game?.started && game.status === 'playing')) return generate(settings);
      // Ask first if there is a game to lose, or something wrong with the link.
      setSeed(linked);
      setPanel('new');
    }
    // First visit: have a puzzle ready without asking anything.
    if (!game) generate({ seed: toCore(''), difficulty: prefs.difficulty });
  }, []);
  // A page opened with a seed in its address keeps it up to date. Otherwise the address stays clean.
  const [seedShown] = useState(() => seedInUrl(location.search) !== '');
  const code = game && codeOf(game.puzzle);
  useEffect(() => {
    if (seedShown && code && linked === null) history.replaceState(null, '', `?seed=${encodeURIComponent(code)}`);
  }, [seedShown, code, linked]);
  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    document.documentElement.dataset.look = look;
    document.documentElement.lang = language;
  }, [theme, look, language]);

  return (
    <TextContext.Provider value={t}><LookContext.Provider value={look}>
      <div className="app">
        <header className="top">
          <h1>Cluedoku</h1>
          <div className="looks" role="group" aria-label={t.look}>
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
            {/* Puzzles from before seeds were codes can't be generated again from a link. */}
            <button disabled={!code || !fromCode(code)} onClick={() => setPanel('share')}><UiIcon name="link" />{t.share}</button>
            <button disabled={!game} onClick={() => setPanel('print')}><UiIcon name="print" />{t.print}</button>
            <button className="primary" onClick={() => setPanel('new')}><UiIcon name="plus" />{t.newPuzzle}</button>
          </div>
        </header>
        {failed === 'run' && <p className="message bad">{t.failed}</p>}
        {failed === 'load' && (
          <div className="message bad with-action">
            <p>{t.notLoaded}</p>
            <button onClick={reload}><UiIcon name="reset" />{t.reload}</button>
          </div>
        )}
        {game && <Play key={`${game.puzzle.seed}-${game.puzzle.target}`} game={game} dispatch={dispatch} prefs={prefs} setPrefs={setPrefs} />}
        {busy && (
          <div className="busy" role="status">
            <div>
              <span className="magnifier"><UiIcon name="search" size={72} /></span>
              <p>{t.generating}</p>
              <div className="bar"><i style={{ width: `${8 + progress * 92}%` }} /></div>
              {game && <button onClick={() => { cancel(); closeNew(); }}>{t.cancel}</button>}
            </div>
          </div>
        )}
        <Dialog open={panel === 'new'} onClose={closeNew} label={t.newPuzzle}>
          <form onSubmit={(e) => { e.preventDefault(); start(); }}>
            <h2>{t.newPuzzle}</h2>
            <label className="difficulty">
              <span>{t.difficulty} <b>{difficulty}</b> {t.bands[bandOf(difficulty)]}</span>
              <input type="range" min="0" max="100" value={difficulty} disabled={!!coded}
                onChange={(e) => setPrefs({ ...prefs, difficulty: Number(e.target.value) })} />
            </label>
            <p className="hint">{t.whatIfs[whatIfLevel(difficulty)]}</p>
            <label className="seed"><span>{t.seed}</span>
              <input type="text" value={seed} placeholder={t.randomSeed} maxLength={40} onChange={(e) => setSeed(e.target.value)} />
            </label>
            <p className="hint" role="status">{coded ? (linked && game ? t.linkReplaces : t.seedKnown) : isMistyped(seed) ? t.seedMistyped : t.seedHint}</p>
            <div className="dialog-actions">
              <button type="button" onClick={closeNew}>{t.cancel}</button>
              <button className="primary" type="submit">{t.generate}</button>
            </div>
          </form>
        </Dialog>
        {panel === 'share' && code && <ShareDialog code={code} onClose={() => setPanel(null)} />}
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
