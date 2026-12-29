// Pictures of the same 3D person on a clear background: for lists, iPhone, tests and browsers without WebGL.
import type { ImageSourcePropType } from 'react-native';
import type { MoveId } from './moves';

export const pictures: Record<MoveId, { start: ImageSourcePropType; far: ImageSourcePropType; /** In light clothes, for dark pages. */ night: ImageSourcePropType }> = {
  squat: { start: require('./assets/squat-start.webp'), far: require('./assets/squat-far.webp'), night: require('./assets/squat-night.webp') },
  calf: { start: require('./assets/calf-start.webp'), far: require('./assets/calf-far.webp'), night: require('./assets/calf-night.webp') },
  pushup: { start: require('./assets/pushup-start.webp'), far: require('./assets/pushup-far.webp'), night: require('./assets/pushup-night.webp') },
  lunge: { start: require('./assets/lunge-start.webp'), far: require('./assets/lunge-far.webp'), night: require('./assets/lunge-night.webp') },
};
export const pictureOf = (move: MoveId, hold: 'start' | 'far', light: 'day' | 'night'): ImageSourcePropType => (light === 'night' ? pictures[move].night : pictures[move][hold]);
