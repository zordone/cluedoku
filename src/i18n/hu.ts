import type { Axis, Plain, Said, WhatIf, Why } from '../engine/hints';
import { type Direction, type Landmark, type ObjectKind, type Person, type PersonId, type Puzzle, type Scene, type Statement } from '../engine/types';
import type { Text } from './en';
import { inReadingOrder } from './order';

/** Hungarian names with the same initials. */
export const NAMES: Record<string, string> = {
  Arthur: 'Aladár', Albert: 'Attila', Angus: 'András', Agatha: 'Ágnes', Alice: 'Anna', Audrey: 'Andrea',
  Bernard: 'Béla', Boris: 'Barnabás', Basil: 'Balázs', Beatrice: 'Beáta', Bella: 'Barbara', Bridget: 'Brigitta',
  Conrad: 'Csaba', Cecil: 'Cirill', Cedric: 'Cézár', Clara: 'Cintia', Celeste: 'Csilla', Cora: 'Cecília',
  Desmond: 'Dezső', Duncan: 'Dénes', Dexter: 'Dávid', Daphne: 'Dalma', Dorothy: 'Dóra', Delia: 'Diána',
  Edgar: 'Ernő', Edmund: 'Ede', Elliot: 'Endre', Edith: 'Edit', Eleanor: 'Erika', Esther: 'Eszter',
  Felix: 'Ferenc', Franklin: 'Frigyes', Fergus: 'Fülöp', Florence: 'Flóra', Fiona: 'Fanni', Frida: 'Felícia',
  Gilbert: 'Géza', George: 'Gábor', Gordon: 'Gergő', Greta: 'Gréta', Gloria: 'Gizella', Gwen: 'Gabriella',
  Horace: 'Henrik', Hugo: 'Hugó', Humphrey: 'Hunor', Harriet: 'Hajnalka', Hazel: 'Hanna', Helena: 'Helga',
  Victor: 'Viktor', Vincent: 'Vince', Virgil: 'Vilmos', Victoria: 'Viktória', Violet: 'Viola', Vera: 'Vera',
};

/** Name, and the form that means "in the ...". */
export const ROOMS: Record<string, [name: string, inside: string]> = {
  Library: ['Könyvtár', 'könyvtárban'],
  Kitchen: ['Konyha', 'konyhában'],
  'Dining room': ['Ebédlő', 'ebédlőben'],
  Bedroom: ['Hálószoba', 'hálószobában'],
  Study: ['Dolgozószoba', 'dolgozószobában'],
  'Living room': ['Nappali', 'nappaliban'],
  Conservatory: ['Télikert', 'télikertben'],
  'Wine cellar': ['Borospince', 'borospincében'],
  'Music room': ['Zeneszoba', 'zeneszobában'],
  Reception: ['Recepció', 'recepción'],
  Boardroom: ['Tárgyaló', 'tárgyalóban'],
  Canteen: ['Étkezde', 'étkezdében'],
  Archive: ['Irattár', 'irattárban'],
  "Boss's office": ['Főnöki iroda', 'főnöki irodában'],
  Lounge: ['Pihenő', 'pihenőben'],
  'Sick bay': ['Betegszoba', 'betegszobában'],
  Storeroom: ['Raktár', 'raktárban'],
  Workshop: ['Műhely', 'műhelyben'],
  Lobby: ['Előcsarnok', 'előcsarnokban'],
  Bar: ['Bár', 'bárban'],
  Restaurant: ['Étterem', 'étteremben'],
  Suite: ['Lakosztály', 'lakosztályban'],
  'Twin room': ['Kétágyas szoba', 'kétágyas szobában'],
  'Back office': ['Hátsó iroda', 'hátsó irodában'],
  'Reading room': ['Olvasóterem', 'olvasóteremben'],
  Ballroom: ['Bálterem', 'bálteremben'],
  Bathroom: ['Fürdőszoba', 'fürdőszobában'],
  Garage: ['Garázs', 'garázsban'],
  Laundry: ['Mosókonyha', 'mosókonyhában'],
  'Games room': ['Játékszoba', 'játékszobában'],
  Attic: ['Padlás', 'padláson'],
  Armoury: ['Fegyverterem', 'fegyverteremben'],
  Observatory: ['Csillagvizsgáló', 'csillagvizsgálóban'],
  Restroom: ['Mosdó', 'mosdóban'],
  'Break room': ['Teakonyha', 'teakonyhában'],
  Gym: ['Edzőterem', 'edzőteremben'],
  Spa: ['Fürdő', 'fürdőben'],
  Terrace: ['Terasz', 'teraszon'],
  'Egyptian hall': ['Egyiptomi terem', 'egyiptomi teremben'],
  'Dinosaur hall': ['Dínóterem', 'dínóteremben'],
  'Ocean hall': ['Óceánterem', 'óceánteremben'],
  'Sculpture hall': ['Szoborterem', 'szoborteremben'],
  Planetarium: ['Planetárium', 'planetáriumban'],
  Vault: ['Páncélterem', 'páncélteremben'],
  'Gift shop': ['Ajándékbolt', 'ajándékboltban'],
  'Entrance hall': ['Bejárat', 'bejáratnál'],
  'Café': ['Kávézó', 'kávézóban'],
  Stage: ['Színpad', 'színpadon'],
  Auditorium: ['Nézőtér', 'nézőtéren'],
  'Dressing room': ['Öltöző', 'öltözőben'],
  'Costume room': ['Jelmeztár', 'jelmeztárban'],
  'Prop room': ['Kelléktár', 'kelléktárban'],
  'Box office': ['Jegypénztár', 'jegypénztárban'],
  Foyer: ['Előtér', 'előtérben'],
  'Orchestra pit': ['Zenekari árok', 'zenekari árokban'],
  "Director's office": ['Igazgatói iroda', 'igazgatói irodában'],
  Bridge: ['Parancsnoki híd', 'parancsnoki hídon'],
  "Captain's cabin": ['Kapitányi kabin', 'kapitányi kabinban'],
  'Guest cabin': ['Utaskabin', 'utaskabinban'],
  'Engine room': ['Gépház', 'gépházban'],
  'Sun deck': ['Napozófedélzet', 'napozófedélzeten'],
  'Boat deck': ['Csónakfedélzet', 'csónakfedélzeten'],
  Casino: ['Kaszinó', 'kaszinóban'],
  Galley: ['Hajókonyha', 'hajókonyhában'],
  Ward: ['Kórterem', 'kórteremben'],
  'Operating room': ['Műtő', 'műtőben'],
  'X-ray room': ['Röntgen', 'röntgenben'],
  Pharmacy: ['Gyógyszertár', 'gyógyszertárban'],
  'Waiting room': ['Váró', 'váróban'],
  Laboratory: ['Labor', 'laborban'],
  "Doctor's office": ['Rendelő', 'rendelőben'],
  'Therapy room': ['Gyógytorna', 'gyógytornán'],
  'Ambulance bay': ['Mentőgarázs', 'mentőgarázsban'],
  Morgue: ['Hullaház', 'hullaházban'],
};

