// Pictures of the person at the telling moment of each movement, drawn by the live renderer. Metro needs each file named in full.
import type { ImageSourcePropType } from 'react-native';
import type { PersonMove } from './moves';

export const STILLS: Readonly<Record<PersonMove | 'standing', ImageSourcePropType>> = {
  'dumbbell-squat': require('./assets/dumbbell-squat.webp'),
  'push-up': require('./assets/push-up.webp'),
  'romanian-deadlift': require('./assets/romanian-deadlift.webp'),
  'bent-over-row': require('./assets/bent-over-row.webp'),
  'hip-hinge': require('./assets/hip-hinge.webp'),
  'calf-raise': require('./assets/calf-raise.webp'),
  'bodyweight-squat': require('./assets/bodyweight-squat.webp'),
  standing: require('./assets/standing.webp'),
};

/**
 * Where each picture lies in the square the live person is framed in: left, top and width, as shares of it. The last number is
 * how much larger that square is than the stage is high, for a lying body that the width of the stage would hold back.
 */
export const STILL_PLACES: Readonly<Record<PersonMove | 'standing', readonly [left: number, top: number, wide: number, grow: number]>> = {
  'dumbbell-squat': [0.12, 0.267, 0.712, 1],
  'push-up': [0.158, 0.318, 0.621, 1.6],
  'romanian-deadlift': [0.206, 0.296, 0.645, 1],
  'bent-over-row': [0.138, 0.098, 0.83, 1],
  'hip-hinge': [0.152, 0.279, 0.687, 1],
  'calf-raise': [0.003, 0.02, 0.973, 1],
  'bodyweight-squat': [0.164, 0.284, 0.663, 1],
  standing: [0.018, 0.013, 0.98, 1],
};
