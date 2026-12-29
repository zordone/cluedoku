import { type KeyboardEvent, type MouseEvent, memo, useMemo } from 'react';
import { CELLS, type Cell, N, SIDES, cellAt, colOf, neighbour, rowOf } from '../engine/grid';
import { furnitureCells, isOccupiable } from '../engine/scene';
import type { Person, PersonId, Scene } from '../engine/types';
import { AvatarShape, PERSON_COLORS } from '../icons/Avatar';
import { useText } from '../i18n';
import { FurnitureShape } from '../icons/Furniture';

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
        return (
          <text key={room} className="room-name" x={colOf(c) * 100 + 10} y={rowOf(c) * 100 + (underWindow ? 27 : 22)}>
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

export interface Marks {
  /** Cell of each person, or null. */
  at: (Cell | null)[];
  x: boolean[];
  /** Bitmask of people noted per cell. */
  notes: number[];
}

interface Props {
  scene: Scene;
  people: Person[];
  marks: Marks;
  autoX: boolean;
  /** Cells flagged by the last check. */
  wrong: Set<Cell>;
  cursor: Cell | null;
  selected: PersonId | null;
  locked: boolean;
  onCell: (c: Cell) => void;
  onToggleX: (c: Cell) => void;
  onKey: (e: KeyboardEvent) => void;
}

export const Board = ({ scene, people, marks, autoX, wrong, cursor, selected, locked, onCell, onToggleX, onKey }: Props) => {
  const t = useText();
  const blocked = useMemo(() => blockedCells(scene), [scene]);
  const placed = marks.at.filter((c) => c !== null);
  const crossed = (c: Cell) => autoX && placed.some((p) => p !== c && (rowOf(p) === rowOf(c) || colOf(p) === colOf(c)));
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
      className={`board${locked ? ' locked' : ''}`} viewBox={BOARD_VIEW} tabIndex={0} role="application"
      aria-label={t.board}
      onKeyDown={onKey} onContextMenu={(e) => e.preventDefault()}
    >
      <LineNumbers />
      <SceneLayer scene={scene} />
      {ALL.map((c) => {
        if (blocked.has(c)) return null;
        const who = marks.at.indexOf(c);
        const x = colOf(c) * 100;
        const y = rowOf(c) * 100;
        return (
          <g
            key={c} className="cell" transform={`translate(${x} ${y})`} aria-label={describe(c)}
            onClick={() => onCell(c)}
            onContextMenu={(e: MouseEvent) => { e.preventDefault(); onToggleX(c); }}
          >
            <rect className="hit" x="4" y="4" width="92" height="92" rx="14"
              style={selected === null ? undefined : { fill: PERSON_COLORS[selected] }} />
            {who < 0 && marks.notes[c] > 0 && people.map((p, i) => (marks.notes[c] & (1 << i)) !== 0 && (
              <text key={i} className="note pop" x={22 + (i % 3) * 28} y={35 + Math.floor(i / 3) * 27} textAnchor="middle">{p.initial}</text>
            ))}
            {who < 0 && marks.x[c] && <path className="x-mark" d="M28 28L72 72M72 28L28 72" pathLength="1" />}
            {who < 0 && !marks.x[c] && crossed(c) && <path className="x-mark auto" d="M38 38L62 62M62 38L38 62" pathLength="1" />}
            {who >= 0 && (
              <g transform="translate(5 3) scale(.9)">
                <g key={who} className="token pop"><AvatarShape person={people[who]} id={who} /></g>
              </g>
            )}
            {wrong.has(c) && <rect className="wrong" x="7" y="7" width="86" height="86" rx="14" />}
          </g>
        );
      })}
      <RoomNames scene={scene} />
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