export const TITLES: Record<string, string> = {
  'Murder at the Manor': 'Gyilkosság az udvarházban',
  'The Last Weekend': 'Az utolsó hétvége',
  'A Death in the Family': '' +
    'Haláleset a családban',
  'The Cold Inheritance': 'A hideg örökség',
  Terminated: 'Végleges felmondás',
  'The Final Meeting': 'Az utolsó értekezlet',
  'Out of Office': 'Házon kívül',
  'Death by Deadline': 'Halálos határidő',
  'Checked Out': 'Végső kijelentkezés',
  'Do Not Disturb': 'Ne zavarjanak!',
  'Death off Season': 'Halál holtszezonban',
  'The Late Guest': 'A néhai vendég',
  'Blood on the Carpet': 'Vér a szőnyegen',
  "The Butler Didn't Do It": 'Nem a komornyik volt',
  'Dinner Is Served Cold': 'Hidegen tálalva',
  'An Invitation to Die For': 'Halálosan jó meghívás',
  'Last Will and Testament': 'Végakarat',
  'One Nightcap Too Many': 'Az utolsó pohár',
  'The Missing Heir': 'Az eltűnt örökös',
  'Tea with a Killer': 'Tea a gyilkossal',
  'A Toast to the Departed': 'Pohárköszöntő az elhunytra',
  'The Thirteenth Guest': 'A tizenharmadik vendég',
  'Skeletons in the Closet': 'Csontvázak a szekrényben',
  'Old Money, Fresh Blood': 'Régi pénz, friss vér',
  'The Candles Went Out': 'Kialudtak a gyertyák',
  'Rest in Pieces': 'Nyugodjék darabokban',
  'Long Live the Heir': 'Éljen az örökös!',
  'Whispers in the Walls': 'Suttogó falak',
  'Hostile Takeover': 'Ellenséges felvásárlás',
  'Severance Package': 'Végkielégítés',
  'The Corner Office': 'A sarokiroda',
  'Killer Presentation': 'Gyilkos prezentáció',
  'Permanently Offline': 'Végleg offline',
  'Cut from the Budget': 'Kihúzva a költségvetésből',
  'The Last Coffee Break': 'Az utolsó kávészünet',
  Overtime: 'Túlóra',
  'Murder, Nine to Five': 'Gyilkosság munkaidőben',
  'A Fatal Reply All': 'Végzetes körlevél',
  'Paper Cuts': 'Papírvágta sebek',
  'Worked to Death': 'Halálra dolgozva',
  'The Final Performance Review': 'Az utolsó értékelés',
  "Two Weeks' Notice": 'Két hét felmondás',
  'Per My Last Email': 'Utolsó levelem értelmében',
  'Team Building Gone Wrong': 'Balul sült csapatépítő',
  'Room Service for One': 'Szobaszerviz egy főre',
  'No Vacancy': 'Megtelt',
  'Low Tide': 'Apály',
  'A One-Way Reservation': 'Foglalás visszaút nélkül',
  'The Minibar Mystery': 'A minibár rejtélye',
  'Wake-Up Call': 'Ébresztő!',
  'One-Star Review': 'Egycsillagos értékelés',
  'Room with a Dead View': 'Kilátás a halálra',
  'The Long Weekend': 'Hosszú hétvége',
  'Buried Treasure, Buried Guest': 'Elásott kincs, elásott vendég',
  'Sun, Sand and Cyanide': 'Napfény, homok, cián',
  'The Unpaid Bill': 'A kifizetetlen számla',
  'Full Board, Cold Body': 'Teljes ellátás, kihűlt test',
  'Storm over the Bay': 'Vihar az öböl felett',
  'The Lifeguard Was Late': 'Elkésett a vízimentő',
  'Postcard from a Killer': 'Képeslap a gyilkostól',
  'The Final Exhibit': 'Az utolsó kiállítás',
  'Last Night at the Museum': 'Utolsó éjszaka a múzeumban',
  "The Mummy's Alibi": 'A múmia alibije',
  'Please Do Not Touch the Body': 'A holttesthez nyúlni tilos',
  'Dead as a Dinosaur': 'Holtabb egy dínónál',
  'The Stolen Sarcophagus': 'Az ellopott szarkofág',
  'Ancient History': 'Ősrégi történet',
  'The Curator Knew Too Much': 'A kurátor túl sokat tudott',
  'Murder, Circa Midnight': 'Gyilkosság éjfél körül',
  'Priceless and Lifeless': 'Felbecsülhetetlen veszteség',
  'Closed for Investigation': 'Nyomozás miatt zárva',
  'Bones of Contention': 'Csontig hatoló vita',
  'The Forged Masterpiece': 'A hamis remekmű',
  'Still Life with Corpse': 'Csendélet holttesttel',
  'The Last Guided Tour': 'Az utolsó tárlatvezetés',
  'Relics and Regrets': 'Ereklyék és bűnök',
  'Curse of the Gift Shop': 'Az ajándékbolt átka',
  'Behind the Glass': 'Az üveg mögött',
  'The Fossil Files': 'A kövületakták',
  Extinct: 'Kihalt',
  Curtains: 'Függöny!',
  'The Final Act': 'Az utolsó felvonás',
  'Break a Leg': 'Kéz- és lábtörést!',
  'Death in the Third Act': 'Halál a harmadik felvonásban',
  'Exit, Stage Left': 'Balra el',
  'The Understudy Did It': 'A beugró volt az',
  'A Standing Ovation for Murder': 'Vastaps a gyilkosnak',
  'Dress Rehearsal for Death': 'A halál főpróbája',
  'The Show Must Not Go On': 'Az előadás elmarad',
  'Killer Reviews': 'Gyilkos kritikák',
  'Dying for Applause': 'Tapsra halva',
  'The Phantom of the Box Office': 'A jegypénztár fantomja',
  'Trouble in the Front Row': 'Baj az első sorban',
  'The Prompter Fell Silent': 'Elhallgatott a súgó',
  'A Tragedy in One Act': 'Egyfelvonásos tragédia',
  'Spotlight on a Killer': 'Reflektorfényben a gyilkos',
  'Lights Out at Intermission': 'Sötétség a szünetben',
  'The Last Curtain Call': 'Az utolsó meghajlás',
  'Not in the Script': 'Ez nem volt a szövegkönyvben',
  'Much Ado About Murder': 'Sok hűhó egy gyilkosságért',
  'Man Overboard': 'Ember a vízben!',
  'Dead in the Water': 'Élettelen vizeken',
  'The Last Port of Call': 'Az utolsó kikötő',
  'Murder on the High Seas': 'Gyilkosság a nyílt tengeren',
  'Dead Calm': 'Halálos szélcsend',
  'Bon Voyage, Goodbye': 'Jó utat, viszlát!',
  "The Captain's Last Dinner": 'A kapitány utolsó vacsorája',
  'One-Way Cruise': 'Hajójegy, csak oda',
  'Anchors and Alibis': 'Horgonyok és alibik',
  'All Hands on Deck, Minus One': 'Mindenki a fedélzetre, egy híján',
  'Murder at the Midnight Buffet': 'Gyilkosság az éjféli büfében',
  'Walking the Plank': 'Séta a pallón',
  'Rough Waters': 'Viharos vizeken',
  'Sunk without a Trace': 'Nyomtalanul elsüllyedt',
  'Lost at Sea': 'Elveszett a tengeren',
  'S.O.S.': 'SOS',
  'Knots and Motives': 'Csomók és indítékok',
  "The Stowaway's Secret": 'A potyautas titka',
  'Ship of Suspects': 'A gyanúsítottak hajója',
  'Below Deck, Below Ground': 'Fedélzet alatt, föld alatt',
  Flatline: 'Egyenes vonal',
  'Time of Death': 'A halál beállta',
  'Critical Condition': 'Válságos állapot',
  'The Wrong Prescription': 'Rossz recept',
  'A Lethal Dose': 'Halálos adag',
  'Take Two Before Dying': 'Naponta kétszer, halálig',
  'The Doctor Will Kill You Now': 'A doktor már várja önt',
  'Bedside Murders': 'Halál a betegágynál',
  'Visiting Hours Are Over': 'Vége a látogatási időnek',
  'The Night Shift': 'Az éjszakai műszak',
  'The Last Check-Up': 'Az utolsó vizsgálat',
  'Under the Knife': 'Kés alatt',
  'A Second Opinion': 'Másodvélemény',
  'Post-Mortem': 'Boncolás',
  'The Impatient Patient': 'A türelmetlen beteg',
  Malpractice: 'Műhiba',
  'No Pulse, No Problem': 'Nincs pulzus, nincs gond',
  'Discharged for Good': 'Végleg elbocsátva',
  'Code Red': 'Vörös kód',
  'The Cure Was Worse': 'Rosszabb volt az orvosság',
};

