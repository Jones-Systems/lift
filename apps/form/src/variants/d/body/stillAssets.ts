// Pictures of the 3D body in this variant's clothes, drawn by the live renderer. Metro needs each file named in full.
import type { ImageSourcePropType } from 'react-native';
import type { MoveId } from '../moves';

export const poseArt: Record<MoveId, readonly [ImageSourcePropType, ImageSourcePropType]> = {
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
export const smallArt: Record<MoveId, ImageSourcePropType> = {
  'back-squat': require('../assets/back-squat-small.webp'),
  'bench-press': require('../assets/bench-press-small.webp'),
  'bent-over-row': require('../assets/bent-over-row-small.webp'),
  'romanian-deadlift': require('../assets/romanian-deadlift-small.webp'),
  'calf-raise': require('../assets/calf-raise-small.webp'),
  'push-up': require('../assets/push-up-small.webp'),
  'overhead-press': require('../assets/overhead-press-small.webp'),
  'pull-up': require('../assets/pull-up-small.webp'),
  'reverse-lunge': require('../assets/reverse-lunge-small.webp'),
  'deadlift': require('../assets/deadlift-small.webp'),
  'lateral-raise': require('../assets/lateral-raise-small.webp'),
  'biceps-curl': require('../assets/biceps-curl-small.webp'),
};
export const faceArt: ImageSourcePropType = require('../assets/face.webp');
export const standingArt: ImageSourcePropType = require('../assets/standing.webp');
