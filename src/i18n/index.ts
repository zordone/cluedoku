import { createContext, useContext } from 'react';
import { type Text, en } from './en';
import { hu } from './hu';

export type Language = 'en' | 'hu';

/** Each language under its own name, so people can find theirs whatever is selected now. */
export const LANGUAGES: { id: Language; name: string }[] = [
  { id: 'en', name: 'English' },
  { id: 'hu', name: 'Magyar' },
];
export const TEXTS: Record<Language, Text> = { en, hu };

export const TextContext = createContext<Text>(en);
export const useText = () => useContext(TextContext);
