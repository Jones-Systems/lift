import type { ImageSourcePropType } from 'react-native';
import type { Movement } from '../athlete/contract';

/** Still pictures of the 3D person at the far end of each rep, drawn by body/renderer.ts, with a clear background. */
export const pictures: { [M in Movement]: ImageSourcePropType } = {
  'bodyweight-squat': require('./stills/bodyweight-squat.webp'),
  'goblet-squat': require('./stills/goblet-squat.webp'),
  'dumbbell-hinge': require('./stills/dumbbell-hinge.webp'),
  'overhead-press': require('./stills/overhead-press.webp'),
  'floor-press': require('./stills/floor-press.webp'),
  'supported-row': require('./stills/supported-row.webp'),
  'bicep-curl': require('./stills/bicep-curl.webp'),
  'calf-raise': require('./stills/calf-raise.webp'),
  'push-up': require('./stills/push-up.webp'),
  'wall-push-up': require('./stills/wall-push-up.webp'),
  'split-squat': require('./stills/split-squat.webp'),
  'glute-bridge': require('./stills/glute-bridge.webp'),
  'dead-bug': require('./stills/dead-bug.webp'),
  'forearm-plank': require('./stills/forearm-plank.webp'),
};

/** The same person at the start of the rep, for phones that show two moments instead of the live figure. */
export const starts: { [M in Movement]: ImageSourcePropType } = {
  'bodyweight-squat': require('./stills/start/bodyweight-squat.webp'),
  'goblet-squat': require('./stills/start/goblet-squat.webp'),
  'dumbbell-hinge': require('./stills/start/dumbbell-hinge.webp'),
  'overhead-press': require('./stills/start/overhead-press.webp'),
  'floor-press': require('./stills/start/floor-press.webp'),
  'supported-row': require('./stills/start/supported-row.webp'),
  'bicep-curl': require('./stills/start/bicep-curl.webp'),
  'calf-raise': require('./stills/start/calf-raise.webp'),
  'push-up': require('./stills/start/push-up.webp'),
  'wall-push-up': require('./stills/start/wall-push-up.webp'),
  'split-squat': require('./stills/start/split-squat.webp'),
  'glute-bridge': require('./stills/start/glute-bridge.webp'),
  'dead-bug': require('./stills/start/dead-bug.webp'),
  'forearm-plank': require('./stills/start/forearm-plank.webp'),
};

/** The snacks have a person of their own, the same one from the first movement to the last. */
export const snackPictures: { [M in Movement]?: ImageSourcePropType } = {
  'bodyweight-squat': require('./stills/snack/bodyweight-squat.webp'),
  'goblet-squat': require('./stills/snack/goblet-squat.webp'),
  'dumbbell-hinge': require('./stills/snack/dumbbell-hinge.webp'),
  'overhead-press': require('./stills/snack/overhead-press.webp'),
  'supported-row': require('./stills/snack/supported-row.webp'),
  'bicep-curl': require('./stills/snack/bicep-curl.webp'),
  'calf-raise': require('./stills/snack/calf-raise.webp'),
  'push-up': require('./stills/snack/push-up.webp'),
  'wall-push-up': require('./stills/snack/wall-push-up.webp'),
  'split-squat': require('./stills/snack/split-squat.webp'),
};
export const snackStarts: { [M in Movement]?: ImageSourcePropType } = {
  'bodyweight-squat': require('./stills/snack/start/bodyweight-squat.webp'),
  'goblet-squat': require('./stills/snack/start/goblet-squat.webp'),
  'dumbbell-hinge': require('./stills/snack/start/dumbbell-hinge.webp'),
  'overhead-press': require('./stills/snack/start/overhead-press.webp'),
  'supported-row': require('./stills/snack/start/supported-row.webp'),
  'bicep-curl': require('./stills/snack/start/bicep-curl.webp'),
  'calf-raise': require('./stills/snack/start/calf-raise.webp'),
  'push-up': require('./stills/snack/start/push-up.webp'),
  'wall-push-up': require('./stills/snack/start/wall-push-up.webp'),
  'split-squat': require('./stills/snack/start/split-squat.webp'),
};
