import type { ReactNode } from 'react';
import { type Person, type PersonId, VICTIM } from '../engine/types';
import { type Look, useLook } from './look';

/** Pastel per person, victim last. The same in light and dark mode. */
export const PERSON_COLORS = [
  '#f7a3b5', '#f9bd86', '#f2d873', '#a8d998', '#86d3c5', '#8fc6f3', '#a9aff6', '#d5a5ee', '#cfccd9',
];
const SKIN = ['#fbdcc4', '#e9b48f', '#f6cfae', '#b57f5c', '#fbe0cc', '#d49a72', '#8f5f45', '#f3c6a5', '#ece6ee'];
const HAIR = ['#6b4a3a', '#3f3546', '#d9a05b', '#c46f52', '#8b8396', '#4c3a34', '#e3c07a', '#7a5470', '#a9a3b5'];

interface Style {
  /** Only shown in the gallery. */
  name: string;
  /** Hair behind the head and body, and hair in front of the head. */
  back?: ReactNode;
  front?: ReactNode;
  /** In the colour of their clothes. Goes on top of the hair, and `band` on top of that, in the colour of the hair. */
  hat?: ReactNode;
  band?: ReactNode;
  /** Lines over the face, like glasses. */
  extra?: ReactNode;
  /** The mouth is hidden behind a moustache. */
  noMouth?: boolean;
}

const GLASSES = <><circle cx="41" cy="37" r="8" /><circle cx="59" cy="37" r="8" /><path d="M49 36h2" /></>;
const MOUSTACHE = <path d="M35 49C41 43 47 45 50 47C53 45 59 43 65 49C59 53 53 51 50 50C47 51 41 53 35 49Z" />;

/**
 * `Person.look` is an index into this, and saved games keep it: only add to the end. LOOKS in generate.ts has who can get which.
 * The head is a circle at (50, 36) with radius 23, and nothing may go above y = -3.
 */
