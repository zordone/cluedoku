import { describe, expect, test } from 'vitest';
import { NAMES as ENGLISH_NAMES } from '../engine/generate';
import { OCCUPIABLE, THEMES } from '../engine/scene';
import type { Person, Scene, Statement } from '../engine/types';
import { en } from './en';
import { NAMES, ROOMS, TITLES, fromName, hu, withName } from './hu';

describe('everything the generator can produce is translated', () => {
  test('names, with the same initial', () => {
    for (const [initial, { he, she }] of Object.entries(ENGLISH_NAMES)) {
      for (const name of [...he, ...she]) {
        expect(NAMES[name], name).toBeDefined();
        // Á files under A.
        expect(NAMES[name].normalize('NFD')[0], name).toBe(initial);
      }
    }
    expect(new Set(Object.values(NAMES)).size).toBe(Object.keys(NAMES).length);
  });
  test('titles and rooms', () => {
    for (const theme of THEMES) {
      for (const title of theme.titles) expect(TITLES[title], title).toBeDefined();
      expect(new Set(theme.titles).size).toBe(20);
      for (const room of theme.rooms) expect(ROOMS[room.name], room.name).toBeDefined();
    }
  });
});

test('"with" for every name', () => {
  expect(Object.values(NAMES).map(withName)).toEqual([
    'Aladárral', 'Attilával', 'Andrással', 'Ágnessel', 'Annával', 'Andreával',
    'Bélával', 'Barnabással', 'Balázzsal', 'Beátával', 'Barbarával', 'Brigittával',
    'Csabával', 'Cirillel', 'Cézárral', 'Cintiával', 'Csillával', 'Cecíliával',
    'Dezsővel', 'Dénessel', 'Dáviddal', 'Dalmával', 'Dórával', 'Diánával',
    'Ernővel', 'Edével', 'Endrével', 'Edittel', 'Erikával', 'Eszterrel',
    'Ferenccel', 'Frigyessel', 'Fülöppel', 'Flórával', 'Fannival', 'Felíciával',
    'Gézával', 'Gáborral', 'Gergővel', 'Grétával', 'Gizellával', 'Gabriellával',
    'Henrikkel', 'Hugóval', 'Hunorral', 'Hajnalkával', 'Hannával', 'Helgával',
    'Viktorral', 'Vincével', 'Vilmossal', 'Viktóriával', 'Violával', 'Verával',
  ]);
});
test('"from"', () => {
  expect(['Anna', 'Ede', 'Dezső', 'Fanni', 'Edit', 'Dávid'].map(fromName))
    .toEqual(['Annától', 'Edétől', 'Dezsőtől', 'Fannitól', 'Edittől', 'Dávidtól']);
});

describe('clues', () => {
  const scene = { rooms: [{ name: 'Kitchen' }, { name: 'Dining room' }, { name: 'Sun deck' }, { name: 'Egyptian hall' }] } as Scene;
  const people = ['Alice', 'Basil'].map((name): Person => ({ name, initial: name[0], pronoun: 'she', look: 0 }));
  test.each<[Statement[], string]>([
    [[{ type: 'inRoom', room: 0 }], 'A konyhában volt.'],
    [[{ type: 'inRoom', room: 1 }], 'Az ebédlőben volt.'],
    [[{ type: 'inRow', row: 4 }], 'Az 5. sorban volt.'],
    [[{ type: 'inCol', col: 1 }], 'A 2. oszlopban volt.'],
    [[{ type: 'on', kind: 'bed' }], 'Egy ágyon feküdt.'],
    [[{ type: 'onlyOn', kind: 'chair' }], 'Csak ő ült széken.'],
    [[{ type: 'on', kind: 'car' }], 'Egy autóban ült.'],
    [[{ type: 'onlyOn', kind: 'bathtub' }], 'Csak ő feküdt kádban.'],
    [[{ type: 'aloneWith', who: 1 }], 'Kettesben volt egy helyiségben Balázzsal.'],
    [[{ type: 'exactDirection', who: 1, dir: 'north', distance: 2 }], 'Pontosan 2 sorral északra volt Balázstól.'],
    [[{ type: 'direction', who: 1, dir: 'west' }, { type: 'notBeside', what: 'plant' }],
      'Nyugatabbra volt, mint Balázs, és egyetlen növény mellett sem volt.'],
  ])('%j', (clue, expected) => expect(hu.clue(0, clue, scene, people)).toBe(expected));

  test.each<[Statement, string]>([
    [{ type: 'on', kind: 'chair' }, 'She was sitting on a chair.'],
    [{ type: 'on', kind: 'car' }, 'She was sitting in a car.'],
    [{ type: 'onlyOn', kind: 'bathtub' }, 'She was the only person in a bathtub.'],
    [{ type: 'beside', what: 'aquarium' }, 'She was beside an aquarium.'],
    [{ type: 'inRoom', room: 2 }, 'She was on the sun deck.'],
    [{ type: 'inRoom', room: 3 }, 'She was in the Egyptian hall.'],
  ])('English: %j', (s, expected) => expect(en.clue(0, [s], scene, people)).toBe(expected));

  test('there are words for being on or in every object that allows it', () => {
    for (const kind of OCCUPIABLE) {
      for (const text of [en, hu]) expect(text.clue(0, [{ type: 'on', kind }], scene, people), kind).not.toMatch(/undefined/);
    }
  });

  test('it stays clear who a statement is about', () => {
    const clue: Statement[] = [{ type: 'sharesWithBeside', what: 'plant' }, { type: 'beside', what: 'table' }];
    expect(en.clue(0, clue, scene, people)).toBe('She was beside a table, and sharing a room with someone beside a plant.');
    expect(hu.clue(0, clue, scene, people))
      .toBe('Egy asztal mellett volt, és volt vele a helyiségben valaki, aki egy növény mellett volt.');
  });
});

test.each<[number, number, number, string, string]>([
  [0, 0, 0, 'Solved without any help!', 'Segítség nélkül!'],
  [1, 0, 0, 'Solved with 1 hint.', 'Megoldva 1 tippel.'],
  [0, 1, 0, 'Solved with 1 check, which found no mistakes.', 'Megoldva 1 ellenőrzéssel, ami nem talált hibát.'],
  [0, 1, 1, 'Solved with 1 check, which found mistakes.', 'Megoldva 1 ellenőrzéssel, ami hibát talált.'],
  [0, 6, 0, 'Solved with 6 checks, all clean.', 'Megoldva 6 ellenőrzéssel, egyik sem talált hibát.'],
  [3, 6, 2, 'Solved with 3 hints and 6 checks, 2 of them found mistakes.', 'Megoldva 3 tippel és 6 ellenőrzéssel, ebből 2 hibát talált.'],
  [0, 2, 2, 'Solved with 2 checks, all of them found mistakes.', 'Megoldva 2 ellenőrzéssel, mind hibát talált.'],
])('help used: %i hints, %i checks, %i failed', (hints, checks, failed, english, hungarian) => {
  expect(en.solvedWith(hints, checks, failed)).toBe(english);
  expect(hu.solvedWith(hints, checks, failed)).toBe(hungarian);
});