const landmarks: Record<Landmark, string> = {
  chair: 'szék', sofa: 'kanapé', bed: 'ágy', rug: 'szőnyeg', table: 'asztal', bookshelf: 'könyvespolc',
  plant: 'növény', tv: 'tévé', lamp: 'lámpa', stove: 'tűzhely', sink: 'csap', piano: 'zongora',
  barrel: 'hordó', clock: 'állóóra', statue: 'szobor', safe: 'széf', window: 'ablak',
  bathtub: 'kád', toilet: 'vécé', car: 'autó', treadmill: 'futópad', deckchair: 'nyugágy', rockingHorse: 'hintaló',
  lifeboat: 'mentőcsónak', wheelchair: 'kerekesszék', washer: 'mosógép', fridge: 'hűtő', fireplace: 'kandalló',
  poolTable: 'biliárdasztal', chest: 'kincsesláda', armour: 'lovagi páncél', workbench: 'munkapad', aquarium: 'akvárium',
  fountain: 'szökőkút', telescope: 'távcső', sarcophagus: 'szarkofág', skeleton: 'csontváz', spotlight: 'reflektor',
  costumes: 'jelmezállvány', wheel: 'hajókormány', medicine: 'gyógyszeres szekrény',
};

// ---------------------------------------------------------------------------
// Endings. Good enough for the names above (see the tests), not for any word.
// ---------------------------------------------------------------------------

