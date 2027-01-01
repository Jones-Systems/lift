// The stills of one person, rendered from the same 3D body the app uses.
// Figure: BodyParts3D, © The Database Center for Life Science licensed under CC Attribution 4.0 International, adapted.
import type { ImageSourcePropType } from 'react-native';
import type { Still } from './plan';
/* eslint-disable @typescript-eslint/no-require-imports */
export const STILLS: Record<Still, ImageSourcePropType> = {
  'sit-to-stand': require('./assets/sit-to-stand.webp') as ImageSourcePropType,
  'counter-push-up': require('./assets/counter-push-up.webp') as ImageSourcePropType,
  'floor-push-up': require('./assets/floor-push-up.webp') as ImageSourcePropType,
  'hip-hinge': require('./assets/hip-hinge.webp') as ImageSourcePropType,
  'dumbbell-hinge': require('./assets/dumbbell-hinge.webp') as ImageSourcePropType,
  'dumbbell-row': require('./assets/dumbbell-row.webp') as ImageSourcePropType,
  'band-row': require('./assets/band-row.webp') as ImageSourcePropType,
  'heel-raise': require('./assets/heel-raise.webp') as ImageSourcePropType,
  'march': require('./assets/march.webp') as ImageSourcePropType,
  'one-leg': require('./assets/one-leg.webp') as ImageSourcePropType,
  'step-up': require('./assets/step-up.webp') as ImageSourcePropType,
  'overhead-press': require('./assets/overhead-press.webp') as ImageSourcePropType,
  'bench-press': require('./assets/bench-press.webp') as ImageSourcePropType,
  'dumbbell-squat': require('./assets/dumbbell-squat.webp') as ImageSourcePropType,
  'side-raise': require('./assets/side-raise.webp') as ImageSourcePropType,
  'curl': require('./assets/curl.webp') as ImageSourcePropType,
  'lunge': require('./assets/lunge.webp') as ImageSourcePropType,
};
export const FRONT = require('./assets/front.webp') as ImageSourcePropType;
export const BACK = require('./assets/back.webp') as ImageSourcePropType;
export const SIGN_IN = { apple: require('./assets/signin/apple.png') as ImageSourcePropType, google: require('./assets/signin/google.png') as ImageSourcePropType };
export const CREDIT = 'Figure: BodyParts3D, © The Database Center for Life Science licensed under CC Attribution 4.0 International, adapted.';
