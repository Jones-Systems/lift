// Pictures of the 3D person in the same calm clothes, drawn by figure/Figure.web.tsx. Used in lists, and wherever live 3D cannot be drawn.
import type { ImageSourcePropType } from 'react-native';
import type { MoveId } from '../data';

export const stillArt: Record<MoveId, readonly [ImageSourcePropType, ImageSourcePropType]> = {
  'back-squat': [require('../assets/back-squat-start.webp'), require('../assets/back-squat-far.webp')],
  'bench-press': [require('../assets/bench-press-start.webp'), require('../assets/bench-press-far.webp')],
  'bent-over-row': [require('../assets/bent-over-row-start.webp'), require('../assets/bent-over-row-far.webp')],
  'romanian-deadlift': [require('../assets/romanian-deadlift-start.webp'), require('../assets/romanian-deadlift-far.webp')],
  'calf-raise': [require('../assets/calf-raise-start.webp'), require('../assets/calf-raise-far.webp')],
  'push-up': [require('../assets/push-up-start.webp'), require('../assets/push-up-far.webp')],
  'overhead-press': [require('../assets/overhead-press-start.webp'), require('../assets/overhead-press-far.webp')],
  'pull-up': [require('../assets/pull-up-start.webp'), require('../assets/pull-up-far.webp')],
  'reverse-lunge': [require('../assets/reverse-lunge-start.webp'), require('../assets/reverse-lunge-far.webp')],
  'deadlift': [require('../assets/deadlift-start.webp'), require('../assets/deadlift-far.webp')],
  'lateral-raise': [require('../assets/lateral-raise-start.webp'), require('../assets/lateral-raise-far.webp')],
  'biceps-curl': [require('../assets/biceps-curl-start.webp'), require('../assets/biceps-curl-far.webp')],
};
