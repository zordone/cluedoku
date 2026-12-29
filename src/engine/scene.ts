import { type Cell, CELLS, N, SIDES, cellAt, colOf, neighbour, rowOf } from './grid';
import type { Rng } from './rng';
import type { Furniture, ObjectKind, Scene } from './types';

/** Things people can stand, sit or lie on. Everything else blocks its cells. */
export const OCCUPIABLE: readonly ObjectKind[] = ['chair', 'sofa', 'bed', 'rug'];
export const isOccupiable = (k: ObjectKind): boolean => OCCUPIABLE.includes(k);

/** Possible sizes as [height, width] in cells. */
const SIZES: Record<ObjectKind, [number, number][]> = {
  chair: [[1, 1]],
  sofa: [[1, 2], [2, 1]],
  bed: [[1, 2], [2, 1]],
  rug: [[2, 2], [1, 2], [2, 1], [2, 3], [3, 2]],
  table: [[1, 1], [1, 2], [2, 1]],
  bookshelf: [[1, 1], [1, 2], [2, 1]],
  plant: [[1, 1]],
  tv: [[1, 1]],
  lamp: [[1, 1]],
  stove: [[1, 1]],
  sink: [[1, 1]],
  piano: [[1, 2], [2, 1]],
  barrel: [[1, 1]],
  clock: [[1, 1]],
  statue: [[1, 1]],
  safe: [[1, 1]],
};

interface RoomType { name: string; objects: ObjectKind[] }
interface Theme { name: string; titles: string[]; rooms: RoomType[] }

/** Stored in puzzles in English. Other languages map the names, see src/i18n. */
export const THEMES: Theme[] = [
  {
    name: 'Country manor',
    titles: [
      'Murder at the Manor', 'The Last Weekend', 'A Death in the Family', 'The Cold Inheritance',
      'Blood on the Carpet', "The Butler Didn't Do It", 'Dinner Is Served Cold', 'An Invitation to Die For',
      'Last Will and Testament', 'One Nightcap Too Many', 'The Missing Heir', 'Tea with a Killer',
      'A Toast to the Departed', 'The Thirteenth Guest', 'Skeletons in the Closet', 'Old Money, Fresh Blood',
      'The Candles Went Out', 'Rest in Pieces', 'Long Live the Heir', 'Whispers in the Walls',
    ],
    rooms: [
      { name: 'Library', objects: ['bookshelf', 'chair', 'bookshelf', 'rug', 'lamp', 'table'] },
      { name: 'Kitchen', objects: ['stove', 'sink', 'table', 'chair', 'chair'] },
      { name: 'Dining room', objects: ['table', 'chair', 'chair', 'clock', 'plant', 'rug'] },
      { name: 'Bedroom', objects: ['bed', 'lamp', 'rug', 'chair', 'clock'] },
      { name: 'Study', objects: ['table', 'chair', 'safe', 'bookshelf', 'lamp'] },
      { name: 'Living room', objects: ['sofa', 'tv', 'rug', 'plant', 'lamp', 'chair'] },
      { name: 'Conservatory', objects: ['plant', 'plant', 'chair', 'statue', 'sofa'] },
      { name: 'Wine cellar', objects: ['barrel', 'barrel', 'table', 'chair'] },
      { name: 'Music room', objects: ['piano', 'chair', 'rug', 'sofa', 'statue'] },
    ],
  },
  {
    name: 'Office',
    titles: [
      'Terminated', 'The Final Meeting', 'Out of Office', 'Death by Deadline',
      'Hostile Takeover', 'Severance Package', 'The Corner Office', 'Killer Presentation', 'Permanently Offline',
      'Cut from the Budget', 'The Last Coffee Break', 'Overtime', 'Murder, Nine to Five', 'A Fatal Reply All',
      'Paper Cuts', 'Worked to Death', 'The Final Performance Review', "Two Weeks' Notice", 'Per My Last Email',
      'Team Building Gone Wrong',
    ],
    rooms: [
      { name: 'Reception', objects: ['table', 'chair', 'sofa', 'plant', 'clock'] },
      { name: 'Boardroom', objects: ['table', 'chair', 'chair', 'tv', 'clock', 'plant'] },
      { name: 'Canteen', objects: ['stove', 'sink', 'table', 'chair', 'chair'] },
      { name: 'Archive', objects: ['bookshelf', 'bookshelf', 'safe', 'lamp', 'chair'] },
      { name: "Boss's office", objects: ['table', 'chair', 'safe', 'statue', 'rug', 'plant'] },
      { name: 'Lounge', objects: ['sofa', 'tv', 'rug', 'plant', 'lamp'] },
      { name: 'Sick bay', objects: ['bed', 'sink', 'chair', 'lamp'] },
      { name: 'Storeroom', objects: ['barrel', 'safe', 'bookshelf', 'chair'] },
      { name: 'Workshop', objects: ['table', 'chair', 'lamp', 'barrel', 'rug'] },
    ],
  },
  {
    name: 'Seaside hotel',
    titles: [
      'Checked Out', 'Do Not Disturb', 'Death off Season', 'The Late Guest',
      'Room Service for One', 'No Vacancy', 'Low Tide', 'A One-Way Reservation', 'The Minibar Mystery', 'Wake-Up Call',
      'One-Star Review', 'Room with a Dead View', 'The Long Weekend', 'Buried Treasure, Buried Guest',
      'Sun, Sand and Cyanide', 'The Unpaid Bill', 'Full Board, Cold Body', 'Storm over the Bay',
      'The Lifeguard Was Late', 'Postcard from a Killer',
    ],
    rooms: [
      { name: 'Lobby', objects: ['sofa', 'plant', 'clock', 'rug', 'statue', 'table'] },
      { name: 'Bar', objects: ['barrel', 'chair', 'table', 'chair', 'piano'] },
      { name: 'Restaurant', objects: ['table', 'chair', 'chair', 'plant', 'lamp'] },
      { name: 'Kitchen', objects: ['stove', 'sink', 'barrel', 'chair'] },
      { name: 'Suite', objects: ['bed', 'tv', 'rug', 'lamp', 'sofa'] },
      { name: 'Twin room', objects: ['bed', 'bed', 'lamp', 'sink', 'chair'] },
      { name: 'Back office', objects: ['safe', 'table', 'chair', 'bookshelf'] },
      { name: 'Reading room', objects: ['bookshelf', 'chair', 'lamp', 'rug', 'clock'] },
      { name: 'Ballroom', objects: ['piano', 'rug', 'statue', 'chair', 'plant'] },
    ],
  },
];

