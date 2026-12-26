// How hard a workout felt, as the ground walked: a low rise, a rolling hill or a steep climb. Always beside its word.
import { useMemo } from 'react';
import Svg, { Path } from 'react-native-svg';
import type { Feeling } from '../core/history';
import { InkDraw } from './ink';
import { c, paint } from './tokens';

const LINE: Readonly<Record<Feeling, string>> = {
  light: 'M2 21C9 20.6 14 17.4 21 17.2C28 17 33 19.8 42 20.4',
  good: 'M2 22C8 21 11 11 19 10.6C26 10.2 28 18 33 18.4C37 18.8 39 20.6 42 21',
  tough: 'M2 22.4C8 21.6 12 13 17 6.4C19 3.8 21 3.4 22.8 6.2C25 9.6 26 13.4 28.4 13.2C31.4 13 34 20.6 42 22',
};
const HATCH: Readonly<Record<Feeling, string>> = { light: 'M21 19.6L18 22.4', good: 'M20 13.4L15.6 20M24.6 14.6L20.4 21', tough: 'M20.4 8L14 18.4M23 11L16.4 21.4M26 15.4L21.4 22' };

export type EffortMarkProps = { feeling: Feeling; /** Width; the height is a little over half of it. */ size?: number; color?: string; /** Paint under the line, for the chosen or the fresh one. */ wash?: string | null; /** Draws itself. */ fresh?: boolean };
export function EffortMark({ feeling, size = 40, color = c.pencil, wash = paint.sage.wash, fresh = false }: EffortMarkProps) {
  const ground = useMemo(() => `${LINE[feeling]}V25H2Z`, [feeling]);
  return (
    <Svg width={size} height={size * 0.6} viewBox="0 0 44 26.4" aria-hidden>
      {wash ? <Path d={ground} fill={wash} /> : null}
      <InkDraw d={LINE[feeling]} color={color} width={2} still={!fresh} />
      <Path d={HATCH[feeling]} fill="none" stroke={color} strokeWidth={1.1} strokeLinecap="round" />
    </Svg>
  );
}
