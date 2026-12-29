import { createContext, useContext } from 'react';

/** The design concepts. Each one changes colours, shapes, characters and layout. */
export const LOOKS = [
  { id: 'dollhouse', name: 'Dollhouse' },
  { id: 'stickers', name: 'Sticker book' },
  { id: 'toybox', name: 'Toy box' },
] as const;
export type Look = (typeof LOOKS)[number]['id'];

export const LookContext = createContext<Look>('dollhouse');
export const useLook = () => useContext(LookContext);