/** Vowel harmony: decided by the last vowel that isn't i or í. */
const isBack = (word: string): boolean => {
  const vowels = word.toLowerCase().match(/[aáoóuúeéöőüű]/g);
  return vowels !== null && 'aáoóuú'.includes(vowels[vowels.length - 1]);
};
/** A final a or e becomes long before an ending. */
const stem = (word: string): string => word.replace(/a$/, 'á').replace(/e$/, 'é');

/** "with ..." (-val, -vel). The v turns into the word's last consonant. */
export const withName = (word: string): string => {
  const ending = isBack(word) ? 'al' : 'el';
  if (/[aáeéiíoóöőuúüű]$/i.test(word)) return `${stem(word)}v${ending}`;
  if (/([^aáeéiíoóöőuúüű])\1$/.test(word)) return word + ending;
  // Two-letter consonants double only their first letter: Balázs, Balázzsal.
  const last = word.match(/(sz|zs|cs|gy|ly|ny|ty)$/)?.[0] ?? word.slice(-1);
  return word.slice(0, -last.length) + last[0] + last + ending;
};
/** "from ..." (-tól, -től) */
export const fromName = (word: string): string => stem(word) + (isBack(word) ? 'tól' : 'től');

const person = (name: string): string => NAMES[name] ?? name;
const the = (word: string): string => `${/^[aáeéiíoóöőuúüű]/i.test(word) ? 'az' : 'a'} ${word}`;
const inRoom = (room: string): string => the(ROOMS[room]?.[1] ?? room);
/** "az 1." and "az 5.", because of "első" and "ötödik". */
const nth = (n: number): string => `${n === 1 || n === 5 ? 'az' : 'a'} ${n}.`;
const capital = (s: string): string => s.charAt(0).toUpperCase() + s.slice(1);

const ON: Partial<Record<ObjectKind, [where: string, verb: string]>> = {
  chair: ['széken', 'ült'], sofa: ['kanapén', 'ült'], bed: ['ágyon', 'feküdt'], rug: ['szőnyegen', 'állt'],
  bathtub: ['kádban', 'feküdt'], toilet: ['vécén', 'ült'], car: ['autóban', 'ült'], treadmill: ['futópadon', 'állt'],
  deckchair: ['nyugágyban', 'feküdt'], rockingHorse: ['hintalovon', 'ült'], lifeboat: ['mentőcsónakban', 'ült'],
  wheelchair: ['kerekesszékben', 'ült'],
};
const FURTHER: Record<Direction, string> = {
  north: 'északabbra', south: 'délebbre', east: 'keletebbre', west: 'nyugatabbra',
};
const TOWARDS: Record<Direction, string> = { north: 'északra', south: 'délre', east: 'keletre', west: 'nyugatra' };
const PEOPLE_COUNT: Record<number, string> = { 2: 'ketten', 3: 'hárman', 4: 'négyen' };

