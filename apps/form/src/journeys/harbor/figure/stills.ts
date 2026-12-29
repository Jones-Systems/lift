// Key poses of the same 3D person, for screens and devices that cannot draw the person live: start, middle, hold, return.
import type { ImageSourcePropType } from 'react-native';
import type { Movement } from '../../athlete/contract';

export const poses: Record<Movement, ImageSourcePropType[]> = {
  'goblet-squat': [
    require('../../../../assets/figure/stills/goblet-squat-0.webp'),
    require('../../../../assets/figure/stills/goblet-squat-1.webp'),
    require('../../../../assets/figure/stills/goblet-squat-2.webp'),
    require('../../../../assets/figure/stills/goblet-squat-3.webp'),
  ],
  'supported-row': [
    require('../../../../assets/figure/stills/supported-row-0.webp'),
    require('../../../../assets/figure/stills/supported-row-1.webp'),
    require('../../../../assets/figure/stills/supported-row-2.webp'),
    require('../../../../assets/figure/stills/supported-row-3.webp'),
  ],
  'floor-press': [
    require('../../../../assets/figure/stills/floor-press-0.webp'),
    require('../../../../assets/figure/stills/floor-press-1.webp'),
    require('../../../../assets/figure/stills/floor-press-2.webp'),
    require('../../../../assets/figure/stills/floor-press-3.webp'),
  ],
  'dumbbell-hinge': [
    require('../../../../assets/figure/stills/dumbbell-hinge-0.webp'),
    require('../../../../assets/figure/stills/dumbbell-hinge-1.webp'),
    require('../../../../assets/figure/stills/dumbbell-hinge-2.webp'),
    require('../../../../assets/figure/stills/dumbbell-hinge-3.webp'),
  ],
  'bodyweight-squat': [
    require('../../../../assets/figure/stills/bodyweight-squat-0.webp'),
    require('../../../../assets/figure/stills/bodyweight-squat-1.webp'),
    require('../../../../assets/figure/stills/bodyweight-squat-2.webp'),
    require('../../../../assets/figure/stills/bodyweight-squat-3.webp'),
  ],
  'overhead-press': [
    require('../../../../assets/figure/stills/overhead-press-0.webp'),
    require('../../../../assets/figure/stills/overhead-press-1.webp'),
    require('../../../../assets/figure/stills/overhead-press-2.webp'),
    require('../../../../assets/figure/stills/overhead-press-3.webp'),
  ],
  'split-squat': [
    require('../../../../assets/figure/stills/split-squat-0.webp'),
    require('../../../../assets/figure/stills/split-squat-1.webp'),
    require('../../../../assets/figure/stills/split-squat-2.webp'),
    require('../../../../assets/figure/stills/split-squat-3.webp'),
  ],
  'calf-raise': [
    require('../../../../assets/figure/stills/calf-raise-0.webp'),
    require('../../../../assets/figure/stills/calf-raise-1.webp'),
    require('../../../../assets/figure/stills/calf-raise-2.webp'),
    require('../../../../assets/figure/stills/calf-raise-3.webp'),
  ],
  'push-up': [
    require('../../../../assets/figure/stills/push-up-0.webp'),
    require('../../../../assets/figure/stills/push-up-1.webp'),
    require('../../../../assets/figure/stills/push-up-2.webp'),
    require('../../../../assets/figure/stills/push-up-3.webp'),
  ],
  'bicep-curl': [
    require('../../../../assets/figure/stills/bicep-curl-0.webp'),
    require('../../../../assets/figure/stills/bicep-curl-1.webp'),
    require('../../../../assets/figure/stills/bicep-curl-2.webp'),
    require('../../../../assets/figure/stills/bicep-curl-3.webp'),
  ],
  'glute-bridge': [
    require('../../../../assets/figure/stills/glute-bridge-0.webp'),
    require('../../../../assets/figure/stills/glute-bridge-1.webp'),
    require('../../../../assets/figure/stills/glute-bridge-2.webp'),
    require('../../../../assets/figure/stills/glute-bridge-3.webp'),
  ],
  'dead-bug': [
    require('../../../../assets/figure/stills/dead-bug-0.webp'),
    require('../../../../assets/figure/stills/dead-bug-1.webp'),
    require('../../../../assets/figure/stills/dead-bug-2.webp'),
    require('../../../../assets/figure/stills/dead-bug-3.webp'),
  ],
  'wall-push-up': [
    require('../../../../assets/figure/stills/wall-push-up-0.webp'),
    require('../../../../assets/figure/stills/wall-push-up-1.webp'),
    require('../../../../assets/figure/stills/wall-push-up-2.webp'),
    require('../../../../assets/figure/stills/wall-push-up-3.webp'),
  ],
  'forearm-plank': [
    require('../../../../assets/figure/stills/forearm-plank-0.webp'),
    require('../../../../assets/figure/stills/forearm-plank-1.webp'),
    require('../../../../assets/figure/stills/forearm-plank-2.webp'),
    require('../../../../assets/figure/stills/forearm-plank-3.webp'),
  ],
};
/** One clear moment of each movement, for lists. */
export const stills: Partial<Record<Movement, ImageSourcePropType>> =
  Object.fromEntries(Object.entries(poses).map(([movement, frames]) => [movement, frames[movement === 'dead-bug' ? 1 : 2]]));
