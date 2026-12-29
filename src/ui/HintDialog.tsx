import { type CSSProperties, useEffect, useMemo, useRef, useState } from 'react';
import { type Cell, colOf, rowOf } from '../engine/grid';
import { explain, firstUseful } from '../engine/hints';
import type { Puzzle } from '../engine/types';
import { useText } from '../i18n';
import { AvatarShape, PERSON_COLORS } from '../icons/Avatar';
import { BOARD_VIEW, LineNumbers, RoomNames, SceneLayer } from './Board';
import { Dialog } from './Dialog';
import { UiIcon } from './UiIcon';

/** Short reasoning is shown right away, longer reasoning on request. */
const SHORT = 3;

const place = (c: Cell) => `translate(${colOf(c) * 100} ${rowOf(c) * 100})`;

/** Walks through the solution, starting at the first person who isn't in the right place yet. */
export const HintDialog = ({ puzzle, at, onClose }: { puzzle: Puzzle; at: (Cell | null)[]; onClose: () => void }) => {
  const t = useText();
  const steps = useMemo(() => explain(puzzle), [puzzle]);
  const [index, setIndex] = useState(() => firstUseful(steps, at));
  const { scene, people } = puzzle;
  const step = steps[index];
  const { reason } = step;
  const last = steps.length - 1;
  const go = (by: number) => setIndex((i) => Math.min(last, Math.max(0, i + by)));
  const next = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    next.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'ArrowRight') go(1);
      else if (e.key === 'ArrowLeft') go(-1);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [last]);
  // The person whose cells are marked, unless the step is about several people.
  const who = reason.type === 'pair' ? reason.x : reason.type === 'partner' ? reason.who
    : 'who' in reason || !('p' in reason) ? null : reason.p;
  const then = reason.type === 'whatIf' ? reason.then : [];

  return (
    <Dialog open onClose={onClose} className="hint-dialog" label={t.hintTitle}>
      <div className="hint-layout">
        <svg className="hint-board" viewBox={BOARD_VIEW} aria-hidden="true">
          <LineNumbers />
          <SceneLayer scene={scene} />
          {step.marked.map((c) => (
            <rect key={c} className="hint-cell" transform={place(c)} x="5" y="5" width="90" height="90" rx="14"
              style={who === null ? undefined : { fill: PERSON_COLORS[who] } as CSSProperties} />
          ))}
          {step.at.map((c, p) => c !== null && (
            <g key={p} transform={`${place(c)} translate(5 3) scale(.9)`}><g className="pop"><AvatarShape person={people[p]} id={p} /></g></g>
          ))}
          {step.out.map((c) => <path key={`${index}-${c}`} className="hint-out" transform={place(c)} d="M30 30L70 70M70 30L30 70" pathLength="1" />)}
          <RoomNames scene={scene} />
        </svg>
        <div className="hint-side">
          <h2>{t.hintTitle}</h2>
          <p className="hint-count">{t.hintStep(index + 1, steps.length)}</p>
          <div className="bar"><i style={{ width: `${((index + 1) / steps.length) * 100}%` }} /></div>
          <div className="hint-text" key={index} aria-live="polite">
            <p>{t.hintText(reason, puzzle)}</p>
            {then.length > 0 && (
              <details open={then.length <= SHORT}>
                <summary>{t.hintHow(then.length)}</summary>
                <ol>{then.map((r, i) => <li key={i}>{t.hintText(r, puzzle)}</li>)}</ol>
              </details>
            )}
          </div>
          <div className="dialog-actions">
            <button onClick={onClose}>{t.close}</button>
            <button disabled={index === 0} onClick={() => go(-1)}><UiIcon name="back" />{t.back}</button>
            <button className="primary" ref={next} disabled={index === last} onClick={() => go(1)}>{t.next}<UiIcon name="next" /></button>
          </div>
        </div>
      </div>
    </Dialog>
  );
};
