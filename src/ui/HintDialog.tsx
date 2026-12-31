import { useEffect, useRef, useState } from 'react';
import { type Cell, colOf, rowOf } from '../engine/grid';
import { type Finding, type Placement, type Reason, placeNext } from '../engine/hints';
import { type Puzzle, VICTIM } from '../engine/types';
import { useText } from '../i18n';
import { Avatar, AvatarShape } from '../icons/Avatar';
import { BOARD_VIEW, LineNumbers, RoomNames, SceneLayer } from './Board';
import { Dialog } from './Dialog';
import { UiIcon } from './UiIcon';
import type { HintPage } from './game';

type At = (Cell | null)[];
/** Reasons are worked out one person at a time, when somebody gets there. Past the last person is who did it. */
interface View { found: Placement[]; index: number; step: number }

/** A short list of reasons is shown right away, a longer one on request. */
const SHORT = 3;

const place = (c: Cell) => `translate(${colOf(c) * 100} ${rowOf(c) * 100})`;

/** Explains the solution person by person, given who is in the right place already. */
export const HintDialog = ({ puzzle, at, onSee, onClose }: {
  puzzle: Puzzle; at: At | null; onSee: (page: HintPage) => void; onClose: () => void;
}) => {
  const t = useText();
  const { scene, people, solution, murderer } = puzzle;
  const [start] = useState<At>(() => solution.map((c, p) => (at?.[p] === c ? c : null)));
  const after = (found: Placement[]): At => start.map((c, p) => (found.some((x) => x.person === p) ? solution[p] : c));
  const withNext = (found: Placement[]) => (after(found).includes(null) ? [...found, placeNext(puzzle, after(found))] : found);

  const [view, setView] = useState<View>(() => ({ found: withNext([]), index: 0, step: 0 }));
  /** Somebody else whose cells are on the board for the moment. */
  const [other, setOther] = useState<Finding | null>(null);
  const { found, index, step } = view;
  const now = found.at(index);
  const isFirst = index === 0 && step === 0;
  // After somebody's hint, who did it is no news. Opened directly, it confirms the whole board.
  const page = now?.person ?? (index === 0 ? 'murderer' : null);
  useEffect(() => { if (page !== null) onSee(page); }, [page]);

  const go = (by: 1 | -1) => {
    if (by === 1 && !now) return;
    if (by === -1 && isFirst) return;
    setOther(null);
    if (now && step + by >= 0 && step + by < now.steps.length) setView({ ...view, step: step + by });
    else if (by === -1) setView({ ...view, index: index - 1, step: found[index - 1].steps.length - 1 });
    else setView({ found: index + 1 < found.length ? found : withNext(found), index: index + 1, step: 0 });
  };
  const next = useRef<HTMLButtonElement>(null);
  useEffect(() => next.current?.focus(), []);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'ArrowRight') go(1);
      else if (e.key === 'ArrowLeft') go(-1);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  const placed = after(found.slice(0, index));
  const current = now?.steps[step];
  const shown = other ?? current;
  // The cells that fit somebody's own clue say enough. Marking everything else as well would be too much.
  const onlyOpen = step === 0 && current?.reasons[0].type === 'clue';
  const open = shown?.open ?? [solution[murderer], solution[VICTIM]];
  const gone = shown && !other && !onlyOpen ? shown.gone : [];
  const last = now && step === now.steps.length - 1;
  if (last && !other) placed[now.person] = solution[now.person];

  const reasons = (list: Reason[]) => list.map((r, i) => (
    <div key={i}>
      <p>{t.hintText(r, puzzle)}</p>
      {r.type === 'whatIf' && r.then.length > 0 && <ol>{r.then.map((x, j) => <li key={j}>{t.hintText(x, puzzle)}</li>)}</ol>}
    </div>
  ));
  const trying = current?.reasons[0].type === 'whatIf';
  const details = current ? current.basis.length + (trying ? current.reasons.reduce((n, r) => n + 1 + (r.type === 'whatIf' ? r.then.length : 0), 0) : 0) : 0;

  return (
    <Dialog open onClose={onClose} className="hint-dialog" label={t.hintTitle}>
      <div className="hint-layout">
        <svg className="hint-board" viewBox={BOARD_VIEW} aria-hidden="true">
          <LineNumbers />
          <SceneLayer scene={scene} />
          {open.map((c) => <rect key={c} className="hint-cell open" transform={place(c)} x="5" y="5" width="90" height="90" rx="14" />)}
          {gone.map((c) => (
            <g key={c} className="hint-cell gone" transform={place(c)}>
              <rect x="5" y="5" width="90" height="90" rx="14" /><path d="M36 36L64 64M64 36L36 64" />
            </g>
          ))}
          {placed.map((c, p) => c !== null && (
            <g key={p} transform={`${place(c)} translate(5 3) scale(.9)`}><g className="pop"><AvatarShape person={people[p]} id={p} /></g></g>
          ))}
          <RoomNames scene={scene} />
        </svg>
        <div className="hint-side">
          <div className="hint-head">
            <Avatar person={people[now?.person ?? murderer]} id={now?.person ?? murderer} size={64} />
            <div>
              <h2>{now ? t.hintPlacing(people[now.person].name) : t.itWas(people[murderer].name)}</h2>
              {now && <p className="hint-count">{t.hintCount(placed.filter((c) => c !== null).length + (last && !other ? 0 : 1), people.length, step + 1, now.steps.length)}</p>}
            </div>
          </div>
          {shown && (
            <ul className="hint-legend">
              <li><i className="open" />{t.hintOpen(people[shown.about].name)}</li>
              {gone.length > 0 && <li><i className="gone" />{t.hintGone}</li>}
            </ul>
          )}
          <div className="hint-text" key={`${index} ${step}`} aria-live="polite">
            {current && now ? (
              <>
                {/* Steps back while the board shows somebody else's cells. */}
                <div className={`hint-main${other ? ' aside' : ''}`}>
                  {trying ? <p>{t.hintTry(people[now.person].name)}</p> : reasons(current.reasons)}
                  {last ? <p className="hint-result">{t.hintPlaced(people[now.person].name, solution[now.person])}</p>
                    : !trying && <p>{onlyOpen ? t.hintGreen(people[now.person].name) : t.hintRed}</p>}
                </div>
                {details > 0 && (
                  <details open={details <= SHORT}>
                    <summary>{t.hintWhy}</summary>
                    {trying && reasons(current.reasons)}
                    {current.basis.length > 0 && <p className="hint-tip">{t.hintShow}</p>}
                    {current.basis.map((x, i) => (
                      <button key={i} className="hint-basis" aria-pressed={x === other} onClick={() => setOther(x === other ? null : x)}>
                        <Avatar person={people[x.about]} id={x.about} size={36} /><div>{reasons(x.reasons)}</div>
                      </button>
                    ))}
                  </details>
                )}
              </>
            ) : <p>{t.hintMurderer(people[murderer].name, people[VICTIM].name)}</p>}
          </div>
          <div className="dialog-actions">
            <button onClick={onClose}>{t.close}</button>
            <button disabled={isFirst} onClick={() => go(-1)}><UiIcon name="back" />{t.back}</button>
            <button className="primary" ref={next} disabled={!now} onClick={() => go(1)}>{t.next}<UiIcon name="next" /></button>
          </div>
        </div>
      </div>
    </Dialog>
  );
};
