import { type CSSProperties, type KeyboardEvent, type MouseEvent, memo, useEffect, useMemo, useRef } from 'react';
import { CELLS, type Cell, N, SIDES, cellAt, colOf, neighbour, rowOf } from '../engine/grid';
import { furnitureCells, isOccupiable } from '../engine/scene';
import type { Person, PersonId, Scene } from '../engine/types';
import { AvatarShape, PERSON_COLORS } from '../icons/Avatar';
import { useText } from '../i18n';
import { FurnitureShape } from '../icons/Furniture';
import { inLineWith } from './game';

const ALL = Array.from({ length: CELLS }, (_, c) => c);

export const blockedCells = (scene: Scene): Set<Cell> =>
  new Set(scene.furniture.filter((f) => !isOccupiable(f.kind)).flatMap(furnitureCells));

/** Put each room's name in its topmost cell without furniture. */
const labelCells = (scene: Scene): Cell[] => {
  const taken = new Set(scene.furniture.flatMap(furnitureCells));
  return scene.rooms.map((_, room) => {
    const cells = ALL.filter((c) => scene.roomOf[c] === room);
    // Prefer a spot with a second cell of the room to the right, since names can be long.
    const fits = (c: Cell) => colOf(c) < N - 1 && scene.roomOf[c + 1] === room;
    return cells.find((c) => !taken.has(c) && fits(c) && !taken.has(c + 1))
      ?? cells.find((c) => !taken.has(c) && fits(c)) ?? cells.find((c) => !taken.has(c)) ?? cells[0];
  });
};

/** Everything that doesn't change while solving. */
export const SceneLayer = memo(({ scene }: { scene: Scene }) => {
  const walls = useMemo(() => ALL.flatMap((c) => {
    const x = colOf(c) * 100;
    const y = rowOf(c) * 100;
    const east = neighbour(c, 'E');
    const south = neighbour(c, 'S');
    return [
      ...(east >= 0 && scene.roomOf[east] !== scene.roomOf[c] ? [`M${x + 100} ${y}v100`] : []),
      ...(south >= 0 && scene.roomOf[south] !== scene.roomOf[c] ? [`M${x} ${y + 100}h100`] : []),
    ];
  }).join(''), [scene]);
  const grid = Array.from({ length: N - 1 }, (_, i) => `M${(i + 1) * 100} 0V900M0 ${(i + 1) * 100}H900`).join('');

  return (
    <g className="scene">
      <defs>
        {/* Shaky lines, as if drawn by hand. Also only used by some looks. */}
        <filter id="rough" x="-5%" y="-5%" width="110%" height="110%">
          <feTurbulence type="fractalNoise" baseFrequency=".035" numOctaves="3" seed="4" />
          <feDisplacementMap in="SourceGraphic" scale="7" />
        </filter>
        {/* Floor patterns, only used by some looks */}
        <pattern id="floor-tiles" width="50" height="50" patternUnits="userSpaceOnUse">
          <path d="M0 0h25v25h-25zM25 25h25v25h-25z" />
        </pattern>
        <pattern id="floor-planks" width="100" height="50" patternUnits="userSpaceOnUse">
          <path d="M0 0h100v2h-100zM0 25h100v2h-100zM30 0h2v25h-2zM80 25h2v25h-2z" />
        </pattern>
        <pattern id="floor-dots" width="33.33" height="33.33" patternUnits="userSpaceOnUse">
          <circle cx="16.6" cy="16.6" r="4" />
        </pattern>
      </defs>
      {ALL.map((c) => (
        <rect key={c} className={`floor floor-${scene.roomOf[c] % 7}`} x={colOf(c) * 100} y={rowOf(c) * 100} width="100.5" height="100.5" />
      ))}
      <g className="patterns">
        {ALL.map((c) => (
          <rect key={c} className={`pattern-${scene.roomOf[c] % 3}`} x={colOf(c) * 100} y={rowOf(c) * 100} width="100" height="100" />
        ))}
      </g>
      <path className="grid-lines" d={grid} />
      {scene.furniture.map((f, i) => <FurnitureShape key={i} item={f} />)}
      <path className="walls" d={walls} />
      <rect className="walls outer" x="0" y="0" width="900" height="900" rx="6" />
      <path className="walls-top" d={walls} />
      <rect className="walls-top" x="0" y="0" width="900" height="900" rx="6" />
      {scene.windows.map(({ cell, side }, i) => {
        const x = colOf(cell) * 100;
        const y = rowOf(cell) * 100;
        const flat = side === 'N' || side === 'S';
        const px = flat ? x + 18 : x + (side === 'E' ? 92 : -8);
        const py = flat ? y + (side === 'S' ? 92 : -8) : y + 18;
        return (
          <g key={i} className="window">
            <rect className="window-pane" x={px} y={py} width={flat ? 64 : 16} height={flat ? 16 : 64} rx="4" />
            <path className="window-bar" d={flat ? `M${x + 50} ${py}v16` : `M${px} ${y + 50}h16`} />
          </g>
        );
      })}
    </g>
  );
});