/** A whole clause, without a subject: Hungarian doesn't need one. */
const clause = (s: Statement, scene: Scene, people: readonly Person[]): string => {
  switch (s.type) {
    case 'inRoom': return `${inRoom(scene.rooms[s.room].name)} volt`;
    case 'inRow': return `${nth(s.row + 1)} sorban volt`;
    case 'inCol': return `${nth(s.col + 1)} oszlopban volt`;
    case 'corner': return 'egy helyiség sarkában volt';
    case 'on': return `egy ${ON[s.kind]!.join(' ')}`;
    case 'onFloor': return 'a csupasz padlón állt';
    case 'beside': return `egy ${landmarks[s.what]} mellett volt`;
    case 'notBeside': return `egyetlen ${landmarks[s.what]} mellett sem volt`;
    case 'onlyOn': return `csak ő ${ON[s.kind]![1]} ${ON[s.kind]![0]}`;
    case 'onlyBeside': return `csak ő volt ${landmarks[s.what]} mellett`;
    case 'sameRoom': return `ugyanabban a helyiségben volt, mint ${person(people[s.who].name)}`;
    case 'notSameRoom': return `nem ugyanabban a helyiségben volt, mint ${person(people[s.who].name)}`;
    case 'aloneWith': return `kettesben volt egy helyiségben ${withName(person(people[s.who].name))}`;
    case 'direction': return `${FURTHER[s.dir]} volt, mint ${person(people[s.who].name)}`;
    case 'exactDirection': {
      const unit = s.dir === 'north' || s.dir === 'south' ? 'sorral' : 'oszloppal';
      return `pontosan ${s.distance} ${unit} ${TOWARDS[s.dir]} volt ${fromName(person(people[s.who].name))}`;
    }
    case 'alone': return 'egyedül volt egy helyiségben';
    case 'roomCount': return `vele együtt pontosan ${PEOPLE_COUNT[s.count]} voltak a helyiségben`;
    case 'sharesWithOn': return `volt vele a helyiségben valaki, aki egy ${ON[s.kind]!.join(' ')}`;
    case 'sharesWithBeside': return `volt vele a helyiségben valaki, aki egy ${landmarks[s.what]} mellett volt`;
  }
};

const clueText = (clue: readonly Statement[], scene: Scene, people: readonly Person[]): string =>
  `${capital(inReadingOrder(clue).map((s) => clause(s, scene, people)).join(', és '))}.`;
const victimClue = 'Az áldozat. Kettesben volt egy helyiségben a gyilkossal.';

const list = (items: string[], word = 'és'): string =>
  items.length < 2 ? items.join('') : `${items.slice(0, -1).join(', ')} ${word} ${items[items.length - 1]}`;
/** "a 3. és az 5. sorban" */
const inLines = (axis: Axis, lines: number[], word?: string): string =>
  `${list(lines.map((l) => nth(l + 1)), word)} ${axis === 'row' ? 'sorban' : 'oszlopban'}`;
const cellName = (c: number): string => `${Math.floor(c / 9) + 1}. sor, ${(c % 9) + 1}. oszlop`;

const FURTHEST: Record<Direction, string> = {
  north: 'legészakabbra', south: 'legdélebbre', east: 'legkeletebbre', west: 'legnyugatabbra',
};
const OPPOSITE: Record<Direction, Direction> = { north: 'south', south: 'north', east: 'west', west: 'east' };

/** Why some cells for x don't go with any cell for y. */
const whyText = (w: Why, x: string, y: string, { scene, people }: Puzzle): string => {
  const either = (axis: Axis, lines: number[]) => inLines(axis, lines, 'vagy');
  switch (w.type) {
    case 'offBoard': return `Ha ${x} ${either(w.axis, w.mine)} lenne, ${y} már nem férne a táblára.`;
    case 'filled': return `Ha ${x} ${either(w.axis, w.mine)} lenne, akkor ${y} ${either(w.axis, w.theirs)} lenne, de ott már ${list(w.by.map((p) => person(people[p].name)))} van.`;
    case 'cannot': return `Ha ${x} ${either(w.axis, w.mine)} lenne, akkor ${y} ${either(w.axis, w.theirs)} lenne, de ott nem lehet.`;
    case 'limit': return `${y} ${FURTHEST[w.dir]} ${inLines(w.dir === 'north' || w.dir === 'south' ? 'row' : 'col', [w.line])} lehet, tehát ${x} csak ennél ${FURTHER[OPPOSITE[w.dir]]} lehet.`;
    case 'notInRooms': return `${y} nem lehet ${list(w.rooms.map((r) => inRoom(scene.rooms[r].name)), 'vagy')}, tehát ${x} sem lehet ott.`;
    case 'inRoom': return `${y} biztosan ${inRoom(scene.rooms[w.room].name)} van, tehát ${x} nem lehet ott.`;
    case 'sameLine': return w.cells.length > 2 ? `Néhány mező azért esik ki, mert ha ${x} ott lenne, ${y} már csak ugyanabban a sorban vagy oszlopban lehetne.`
      : `Ha ${x} itt lenne: ${list(w.cells.map(cellName), 'vagy')}, akkor ${y} már csak ugyanabban a sorban vagy oszlopban lehetne.`;
  }
};

