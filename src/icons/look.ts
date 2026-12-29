import { createContext, useContext } from 'react';

/** The design concepts. Each one changes colours, shapes, characters and layout. */
export const LOOKS = ['dollhouse', 'stickers', 'toybox'] as const;
export type Look = (typeof LOOKS)[number];

export const LookContext = createContext<Look>('dollhouse');
export const useLook = () => useContext(LookContext);
