import React from 'react';
import Svg, { Path } from 'react-native-svg';
import { k } from './library.tokens';

/** One set of plain line icons, drawn in a 24 by 24 box. */
const lines = {
  back: 'M15 5L8 12L15 19', next: 'M9 5L16 12L9 19', down: 'M6 9L12 15L18 9', close: 'M6 6L18 18M18 6L6 18', check: 'M5 12.500L10 17.500L19 7.500', plus: 'M12 5V19M5 12H19',
  search: 'M10.500 4A6.500 6.500 0 1 0 10.500 17A6.500 6.500 0 1 0 10.500 4ZM15.500 15.500L20 20',
  heart: 'M12 19.500C6 15.500 3.500 12.500 3.500 9.200A4.200 4.200 0 0 1 12 7.600A4.200 4.200 0 0 1 20.500 9.200C20.500 12.500 18 15.500 12 19.500Z',
  pictures: 'M4.500 4.500H10V10H4.500ZM14 4.500H19.500V10H14ZM4.500 14H10V19.500H4.500ZM14 14H19.500V19.500H14Z',
  list: 'M9 6H20M9 12H20M9 18H20M4.500 6H4.600M4.500 12H4.600M4.500 18H4.600',
  play: 'M8 5.500V18.500L18.500 12Z', pause: 'M9 5.500V18.500M15 5.500V18.500',
  turn: 'M4 11C4 8.500 7.600 6.500 12 6.500S20 8.500 20 11S16.400 15.500 12 15.500M14.500 12.500L11.500 15.500L14.500 18.500',
  body: 'M12 3.200A2.100 2.100 0 1 0 12 7.400A2.100 2.100 0 1 0 12 3.200ZM5.500 10.500C9.500 9.200 14.500 9.200 18.500 10.500M9.500 10V20.500M14.500 10V20.500M9.500 14.500H14.500',
} as const;
export type IconName = keyof typeof lines;
export function Icon({ name, color, size = k.icon, filled }: { name: IconName; color: string; size?: number; filled?: boolean }) {
  return <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <Path d={lines[name]} stroke={color} strokeWidth={k.stroke} strokeLinecap="round" strokeLinejoin="round" fill={filled || name === 'play' ? color : 'none'} />
  </Svg>;
}