interface Rect { r: number; c: number; h: number; w: number }

/** Split the board into rectangles, then merge a few to get L-shaped rooms. */
const generateRooms = (rng: Rng): number[] => {
  const rects: Rect[] = [{ r: 0, c: 0, h: N, w: N }];
  const target = rng.between(8, 10);
  while (rects.length < target) {
    const splittable = rects.filter((x) => x.h >= 4 || x.w >= 4);
    if (!splittable.length) break;
    const x = splittable.sort((a, b) => b.h * b.w - a.h * a.w)[rng.chance(0.75) ? 0 : rng.int(splittable.length)];
    const horizontal = x.h < 4 ? false : x.w < 4 ? true : x.h === x.w ? rng.chance(0.5) : x.h > x.w;
    const at = rng.between(2, (horizontal ? x.h : x.w) - 2);
    rects.splice(rects.indexOf(x), 1);
    if (horizontal) rects.push({ ...x, h: at }, { ...x, r: x.r + at, h: x.h - at });
    else rects.push({ ...x, w: at }, { ...x, c: x.c + at, w: x.w - at });
  }
  const roomOf = new Array<number>(CELLS).fill(0);
  rects.forEach((x, i) => {
    for (let r = x.r; r < x.r + x.h; r++) for (let c = x.c; c < x.c + x.w; c++) roomOf[cellAt(r, c)] = i;
  });

  const areaOf = (id: number) => roomOf.filter((x) => x === id).length;
  const finalCount = rng.between(6, 7);
  for (let count = rects.length; count > finalCount; count--) {
    // Merge the pair of touching rooms with the smallest combined area (with some randomness).
    const pairs = new Map<string, [number, number, number]>();
    for (let c = 0; c < CELLS; c++) {
      for (const side of ['E', 'S'] as const) {
        const n = neighbour(c, side);
        if (n < 0 || roomOf[n] === roomOf[c]) continue;
        const a = Math.min(roomOf[c], roomOf[n]);
        const b = Math.max(roomOf[c], roomOf[n]);
        const key = `${a}-${b}`;
        if (!pairs.has(key)) pairs.set(key, [a, b, areaOf(a) + areaOf(b)]);
      }
    }
    const sorted = [...pairs.values()].sort((x, y) => x[2] - y[2]);
    const [a, b] = sorted[rng.int(Math.min(4, sorted.length))];
    for (let c = 0; c < CELLS; c++) if (roomOf[c] === b) roomOf[c] = a;
  }
  // Renumber in reading order.
  const ids = new Map<number, number>();
  return roomOf.map((x) => {
    if (!ids.has(x)) ids.set(x, ids.size);
    return ids.get(x)!;
  });
};

