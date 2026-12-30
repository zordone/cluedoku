import type { CSSProperties, ReactNode } from 'react';
import { isOccupiable } from '../engine/scene';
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
  statue: ['#bbb6cb', '#d9d6e4', '#85809e'],
  safe: ['#8fa9bd', '#b6cad9', '#5e7589'],
  bathtub: ['#e3eaf4', '#a5d8ee', '#8a9fba'],
  toilet: ['#e3eaf4', '#a5d8ee', '#8a9fba'],
  car: ['#ef8f86', '#c3e8f3', '#5f5a78'],
  treadmill: ['#c5cce0', '#8a86a3', '#6b6786'],
  deckchair: ['#86cbbd', '#fdf6e6', '#b98a62'],
  rockingHorse: ['#e9bd8f', '#f7dfc0', '#a9714b'],
  lifeboat: ['#f2936b', '#fbe3c8', '#b9714a'],
  wheelchair: ['#7fb2e0', '#b7d6f2', '#5f6b8c'],
  washer: ['#dfe4f3', '#a7dcec', '#8b9cc2'],
  fridge: ['#a9dbcf', '#d6f1ea', '#619b8f'],
  fireplace: ['#dba294', '#5b4a5e', '#b5735f'],
  poolTable: ['#b98a68', '#8ccba0', '#5a4b57'],
  chest: ['#bd855c', '#f7d57c', '#7b5238'],
  armour: ['#b3bfd4', '#d8e0ec', '#6f7c97'],
  workbench: ['#d2a97f', '#d5dde8', '#8a6a52'],
  aquarium: ['#8a84a6', '#a7dcec', '#6d6a86'],
  fountain: ['#cfd3e2', '#8ecbe6', '#a9aec4'],
  telescope: ['#7f8fd0', '#b3bef0', '#8f8bb5'],
  sarcophagus: ['#f0c766', '#6fb3c9', '#a87d34'],
  skeleton: ['#e0d2b6', '#efe5cf', '#94826a'],
  spotlight: ['#77739a', '#fbe59a', '#9a94bb'],
  costumes: ['#b9a7ea', '#f9c4cf', '#a07a5a'],
  wheel: ['#c98f5c', '#f3d08a', '#8d5f3c'],
  medicine: ['#bccbdf', '#ffffff', '#6fbf8b'],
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
      <path className="c" d="M21 82H79L84 92H16Z" />
      <path className="c" d="M22 36H34V62H25Q20 50 22 36ZM66 36H78Q80 50 75 62H66Z" />
      <path className="a" d="M31 84C27 68 30 52 27 38C26 18 32 7 50 7S74 18 73 38C70 52 73 68 69 84Z" />
      <path className="c" d="M32 38H68L65 49H35Z" />
      <path className="b" d="M25 34Q26 27 33 26Q50 21 67 26Q74 27 75 34Q74 39 67 38H57L61 58Q62 64 50 64T39 58L43 38H33Q26 39 25 34Z" />
      <path className="line" d="M41 74H59" />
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
  bathtub: () => (
    <>
      <rect className="a" x="8" y="14" width="184" height="72" rx="34" />
      <rect className="b" x="22" y="27" width="156" height="46" rx="23" />
      <circle className="a" cx="128" cy="40" r="9" /><circle className="a" cx="146" cy="54" r="12" /><circle className="a" cx="124" cy="60" r="7" />
      <path className="line" d="M16 50H42" />
      <circle className="c" cx="20" cy="37" r="5" /><circle className="c" cx="20" cy="63" r="5" />
    </>
  ),
  toilet: () => (
    <>
      <path className="a" d="M34 62H66L62 90H38Z" />
      <rect className="a" x="26" y="8" width="48" height="34" rx="8" />
      <rect className="c" x="43" y="16" width="14" height="7" rx="3.5" />
      <ellipse className="a" cx="50" cy="56" rx="31" ry="19" />
      <ellipse className="b" cx="50" cy="56" rx="19" ry="10" />
    </>
  ),
  car: () => (
    <>
      <path className="c" d="M38 8h28v14h-28zM136 8h28v14h-28zM38 78h28v14h-28zM136 78h28v14h-28z" />
      <rect className="a" x="8" y="15" width="184" height="70" rx="26" />
      <path className="b" d="M126 25Q144 50 126 75L108 67V33Z" />
      <path className="b" d="M50 27Q38 50 50 73L64 66V34Z" />
      <path className="b" d="M70 24H102L98 31H74ZM70 76H102L98 69H74Z" />
      <path className="pillow" d="M178 24Q188 29 189 39H180ZM178 76Q188 71 189 61H180Z" />
    </>
  ),
  treadmill: () => (
    <>
      <rect className="a" x="8" y="18" width="172" height="64" rx="12" />
      <rect className="b" x="16" y="30" width="138" height="40" rx="6" />
      <path className="line" d="M44 36V64M72 36V64M100 36V64M128 36V64" />
      <rect className="c" x="158" y="10" width="32" height="80" rx="10" />
      <rect className="book2" x="166" y="34" width="16" height="32" rx="5" />
    </>
  ),
  deckchair: () => (
    <>
      <path className="c" d="M30 10h10v80h-10zM160 10h10v80h-10z" />
      <rect className="a" x="8" y="18" width="184" height="64" rx="12" />
      <path className="b" d="M70 18h20v64h-20zM110 18h20v64h-20zM150 18h20v64h-20z" />
      <rect className="pillow" x="17" y="27" width="34" height="46" rx="11" />
    </>
  ),
  rockingHorse: () => (
    <>
      <path className="c" d="M27 48C12 46 10 58 14 70C20 68 24 62 32 58Z" />
      <path className="a" d="M31 58H42L38 84H28ZM60 58H71L74 84H64Z" />
      <path className="c" d="M8 76Q50 100 92 76L95 83Q50 108 5 83Z" transform="translate(0 -6)" />
      <path className="a" d="M26 52Q26 42 38 42H58L62 22Q64 10 76 12L92 26Q94 36 84 36L77 35L74 56Q72 64 62 64H36Q26 62 26 52Z" />
      <path className="c" d="M72 8Q58 6 55 22L51 42H60L65 22Q66 14 74 14Z" />
      <rect className="book1" x="34" y="36" width="19" height="15" rx="5" />
      <circle className="c" cx="77" cy="23" r="3" />
    </>
  ),
  lifeboat: () => (
    <>
      <path className="a" d="M10 50C10 24 34 14 62 14H124C158 14 184 32 192 50C184 68 158 86 124 86H62C34 86 10 76 10 50Z" />
      <path className="b" d="M24 50C24 33 42 26 64 26H122C148 26 166 38 174 50C166 62 148 74 122 74H64C42 74 24 67 24 50Z" />
      <path className="c" d="M54 26h14v48h-14zM112 26h14v48h-14z" />
      <path className="a" d="M150 44h16v12h-16z" />
    </>
  ),
  wheelchair: () => (
    <>
      <path className="line" d="M32 18H18M70 52L79 76H92" />
      <circle className="c" cx="77" cy="83" r="8" />
      <rect className="a" x="26" y="10" width="13" height="44" rx="6" />
      <rect className="a" x="28" y="42" width="50" height="14" rx="7" />
      <path className="c" fillRule="evenodd" d="M44 37a27 27 0 1 0 .01 0ZM44 46a18 18 0 1 1 -.01 0Z" />
      <path className="spokes" d="M44 50V78M30 64H58" />
      <circle className="a" cx="44" cy="64" r="6" />
    </>
  ),
  washer: () => (
    <>
      <rect className="a" x="12" y="10" width="76" height="80" rx="10" />
      <circle className="c" cx="26" cy="23" r="5.500" />
      <rect className="book2" x="54" y="18" width="24" height="10" rx="5" />
      <circle className="c" cx="50" cy="59" r="25" />
      <circle className="b" cx="50" cy="59" r="17" />
      <path className="a" d="M34 60Q42 52 50 60T66 60Q64 76 50 76T34 60Z" />
    </>
  ),
  fridge: () => (
    <>
      <path className="c" d="M28 84h10v8h-10zM62 84h10v8h-10z" />
      <rect className="a" x="19" y="7" width="62" height="80" rx="11" />
      <rect className="b" x="26" y="14" width="48" height="22" rx="6" />
      <rect className="b" x="26" y="42" width="48" height="38" rx="6" />
      <path className="c" d="M64 19h5v12h-5zM64 48h5v18h-5z" />
      <rect className="book1" x="33" y="49" width="12" height="12" rx="3" /><circle className="warm" cx="49" cy="68" r="5" />
    </>
  ),
  fireplace: (w) => {
    const mid = w * 50;
    const half = w === 1 ? 25 : 52;
    return (
      <>
        <rect className="a" x="11" y="20" width={w * 100 - 22} height="70" rx="6" />
        <rect className="c" x="5" y="10" width={w * 100 - 10} height="15" rx="6" />
        <path className="b" d={`M${mid - half} 90V58Q${mid - half} 36 ${mid} 36T${mid + half} 58V90Z`} />
        {(w === 1 ? [mid] : [mid - 20, mid + 20]).map((x) => (
          <g key={x}>
            <path className="warm" d={`M${x} 46C${x + 17} 60 ${x + 18} 74 ${x + 12} 84H${x - 12}C${x - 19} 74 ${x - 9} 66 ${x} 46Z`} />
            <path className="pillow" d={`M${x} 64C${x + 8} 72 ${x + 8} 78 ${x + 5} 84H${x - 5}C${x - 9} 78 ${x - 6} 72 ${x} 64Z`} />
          </g>
        ))}
        <rect className="c" x={mid - half + 6} y="81" width={half * 2 - 12} height="9" rx="4.500" />
      </>
    );
  },
  poolTable: () => (
    <>
      <rect className="a" x="8" y="12" width="184" height="76" rx="14" />
      <rect className="b" x="21" y="25" width="158" height="50" rx="5" />
      {[[23, 27], [100, 23], [177, 27], [23, 73], [100, 77], [177, 73]].map(([x, y]) => <circle key={`${x} ${y}`} className="c" cx={x} cy={y} r="7" />)}
      <circle className="pillow" cx="66" cy="50" r="6.500" />
      <circle className="book1" cx="126" cy="50" r="6.500" /><circle className="warm" cx="142" cy="41" r="6.500" /><circle className="book2" cx="142" cy="59" r="6.500" />
    </>
  ),
  chest: () => (
    <>
      <path className="a" d="M12 44V36Q12 14 34 14H66Q88 14 88 36V44Z" />
      <path className="b" d="M18 56Q20 42 32 46Q40 36 50 44Q60 36 68 46Q80 42 82 56Z" />
      <rect className="a" x="12" y="52" width="76" height="37" rx="7" />
      <path className="c" d="M24 52h9v37h-9zM67 52h9v37h-9z" />
      <rect className="b" x="41" y="47" width="18" height="20" rx="5" />
      <circle className="c" cx="50" cy="57" r="3.500" />
    </>
  ),
  armour: () => (
    <>
      <path className="line" d="M89 30V91" />
      <path className="b" d="M89 6L97 22L89 34L81 22Z" />
      <path className="a" d="M24 91V62Q24 46 48 46T72 62V91Z" />
      <circle className="b" cx="24" cy="58" r="11" /><circle className="b" cx="72" cy="58" r="11" />
      <rect className="c" x="25" y="76" width="46" height="7" />
      <path className="book1" d="M46 12C42 2 22 2 20 18C30 12 36 16 46 16Z" />
      <path className="a" d="M31 48V28Q31 9 48 9T65 28V48Q48 56 31 48Z" />
      <rect className="c" x="37" y="26" width="22" height="7" rx="3.500" />
      <path className="line" d="M48 38V46" />
    </>
  ),
  workbench: () => (
    <>
      <rect className="c" x="10" y="18" width="180" height="72" rx="8" />
      <rect className="a" x="10" y="10" width="180" height="72" rx="8" />
      <path className="line" d="M20 34H34M150 66H180" />
      <rect className="pillow" x="52" y="42" width="48" height="9" rx="4.500" />
      <rect className="c" x="40" y="30" width="16" height="33" rx="5" />
      <path className="b" d="M126 26H172L176 46H126Z" />
      <rect className="book1" x="112" y="24" width="20" height="26" rx="8" />
      <circle className="b" cx="128" cy="66" r="6" /><circle className="b" cx="110" cy="66" r="4.500" />
    </>
  ),
  aquarium: (w) => {
    const W = w * 100;
    return (
      <>
        <rect className="c" x="14" y="78" width={W - 28} height="12" rx="4" />
        <rect className="b" x="9" y="14" width={W - 18} height="66" rx="9" />
        <path className="pillow" d={`M11 72Q${W / 4} 60 ${W / 2} 68T${W - 11} 70Q${W - 11} 79 ${W - 20} 79H20Q11 79 11 72Z`} />
        <path className="book2" d="M22 70C14 58 26 52 20 38C34 48 26 58 32 70Z" />
        {(w === 1 ? [[56, 44]] : [[70, 46], [146, 38]]).map(([x, y], i) => (
          <g key={x} className={i ? 'book1' : 'warm'}>
            <path d={`M${x + 10} ${y}L${x + 24} ${y - 10}V${y + 10}Z`} /><ellipse cx={x} cy={y} rx="15" ry="10" />
            <circle className="c" cx={x - 7} cy={y - 2} r="2.500" />
          </g>
        ))}
        <rect className="a" x="7" y="10" width={W - 14} height="11" rx="5" />
      </>
    );
  },
  fountain: () => (
    <>
      <path className="spokes" d="M50 30V14M50 18C42 6 30 10 29 26M50 18C58 6 70 10 71 26" />
      <rect className="c" x="43" y="42" width="14" height="26" />
      <path className="a" d="M27 32H73C73 44 63 49 50 49C37 49 27 44 27 32Z" />
      <path className="a" d="M8 62H92C92 82 76 91 50 91C24 91 8 82 8 62Z" />
      <ellipse className="b" cx="50" cy="63" rx="36" ry="8" />
    </>
  ),
  telescope: () => (
    <>
      <path className="line" d="M50 54L30 90M50 54L70 90M50 54V92" />
      <g transform="rotate(-28 50 42)">
        <rect className="c" x="6" y="36" width="14" height="14" rx="4" />
        <rect className="a" x="16" y="31" width="52" height="24" rx="6" />
        <rect className="b" x="62" y="25" width="28" height="36" rx="7" />
      </g>
      <circle className="c" cx="50" cy="54" r="7" />
      <path className="warm" d="M22 8L25.500 16L34 17L27.500 22.500L29.500 31L22 26.500L14.500 31L16.500 22.500L10 17L18.500 16Z" />
    </>
  ),
  sarcophagus: () => (
    <>
      <path className="a" d="M10 50C10 26 26 16 46 18C58 8 84 10 96 18L182 28Q192 50 182 72L96 82C84 90 58 92 46 82C26 84 10 74 10 50Z" />
      <path className="b" d="M22 50C22 34 34 26 52 28C62 34 66 42 66 50S62 66 52 72C34 74 22 66 22 50Z" />
      <ellipse className="pillow" cx="45" cy="50" rx="15" ry="13" />
      <path className="b" d="M88 14L102 16V84L88 86ZM120 19L134 20.500V79.500L120 81ZM152 23L166 25V75L152 77Z" />
      <circle className="c" cx="46" cy="44.500" r="2.500" /><circle className="c" cx="46" cy="55.500" r="2.500" />
      <path className="line" d="M72 38L82 62M72 62L82 38" />
    </>
  ),
  skeleton: () => (
    <>
      <rect className="c" x="24" y="82" width="140" height="9" rx="4" />
      <path className="line" d="M72 46V66M86 44V70M100 42V70M114 40V64" />
      <path className="a" d="M58 48L70 50L66 66L72 84H60L56 66ZM112 44L124 44L120 64L126 84H114L110 64Z" />
      {[[14, 30, 4], [24, 36, 5], [35, 41, 5.5], [47, 44, 6.5], [60, 45, 8], [74, 43, 8], [88, 41, 8], [102, 39, 8], [116, 37, 8], [129, 32, 7], [139, 25, 6]].map(([x, y, r]) => (
        <circle key={x} className="a" cx={x} cy={y} r={r} />
      ))}
      <path className="a" d="M146 40H184L178 50H152Z" />
      <path className="b" d="M140 20Q142 8 158 8H176Q192 10 191 26V36H150Q140 34 140 20Z" />
      <circle className="c" cx="157" cy="21" r="5" />
      <path className="line" d="M164 36V40M174 36V40M184 36V40" />
    </>
  ),
  spotlight: () => (
    <>
      <path className="line" d="M42 54L24 90M42 54L60 90M42 54V92" />
      <g transform="rotate(20 44 34)">
        <rect className="c" x="8" y="24" width="14" height="20" rx="5" />
        <rect className="a" x="16" y="14" width="44" height="40" rx="9" />
        <path className="c" d="M58 14L72 4V64L58 54Z" />
        <ellipse className="b" cx="73" cy="34" rx="9" ry="27" />
      </g>
      <circle className="c" cx="42" cy="55" r="6" />
    </>
  ),
  costumes: (w) => {
    const W = w * 100;
    const colours = ['book1', 'a', 'book2', 'warm', 'b', 'a'];
    return (
      <>
        <path className="line" d={`M14 15V88M${W - 14} 15V88M6 90H22M${W - 22} 90H${W - 6}`} />
        {Array.from({ length: w * 3 }, (_, i) => {
          const x = W / 2 + (i - (w * 3 - 1) / 2) * (w === 1 ? 23 : 26);
          return <path key={i} className={colours[i]} d={`M${x - 9} 21Q${x} 28 ${x + 9} 21L${x + 13} 30L${x + 9} 40L${x + 14} 76Q${x} 82 ${x - 14} 76L${x - 9} 40L${x - 13} 30Z`} />;
        })}
        <rect className="c" x="8" y="10" width={W - 16} height="8" rx="4" />
      </>
    );
  },
  wheel: () => (
    <>
      {[0, 45, 90, 135].map((d) => <rect key={d} className="c" x="45.500" y="5" width="9" height="90" rx="4.500" transform={`rotate(${d} 50 50)`} />)}
      <path className="a" fillRule="evenodd" d="M50 17a33 33 0 1 0 .01 0ZM50 29a21 21 0 1 1 -.01 0Z" />
      <circle className="b" cx="50" cy="50" r="10" />
    </>
  ),
  medicine: () => (
    <>
      <rect className="a" x="13" y="9" width="74" height="80" rx="11" />
      <rect className="b" x="22" y="18" width="56" height="62" rx="6" />
      <path className="c" d="M43 28h14v14h14v14h-14v14h-14v-14h-14v-14h14Z" />
    </>
  ),
};