const hint = (r: Plain, puzzle: Puzzle): string => {
  const { scene, people } = puzzle;
  const name = (p: PersonId) => person(people[p].name);
  const names = (who: PersonId[]) => list(who.map(name));
  const said = (p: PersonId, clue: Said) =>
    `${name(p)}: „${capital(clue ? clause(clue, scene, people) : 'kettesben volt egy helyiségben a gyilkossal')}.”`;
  const room = (i: number) => inRoom(scene.rooms[i].name);
  switch (r.type) {
    case 'clue':
    case 'onlyOne': return said(r.p, r.clue);
    case 'pair': return [said(r.p, r.clue), ...r.why.map((w) => whyText(w, name(r.about), name(r.other), puzzle))].join(' ');
    case 'taken': return r.who.length > 1 ? `${names(r.who)} már a helyükön vannak, a soraik és az oszlopaik tehát foglaltak.`
      : `${names(r.who)} már a helyén van, a sora és az oszlopa tehát foglalt.`;
    case 'sure': return `${name(r.p)} már csak itt lehet: ${cellName(r.cell)}. Abban a sorban és oszlopban tehát senki más nem lehet.`;
    case 'line': return `${name(r.p)} biztosan ${inLines(r.axis, [r.line])} van, tehát ott senki más nem lehet.`;
    case 'onlyInLine': return `${capital(inLines(r.axis, [r.line]))} is van valaki, és ott már csak ${name(r.p)} lehet.`;
    case 'roomFull': return r.count === 1 ? `${name(r.p)} egyedül volt ${room(r.room)}, tehát ott senki más nem lehet.`
      : `${said(r.p, r.clue)} Ez ${room(r.room)} volt, és már mindenki megvan, aki ott volt. Oda más nem kerülhet.`;
    case 'roomNeeds': return `${said(r.p, r.clue)} Ez ${room(r.room)} volt. Ott rajta kívül már csak ${names(r.who)} lehet, tehát ${r.who.length > 1 ? 'mind ott voltak' : 'ott is volt'}.`;
    case 'notInRoom': return `${said(r.p, r.clue)} Ez nem ${room(r.room)} volt: ${r.because === 'many' ? 'ott már biztosan túl sokan vannak' : 'ott nem lehetnek elegen'}.`;
    case 'noPartner': return `${said(r.p, r.clue)} Ilyen valaki nem lehet ${list(r.rooms.map(room))}, tehát ${name(r.p)} nem ott volt.`;
    case 'partner': return `${said(r.p, r.clue)} Ez a valaki csak ${name(r.who)} lehet.`;
    case 'groupFills': return `${names(r.who)} biztosan ${inLines(r.axis, r.lines)} van. Ezzel ott minden hely betelt, senki más nem lehet ott.`;
    case 'groupOnly': return `${capital(inLines(r.axis, r.lines))} már csak ${names(r.who)} lehet. Mindannyian kellenek oda, tehát máshol nem lehetnek.`;
    case 'crossing': {
      const crossing = inLines(r.axis === 'row' ? 'col' : 'row', r.crossing);
      return `${capital(inLines(r.axis, r.lines))} már csak ${crossing} maradt mező. Aki ott van, elfoglalja a helyet, tehát ${crossing} máshol senki sem lehet.`;
    }
    case 'try': return `Innen már találgatni kell: pusztán logikával több mező is marad, ahol ${name(r.p)} lehet, és csak az egyik vezet megoldásra.`;
  }
};