export const furnitureCells = (f: Furniture): Cell[] => {
  const out: Cell[] = [];
  for (let r = f.r; r < f.r + f.h; r++) for (let c = f.c; c < f.c + f.w; c++) out.push(cellAt(r, c));
  return out;
};

const furnishRoom = (rng: Rng, roomOf: number[], room: number, type: RoomType, taken: Set<Cell>): Furniture[] => {
  const cells = roomOf.flatMap((x, c) => (x === room ? [c] : []));
  const placed: Furniture[] = [];
  let blocked = 0;
  let covered = 0;
  const maxBlocked = Math.max(1, Math.round(cells.length * 0.27));
  const maxCovered = Math.round(cells.length * 0.62);
  const touchesWall = (c: Cell) => SIDES.some((s) => neighbour(c, s) < 0 || roomOf[neighbour(c, s)] !== room);

  const tryPlace = (kind: ObjectKind): void => {
    for (const [h, w] of rng.shuffle(SIZES[kind])) {
      const area = h * w;
      if (covered + area > maxCovered) continue;
      if (!isOccupiable(kind) && blocked + area > maxBlocked) continue;
      const spots = cells
        .map((c): Furniture => ({ kind, r: rowOf(c), c: colOf(c), h, w }))
        .filter((f) => f.r + h <= N && f.c + w <= N
          && furnitureCells(f).every((c) => roomOf[c] === room && !taken.has(c)))
        // Never put the same kind directly next to itself: it would be hard to tell them apart.
        .filter((f) => !placed.some((p) => p.kind === kind && furnitureCells(p).some((a) =>
          furnitureCells(f).some((b) => SIDES.some((s) => neighbour(a, s) === b)))));
      if (!spots.length) continue;
      const preferred = spots.filter((f) => {
        const own = furnitureCells(f);
        if (kind === 'chair') {
          return placed.some((p) => (p.kind === 'table' || p.kind === 'piano')
            && furnitureCells(p).some((a) => SIDES.some((s) => neighbour(a, s) === own[0])));
        }
        return kind === 'rug' || kind === 'table' || own.every(touchesWall);
      });
      const f = rng.pick(preferred.length && rng.chance(0.85) ? preferred : spots);
      placed.push(f);
      furnitureCells(f).forEach((c) => taken.add(c));
      covered += area;
      if (!isOccupiable(kind)) blocked += area;
      return;
    }
  };

  // The first two objects make the room recognisable; the rest come in random order.
  type.objects.slice(0, 2).forEach(tryPlace);
  rng.shuffle(type.objects.slice(2)).forEach(tryPlace);
  return placed;
};

export const generateScene = (rng: Rng): Scene => {
  const theme = rng.pick(THEMES);
  const roomOf = generateRooms(rng);
  const count = Math.max(...roomOf) + 1;
  const types = rng.shuffle(theme.rooms).slice(0, count);
  const taken = new Set<Cell>();
  const furniture = types.flatMap((type, room) => furnishRoom(rng, roomOf, room, type, taken));

  const blocked = new Set(furniture.filter((f) => !isOccupiable(f.kind)).flatMap(furnitureCells));
  const outer = Array.from({ length: CELLS }, (_, cell) => cell).flatMap((cell) =>
    SIDES.filter((side) => neighbour(cell, side) < 0).map((side) => ({ cell, side })));
  const windows: Scene['windows'] = [];
  const windowCount = rng.between(4, 7);
  for (const w of rng.shuffle(outer)) {
    if (windows.length === windowCount) break;
    const tooClose = windows.some((x) =>
      Math.abs(rowOf(x.cell) - rowOf(w.cell)) + Math.abs(colOf(x.cell) - colOf(w.cell)) < 2);
    if (!blocked.has(w.cell) && !tooClose) windows.push(w);
  }
  return {
    theme: theme.name,
    title: rng.pick(theme.titles),
    rooms: types.map((t) => ({ name: t.name })),
    roomOf,
    furniture,
    windows,
  };
};
