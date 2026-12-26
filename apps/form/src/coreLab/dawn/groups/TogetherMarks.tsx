import { useId } from 'react';
import Svg, { Circle, ClipPath, Defs, G, Path, Rect } from 'react-native-svg';
import { crew } from './crew.tokens';
import { together } from './horizon.tokens';
import type { Feeling } from './model';

const { sun, sunDeep, hill, ember, warm, ridge } = crew.color;
const { night } = together;

/** One small picture of the same sun for each way of dropping in: up, resting on the hill, asleep, behind a cloud. */
export function FeelingMark({ feeling, size = 26, plate = false }: {
  feeling: Feeling; size?: number;
  /** A pale sky behind the picture, for dark bubbles. */
  plate?: boolean;
}) {
  const clip = `mark${useId().replace(/[^A-Za-z0-9_-]/g, '')}`;
  return (
    <Svg width={size} height={size} viewBox={plate ? '-5 -5 38 38' : '0 0 28 28'}>
      {plate && <Circle cx={14} cy={14} r={19} fill={crew.color.warmSoft} />}
      {feeling === 'Here today' ? (
        <G>
          <Path d="M14 1V5M14 23V27M1 14H5M23 14H27M4.8 4.8L7.6 7.6M20.4 20.4L23.2 23.2M4.8 23.2L7.6 20.4M20.4 7.6L23.2 4.8" stroke={sunDeep} strokeWidth={2.6} strokeLinecap="round" />
          <Circle cx={14} cy={14} r={6.6} fill={sunDeep} />
        </G>
      ) : feeling === 'Taking it easy' ? (
        <G>
          <Defs><ClipPath id={clip}><Rect x={0} y={0} width={28} height={18} /></ClipPath></Defs>
          <Circle cx={14} cy={17} r={8} fill={sunDeep} clipPath={`url(#${clip})`} />
          <Path d="M14 3V6M4 8L6.4 10M24 8L21.6 10" stroke={sunDeep} strokeWidth={2.6} strokeLinecap="round" />
          <Path d="M1 19Q8 15 14 18T27 18V22Q20 27 13 24T1 24Z" fill={hill} />
        </G>
      ) : feeling === 'Rest day' ? (
        <G>
          <Path d="M17 3A11 11 0 1 0 25 18Q13 20 17 3" fill={night} />
          <Path d="M22 3Q22.500 6.500 26 7Q22.500 7.500 22 11Q21.500 7.500 18 7Q21.500 6.500 22 3" fill={sunDeep} />
        </G>
      ) : (
        <G>
          <Circle cx={18} cy={10} r={7.500} fill={sun} />
          <Path d="M2 21Q1 15 7 14.500Q9 9 15 11Q19 12 19 15.500Q25 15 25 20Q25 24 20 24H6Q2 24 2 21Z" fill={warm} stroke={ridge} strokeWidth={1.6} />
          <Path d="M13.500 21.500Q9.500 19 10 16.800Q11.500 15 13.500 17Q15.500 15 17 16.800Q17.500 19 13.500 21.500" fill={ember} />
        </G>
      )}
    </Svg>
  );
}