/** Drawn last, so that nobody stands in front of a room's name. */
export const RoomNames = memo(({ scene }: { scene: Scene }) => {
  const t = useText();
  return (
    <g className="room-names">
      {labelCells(scene).map((c, room) => {
        const underWindow = scene.windows.some((w) => w.cell === c && w.side === 'N');
        const isInside = (x: Cell) => rowOf(x) === rowOf(c) && scene.roomOf[x] === room;
        // Without room to the right, a long name grows to the left.
        const atRight = !isInside(c + 1) && isInside(c - 1);
        return (
          <text key={room} className="room-name" y={rowOf(c) * 100 + (underWindow ? 25 : 22)}
            {...(atRight ? { x: colOf(c) * 100 + 90, textAnchor: 'end' } : { x: colOf(c) * 100 + 10 })}>
            {t.room(scene.rooms[room].name)}
          </text>
        );
      })}
    </g>
  );
});

export const LineNumbers = () => (
  <g className="line-numbers">
    {Array.from({ length: N }, (_, i) => (
      <g key={i}>
        <text x={i * 100 + 50} y="-20" textAnchor="middle">{i + 1}</text>
        <text x="-30" y={i * 100 + 59} textAnchor="middle">{i + 1}</text>
      </g>
    ))}
  </g>
);
export const BOARD_VIEW = '-52 -52 964 964';
/** The board you play on has wider margins, for notes next to the row and column numbers. */
const MARGIN = 68;
const PLAY_SIZE = MARGIN + 912;

/** Anything that can hold notes. */
export interface Spot { kind: 'cell' | 'row' | 'col'; index: number }

export interface Marks {
  /** Cell of each person, or null. */
  at: (Cell | null)[];
  x: boolean[];
  /** Bitmask of people noted per cell. */
  notes: number[];
  /** The same for whole rows and columns. */
  rows: number[];
  cols: number[];
  /** People the player is certain about. */
  ticks: boolean[];
}

/** A request to point out where someone is, or could be according to the notes. Every new object plays the animation again. */
export interface Ping { person: PersonId }

const PING_MS = 1200;

interface Props {
  scene: Scene;
  people: Person[];
  marks: Marks;
  autoX: boolean;
  /** Cells flagged by the last check. */
  wrong: Set<Cell>;
  cursor: Cell | null;
  ping: Ping | null;
  selected: PersonId | null;
  /** Is the current tool one that also works where nobody can be? */
  anywhere: boolean;
  locked: boolean;
  /** `clicks` counts quick clicks in a row, starting at 1. */
  onSpot: (s: Spot, clicks: number) => void;
  onToggleX: (c: Cell) => void;
  onKey: (e: KeyboardEvent) => void;
}

/** Notes start below the strip at the top of a cell, where room names are. */
const NOTE_TOP = 48;

const noted = (people: Person[], mask: number): PersonId[] => [...people.keys()].filter((p) => mask & (1 << p));

/** Somebody's initial. `called` prepares it for being pointed out. */
const Note = ({ x, y, initial, head = '', called }: { x: number; y: number; initial: string; head?: string; called: boolean }) => (
  <g className={called ? 'called' : undefined}>
    {called && <circle className="ping" cx={x} cy={y - 7} r="17" />}
    <g className="wiggle"><text className={`note ${head} pop`} x={x} y={y} textAnchor="middle">{initial}</text></g>
  </g>
);

