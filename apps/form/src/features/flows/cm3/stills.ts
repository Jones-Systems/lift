// The start of each movement, drawn by Figure.web.tsx and saved, for the moment before the live person has loaded.
import type { ImageSourcePropType } from 'react-native';
import type { MoveId } from './model';

export const stills: Record<MoveId, ImageSourcePropType> = {
  'back-squat': require('./assets/back-squat.webp'),
  'bench-press': require('./assets/bench-press.webp'),
  'bent-over-row': require('./assets/bent-over-row.webp'),
};
