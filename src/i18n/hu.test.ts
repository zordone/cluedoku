import { describe, expect, test } from 'vitest';
import { NAMES as ENGLISH_NAMES } from '../engine/generate';
import { THEMES } from '../engine/scene';
import type { Person, Scene, Statement } from '../engine/types';
import { en } from './en';
import { NAMES, ROOMS, THEME_NAMES, TITLES, fromName, hu, withName } from './hu';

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
  test('themes, titles and rooms', () => {
    for (const theme of THEMES) {
      expect(THEME_NAMES[theme.name], theme.name).toBeDefined();
      for (const title of theme.titles) expect(TITLES[title], title).toBeDefined();
      expect(new Set(theme.titles).size).toBe(20);
      for (const room of theme.rooms) expect(ROOMS[room.name], room.name).toBeDefined();
    }
  });
});

test('"with" for every name', () => {
  expect(Object.values(NAMES).map(withName)).toEqual([
    'Artúrral', 'Ádámmal', 'Andrással', 'Ágotával', 'Annával', 'Andreával',
    'Bernáttal', 'Barnabással', 'Balázzsal', 'Beátával', 'Bellával', 'Brigittával',
    'Cipriánnal', 'Cirillel', 'Cézárral', 'Cintiával', 'Celinával', 'Cecíliával',
    'Dezsővel', 'Dénessel', 'Dáviddal', 'Dalmával', 'Dórával', 'Diánával',
    'Ernővel', 'Edével', 'Endrével', 'Edittel', 'Eleonórával', 'Eszterrel',
    'Ferenccel', 'Frigyessel', 'Fülöppel', 'Flórával', 'Fannival', 'Franciskával',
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
  const scene = { rooms: [{ name: 'Kitchen' }, { name: 'Dining room' }] } as Scene;
  const people = ['Alice', 'Basil'].map((name): Person => ({ name, initial: name[0], pronoun: 'she', look: 0 }));
  test.each<[Statement[], string]>([
    [[{ type: 'inRoom', room: 0 }], 'A konyhában volt.'],
    [[{ type: 'inRoom', room: 1 }], 'Az ebédlőben volt.'],
    [[{ type: 'inRow', row: 4 }], 'Az 5. sorban volt.'],
    [[{ type: 'inCol', col: 1 }], 'A 2. oszlopban volt.'],
    [[{ type: 'on', kind: 'bed' }], 'Egy ágyon feküdt.'],
    [[{ type: 'onlyOn', kind: 'chair' }], 'Csak ő ült széken.'],
    [[{ type: 'aloneWith', who: 1 }], 'Kettesben volt egy helyiségben Balázzsal.'],
    [[{ type: 'exactDirection', who: 1, dir: 'north', distance: 2 }], 'Pontosan 2 sorral északra volt Balázstól.'],
    [[{ type: 'direction', who: 1, dir: 'west' }, { type: 'notBeside', what: 'plant' }],
      'Nyugatabbra volt, mint Balázs, és egyetlen növény mellett sem volt.'],
  ])('%j', (clue, expected) => expect(hu.clue(0, clue, scene, people)).toBe(expected));

  test('it stays clear who a statement is about', () => {
    const clue: Statement[] = [{ type: 'sharesWithBeside', what: 'plant' }, { type: 'beside', what: 'table' }];
    expect(en.clue(0, clue, scene, people)).toBe('She was beside a table, and sharing a room with someone beside a plant.');
    expect(hu.clue(0, clue, scene, people))
      .toBe('Egy asztal mellett volt, és volt vele a helyiségben valaki, aki egy növény mellett állt.');
  });
});
