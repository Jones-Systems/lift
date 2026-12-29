// One finished picture of every movement at its most telling moment, drawn by the same renderer. It is on the page before the
// live figure is ready, and stays there where live 3D is not available.
import { Image, View } from 'react-native';
import type { FigureMove } from './contract';

type Pair = { light: number; deep: number };
export const STILLS: Record<FigureMove, Pair> = {
  'sit-to-stand': { light: require('../../../../assets/figure/still/sit-to-stand-light.webp') as number, deep: require('../../../../assets/figure/still/sit-to-stand-deep.webp') as number },
  squat: { light: require('../../../../assets/figure/still/squat-light.webp') as number, deep: require('../../../../assets/figure/still/squat-deep.webp') as number },
  hinge: { light: require('../../../../assets/figure/still/hinge-light.webp') as number, deep: require('../../../../assets/figure/still/hinge-deep.webp') as number },
  'push-up': { light: require('../../../../assets/figure/still/push-up-light.webp') as number, deep: require('../../../../assets/figure/still/push-up-deep.webp') as number },
  row: { light: require('../../../../assets/figure/still/row-light.webp') as number, deep: require('../../../../assets/figure/still/row-deep.webp') as number },
  press: { light: require('../../../../assets/figure/still/press-light.webp') as number, deep: require('../../../../assets/figure/still/press-deep.webp') as number },
  'calf-raise': { light: require('../../../../assets/figure/still/calf-raise-light.webp') as number, deep: require('../../../../assets/figure/still/calf-raise-deep.webp') as number },
  lunge: { light: require('../../../../assets/figure/still/lunge-light.webp') as number, deep: require('../../../../assets/figure/still/lunge-deep.webp') as number },
  carry: { light: require('../../../../assets/figure/still/carry-light.webp') as number, deep: require('../../../../assets/figure/still/carry-deep.webp') as number },
};
/** The pictures are this much wider than the figure needs, so the shadow has room to end. The picture is laid out wider than its box by as much, which puts the person exactly where the live figure stands. */
const SPARE = 1.4, WIDE = { width: `${SPARE * 100}%`, left: `${(1 - SPARE) * 50}%` } as const, FULL = { width: '100%', height: '100%' } as const;

export function Still({ move, tone, hidden = false, foot = 0 }: { move: FigureMove; tone: 'light' | 'deep'; hidden?: boolean; /** Room kept free under the person, in points. */ foot?: number }) {
  return <View pointerEvents="none" style={[{ position: 'absolute', top: 0, bottom: foot, opacity: hidden ? 0 : 1 }, WIDE]}><Image key={`${move}-${tone}`} source={STILLS[move][tone]} resizeMode="contain" accessible={false} style={FULL} /></View>;
}
