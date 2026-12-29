// Pictures of the body, drawn by the live one on a clear ground: standing from the front and the back with nothing lit, and every
// movement at its far end with its own muscles lit. Both looks share them. Metro needs each file named in full.
import type { ImageSourcePropType } from 'react-native';
import type { PoseId } from '../figure/stageProps';

export type StillId = PoseId | 'stand-back' | 'push-up-top';
export const STILLS: Readonly<Record<StillId, ImageSourcePropType>> = {
  'stand': require('./clear-stand.webp'),
  'stand-back': require('./clear-stand-back.webp'),
  'sit-to-stand': require('./clear-sit-to-stand.webp'),
  'bodyweight-hinge': require('./clear-bodyweight-hinge.webp'),
  'step-back-lunge': require('./clear-step-back-lunge.webp'),
  'bodyweight-calf-raise': require('./clear-bodyweight-calf-raise.webp'),
  'reach-up': require('./clear-reach-up.webp'),
  'back-squat': require('./clear-back-squat.webp'),
  'bench-press': require('./clear-bench-press.webp'),
  'bent-over-row': require('./clear-bent-over-row.webp'),
  'biceps-curl': require('./clear-biceps-curl.webp'),
  'calf-raise': require('./clear-calf-raise.webp'),
  'deadlift': require('./clear-deadlift.webp'),
  'lateral-raise': require('./clear-lateral-raise.webp'),
  'overhead-press': require('./clear-overhead-press.webp'),
  'pull-up': require('./clear-pull-up.webp'),
  'push-up': require('./clear-push-up.webp'),
  'push-up-top': require('./clear-push-up-top.webp'),
  'reverse-lunge': require('./clear-reverse-lunge.webp'),
  'romanian-deadlift': require('./clear-romanian-deadlift.webp'),
};