export const STYLES: readonly Style[] = [
  { name: 'Short hair', front: <path d="M26 35C24 10 76 8 74 35C68 27 58 24 47 25C38 25 31 28 26 35Z" /> },
  { name: 'Side parting', front: <path d="M26 37C22 8 78 6 74 37C73 28 68 22 60 20C54 28 36 30 26 37Z" /> },
  {
    name: 'Bald, moustache', noMouth: true,
    back: <><circle cx="27" cy="35" r="7" /><circle cx="73" cy="35" r="7" /></>,
    front: MOUSTACHE,
  },
  {
    name: 'Curls, glasses',
    front: <><circle cx="31" cy="23" r="9" /><circle cx="43" cy="16" r="10" /><circle cx="57" cy="16" r="10" /><circle cx="69" cy="23" r="9" /></>,
    extra: GLASSES,
  },
  {
    name: 'Long hair',
    back: <path d="M23 36C20 6 80 6 77 36L80 66C70 72 30 72 20 66Z" />,
    front: <path d="M27 34C30 14 70 14 73 34C66 24 58 22 50 22C42 22 34 24 27 34Z" />,
  },
  {
    name: 'Bun on top',
    back: <circle cx="50" cy="9" r="10" />,
    front: <path d="M26 36C24 10 76 10 74 36C68 26 60 21 50 21C40 21 32 26 26 36Z" />,
  },
  {
    name: 'Bob',
    back: <path d="M22 38C18 6 82 6 78 38C79 48 78 54 74 58L26 58C22 54 21 48 22 38Z" />,
    front: <path d="M27 36C28 14 72 14 73 36C70 30 66 28 62 28C50 28 38 28 27 36Z" />,
  },
  {
    name: 'Two buns',
    back: <><circle cx="18" cy="38" r="11" /><circle cx="82" cy="38" r="11" /></>,
    front: <path d="M26 36C24 9 76 9 74 36C70 26 60 24 50 16C40 24 30 26 26 36Z" />,
  },
  {
    name: 'Full beard',
    front: (
      <>
        <path d="M26 34C24 9 76 9 74 34C69 26 62 22 54 23C44 24 33 25 26 34Z" />
        {/* The hole is for the mouth. */}
        <path fillRule="evenodd" d="M26 36C25 54 36 65 50 65C64 65 75 54 74 36C71 45 66 46 60 44C56 42 53 43 50 44C47 43 44 42 40 44C34 46 29 45 26 36ZM42 50a8 5 0 1 0 16 0a8 5 0 1 0-16 0Z" />
      </>
    ),
  },
  {
    name: 'Fedora',
    front: <path d="M27 40C25 30 27 24 32 20H68C73 24 75 30 73 40C70 35 69 31 68 27H32C31 31 30 35 27 40Z" />,
    hat: <><path d="M29 24C28 9 33 1 41 2C45 2 47 5 50 5C53 5 55 2 59 2C67 1 72 9 71 24Z" /><path d="M12 23C26 19 74 19 88 23C91 30 70 32 50 32C30 32 9 30 12 23Z" /></>,
    band: <path d="M29.5 13C42 15.5 58 15.5 70.5 13L71 20.5C58 19.5 42 19.5 29 20.5Z" />,
  },
  {
    name: 'Flat cap, moustache', noMouth: true,
    front: <><path d="M27 41C25 31 27 25 32 21H68C73 25 75 31 73 41C70 36 69 32 68 28H32C31 32 30 36 27 41Z" />{MOUSTACHE}</>,
    hat: <><path d="M46 5a4 3 0 0 1 8 0Z" /><path d="M21 27C9 15 28 4 50 4C72 4 91 15 79 27C62 22 38 22 21 27Z" /><path d="M43 5C37 10 35 16 35 22M57 5C63 10 65 16 65 22" /><path d="M30 24C42 19 58 19 70 24C75 31 68 32 62 30C54 28 46 28 38 30C32 32 25 31 30 24Z" /></>,
  },
  { name: 'Spiky hair', front: <path d="M26 36L20 23L30 23L27 9L39 14L44 0L52 11L62 1L64 14L76 10L71 23L80 25L74 36C71 30 68 28 64 26L58 30L52 25L45 30L39 25L33 30Z" /> },
  {
    name: 'Bald on top, glasses',
    back: <><circle cx="26" cy="31" r="8" /><circle cx="74" cy="31" r="8" /><circle cx="25" cy="42" r="7" /><circle cx="75" cy="42" r="7" /></>,
    extra: GLASSES,
  },
  {
    name: 'Top hat, monocle',
    front: <path d="M27 40C25 30 27 24 32 20H68C73 24 75 30 73 40C70 35 69 31 68 27H32C31 31 30 35 27 40Z" />,
    hat: <><path d="M33 23L30 0C42-3 58-3 70 0L67 23Z" /><path d="M15 22C28 19 72 19 85 22C89 29 68 31 50 31C32 31 11 29 15 22Z" /></>,
    band: <path d="M31.5 12C43 14.5 57 14.5 68.5 12L67.5 20C57 19 43 19 32.5 20Z" />,
    extra: <><circle cx="59" cy="38" r="8" /><path d="M66 42C70 47 70 53 67 59" /></>,
  },
  {
    name: 'Ponytail',
    back: <path d="M60 14C76 0 98 14 92 34C90 44 93 50 97 54C86 58 76 50 77 38C78 28 74 22 62 22Z" />,
    front: <path d="M26 36C24 9 76 9 74 36C71 27 65 22 57 19C52 26 38 28 26 36Z" />,
  },
  {
    name: 'Braids',
    back: (
      <>
        <path d="M26 28L14 44L26 54ZM74 28L86 44L74 54Z" />
        <circle cx="20" cy="46" r="8.5" /><circle cx="80" cy="46" r="8.5" />
        <circle cx="15" cy="58" r="8" /><circle cx="85" cy="58" r="8" />
        <circle cx="10" cy="69" r="7" /><circle cx="90" cy="69" r="7" />
      </>
    ),
    front: <path d="M26 37C23 9 77 9 74 37C71 27 62 22 50 14C38 22 29 27 26 37Z" />,
  },
  {
    name: 'Sun hat',
    back: <path d="M25 26C20 40 22 54 18 66C30 72 70 72 82 66C78 54 80 40 75 26Z" />,
    front: <path d="M27 38C26 24 34 20 50 20C66 20 74 24 73 38C69 31 60 28 50 28C40 28 31 31 27 38Z" />,
    hat: <><path d="M29 20C29 4 38-1 50-1C62-1 71 4 71 20Z" /><path d="M1 28C10 13 32 14 50 14C68 14 90 13 99 28C84 34 68 29 50 29C32 29 16 34 1 28Z" /></>,
    band: <path d="M30 8C42 11 58 11 70 8L71 15.5C58 17 42 17 29 15.5Z" />,
  },
  {
    name: 'Big curls, headband',
    back: (
      <path d="M50-1C58-3 66 1 68 6C77 5 84 13 82 21C90 26 90 37 84 41C87 50 80 58 71 56H29C20 58 13 50 16 41C10 37 10 26 18 21C16 13 23 5 32 6C34 1 42-3 50-1Z" />
    ),
    front: <path d="M28 30C32 14 68 14 72 30C64 24 58 22 50 22C42 22 36 24 28 30Z" />,
    hat: <path d="M27 24C34 10 66 10 73 24L74 32C66 18 34 18 26 32Z" />,
  },
  {
    name: 'Beret',
    back: <path d="M24 30C18 38 24 44 19 51C17 57 22 62 28 60H72C78 62 83 57 81 51C76 44 82 38 76 30Z" />,
    front: <path d="M27 38C26 24 34 18 50 18C66 18 74 24 73 38C70 32 64 28 58 26C50 32 36 30 27 38Z" />,
    hat: <><path d="M55 4C54 1 56-2 59-2" /><path d="M24 24C8 16 26 2 50 2C72 2 88 10 79 22C76 26 72 25 68 23C54 19 40 20 24 24Z" /></>,
  },
  {
    name: 'Pixie cut, glasses',
    front: <path d="M28 47C10 14 36 5 52 5C78 5 86 24 72 47C73 38 72 32 68 27C60 29 48 25 42 18C42 26 36 30 31 31C28 36 28 42 28 47Z" />,
    extra: <><path d="M31 33C37 32 45 32 48 34C49 42 45 45 40 45C34 45 32 40 31 33Z" /><path d="M69 33C63 32 55 32 52 34C51 42 55 45 60 45C66 45 68 40 69 33ZM48 35h4" /></>,
  },
];

