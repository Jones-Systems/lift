// Pictures of the same 3D person, for iPhone, tests and browsers without WebGL: start and far end of each movement.
import type { ImageSourcePropType } from 'react-native';
import type { MoveId } from './moves';

export const pictures: Record<MoveId, readonly [ImageSourcePropType, ImageSourcePropType]> = {
  squat: [require('./assets/squat-start.webp'), require('./assets/squat-far.webp')],
  calf: [require('./assets/calf-start.webp'), require('./assets/calf-far.webp')],
  pushup: [require('./assets/pushup-start.webp'), require('./assets/pushup-far.webp')],
  lunge: [require('./assets/lunge-start.webp'), require('./assets/lunge-far.webp')],
};
