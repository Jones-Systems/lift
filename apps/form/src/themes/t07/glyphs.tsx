// Motion Color's icons: thick, round-ended marks that match the figure's limbs, on a 24 grid.
import Svg, { Path } from 'react-native-svg';
import { c } from './tokens';

const PATHS = {
  home: 'M4 11.5L12 4.5L20 11.5M6.5 11V19H17.5V11',
  calendar: 'M5 7H19V19H5ZM5 11H19M9 4V7M15 4V7',
  move: 'M3.5 12H20.5M7 7.5V16.5M17 7.5V16.5',
  chat: 'M5 5.5H19V15.5H12L8 19V15.5H5Z',
  chart: 'M5.5 19V13M12 19V5M18.5 19V9.5',
  play: 'M8 5.5L18.5 12L8 18.5Z',
  pause: 'M8.5 6V18M15.5 6V18',
  check: 'M5 12.5L10 17.5L19 7',
  plus: 'M12 5V19M5 12H19',
  minus: 'M5 12H19',
  back: 'M14.5 5L7.5 12L14.5 19',
  forward: 'M9.5 5L16.5 12L9.5 19',
  up: 'M5 14.5L12 7.5L19 14.5',
  down: 'M5 9.5L12 16.5L19 9.5',
  swap: 'M5 8.5H18L14.5 5M19 15.5H6L9.5 19',
  close: 'M6 6L18 18M18 6L6 18',
  send: 'M5 12H19M12.5 5.5L19 12L12.5 18.5',
  undo: 'M9.5 5L5 9.5L9.5 14M5 9.5H14.5A4.7 4.7 0 0 1 14.5 19H10',
  edit: 'M5 19L6 15L15.5 5.5L18.5 8.5L9 18Z',
  history: 'M12 7.5V12.5L15.5 14.5M4.5 12A7.5 7.5 0 1 0 7 6.4M4.5 4.5V8.5H8.5',
  smile: 'M8.5 14.2A4.3 4.3 0 0 0 15.5 14.2M9 9.3V9.6M15 9.3V9.6M12 3.8A8.2 8.2 0 1 1 11.9 3.8',
  heart: 'M12 19.5C5 15 4 11.5 4.6 9A4 4 0 0 1 12 7.8A4 4 0 0 1 19.4 9C20 11.5 19 15 12 19.5Z',
} as const;
export type GlyphName = keyof typeof PATHS;
const FILLED: readonly GlyphName[] = ['play'];

export function Glyph({ name, size = 24, color = c.ink, weight = 2.8 }: { name: GlyphName; size?: number; color?: string; weight?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" aria-hidden>
      <Path d={PATHS[name]} stroke={color} strokeWidth={weight} strokeLinecap="round" strokeLinejoin="round" fill={FILLED.includes(name) ? color : 'none'} />
    </Svg>
  );
}