const BODY: Record<Look, string> = {
  // A jelly-bean block
  stickers: 'M14 97C10 70 18 57 34 57L66 57C82 57 90 70 86 97Z',
  // Stepped, like a sprite
  arcade: 'M10 98V74H18V66H26V58H74V66H82V74H90V98Z',
  // A gumdrop
  candy: 'M10 92C10 66 26 55 50 55C74 55 90 66 90 92Q90 99 82 99H18Q10 99 10 92Z',
  // Drawn in one go, not quite straight
  chalk: 'M12 97C13 78 17 63 33 58C45 56 58 56 68 59C82 64 86 80 89 96C62 99 38 98 12 97Z',
  // Cut out of felt
  felt: 'M16 98C8 84 14 62 30 58H70C86 62 92 84 84 98Z',
  // A cloak with a ragged hem
  haunted: 'M8 100C14 84 18 66 34 57L50 62L66 57C82 66 86 84 92 100L78 95L64 100L50 95L36 100L22 95Z',
};

interface Props { person: Person; id: PersonId; size?: number | string; className?: string }

/** The contents only, in a 100×100 box, for use inside another SVG. */
export const AvatarShape = ({ person, id }: Pick<Props, 'person' | 'id'>) => {
  const look = useLook();
  const style = STYLES[person.look];
  const dead = id === VICTIM;
  return (
    <g className="avatar">
      <g className="hair" fill={HAIR[id]}>{style.back}</g>
      <path className="body" d={BODY[look]} fill={PERSON_COLORS[id]} />
      <circle className="skin" cx="50" cy="36" r="23" fill={SKIN[id]} />
      {look !== 'chalk' && (
        <g className="blush"><circle cx="35" cy="44" r="4.5" /><circle cx="65" cy="44" r="4.5" /></g>
      )}
      <g className="hair" fill={HAIR[id]}>{style.front}</g>
      {style.hat && <g className="hat" fill={PERSON_COLORS[id]}>{style.hat}</g>}
      {style.band && <g className="hair" fill={HAIR[id]}>{style.band}</g>}
      {dead
        ? <path className="line" d="M38 34l6 6M44 34l-6 6M56 34l6 6M62 34l-6 6M46 50q4 -4 8 0" />
        : (
          <>
            <circle className="eye" cx="41" cy="38" r="2.8" />
            <circle className="eye" cx="59" cy="38" r="2.8" />
            {!style.noMouth && <path className="line" d="M45 47q5 5 10 0" />}
          </>
        )}
      {style.extra && <g className="line">{style.extra}</g>}
      <text className="initial" x="50" y="93" textAnchor="middle">{person.initial}</text>
    </g>
  );
};

export const Avatar = ({ person, id, size = 48, className }: Props) => (
  <svg className={className} viewBox="-3 -4 106 107" width={size} height={size} aria-hidden="true">
    <AvatarShape person={person} id={id} />
  </svg>
);
