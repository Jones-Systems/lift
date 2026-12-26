import Svg, { Circle, Path } from 'react-native-svg';
import { crew } from './crew.tokens';
import { together } from './horizon.tokens';
import type { Feeling } from './model';

const { sun, warm, shadow: ink } = crew.color;
const line = { stroke: ink, strokeWidth: 1.7, strokeLinecap: 'round', strokeLinejoin: 'round', fill: 'none' } as const;

/** One fine-drawn sky for each way of checking in: a full sun, a low sun, a moon, and a sun behind a cloud. */
export function FeelingMark({ feeling, size = 26, plate = false }: {
  feeling: Feeling; size?: number;
  /** A pale sky behind the picture, for dark bubbles. */
  plate?: boolean;
}) {
  return (
    <Svg width={size} height={size} viewBox={plate ? '-6 -6 40 40' : '0 0 28 28'}>
      {plate && <Circle cx={14} cy={14} r={20} fill={crew.color.warmSoft} />}
      {feeling === 'Here today' ? (
        <>
          <Circle cx={14} cy={14} r={6} fill={sun} />
          <Path d="M14 2V4.800M14 23.200V26M2 14H4.800M23.200 14H26M5.500 5.500L7.500 7.500M20.500 20.500L22.500 22.500M5.500 22.500L7.500 20.500M20.500 7.500L22.500 5.500" {...line} />
        </>
      ) : feeling === 'Taking it easy' ? (
        <>
          <Path d="M6.500 18.500A7.500 7.500 0 0 1 21.500 18.500Z" fill={sun} />
          <Path d="M2 18.500H26M7 23H21M14 5V7.500M4.800 9.300L6.700 11M23.200 9.300L21.300 11" {...line} />
        </>
      ) : feeling === 'Rest day' ? (
        <Path d="M16.500 4A10.500 10.500 0 1 0 24 17.500A8.800 8.800 0 0 1 16.500 4Z" {...line} fill={warm} />
      ) : (
        <>
          <Circle cx={18.5} cy={10} r={6} fill={sun} />
          <Path d="M8 23.500A5 5 0 0 1 7.600 13.600A6.500 6.500 0 0 1 19.900 14.900A4.400 4.400 0 0 1 20 23.500Z" {...line} fill={together.cloud} />
        </>
      )}
    </Svg>
  );
}
