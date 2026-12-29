// Stills of the same 3D person, drawn by the live one. Metro needs each file named in full.
import type { ImageSourcePropType } from 'react-native';
import type { MoveId } from './data';

/** On the quiet tone of a message. */
export const quietArt: Record<MoveId, ImageSourcePropType> = {
  'back-squat': require('./assets/quiet-back-squat.webp'), 'bench-press': require('./assets/quiet-bench-press.webp'), 'bent-over-row': require('./assets/quiet-bent-over-row.webp'), 'romanian-deadlift': require('./assets/quiet-romanian-deadlift.webp'),
  'calf-raise': require('./assets/quiet-calf-raise.webp'), 'push-up': require('./assets/quiet-push-up.webp'), 'overhead-press': require('./assets/quiet-overhead-press.webp'), 'reverse-lunge': require('./assets/quiet-reverse-lunge.webp'),
};
/** On the deep tone of the movement screen, while the moving person loads or where it cannot. */
export const deepArt: Record<MoveId, ImageSourcePropType> = {
  'back-squat': require('./assets/deep-back-squat.webp'), 'bench-press': require('./assets/deep-bench-press.webp'), 'bent-over-row': require('./assets/deep-bent-over-row.webp'), 'romanian-deadlift': require('./assets/deep-romanian-deadlift.webp'),
  'calf-raise': require('./assets/deep-calf-raise.webp'), 'push-up': require('./assets/deep-push-up.webp'), 'overhead-press': require('./assets/deep-overhead-press.webp'), 'reverse-lunge': require('./assets/deep-reverse-lunge.webp'),
};
