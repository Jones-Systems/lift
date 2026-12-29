// Still pictures of the person at the far end of each movement, drawn by person/engine.ts on the panel's own tone.
import type { ImageSourcePropType } from 'react-native';

export const pictures: Readonly<Record<string, ImageSourcePropType>> = {
  'back-squat': require('./art/back-squat.png'),
  'push-up': require('./art/push-up.png'),
  'bent-over-row': require('./art/bent-over-row.png'),
};
