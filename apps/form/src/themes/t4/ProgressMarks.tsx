// The acorn that stands for an exercise snack: something small, found along the way.
import Svg, { Path } from 'react-native-svg';
import { c } from './tokens';

export function Acorn({ size }: { size: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 32 32">
      <Path d="M7 14 C7 24 12 28 16 30.5 C20 28 25 24 25 14 Z" fill={c.ochreDeep} /><Path d="M16 14 L16 30.5 C20 28 25 24 25 14 Z" fill={c.shade} />
      <Path d="M4.5 14 C4.5 7 10 4.5 16 4.5 C22 4.5 27.5 7 27.5 14 Q16 17.5 4.5 14 Z" fill={c.bark} /><Path d="M16 5 Q16.4 2.6 19 1.6" stroke={c.bark} strokeWidth={2.6} strokeLinecap="round" fill="none" />
    </Svg>
  );
}
