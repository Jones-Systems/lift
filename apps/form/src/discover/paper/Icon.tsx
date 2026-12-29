import React from 'react';
import Svg, { Path } from 'react-native-svg';

// Even, open strokes. "solid" shapes are filled, the rest are strokes.
const icons = {
  back: 'M15 5 8 12l7 7', next: 'm9 5 7 7-7 7', down: 'm5 9 7 7 7-7', up: 'm5 15 7-7 7 7',
  close: 'M6 6l12 12M18 6 6 18', plus: 'M12 5v14M5 12h14', minus: 'M5 12h14', check: 'm4.5 12.5 5 5L19.5 7',
  search: 'M17 10.5a6.5 6.5 0 1 1-13 0 6.5 6.5 0 0 1 13 0ZM15.5 15.5 21 21',
  sliders: 'M4 8h7m5 0h4M4 16h3m5 0h8M16 8a2.5 2.5 0 1 1-5 0 2.5 2.5 0 0 1 5 0ZM12 16a2.5 2.5 0 1 1-5 0 2.5 2.5 0 0 1 5 0Z',
  turn: 'M4 12c0-3 3.6-5 8-5s8 2 8 5-3 4.6-7 5m3-3-3 3 3 3',
  play: 'M8 5v14l11-7Z', pause: 'M8 5v14M16 5v14', stop: 'M7 7h10v10H7Z',
  sound: 'M4 9.5h3.5L12 6v12l-4.5-3.5H4ZM16 9a4.5 4.5 0 0 1 0 6M18.6 6.4a8.4 8.4 0 0 1 0 11.2',
  today: 'M6.5 5h11A2.500 2.500 0 0 1 20 7.500v10a2.500 2.500 0 0 1-2.500 2.500h-11A2.500 2.500 0 0 1 4 17.500v-10A2.500 2.500 0 0 1 6.500 5ZM8 3v4M16 3v4M4 10.500h16M12 14.500v2.200h2',
  workout: 'M3 9.5v5M6 6.5v11M18 6.5v11M21 9.5v5M6 12h12',
  progress: 'M4.5 20v-5M10 20v-9M15.5 20v-7M20.5 20V5',
  library: 'M12.5 6.5a2 2 0 1 0 0-4 2 2 0 0 0 0 4ZM5 10.5l5-1.5 4.5 4.5 4.5-1M10 9l-1 6.5L5 21M9 15.5l5 1.5 1 5',
  learn: 'M12 6.5C9 4.5 6 4.3 3 5v13.5c3-.7 6-.5 9 1.5 3-2 6-2.2 9-1.5V5c-3-.7-6-.5-9 1.5Zm0 0V20',
  history: 'M3.5 12a8.5 8.5 0 1 0 2.6-6.1L3.5 8.5m0-5v5h5M12 7.5V12l3 2',
  settings: 'M12 15.2a3.2 3.2 0 1 0 0-6.4 3.2 3.2 0 0 0 0 6.4ZM12 2.8l1.2 2.9 3-1 .9 3 3 .9-1 3L22 12l-2.9 1.2 1 3-3 .9-.9 3-3-1L12 22l-1.2-2.9-3 1-.9-3-3-.9 1-3L2 12l2.9-1.2-1-3 3-.9.9-3 3 1Z',
  coach: 'M20.5 11.5c0 4.4-3.8 7.5-8.5 7.5-1 0-2-.1-2.900-.4L4 20.5l1.300-4A7 7 0 0 1 3.500 11.500C3.500 7.100 7.300 4 12 4s8.500 3.100 8.500 7.500ZM8.500 11.600h.1m3.400 0h.1m3.400 0h.1',
  heart: 'M12 20.200C5.500 15.800 3 12.600 3 9.100 3 6.300 5.100 4.500 7.500 4.500c1.800 0 3.500 1 4.500 2.900 1-1.900 2.700-2.900 4.500-2.900C18.900 4.500 21 6.300 21 9.100c0 3.500-2.500 6.700-9 11.100Z',
  clock: 'M12 20.500a8.500 8.500 0 1 0 0-17 8.500 8.500 0 0 0 0 17ZM12 7.500V12l3 2',
  link: 'M13.500 5H19v5.500M19 5l-9 9M10 6H7a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h9a2 2 0 0 0 2-2v-3',
  chair: 'M7 3v18M7 12h10v9M7 7h1', wall: 'M4 4h16v16H4ZM4 9.300h16M4 14.700h16M12 4v5.300M8 9.300v5.400M16 9.300v5.400M12 14.700V20',
  bench: 'M3 9.500h18v3.500H3ZM6.500 13v6M17.500 13v6', step: 'M3 19h18v-5h-6V9H9',
  body: 'M12 6.500a2.200 2.200 0 1 0 0-4.400 2.200 2.200 0 0 0 0 4.400ZM5 9.500c4.500 1.500 9.500 1.500 14 0M9.500 10.500v5L8 22M14.500 10.500v5L16 22',
  text: 'M3 19 8.500 5 14 19M5 14.500h7M15.500 19l3-8 3 8M16.500 16.500h4',
  bell: 'M6 17V11a6 6 0 1 1 12 0v6l2 1.500H4ZM10 21h4', people: 'M9 11a3.300 3.300 0 1 0 0-6.600A3.300 3.300 0 0 0 9 11ZM2.500 20c0-7.500 13-7.500 13 0M16 5a3 3 0 0 1 0 6M18 14c2.300.7 3.500 2.500 3.500 5',
  sparkle: 'M12 3c.6 6 3 8.400 9 9-6 .6-8.400 3-9 9-.6-6-3-8.400-9-9 6-.6 8.400-3 9-9Z',
} as const;
export type Glyph = keyof typeof icons;
const solid = new Set<Glyph>(['play', 'stop', 'sparkle']);

export function Icon({ name, color, size = 24, fill, weight = 1.9 }: { name: Glyph; color: string; size?: number; fill?: boolean; weight?: number }) {
  // Positioned, so it paints above the paper behind it on the web.
  return <Svg style={{ position: 'relative' }} width={size} height={size} viewBox="0 0 24 24">
    <Path d={icons[name]} stroke={color} fill={fill || solid.has(name) ? color : 'none'}
      strokeWidth={name === 'pause' ? 3.4 : weight} strokeLinecap="round" strokeLinejoin="round" />
  </Svg>;
}
