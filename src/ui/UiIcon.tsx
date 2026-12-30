const PATHS = {
  sun: 'M12 7a5 5 0 1 0 0 10a5 5 0 1 0 0-10M12 1.5v2M12 20.5v2M1.5 12h2M20.5 12h2M4.6 4.6l1.4 1.4M18 18l1.4 1.4M19.4 4.6L18 6M6 18l-1.4 1.4',
  moon: 'M20 14.5A8.5 8.5 0 0 1 9.5 4a8.5 8.5 0 1 0 10.5 10.5Z',
  print: 'M7 8V3h10v5M7 17H4a1 1 0 0 1-1-1v-6a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v6a1 1 0 0 1-1 1h-3M7 14h10v7H7Z',
  plus: 'M12 5v14M5 12h14',
  undo: 'M8 5L4 9l4 4M4 9h10a6 6 0 0 1 0 12h-3',
  redo: 'M16 5l4 4l-4 4M20 9H10a6 6 0 0 0 0 12h3',
  x: 'M6 6l12 12M18 6L6 18',
  eraser: 'M8 20h12M5 13L13 5a2 2 0 0 1 3 0l3 3a2 2 0 0 1 0 3l-9 9H8l-3-3a2 2 0 0 1 0-4ZM9.5 8.5l6 6',
  pencil: 'M4 20l1-5L16 4a2 2 0 0 1 3 0l1 1a2 2 0 0 1 0 3L9 19Z',
  check: 'M5 13l4.5 4.5L19 7',
  eye: 'M2 12C5 6.5 8.5 5 12 5s7 1.5 10 7c-3 5.500-6.500 7-10 7s-7-1.500-10-7ZM12 9a3 3 0 1 0 0 6a3 3 0 1 0 0-6',
  reset: 'M4 12a8 8 0 1 0 2.500-5.800M4 4v5h5',
  bulb: 'M9 18h6M10 21.500h4M9 18c0-3-3-4-3-8a6 6 0 0 1 12 0c0 4-3 5-3 8',
  back: 'M15 5l-7 7l7 7',
  next: 'M9 5l7 7l-7 7',
  link: 'M10 14a4 4 0 0 0 6 .4l3-3a4 4 0 0 0-5.700-5.700L12 7M14 10a4 4 0 0 0-6-.4l-3 3a4 4 0 0 0 5.700 5.700L12 17',
  search: 'M10.500 4a6.500 6.500 0 1 0 0 13a6.500 6.500 0 1 0 0-13M15.500 15.500L21 21',
  trophy: 'M7 3.500h10V10a5 5 0 0 1-10 0ZM7 5.500H3.500V7A4 4 0 0 0 7.300 11M17 5.500h3.500V7a4 4 0 0 1-3.800 4M12 15v5M8 20.500h8',
} as const;

export const UiIcon = ({ name, size = 20 }: { name: keyof typeof PATHS; size?: number }) => (
  <svg className="ui-icon" viewBox="0 0 24 24" width={size} height={size} aria-hidden="true"><path d={PATHS[name]} /></svg>
);
