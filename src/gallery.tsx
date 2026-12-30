import '@fontsource-variable/baloo-2';
import '@fontsource-variable/nunito';
import '@fontsource-variable/quicksand';
import { StrictMode, useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import './styles/base.css';
import './styles/looks.css';
import './gallery.css';
import { OCCUPIABLE, SIZES, THEMES } from './engine/scene';
import type { ObjectKind, Person } from './engine/types';
import { en } from './i18n/en';
import { hu } from './i18n/hu';
import { AvatarShape } from './icons/Avatar';
import { FurnitureShape, ObjectIcon } from './icons/Furniture';
import { LOOKS, LookContext } from './icons/look';

/** Rugs last, because they are the biggest. */
const KINDS = (Object.keys(SIZES) as ObjectKind[]).sort((a, b) => Number(a === 'rug') - Number(b === 'rug'));
const GROUPS = [
  { title: 'People can be here', kinds: KINDS.filter((k) => OCCUPIABLE.includes(k)) },
  { title: 'Nobody can be here', kinds: KINDS.filter((k) => !OCCUPIABLE.includes(k)) },
];
const PERSON: Person = { name: 'Alice', initial: 'A', pronoun: 'she', look: 0 };
const THEME_NAMES = ['light', 'dark'] as const;

/** One object in one of its sizes, on the floor of a room. */
const Tile = ({ kind, h, w, floor, person }: { kind: ObjectKind; h: number; w: number; floor: number; person: boolean }) => (
  <svg viewBox={`0 0 ${w * 100} ${h * 100}`} style={{ width: `calc(var(--cell) * ${w})` }}>
    <rect className={`floor floor-${floor}`} width={w * 100} height={h * 100} />
    <FurnitureShape item={{ kind, r: 0, c: 0, h, w }} />
    {person && <g transform="translate(5 3) scale(.9)"><AvatarShape person={PERSON} id={0} /></g>}
  </svg>
);

const Gallery = () => {
  const [look, setLook] = useState<(typeof LOOKS)[number]>('stickers');
  const [theme, setTheme] = useState<(typeof THEME_NAMES)[number]>('dark');
  const [cell, setCell] = useState(80);
  const [person, setPerson] = useState(false);
  const [rooms, setRooms] = useState(false);
  useEffect(() => {
    document.documentElement.dataset.look = look;
    document.documentElement.dataset.theme = theme;
  }, [look, theme]);
  const roomsWith = (kind: ObjectKind) => THEMES
    .map((t) => ({ theme: t.name, rooms: t.rooms.filter((r) => r.objects.includes(kind)).map((r) => r.name) }))
    .filter(({ rooms }) => rooms.length);

  return (
    <LookContext.Provider value={look}>
      <main className={`gallery${rooms ? ' detailed' : ''}`} style={{ '--cell': `${cell}px` } as React.CSSProperties}>
        <header>
          <h1>{KINDS.length} objects</h1>
          <div>{LOOKS.map((l) => <button key={l} aria-pressed={look === l} onClick={() => setLook(l)}>{en.looks[l]}</button>)}</div>
          <div>{THEME_NAMES.map((x) => <button key={x} aria-pressed={theme === x} onClick={() => setTheme(x)}>{x === 'light' ? 'Light' : 'Dark'}</button>)}</div>
          <button aria-pressed={person} onClick={() => setPerson(!person)}>With a person</button>
          <button aria-pressed={rooms} onClick={() => setRooms(!rooms)}>Where they are used</button>
          <label>Size <input type="range" min="40" max="160" value={cell} onChange={(e) => setCell(Number(e.target.value))} /></label>
        </header>
        {GROUPS.map(({ title, kinds }) => (
          <section key={title}>
            <h2>{title}</h2>
            <ul>
              {kinds.map((kind, i) => (
                <li key={kind}>
                  <div className="sizes">
                    {SIZES[kind].map(([h, w]) => (
                      <Tile key={`${h}${w}`} kind={kind} h={h} w={w} floor={i % 7} person={person && OCCUPIABLE.includes(kind)} />
                    ))}
                  </div>
                  <h3><ObjectIcon kind={kind} size={36} />{en.landmarks[kind]} · {hu.landmarks[kind]}</h3>
                  {rooms && roomsWith(kind).map((x) => <p key={x.theme}><b>{x.theme}:</b> {x.rooms.join(', ')}</p>)}
                </li>
              ))}
            </ul>
          </section>
        ))}
      </main>
    </LookContext.Provider>
  );
};

createRoot(document.getElementById('root')!).render(<StrictMode><Gallery /></StrictMode>);