const attempt = ({ p, cells, then, clash }: WhatIf, puzzle: Puzzle): { start: string; steps: string[]; end: string } => {
  const { scene, people } = puzzle;
  const name = person(people[p].name);
  const step = (r: Plain): string => {
    if (r.type !== 'noPartner' || !r.clue) return hint(r, puzzle);
    const who = person(people[r.p].name);
    const where = r.clue.type === 'sharesWithOn' ? `egy ${ON[r.clue.kind]![0]}` : r.clue.type === 'sharesWithBeside' ? `egy ${landmarks[r.clue.what]} mellett` : '';
    return `Akkor ${list(r.rooms.map((i) => inRoom(scene.rooms[i].name)), 'vagy')} senki más nem lehetne ${where}, pedig ${who} állítása szerint volt ott valaki.${r.p === p ? '' : ` Tehát ${who} sem lehetne ott.`}`;
  };
  const end = (): string => {
    const so = `tehát ${name} nem ott volt.`;
    if (clash.type === 'emptyLine') return `Akkor ${inLines(clash.axis, [clash.line])} senki sem lehetne, ${so}`;
    if (clash.p !== p) return `Akkor ${person(people[clash.p].name)} sehol sem lehetne, ${so}`;
    return ['noPartner', 'pair', 'notInRoom'].includes(then[then.length - 1]?.type) ? capital(so)
      : `Ezzel éppen a kipróbált mező esik ki, ${so}`;
  };
  const steps = then.map(step);
  const lead = steps.length && !steps[0].startsWith('Akkor') ? ' Akkor ez következne:' : '';
  return { start: `Tegyük fel, hogy ${name} itt volt: ${cells.map(cellName).join(' vagy ')}.${lead}`, steps, end: end() };
};

