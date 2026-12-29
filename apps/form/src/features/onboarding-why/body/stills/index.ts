// Pictures of the 3D person at the start and the far end of every movement, drawn by the live body itself.
import type { ImageSourcePropType } from 'react-native';
import type { FigureMoveId } from '../moves';

export const stills: Record<FigureMoveId, readonly [start: ImageSourcePropType, far: ImageSourcePropType]> = {
  'chair-squat': [require('./chair-squat-start.webp'), require('./chair-squat-far.webp')],
  'dumbbell-deadlift': [require('./dumbbell-deadlift-start.webp'), require('./dumbbell-deadlift-far.webp')],
  'dumbbell-row': [require('./dumbbell-row-start.webp'), require('./dumbbell-row-far.webp')],
  'counter-push-up': [require('./counter-push-up-start.webp'), require('./counter-push-up-far.webp')],
  'goblet-squat': [require('./goblet-squat-start.webp'), require('./goblet-squat-far.webp')],
  'hip-hinge': [require('./hip-hinge-start.webp'), require('./hip-hinge-far.webp')],
  'low-step': [require('./low-step-start.webp'), require('./low-step-far.webp')],
  'held-calf-raise': [require('./held-calf-raise-start.webp'), require('./held-calf-raise-far.webp')],
  'one-leg-stand': [require('./one-leg-stand-start.webp'), require('./one-leg-stand-far.webp')],
  'supported-row': [require('./supported-row-start.webp'), require('./supported-row-far.webp')],
  'band-row': [require('./band-row-start.webp'), require('./band-row-far.webp')],
  'band-press': [require('./band-press-start.webp'), require('./band-press-far.webp')],
  'towel-row': [require('./towel-row-start.webp'), require('./towel-row-far.webp')],
  'push-up': [require('./push-up-start.webp'), require('./push-up-far.webp')],
  'calf-raise': [require('./calf-raise-start.webp'), require('./calf-raise-far.webp')],
  'reverse-lunge': [require('./reverse-lunge-start.webp'), require('./reverse-lunge-far.webp')],
  'lateral-raise': [require('./lateral-raise-start.webp'), require('./lateral-raise-far.webp')],
  'overhead-press': [require('./overhead-press-start.webp'), require('./overhead-press-far.webp')],
  'biceps-curl': [require('./biceps-curl-start.webp'), require('./biceps-curl-far.webp')],
  'bench-press': [require('./bench-press-start.webp'), require('./bench-press-far.webp')],
  'bent-over-row': [require('./bent-over-row-start.webp'), require('./bent-over-row-far.webp')],
  'romanian-deadlift': [require('./romanian-deadlift-start.webp'), require('./romanian-deadlift-far.webp')],
  'back-squat': [require('./back-squat-start.webp'), require('./back-squat-far.webp')],
  'deadlift': [require('./deadlift-start.webp'), require('./deadlift-far.webp')],
};
