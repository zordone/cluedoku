import type { ReactNode } from 'react';
import { type Person, type PersonId, VICTIM } from '../engine/types';
import { type Look, useLook } from './look';

/** Pastel per person, victim last. The same in light and dark mode. */
export const PERSON_COLORS = [
  '#f7a3b5', '#f9bd86', '#f2d873', '#a8d998', '#86d3c5', '#8fc6f3', '#a9aff6', '#d5a5ee', '#cfccd9',
];
const SKIN = ['#fbdcc4', '#e9b48f', '#f6cfae', '#b57f5c', '#fbe0cc', '#d49a72', '#8f5f45', '#f3c6a5', '#ece6ee'];
const HAIR = ['#6b4a3a', '#3f3546', '#d9a05b', '#c46f52', '#8b8396', '#4c3a34', '#e3c07a', '#7a5470', '#a9a3b5'];

/** Hair behind and in front of the head. The head is a circle at (50, 36) with radius 23. */
const HAIR_SHAPES: { back?: ReactNode; front?: ReactNode; extra?: ReactNode }[] = [
  { front: <path d="M26 35C24 10 76 8 74 35C68 27 58 24 47 25C38 25 31 28 26 35Z" /> },
  { front: <path d="M26 37C22 8 78 6 74 37C73 28 68 22 60 20C54 28 36 30 26 37Z" /> },
  {
    back: <><circle cx="27" cy="35" r="7" /><circle cx="73" cy="35" r="7" /></>,
    front: <path d="M35 49C41 43 47 45 50 47C53 45 59 43 65 49C59 53 53 51 50 50C47 51 41 53 35 49Z" />,
  },
  {
    front: <><circle cx="31" cy="23" r="9" /><circle cx="43" cy="16" r="10" /><circle cx="57" cy="16" r="10" /><circle cx="69" cy="23" r="9" /></>,
    extra: <><circle cx="41" cy="37" r="8" /><circle cx="59" cy="37" r="8" /><path d="M49 36h2" /></>,
  },
  {
    back: <path d="M23 36C20 6 80 6 77 36L80 66C70 72 30 72 20 66Z" />,
    front: <path d="M27 34C30 14 70 14 73 34C66 24 58 22 50 22C42 22 34 24 27 34Z" />,
  },
  {
    back: <circle cx="50" cy="9" r="10" />,
    front: <path d="M26 36C24 10 76 10 74 36C68 26 60 21 50 21C40 21 32 26 26 36Z" />,
  },
  {
    back: <path d="M22 38C18 6 82 6 78 38C79 48 78 54 74 58L26 58C22 54 21 48 22 38Z" />,
    front: <path d="M27 36C28 14 72 14 73 36C70 30 66 28 62 28C50 28 38 28 27 36Z" />,
  },
  {
    back: <><circle cx="18" cy="38" r="11" /><circle cx="82" cy="38" r="11" /></>,
    front: <path d="M26 36C24 9 76 9 74 36C70 26 60 24 50 16C40 24 30 26 26 36Z" />,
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
  const hair = HAIR_SHAPES[person.look];
  const dead = id === VICTIM;
  return (
    <g className="avatar">
      <g className="hair" fill={HAIR[id]}>{hair.back}</g>
      <path className="body" d={BODY[look]} fill={PERSON_COLORS[id]} />
      <circle className="skin" cx="50" cy="36" r="23" fill={SKIN[id]} />
      {look !== 'chalk' && (
        <g className="blush"><circle cx="35" cy="44" r="4.5" /><circle cx="65" cy="44" r="4.5" /></g>
      )}
      <g className="hair" fill={HAIR[id]}>{hair.front}</g>
      {dead
        ? <path className="line" d="M38 34l6 6M44 34l-6 6M56 34l6 6M62 34l-6 6M46 50q4 -4 8 0" />
        : (
          <>
            <circle className="eye" cx="41" cy="38" r="2.8" />
            <circle className="eye" cx="59" cy="38" r="2.8" />
            {person.look !== 2 && <path className="line" d="M45 47q5 5 10 0" />}
          </>
        )}
      {hair.extra && <g className="line">{hair.extra}</g>}
      <text className="initial" x="50" y="93" textAnchor="middle">{person.initial}</text>
    </g>
  );
};

export const Avatar = ({ person, id, size = 48, className }: Props) => (
  <svg className={className} viewBox="-3 -4 106 107" width={size} height={size} aria-hidden="true">
    <AvatarShape person={person} id={id} />
  </svg>
);