export const hu: Text = {
  person,
  room: (name) => ROOMS[name]?.[0] ?? name,
  title: (title) => TITLES[title] ?? title,
  landmarks,
  bands: ['Kezdő', 'Könnyű', 'Közepes', 'Nehéz', 'Mesteri'],

  clue: (_, clue, scene, people) => clueText(clue, scene, people),
  victimClue,
  tickClue: (name) => `${person(name)} biztosan ott van: a sor és az oszlop többi mezőjének kihúzása`,

  rulesTitle: 'Szabályok',
  rules: [
    'Minden sorban és minden oszlopban pontosan egy ember van.',
    'A gyilkos az egyetlen, aki egy helyiségben volt az áldozattal.',
    '„Mellett”: közvetlenül balra, jobbra, felette vagy alatta, ugyanabban a helyiségben. Ugyanannak a bútornak a másik fele nem számít.',
    '„Ablak mellett”: abban a mezőben, amelyiknek ablaka van.',
    '„Egyedül”: senki más nincs a helyiségben, még az áldozat sem.',
    '„Északabbra”: bármelyik feljebb lévő sorban. Észak felül van.',
    'Sarok az a mező, amelynek két szomszédos oldalán fal van.',
  ],
  openObjects: 'Itt lehet valaki',
  blockedObjects: 'Itt nem lehet senki',
  keys: 'Jobb kattintással kihúzhatsz egy mezőt. A táblán a nyilakkal mozoghatsz, egy betűvel lerakhatod az adott embert, '
    + 'Shift és egy betű jegyzetet ír, az X kihúz, a Backspace töröl. '
    + 'A táblára lerakott ember melletti pipa kihúzza a sora és az oszlopa többi mezőjét. '
    + 'Egy sor vagy oszlop számára kattintva feljegyezheted, ki van ott. '
    + 'Ha ki van választva valaki, egy mezőre duplán kattintva véglegesen lerakhatod oda, jegyzetelés közben is. Ugyanígy le is veheted.',

  board: 'Játéktábla. Mozgás a nyilakkal, egy betű lerakja az adott embert, az X kihúzza a mezőt.',
  cell: (row, col) => `${row}. sor, ${col}. oszlop`,
  line: (axis, n) => `${n}. ${axis === 'row' ? 'sor' : 'oszlop'}`,
  crossedOut: 'kihúzva',

  look: 'Megjelenés',
  looks: { stickers: 'Matricák', arcade: 'Játékgép', candy: 'Cukorka', chalk: 'Kréta', felt: 'Filc', haunted: 'Kísértet' },
  language: 'Nyelv',
  toLight: 'Váltás világos módra',
  toDark: 'Váltás sötét módra',
  print: 'Nyomtatás',
  share: 'Megosztás',
  newPuzzle: 'Új rejtvény',
  cancel: 'Mégse',

  seed: 'Kód',
  tools: 'Eszközök',
  crossOut: 'Kihúzás',
  erase: 'Törlés',
  notes: 'Jegyzet',
  whoToNote: 'Ki lehet itt?',
  memo: 'Saját jegyzetek',
  history: 'Előzmények',
  undo: 'Visszavonás',
  redo: 'Mégis',
  reset: 'Újrakezdés',
  resetQuestion: 'Mindent törölsz?',
  help: 'Segítség',
  check: 'Ellenőrzés',
  hint: 'Tipp',
  hintTitle: 'Lépésről lépésre',
  hintPlacing: (name) => `${person(name)} helye`,
  hintCount: (who, people, step, steps) => `${who}/${people}. ember, ${step}/${steps}. lépés`,
  hintOpen: (name) => `${person(name)} itt lehet`,
  hintGone: 'Most esett ki',
  hintGreen: (name) => `Tehát ${person(name)} az egyik zöld mezőben van.`,
  hintRed: 'A piros mezők ezért kiesnek.',
  hintTry: (name) => `${person(name)} egyik piros mezőben sem lehet, mert mindegyiknél lehetetlen helyzet jön ki. Kattints egy indoklásra, hogy lásd a táblán.`,
  hintBlocked: 'Lehetetlenné válna',
  hintPlaced: (name, cell) => `Csak egy mező maradt, tehát ${person(name)} itt volt: ${cellName(cell)}.`,
  hintWhy: 'Honnan tudjuk?',
  hintShow: 'Kattints valakire, hogy lásd a mezőit a táblán.',
  hintMurderer: (murderer, victim) =>
    `Mindenki a helyén van. ${person(murderer)} volt kettesben ${withName(person(victim))}, tehát ${person(murderer)} a gyilkos!`,
  back: 'Vissza',
  next: 'Tovább',
  close: 'Bezárás',
  hintText: hint,
  hintAttempt: attempt,
  reveal: 'Megoldás',
  revealQuestion: 'Feladod?',
  autoX: 'Sorok és oszlopok automatikus kihúzása',

  mistakes: (n) => `${n} mező hibás.`,
  noMistakes: 'Eddig minden rendben.',
  wrongAccusation: 'Ez így nem áll össze. Vagy a tábla, vagy a vád téves.',
  whoDidIt: 'Mindenki a helyén van. Ki a gyilkos?',
  caseClosed: 'Az ügy lezárva.',
  verdict: (murderer, victim, room) =>
    `A gyilkos ${person(murderer)} volt, aki kettesben maradt ${withName(person(victim))} ${inRoom(room)}.`,
  solved: 'Megoldva',
  itWas: (murderer) => `${person(murderer)} volt a gyilkos!`,
  winDetails: (victim, room) =>
    `Kettesben maradt ${withName(person(victim))} ${inRoom(room)}.`,
  newRecord: 'Új rekord!',
  solvedWith: (hints, checks, failed) => {
    if (!hints && !checks) return 'Segítség nélkül!';
    const used = [...hints ? [`${hints} tippel`] : [], ...checks ? [`${checks} ellenőrzéssel`] : []].join(' és ');
    const found = checks === 1 ? (failed ? ', ami hibát talált' : ', ami nem talált hibát')
      : !failed ? ', egyik sem talált hibát' : `, ${failed === checks ? 'mind' : `ebből ${failed}`} hibát talált`;
    return `Megoldva ${used}${checks ? found : ''}.`;
  },
  usedReveal: 'A megoldás funkció használatával.',
  solvedAgain: 'Újra megoldva.',
  time: 'Idő',
  samePuzzle: 'Küldd el ezt a kódot egy barátodnak, és ő is ugyanezt a rejtvényt játszhatja.',
  lookAtBoard: 'Vissza a táblához',

  failed: 'Nem sikerült rejtvényt készíteni. Próbáld újra!',
  notLoaded: 'Nem sikerült betölteni a rejtvénykészítőt. Lehet, hogy frissült az oldal, vagy nincs internet.',
  reload: 'Újratöltés',
  generating: 'Készül a tökéletes bűntény',
  difficulty: 'Nehézség',
  whatIfs: [
    'Minden lépés következik az állításokból, sosem kell próbálgatni.',
    'Néha ki kell próbálni egy mezőt, és pár lépésen belül kiderül, hogy nem lehet jó.',
    'Többször is ki kell próbálni egy mezőt, és kicsit tovább tarthat, mire kiderül, hogy nem lehet jó.',
  ],
  randomSeed: 'Véletlen',
  seedHint: 'Kaptál egy kódot? Írd be, és ugyanazt a rejtvényt játszhatod.',
  seedKnown: 'Ez a kód a nehézséget is tartalmazza.',
  linkReplaces: 'Egy linkkel nyitottad meg ezt a rejtvényt. Ha elindítod, a mostani játékod elvész.',
  seedMistyped: 'Ez kódnak tűnik, de valami el van írva benne.',
  generate: 'Mehet',
  shareTitle: 'Rejtvény megosztása',
  shareIntro: 'Aki megnyitja ezt a linket, ugyanezt a rejtvényt kapja, üres táblával. Az óra csak akkor indul, amikor először a táblára kattint.',
  link: 'Link',
  shareReach: {
    network: 'Csak ugyanazon a hálózaton működik, és csak addig, amíg a játék fut.',
    computer: 'Ez a cím csak ezen a gépen működik.',
  },
  copyLink: 'Link másolása',
  copied: 'Kimásolva!',
  printIntro: 'A rejtvény üres példánya egy oldalon, fekete-fehérben, kevés tintával.',
  printSolution: 'A megoldás is kerüljön rá egy második oldalra',

  paper: {
    openObjects: 'Itt lehet valaki',
    blockedObjects: 'Itt nem lehet senki',
    murdererWas: 'A gyilkos:',
    solution: (title) => `Megoldás: ${title}`,
    answer: (murderer, room) => `A gyilkos ${person(murderer)} volt, ${inRoom(room)}.`,
  },
};
