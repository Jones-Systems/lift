import type { ImageSourcePropType } from 'react-native';
import type { Move } from '../model';

export const stillArt: Partial<Record<Move, ImageSourcePropType>> = {
  'back-squat': require('../assets/back-squat.webp'),
  'bench-press': require('../assets/bench-press.webp'),
  'bent-over-row': require('../assets/bent-over-row.webp'),
  'romanian-deadlift': require('../assets/romanian-deadlift.webp'),
  'reverse-lunge': require('../assets/reverse-lunge.webp'),
  'calf-raise': require('../assets/calf-raise.webp'),
  'biceps-curl': require('../assets/biceps-curl.webp'),
};
