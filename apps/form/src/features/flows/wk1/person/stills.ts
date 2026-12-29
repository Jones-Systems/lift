// Pictures of the person drawn by the live renderer: the start of each movement and its lowest point.
import type { ImageSourcePropType } from 'react-native';
import type { MoveId } from '../plan';

export const stills: Record<MoveId, readonly [ImageSourcePropType, ImageSourcePropType]> = {
  'back-squat': [require('../assets/back-squat-start.webp'), require('../assets/back-squat-low.webp')],
  'bench-press': [require('../assets/bench-press-start.webp'), require('../assets/bench-press-low.webp')],
  'push-up': [require('../assets/push-up-start.webp'), require('../assets/push-up-low.webp')],
};