/** The number of a row or column. It moves aside for notes. */
const LineHead = ({ kind, index, people, mask, called, onSpot }: {
  kind: 'row' | 'col'; index: number; people: Person[]; mask: number; called: PersonId | null; onSpot: Props['onSpot'];
}) => {
  const t = useText();
  const middle = index * 100 + 50;
  const who = noted(people, mask);
  const n = who.length;
  const lanes = n > (kind === 'row' ? 4 : 5) ? 2 : 1;
  const perLane = lanes === 1 ? n : 5;
  const gap = n < 5 ? 21 : 18;
  const position = (i: number) => {
    const lane = Math.floor(i / 5);
    const inLane = lane === 0 ? perLane : n - 5;
    const along = middle + ((i % 5) - (inLane - 1) / 2) * gap;
    if (kind === 'col') return { x: along, y: lanes === 1 ? -18 : -30 + lane * 18 };
    return { x: lanes === 1 ? -24 : -37 + lane * 18, y: along + 6 };
  };
  const moved = n === 0 ? undefined : { transform: kind === 'col' ? 'translateY(-26px)' : 'translateX(-26px)' };
  return (
    <g className="cell line-head" aria-label={[t.line(kind, index + 1), ...who.map((p) => people[p].initial)].join(', ')} onClick={(e) => onSpot({ kind, index }, e.detail)}>
      {kind === 'col'
        ? <rect className="hit" x={index * 100 + 4} y={-MARGIN + 2} width="92" height={MARGIN - 11} rx="12" />
        : <rect className="hit" x={-MARGIN + 2} y={index * 100 + 4} width={MARGIN - 11} height="92" rx="12" />}
      <text className="line-number" style={moved} x={kind === 'col' ? middle : -30} y={kind === 'col' ? -20 : middle + 9} textAnchor="middle">{index + 1}</text>
      {who.map((p, i) => <Note key={p} {...position(i)} initial={people[p].initial} head={lanes === 2 ? 'head small' : 'head'} called={p === called} />)}
    </g>
  );
};

/** Small panel next to a spot to choose whose initial to note there. */
export const NotePicker = ({ spot: { kind, index }, people, mask, onToggle, onKey }: {
  spot: Spot; people: Person[]; mask: number; onToggle: (p: PersonId) => void; onKey: (e: KeyboardEvent) => void;
}) => {
  const t = useText();
  const row = kind === 'cell' ? rowOf(index) : kind === 'row' ? index : -1;
  const col = kind === 'cell' ? colOf(index) : kind === 'col' ? index : -1;
  const percent = (x: number) => `${((x + MARGIN) / PLAY_SIZE) * 100}%`;
  const above = row > 4;
  const align = col < 3 ? 0 : col > 5 ? 100 : 50;
  return (
    <div className="picker" role="group" aria-label={t.whoToNote} onKeyDown={onKey} style={{
      left: percent(col < 0 ? -MARGIN + 6 : col * 100 + align),
      top: percent(above ? row * 100 - 4 : row < 0 ? 2 : row * 100 + 104),
      translate: `-${align}% ${above ? '-100%' : '0'}`,
    }}>
      {people.map((p, i) => (
        <button key={p.initial} aria-pressed={(mask & (1 << i)) !== 0} aria-label={t.person(p.name)} title={t.person(p.name)}
          style={{ '--person': PERSON_COLORS[i] } as CSSProperties} onClick={() => onToggle(i)}>{p.initial}</button>
      ))}
    </div>
  );
};

/** Outlined, so that it stands out from any floor or furniture. */
const Cross = ({ auto = false }: { auto?: boolean }) => {
  const d = auto ? 'M37 37L63 63M63 37L37 63' : 'M28 28L72 72M72 28L28 72';
  return <g className={`x-mark${auto ? ' auto' : ''}`}><path className="outline" d={d} pathLength="1" /><path d={d} pathLength="1" /></g>;
};

