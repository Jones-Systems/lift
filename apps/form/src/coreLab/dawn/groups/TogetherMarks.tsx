import Svg, { Circle, Path } from 'react-native-svg';
import { crew } from './crew.tokens';
import { together } from './horizon.tokens';
import type { Mark } from './model';

const { sun, warm, shadow: ink } = crew.color;
const line = { stroke: ink, strokeWidth: 1.7, strokeLinecap: 'round', strokeLinejoin: 'round', fill: 'none' } as const;

/** What each picture is called, for anyone who hears it instead of seeing it. */
export const markNames: Record<Mark, string> = {
  sun: 'Full sun', sunrise: 'Sunrise', veiled: 'Sun behind a cloud', cloud: 'Cloud', rain: 'Rain', moon: 'Moon', stars: 'Stars', eclipse: 'Dark sun',
};

function Sky({ mark }: { mark: Mark }) {
  switch (mark) {
    case 'sun': return (
      <>
        <Circle cx={14} cy={14} r={6} fill={sun} />
        <Path d="M14 2V4.800M14 23.200V26M2 14H4.800M23.200 14H26M5.500 5.500L7.500 7.500M20.500 20.500L22.500 22.500M5.500 22.500L7.500 20.500M20.500 7.500L22.500 5.500" {...line} />
      </>
    );
    case 'sunrise': return (
      <>
        <Path d="M6.500 18.500A7.500 7.500 0 0 1 21.500 18.500Z" fill={sun} />
        <Path d="M2 18.500H26M7 23H21M14 5V7.500M4.800 9.300L6.700 11M23.200 9.300L21.300 11" {...line} />
      </>
    );
    case 'moon': return <Path d="M16.500 4A10.500 10.500 0 1 0 24 17.500A8.800 8.800 0 0 1 16.500 4Z" {...line} fill={warm} />;
    case 'veiled': return (
      <>
        <Circle cx={18.5} cy={10} r={6} fill={sun} />
        <Path d="M8 23.500A5 5 0 0 1 7.600 13.600A6.500 6.500 0 0 1 19.900 14.900A4.400 4.400 0 0 1 20 23.500Z" {...line} fill={together.cloud} />
      </>
    );
    case 'cloud': return <Path d="M8 22A5.600 5.600 0 0 1 7.200 10.900A7.600 7.600 0 0 1 21.500 12A5.100 5.100 0 0 1 21 22Z" {...line} fill={together.cloud} />;
    case 'rain': return (
      <>
        <Path d="M8 17.500A5.200 5.200 0 0 1 7.300 7.200A7.200 7.200 0 0 1 20.900 8.200A4.700 4.700 0 0 1 20.500 17.500Z" {...line} fill={together.cloud} />
        <Path d="M9 21L7.700 24.500M14.700 21L13.400 24.500M20.400 21L19.100 24.500" {...line} stroke={together.rain} strokeWidth={2} />
      </>
    );
    case 'stars': return (
      <>
        <Path d="M11.500 6.500Q12.400 14.600 20.500 15.500Q12.400 16.400 11.500 24.500Q10.600 16.400 2.500 15.500Q10.600 14.600 11.500 6.500Z" {...line} fill={warm} />
        <Path d="M21.500 2.500Q22 6 25.500 6.500Q22 7 21.500 10.500Q21 7 17.500 6.500Q21 6 21.500 2.500Z" {...line} strokeWidth={1.4} fill={warm} />
      </>
    );
    // An eclipse: one plain dark disc with the light showing around it. It has no spokes at all.
    case 'eclipse': return (
      <>
        <Circle cx={14} cy={14} r={12} fill={warm} /><Circle cx={14} cy={14} r={10} fill={sun} /><Circle cx={14} cy={14} r={7.8} fill={ink} />
      </>
    );
  }
}

/** One fine-drawn sky for each way of answering. */
export function FeelingMark({ mark, size = 26, plate = false }: {
  mark: Mark; size?: number;
  /** A pale sky behind the picture, for dark bubbles. */
  plate?: boolean;
}) {
  return (
    <Svg width={size} height={size} viewBox={plate ? '-6 -6 40 40' : '0 0 28 28'}>
      {plate && <Circle cx={14} cy={14} r={20} fill={crew.color.warmSoft} />}
      <Sky mark={mark} />
    </Svg>
  );
}
