import type { ImageSourcePropType } from 'react-native';
import type { StillId } from './types';

/** How the saved pictures were drawn, in their own points: size, scale, and where the feet stand. */
export const STILL = {
  width: 520, height: 620, perMetre: 320, x: 260, floor: 590,
  art: {
    front: require('../../../../../assets/figure/stills/front.png'),
    side: require('../../../../../assets/figure/stills/side.png'),
    ready: require('../../../../../assets/figure/stills/ready.png'),
    half: require('../../../../../assets/figure/stills/half.png'),
    low: require('../../../../../assets/figure/stills/low.png'),
  } as Record<StillId, ImageSourcePropType>,
};
