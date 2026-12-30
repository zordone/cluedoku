import { createContext, useContext } from 'react';

/** Each look changes colours, fonts, shapes and characters. The layout is the same in all of them. */
export const LOOKS = ['stickers', 'arcade', 'candy', 'chalk', 'felt', 'haunted'] as const;
export type Look = (typeof LOOKS)[number];

export const LookContext = createContext<Look>('stickers');
export const useLook = () => useContext(LookContext);
