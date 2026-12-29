import type { CSSProperties, ReactNode } from 'react';
import type { Furniture, Landmark, ObjectKind } from '../engine/types';

/** Main, secondary and detail colour of each object. */
const COLORS: Record<ObjectKind, [string, string, string]> = {
  chair: ['#f0b48c', '#f8d3b5', '#c98660'],
  sofa: ['#f29eb0', '#f9c4cf', '#d47a90'],
  bed: ['#9fb6ee', '#ffffff', '#7a93d6'],
  rug: ['#f3c9dd', '#fbe6ef', '#dc9dbd'],
  table: ['#d9a67c', '#e8c19e', '#b07f58'],
  bookshelf: ['#b98a68', '#8d6448', '#f5dfae'],
  plant: ['#8ccb8f', '#e59a77', '#5fa56b'],
  tv: ['#5f5a78', '#a7dcec', '#8a84a6'],
  lamp: ['#f8dd7e', '#c9a062', '#fff3c4'],
  stove: ['#d5dae6', '#6d6a86', '#f2a07c'],
  sink: ['#e6eef5', '#a5d8ee', '#8fa3b8'],
  piano: ['#6d5f80', '#fdfbff', '#453b57'],
  barrel: ['#cf9a6b', '#8f6a4c', '#e3b98f'],
  clock: ['#c08a64', '#fff8e8', '#6d4f3c'],
  statue: ['#d8d6e2', '#bcb8cc', '#f1f0f6'],
  safe: ['#8fa9bd', '#b6cad9', '#5e7589'],
};

const books = (x: number, y: number, flip: boolean) => {
  const heights = flip ? [44, 52, 38, 50, 42] : [50, 40, 52, 44, 36];
  return heights.map((h, i) => (
    <rect key={i} x={x + i * 13} y={y + 54 - h} width="10" height={h} rx="2"
      className={(i + (flip ? 1 : 0)) % 3 === 0 ? 'c' : i % 2 ? 'book1' : 'book2'} />
  ));
};

