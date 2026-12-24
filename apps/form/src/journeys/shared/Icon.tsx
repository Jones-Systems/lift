import React from 'react';
import Svg, { Path } from 'react-native-svg';

const symbols = {
  back: 'M15 5l-7 7 7 7', next: 'M9 5l7 7-7 7', more: 'm5 9 7 7 7-7',
  arrow: 'M4 12h16m-7-7 7 7-7 7', up: 'M12 20V4m-7 7 7-7 7 7', down: 'M12 4v16m-7-7 7 7 7-7',
  swap: 'M3 8h17l-4-4m5 12H4l4 4', close: 'M6 6l12 12M6 18 18 6',
  check: 'm4 12 5 5L20 6', plus: 'M5 12h14M12 5v14', minus: 'M5 12h14',
  play: 'M7 4.8a.8.8 0 0 1 1.2-.7l11 7.2a.8.8 0 0 1 0 1.4l-11 7.2A.8.8 0 0 1 7 19.2Z',
  pause: 'M8 5v14M16 5v14', stop: 'M6 6h12v12H6Z', replay: 'M4 4v5h5M4 9a8.5 8.5 0 1 1 .4 7',
  mirror: 'M12 2v20M3 18l5-12v12zm18 0L16 6v12z',
  volume: 'M3 9h4l5-4v14l-5-4H3ZM16 8a5.3 5.3 0 0 1 0 8M19 5a9.6 9.6 0 0 1 0 14',
  muted: 'M3 9h4l5-4v14l-5-4H3ZM16 9l6 6m-6 0 6-6',
  options: 'M3 7h4m5 0h9M3 17h10m5 0h3M12 7a2.5 2.5 0 1 1-5 0 2.5 2.5 0 0 1 5 0Zm6 10a2.5 2.5 0 1 1-5 0 2.5 2.5 0 0 1 5 0Z',
  pin: 'M8 3h8l-1 7 4 4v1H5v-1l4-4Zm4 12v6',
  clock: 'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0ZM12 7v5l3 2',
  day: 'M6 5h12q3 0 3 3v10q0 3-3 3H6q-3 0-3-3V8q0-3 3-3ZM7 3v4m10-4v4M3 10h18M8 14h1m3 0h1m3 0h1M8 17h1m3 0h1',
  list: 'M9 6h11M9 12h11M9 18h11M4 6h.5M4 12h.5M4 18h.5',
  search: 'M17 10.5a6.5 6.5 0 1 1-13 0 6.5 6.5 0 1 1 13 0ZM15.5 15.5 21 21',
  weight: 'M2 9.5v5M5 6v12M8 8v8M8 12h8M16 8v8M19 6v12M22 9.5v5',
  info: 'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0ZM12 11v5m0-9v.2',
  motion: 'M2 9c5-8 11 9 20-2M2 15c5-8 11 9 20-2',
  book: 'M12 6q-4-3-10-1v14q6-2 10 1 4-3 10-1V5q-6-2-10 1Zm0 0v14',
  person: 'M16 7a4 4 0 1 1-8 0 4 4 0 1 1 8 0ZM4 21v-1c0-8 16-8 16 0v1Z',
  edit: 'm4 16 12-12c2-2 6 2 4 4L8 20l-5 1Zm10-10 4 4',
  remove: 'M3 6h18M9 6V3h6v3M6 6l1 15h10l1-15M10 10v7m4-7v7',
  leave: 'M11 4H5q-2 0-2 2v12q0 2 2 2h6m-1-8h11m-5-5 5 5-5 5',
  link: 'M14 4h6v6m0-6L9 15M10 5H6q-2 0-2 2v11q0 2 2 2h11q2 0 2-2v-4',
  flag: 'M5 22V4c4-5 10 5 15 0v10c-5 5-11-5-15 0',
  star: 'M12 3q.6 8 9 9-8 1-9 9-1-8-9-9 8-1 9-9Z',
  rings: 'M15 12a6 6 0 1 1-12 0 6 6 0 0 1 12 0ZM21 12a6 6 0 1 1-12 0 6 6 0 1 1 12 0Z',
  chart: 'M4 20v-5M10 20V8m6 12V4m5 16v-8',
} as const;

export type Glyph = keyof typeof symbols;
export function Icon({ name, color, size = 20 }: { name: Glyph; color: string; size?: number }) {
  return <Svg width={size} height={size} viewBox="0 0 24 24" accessible={false}>
    <Path d={symbols[name]} stroke={color} fill={name === 'play' || name === 'stop' ? color : 'none'}
      strokeWidth={name === 'pause' ? 4 : 1.85} strokeLinecap="round" strokeLinejoin="round" />
  </Svg>;
}