export const Board = ({ scene, people, marks, autoX, wrong, cursor, ping, selected, anywhere, locked, onSpot, onToggleX, onKey }: Props) => {
  const t = useText();
  const blocked = useMemo(() => blockedCells(scene), [scene]);
  const placed = marks.at.filter((c) => c !== null);
  const crossed = (c: Cell) => autoX && placed.some((p) => inLineWith(p, c));
  const board = useRef<SVGSVGElement>(null);
  const pinged = ping && marks.at[ping.person];
  /** Whose notes to point out: only somebody who isn't on the board. */
  const called = ping && pinged === null ? ping.person : null;

  useEffect(() => {
    if (!ping || !board.current) return;
    const all = (selector: string) => [...board.current!.querySelectorAll(selector)];
    for (const ring of all('.ping')) ring.animate({ opacity: [0, 1, 0.25, 1, 0.25, 1, 0] }, { duration: PING_MS, easing: 'ease-in-out' });
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    for (const ring of all('.ping')) ring.animate({ transform: ['scale(1.7)', 'scale(1)'] }, { duration: PING_MS / 3, easing: 'ease-out' });
    for (const x of all('.called .wiggle, .called.token')) {
      x.animate({
        transform: ['none', 'scale(1.3) rotate(-9deg)', 'scale(1.3) rotate(9deg)', 'scale(1.3) rotate(-9deg)', 'scale(1.2) rotate(6deg)', 'none'],
      }, { duration: PING_MS, easing: 'ease-in-out' });
    }
  }, [ping]);

  const describe = (c: Cell): string => {
    const who = marks.at.indexOf(c);
    const thing = scene.furniture.find((f) => furnitureCells(f).includes(c));
    return [
      t.cell(rowOf(c) + 1, colOf(c) + 1), t.room(scene.rooms[scene.roomOf[c]].name), thing && t.landmarks[thing.kind],
      who >= 0 ? t.person(people[who].name) : marks.x[c] ? t.crossedOut : null,
    ].filter(Boolean).join(', ');
  };

  return (
    <svg
      ref={board} className={`board${locked ? ' locked' : ''}${anywhere ? ' anywhere' : ''}`} viewBox={`-${MARGIN} -${MARGIN} ${PLAY_SIZE} ${PLAY_SIZE}`} tabIndex={0} role="application"
      aria-label={t.board}
      onKeyDown={onKey} onContextMenu={(e) => e.preventDefault()}
    >
      {marks.cols.map((mask, i) => <LineHead key={`c${i}`} kind="col" index={i} people={people} mask={mask} called={called} onSpot={onSpot} />)}
      {marks.rows.map((mask, i) => <LineHead key={`r${i}`} kind="row" index={i} people={people} mask={mask} called={called} onSpot={onSpot} />)}
      <SceneLayer scene={scene} />
      {ALL.map((c) => {
        const who = marks.at.indexOf(c);
        const x = colOf(c) * 100;
        const y = rowOf(c) * 100;
        return (
          <g
            key={c} className={`cell${blocked.has(c) ? ' blocked' : ''}`} transform={`translate(${x} ${y})`} aria-label={describe(c)}
            onClick={(e) => onSpot({ kind: 'cell', index: c }, e.detail)}
            onContextMenu={(e: MouseEvent) => { e.preventDefault(); onToggleX(c); }}
          >
            <rect className="hit" x="4" y="4" width="92" height="92" rx="14"
              style={selected === null ? undefined : { fill: PERSON_COLORS[selected] }} />
            {who < 0 && marks.notes[c] > 0 && people.map((p, i) => (marks.notes[c] & (1 << i)) !== 0 && (
              <Note key={i} x={22 + (i % 3) * 28} y={NOTE_TOP + Math.floor(i / 3) * 20.5} initial={p.initial}
                called={i === called && !marks.x[c] && !crossed(c)} />
            ))}
            {who < 0 && marks.x[c] && <Cross />}
            {who < 0 && !marks.x[c] && crossed(c) && <Cross auto />}
            {who >= 0 && (
              <g transform="translate(5 3) scale(.9)">
                <g key={who} className={`token pop${ping?.person === who ? ' called' : ''}`}><AvatarShape person={people[who]} id={who} /></g>
              </g>
            )}
            {wrong.has(c) && <rect className="wrong" x="7" y="7" width="86" height="86" rx="14" />}
          </g>
        );
      })}
      <RoomNames scene={scene} />
      {typeof pinged === 'number' && (
        <g transform={`translate(${colOf(pinged) * 100} ${rowOf(pinged) * 100})`}>
          <rect className="ping" x="2" y="2" width="96" height="96" rx="16" />
        </g>
      )}
      {cursor !== null && (
        <rect className="cursor" x="5" y="5" width="90" height="90" rx="14"
          style={{ transform: `translate(${colOf(cursor) * 100}px, ${rowOf(cursor) * 100}px)` }} />
      )}
    </svg>
  );
};

/** Next cell when moving the keyboard cursor, or null if the key isn't an arrow. */
export const moveCursor = (from: Cell | null, key: string): Cell | null => {
  const side = SIDES[['ArrowUp', 'ArrowRight', 'ArrowDown', 'ArrowLeft'].indexOf(key)];
  if (!side) return null;
  if (from === null) return cellAt(4, 4);
  const to = neighbour(from, side);
  return to < 0 ? from : to;
};