const vars = ([a, b, c]: [string, string, string]) => ({ '--oa': a, '--ob': b, '--oc': c }) as CSSProperties;
/** Two cells long, and lying down unless there is more room the other way. */
const TURNABLE: ObjectKind[] = [
  'sofa', 'bed', 'piano', 'bathtub', 'car', 'treadmill', 'deckchair', 'lifeboat', 'poolTable', 'workbench', 'sarcophagus',
];
const classOf = (kind: ObjectKind) => `obj obj-${kind}${isOccupiable(kind) ? ' open' : ''}`;

/** A piece of furniture at its place on the board, in board units (100 per cell). */
export const FurnitureShape = ({ item }: { item: Furniture }) => {
  const { kind, r, c, h, w } = item;
  const turned = TURNABLE.includes(kind) && h > w;
  return (
    <g className={classOf(kind)} style={vars(COLORS[kind])} transform={`translate(${c * 100} ${r * 100})`}>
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
  const w = kind === 'skeleton' || TURNABLE.includes(kind) ? 2 : 1;
  return (
    <svg viewBox={`0 ${w === 2 ? -50 : 0} ${w * 100} ${w * 100}`} width={size} height={size} aria-hidden="true">
      <g className={`${classOf(kind)}${w === 2 ? ' wide' : ''}`} style={vars(COLORS[kind])}>{DRAW[kind](w, 1)}</g>
    </svg>
  );
};
