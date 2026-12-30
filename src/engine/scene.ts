import { type Cell, CELLS, N, SIDES, cellAt, colOf, neighbour, rowOf } from './grid';
import type { Rng } from './rng';
import type { Furniture, ObjectKind, Scene } from './types';

/** Things people can stand, sit or lie on, or in. Everything else blocks its cells. */
export const OCCUPIABLE: readonly ObjectKind[] = [
  'chair', 'sofa', 'bed', 'rug', 'bathtub', 'toilet', 'car', 'treadmill', 'deckchair', 'rockingHorse', 'lifeboat', 'wheelchair',
];
export const isOccupiable = (k: ObjectKind): boolean => OCCUPIABLE.includes(k);

/** Fine anywhere in a room. Everything else looks best at a wall. */
const CENTRAL: readonly ObjectKind[] = [
  'rug', 'table', 'car', 'treadmill', 'deckchair', 'rockingHorse', 'lifeboat', 'wheelchair',
  'poolTable', 'fountain', 'telescope', 'sarcophagus', 'skeleton', 'spotlight', 'wheel',
];

/** Possible sizes as [height, width] in cells. */
export const SIZES: Record<ObjectKind, [number, number][]> = {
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
  bathtub: [[1, 2], [2, 1]],
  toilet: [[1, 1]],
  car: [[1, 2], [2, 1]],
  treadmill: [[1, 2], [2, 1]],
  deckchair: [[1, 2], [2, 1]],
  rockingHorse: [[1, 1]],
  lifeboat: [[1, 2], [2, 1]],
  wheelchair: [[1, 1]],
  washer: [[1, 1]],
  fridge: [[1, 1]],
  fireplace: [[1, 1], [1, 2]],
  poolTable: [[1, 2], [2, 1]],
  chest: [[1, 1]],
  armour: [[1, 1]],
  workbench: [[1, 2], [2, 1]],
  aquarium: [[1, 1], [1, 2]],
  fountain: [[1, 1]],
  telescope: [[1, 1]],
  sarcophagus: [[1, 2], [2, 1]],
  skeleton: [[1, 2]],
  spotlight: [[1, 1]],
  costumes: [[1, 1], [1, 2]],
  wheel: [[1, 1]],
  medicine: [[1, 1]],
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
      { name: 'Library', objects: ['bookshelf', 'chair', 'bookshelf', 'rug', 'lamp', 'table', 'fireplace'] },
      { name: 'Kitchen', objects: ['stove', 'sink', 'table', 'chair', 'chair', 'fridge'] },
      { name: 'Dining room', objects: ['table', 'chair', 'chair', 'clock', 'plant', 'rug'] },
      { name: 'Bedroom', objects: ['bed', 'lamp', 'rug', 'chair', 'clock'] },
      { name: 'Study', objects: ['table', 'chair', 'safe', 'bookshelf', 'lamp'] },
      { name: 'Living room', objects: ['sofa', 'fireplace', 'tv', 'rug', 'plant', 'lamp', 'chair'] },
      { name: 'Conservatory', objects: ['plant', 'plant', 'chair', 'statue', 'sofa'] },
      { name: 'Wine cellar', objects: ['barrel', 'barrel', 'table', 'chair'] },
      { name: 'Music room', objects: ['piano', 'chair', 'rug', 'sofa', 'statue'] },
      { name: 'Bathroom', objects: ['bathtub', 'sink', 'toilet', 'rug', 'plant'] },
      { name: 'Garage', objects: ['car', 'workbench', 'barrel', 'chair', 'lamp'] },
      { name: 'Laundry', objects: ['washer', 'sink', 'table', 'washer', 'chair'] },
      { name: 'Games room', objects: ['poolTable', 'sofa', 'chair', 'fireplace', 'clock', 'lamp'] },
      { name: 'Attic', objects: ['chest', 'rockingHorse', 'barrel', 'lamp', 'chair', 'rug'] },
      { name: 'Armoury', objects: ['armour', 'chest', 'armour', 'rug', 'chair', 'statue'] },
      { name: 'Observatory', objects: ['telescope', 'chair', 'table', 'bookshelf', 'rug'] },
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
      { name: 'Canteen', objects: ['stove', 'table', 'chair', 'sink', 'chair', 'fridge'] },
      { name: 'Archive', objects: ['bookshelf', 'bookshelf', 'safe', 'lamp', 'chair'] },
      { name: "Boss's office", objects: ['table', 'chair', 'safe', 'statue', 'rug', 'plant'] },
      { name: 'Lounge', objects: ['sofa', 'tv', 'poolTable', 'rug', 'plant', 'lamp'] },
      { name: 'Sick bay', objects: ['bed', 'medicine', 'sink', 'chair', 'lamp'] },
      { name: 'Storeroom', objects: ['barrel', 'safe', 'bookshelf', 'chair'] },
      { name: 'Workshop', objects: ['workbench', 'chair', 'lamp', 'barrel', 'table'] },
      { name: 'Restroom', objects: ['toilet', 'sink', 'toilet', 'plant'] },
      { name: 'Garage', objects: ['car', 'workbench', 'car', 'barrel', 'chair'] },
      { name: 'Break room', objects: ['fridge', 'table', 'chair', 'sofa', 'aquarium', 'plant'] },
      { name: 'Gym', objects: ['treadmill', 'treadmill', 'chair', 'tv', 'sink', 'plant'] },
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
      { name: 'Lobby', objects: ['sofa', 'plant', 'clock', 'rug', 'statue', 'table', 'aquarium'] },
      { name: 'Bar', objects: ['barrel', 'chair', 'table', 'chair', 'piano'] },
      { name: 'Restaurant', objects: ['table', 'chair', 'chair', 'plant', 'lamp'] },
      { name: 'Kitchen', objects: ['stove', 'fridge', 'sink', 'barrel', 'chair'] },
      { name: 'Suite', objects: ['bed', 'tv', 'rug', 'lamp', 'sofa'] },
      { name: 'Twin room', objects: ['bed', 'bed', 'lamp', 'sink', 'chair'] },
      { name: 'Back office', objects: ['safe', 'table', 'chair', 'bookshelf'] },
      { name: 'Reading room', objects: ['bookshelf', 'chair', 'lamp', 'rug', 'clock'] },
      { name: 'Ballroom', objects: ['piano', 'rug', 'statue', 'chair', 'plant'] },
      { name: 'Bathroom', objects: ['bathtub', 'toilet', 'sink', 'plant', 'rug'] },
      { name: 'Spa', objects: ['bathtub', 'deckchair', 'plant', 'aquarium', 'deckchair'] },
      { name: 'Gym', objects: ['treadmill', 'treadmill', 'chair', 'tv', 'plant'] },
      { name: 'Laundry', objects: ['washer', 'washer', 'sink', 'table', 'chair'] },
      { name: 'Terrace', objects: ['deckchair', 'fountain', 'deckchair', 'plant', 'table', 'chair'] },
      { name: 'Garage', objects: ['car', 'workbench', 'car', 'barrel', 'chair'] },
    ],
  },
  {
    name: 'Museum',
    titles: [
      'The Final Exhibit', 'Last Night at the Museum', "The Mummy's Alibi", 'Please Do Not Touch the Body',
      'Dead as a Dinosaur', 'The Stolen Sarcophagus', 'Ancient History', 'The Curator Knew Too Much',
      'Murder, Circa Midnight', 'Priceless and Lifeless', 'Closed for Investigation', 'Bones of Contention',
      'The Forged Masterpiece', 'Still Life with Corpse', 'The Last Guided Tour', 'Relics and Regrets',
      'Curse of the Gift Shop', 'Behind the Glass', 'The Fossil Files', 'Extinct',
    ],
    rooms: [
      { name: 'Egyptian hall', objects: ['sarcophagus', 'statue', 'chest', 'sarcophagus', 'lamp', 'rug'] },
      { name: 'Dinosaur hall', objects: ['skeleton', 'plant', 'skeleton', 'chair', 'lamp', 'rug'] },
      { name: 'Armoury', objects: ['armour', 'chest', 'armour', 'rug', 'chair', 'clock'] },
      { name: 'Ocean hall', objects: ['aquarium', 'lifeboat', 'wheel', 'sofa', 'chest'] },
      { name: 'Sculpture hall', objects: ['statue', 'sofa', 'statue', 'rug', 'fountain'] },
      { name: 'Planetarium', objects: ['telescope', 'chair', 'rug', 'lamp', 'telescope', 'sofa'] },
      { name: 'Vault', objects: ['safe', 'chest', 'safe', 'table', 'chair'] },
      { name: 'Gift shop', objects: ['bookshelf', 'table', 'clock', 'rockingHorse', 'plant', 'chair'] },
      { name: 'Entrance hall', objects: ['fountain', 'sofa', 'plant', 'rug', 'table'] },
      { name: 'Café', objects: ['table', 'chair', 'fridge', 'chair', 'sink', 'plant'] },
      { name: 'Workshop', objects: ['workbench', 'chair', 'lamp', 'statue', 'barrel'] },
      { name: 'Archive', objects: ['bookshelf', 'table', 'bookshelf', 'safe', 'chair', 'lamp'] },
      { name: 'Restroom', objects: ['toilet', 'sink', 'toilet', 'plant'] },
    ],
  },
  {
    name: 'Theatre',
    titles: [
      'Curtains', 'The Final Act', 'Break a Leg', 'Death in the Third Act', 'Exit, Stage Left',
      'The Understudy Did It', 'A Standing Ovation for Murder', 'Dress Rehearsal for Death',
      'The Show Must Not Go On', 'Killer Reviews', 'Dying for Applause', 'The Phantom of the Box Office',
      'Trouble in the Front Row', 'The Prompter Fell Silent', 'A Tragedy in One Act', 'Spotlight on a Killer',
      'Lights Out at Intermission', 'The Last Curtain Call', 'Not in the Script', 'Much Ado About Murder',
    ],
    rooms: [
      { name: 'Stage', objects: ['spotlight', 'piano', 'spotlight', 'chair', 'rug', 'statue'] },
      { name: 'Auditorium', objects: ['chair', 'chair', 'sofa', 'spotlight', 'chair', 'chair'] },
      { name: 'Dressing room', objects: ['costumes', 'sofa', 'table', 'chair', 'lamp'] },
      { name: 'Costume room', objects: ['costumes', 'washer', 'costumes', 'table', 'chair'] },
      { name: 'Prop room', objects: ['chest', 'armour', 'rockingHorse', 'statue', 'wheel', 'barrel'] },
      { name: 'Box office', objects: ['table', 'safe', 'chair', 'clock', 'plant'] },
      { name: 'Foyer', objects: ['sofa', 'fountain', 'plant', 'rug', 'clock', 'statue'] },
      { name: 'Orchestra pit', objects: ['piano', 'chair', 'chair', 'lamp', 'chair'] },
      { name: 'Workshop', objects: ['workbench', 'barrel', 'lamp', 'chair', 'spotlight'] },
      { name: "Director's office", objects: ['table', 'chair', 'bookshelf', 'sofa', 'safe', 'lamp'] },
      { name: 'Bar', objects: ['barrel', 'table', 'chair', 'fridge', 'chair'] },
      { name: 'Restroom', objects: ['toilet', 'sink', 'toilet', 'plant'] },
    ],
  },
  {
    name: 'Cruise ship',
    titles: [
      'Man Overboard', 'Dead in the Water', 'The Last Port of Call', 'Murder on the High Seas', 'Dead Calm',
      'Bon Voyage, Goodbye', "The Captain's Last Dinner", 'One-Way Cruise', 'Anchors and Alibis',
      'All Hands on Deck, Minus One', 'Murder at the Midnight Buffet', 'Walking the Plank', 'Rough Waters',
      'Sunk without a Trace', 'Lost at Sea', 'S.O.S.', 'Knots and Motives', "The Stowaway's Secret",
      'Ship of Suspects', 'Below Deck, Below Ground',
    ],
    rooms: [
      { name: 'Bridge', objects: ['wheel', 'telescope', 'chair', 'table', 'clock'] },
      { name: "Captain's cabin", objects: ['bed', 'chest', 'table', 'chair', 'safe', 'rug'] },
      { name: 'Guest cabin', objects: ['bed', 'tv', 'lamp', 'chair', 'rug'] },
      { name: 'Engine room', objects: ['barrel', 'workbench', 'barrel', 'lamp', 'chair'] },
      { name: 'Sun deck', objects: ['deckchair', 'plant', 'deckchair', 'table', 'fountain', 'chair'] },
      { name: 'Boat deck', objects: ['lifeboat', 'barrel', 'lifeboat', 'deckchair', 'telescope'] },
      { name: 'Casino', objects: ['poolTable', 'table', 'chair', 'chair', 'safe', 'rug'] },
      { name: 'Galley', objects: ['stove', 'fridge', 'sink', 'table', 'barrel'] },
      { name: 'Dining room', objects: ['table', 'chair', 'aquarium', 'chair', 'plant', 'lamp'] },
      { name: 'Ballroom', objects: ['piano', 'rug', 'statue', 'chair', 'spotlight', 'plant'] },
      { name: 'Spa', objects: ['bathtub', 'deckchair', 'plant', 'aquarium', 'deckchair'] },
      { name: 'Gym', objects: ['treadmill', 'treadmill', 'chair', 'tv', 'plant'] },
      { name: 'Laundry', objects: ['washer', 'washer', 'sink', 'table', 'chair'] },
    ],
  },
  {
    name: 'Hospital',
    titles: [
      'Flatline', 'Time of Death', 'Critical Condition', 'The Wrong Prescription', 'A Lethal Dose',
      'Take Two Before Dying', 'The Doctor Will Kill You Now', 'Bedside Murders', 'Visiting Hours Are Over',
      'The Night Shift', 'The Last Check-Up', 'Under the Knife', 'A Second Opinion', 'Post-Mortem',
      'The Impatient Patient', 'Malpractice', 'No Pulse, No Problem', 'Discharged for Good', 'Code Red',
      'The Cure Was Worse',
    ],
    rooms: [
      { name: 'Ward', objects: ['bed', 'lamp', 'bed', 'chair', 'tv', 'medicine'] },
      { name: 'Operating room', objects: ['bed', 'medicine', 'lamp', 'sink', 'table'] },
      { name: 'X-ray room', objects: ['bed', 'tv', 'chair', 'lamp'] },
      { name: 'Pharmacy', objects: ['medicine', 'table', 'medicine', 'safe', 'bookshelf', 'chair'] },
      { name: 'Waiting room', objects: ['chair', 'aquarium', 'chair', 'plant', 'tv', 'sofa'] },
      { name: 'Reception', objects: ['table', 'chair', 'wheelchair', 'clock', 'plant'] },
      { name: 'Laboratory', objects: ['table', 'fridge', 'chair', 'sink', 'medicine'] },
      { name: "Doctor's office", objects: ['table', 'chair', 'bookshelf', 'bed', 'medicine'] },
      { name: 'Therapy room', objects: ['treadmill', 'wheelchair', 'bathtub', 'plant', 'rug'] },
      { name: 'Ambulance bay', objects: ['car', 'wheelchair', 'barrel', 'car', 'medicine'] },
      { name: 'Morgue', objects: ['bed', 'fridge', 'sink', 'bed', 'lamp'] },
      { name: 'Canteen', objects: ['stove', 'table', 'chair', 'fridge', 'chair', 'sink'] },
      { name: 'Laundry', objects: ['washer', 'washer', 'sink', 'table', 'chair'] },
      { name: 'Restroom', objects: ['toilet', 'sink', 'toilet', 'wheelchair', 'plant'] },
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
        return CENTRAL.includes(kind) || own.every(touchesWall);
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