/** Each drawing fills w×h cells of 100×100. Long pieces are drawn lying down and turned if needed. */
const DRAW: Record<ObjectKind, (w: number, h: number) => ReactNode> = {
  chair: () => (
    <>
      <path className="c" d="M27 60h8v28h-8zM65 60h8v28h-8z" />
      <rect className="a" x="24" y="12" width="52" height="46" rx="14" />
      <rect className="b" x="33" y="21" width="34" height="28" rx="9" />
      <rect className="a" x="18" y="52" width="64" height="20" rx="9" />
    </>
  ),
  sofa: () => (
    <>
      <rect className="a" x="16" y="12" width="168" height="50" rx="20" />
      <rect className="b" x="30" y="40" width="70" height="42" rx="10" />
      <rect className="b" x="100" y="40" width="70" height="42" rx="10" />
      <rect className="a" x="8" y="32" width="26" height="56" rx="12" />
      <rect className="a" x="166" y="32" width="26" height="56" rx="12" />
    </>
  ),
  bed: () => (
    <>
      <rect className="c" x="6" y="8" width="14" height="84" rx="6" />
      <rect className="b" x="14" y="14" width="178" height="72" rx="12" />
      <path className="a" d="M74 14H180a12 12 0 0 1 12 12V74a12 12 0 0 1 -12 12H74C82 62 82 38 74 14Z" />
      <rect className="pillow" x="26" y="26" width="34" height="48" rx="12" />
      <path className="line" d="M96 26C102 42 102 58 96 74" />
    </>
  ),
  rug: (w, h) => (
    <>
      <rect className="a" x="8" y="8" width={w * 100 - 16} height={h * 100 - 16} rx="22" />
      <rect className="b" x="20" y="20" width={w * 100 - 40} height={h * 100 - 40} rx="14" />
      <rect className="ring" x="30" y="30" width={w * 100 - 60} height={h * 100 - 60} rx="9" />
    </>
  ),
  table: (w, h) => (
    <>
      <rect className="c" x="10" y="18" width={w * 100 - 20} height={h * 100 - 28} rx="16" />
      <rect className="a" x="10" y="10" width={w * 100 - 20} height={h * 100 - 28} rx="16" />
      <rect className="b" x="20" y="19" width={w * 100 - 40} height={h * 100 - 46} rx="10" />
    </>
  ),
  bookshelf: (w, h) => (
    <>
      <rect className="a" x="8" y="8" width={w * 100 - 16} height={h * 100 - 16} rx="8" />
      {Array.from({ length: w * h }, (_, i) => {
        const x = w > h ? i * 100 : 0;
        const y = w > h ? 0 : i * 100;
        return (
          <g key={i}>
            <rect className="b" x={x + 15} y={y + 16} width="70" height="64" rx="4" />
            {books(x + 18, y + 24, i % 2 === 1)}
          </g>
        );
      })}
    </>
  ),
  plant: () => (
    <>
      <path className="a" d="M50 62C22 62 14 42 16 24C38 24 50 40 50 62Z" />
      <path className="a" d="M50 62C78 62 86 42 84 24C62 24 50 40 50 62Z" />
      <path className="c" d="M50 64C36 48 38 22 50 8C62 22 64 48 50 64Z" />
      <path className="b" d="M28 60H72L66 88Q65 92 60 92H40Q35 92 34 88Z" />
    </>
  ),
  tv: () => (
    <>
      <path className="line" d="M36 10L50 24L64 10" />
      <rect className="a" x="10" y="22" width="80" height="58" rx="12" />
      <rect className="b" x="19" y="31" width="62" height="40" rx="7" />
      <path className="c" d="M30 80h10v10h-10zM60 80h10v10h-10z" />
    </>
  ),
  lamp: () => (
    <>
      <rect className="b" x="46" y="46" width="8" height="38" />
      <path className="a" d="M34 10H66L80 50H20Z" strokeLinejoin="round" />
      <rect className="b" x="30" y="82" width="40" height="9" rx="4.5" />
    </>
  ),
  stove: () => (
    <>
      <rect className="a" x="12" y="10" width="76" height="80" rx="10" />
      <circle className="b" cx="32" cy="24" r="6" /><circle className="b" cx="50" cy="24" r="6" /><circle className="b" cx="68" cy="24" r="6" />
      <rect className="b" x="22" y="40" width="56" height="40" rx="8" />
      <path className="c" d="M50 46C60 56 62 62 58 70C55 75 45 75 42 70C38 62 48 60 50 46Z" />
    </>
  ),
  sink: () => (
    <>
      <path className="line" d="M50 40V20Q50 12 60 12T70 22" />
      <path className="a" d="M10 38H90V48C90 68 76 76 50 76C24 76 10 68 10 48Z" />
      <path className="b" d="M20 44H80C80 60 70 66 50 66C30 66 20 60 20 44Z" />
      <rect className="a" x="40" y="76" width="20" height="15" rx="4" />
    </>
  ),
  piano: () => (
    <>
      <rect className="a" x="10" y="10" width="180" height="80" rx="14" />
      <rect className="b" x="22" y="48" width="156" height="34" rx="5" />
      {Array.from({ length: 9 }, (_, i) => (
        <rect key={i} className="c" x={34 + i * 15.6} y="48" width="8" height="19" rx="2" />
      ))}
    </>
  ),
  barrel: () => (
    <>
      <path className="a" d="M26 12H74Q92 50 74 88H26Q8 50 26 12Z" />
      <path className="b" d="M22 24H78L81 34H19ZM19 66H81L78 76H22Z" />
      <circle className="c" cx="50" cy="50" r="7" />
    </>
  ),
  clock: () => (
    <>
      <path className="a" d="M28 34C28 4 72 4 72 34V90H28Z" />
      <circle className="b" cx="50" cy="34" r="16" />
      <path className="line" d="M50 25V34L57 38" />
      <rect className="b" x="38" y="58" width="24" height="26" rx="5" />
      <circle className="c" cx="50" cy="73" r="6" />
    </>
  ),
  statue: () => (
    <>
      <circle className="a" cx="50" cy="24" r="14" />
      <path className="a" d="M28 68C28 46 38 38 50 38C62 38 72 46 72 68Z" />
      <rect className="b" x="22" y="66" width="56" height="10" rx="4" />
      <rect className="c" x="30" y="76" width="40" height="14" rx="3" />
    </>
  ),
  safe: () => (
    <>
      <path className="c" d="M22 84h12v8h-12zM66 84h12v8h-12z" />
      <rect className="a" x="11" y="12" width="78" height="74" rx="12" />
      <rect className="b" x="21" y="22" width="58" height="54" rx="7" />
      <circle className="c" cx="50" cy="49" r="14" />
      <path className="spokes" d="M50 39V59M40 49H60" />
    </>
  ),
};

const vars = ([a, b, c]: [string, string, string]) => ({ '--oa': a, '--ob': b, '--oc': c }) as CSSProperties;
const TURNABLE: ObjectKind[] = ['sofa', 'bed', 'piano'];

/** A piece of furniture at its place on the board, in board units (100 per cell). */
export const FurnitureShape = ({ item }: { item: Furniture }) => {
  const { kind, r, c, h, w } = item;
  const turned = TURNABLE.includes(kind) && h > w;
  return (
    <g className={`obj obj-${kind}`} style={vars(COLORS[kind])} transform={`translate(${c * 100} ${r * 100})`}>
      <g className="obj-in" transform={turned ? 'translate(100 0) rotate(90)' : undefined}>
        {turned ? DRAW[kind](h, w) : DRAW[kind](w, h)}
      </g>
    </g>
  );
};

/** A single object for the legend. */
export const ObjectIcon = ({ kind, size = 32 }: { kind: Landmark; size?: number | string }) => {
  if (kind === 'window') {
    return (
      <svg viewBox="0 0 100 100" width={size} height={size} aria-hidden="true">
        <rect className="window-pane" x="8" y="36" width="84" height="28" rx="6" />
        <path className="window-bar" d="M50 36V64" />
      </svg>
    );
  }
  const w = ['sofa', 'bed', 'piano'].includes(kind) ? 2 : 1;
  return (
    <svg viewBox={`0 ${w === 2 ? -50 : 0} ${w * 100} ${w * 100}`} width={size} height={size} aria-hidden="true">
      <g className={`obj obj-${kind}`} style={vars(COLORS[kind])}>{DRAW[kind](w, 1)}</g>
    </svg>
  );
};
