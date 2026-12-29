// Pictures of the 3D body in the clearest moment of each movement, drawn by the live renderer. Metro needs each file named in full.
import type { ImageSourcePropType } from 'react-native';
import type { BodyMove } from './moves';

/** The whole body, with room for its weights: what stands in for the live body. */
export const WHOLE: Record<BodyMove, ImageSourcePropType> = {
  'back-squat': require('./stills/back-squat.webp'),
  'bench-press': require('./stills/bench-press.webp'),
  'bent-over-row': require('./stills/bent-over-row.webp'),
  'biceps-curl': require('./stills/biceps-curl.webp'),
  'calf-raise': require('./stills/calf-raise.webp'),
  deadlift: require('./stills/deadlift.webp'),
  'lateral-raise': require('./stills/lateral-raise.webp'),
  'overhead-press': require('./stills/overhead-press.webp'),
  'pull-up': require('./stills/pull-up.webp'),
  'push-up': require('./stills/push-up.webp'),
  'reverse-lunge': require('./stills/reverse-lunge.webp'),
  'romanian-deadlift': require('./stills/romanian-deadlift.webp'),
};
/** For lists. Lifts done with the arms, standing up, come closer so they still read at the size of a thumb. */
export const bodyStill: Record<BodyMove, ImageSourcePropType> = {
  ...WHOLE,
  'biceps-curl': require('./stills/biceps-curl-close.webp'),
  'overhead-press': require('./stills/overhead-press-close.webp'),
  'pull-up': require('./stills/pull-up-close.webp'),
};

/** Where each picture was cut out of the live view: the reach of the whole rep (see body/frame.ts), then the picture's side and its middle, right and down from the middle of the view. In metres. */
export const STILL_PLACE: Record<BodyMove, readonly [tall: number, wide: number, near: number, side: number, x: number, y: number]> = {
  'back-squat': [0.9479, 0.8609, 0.9141, 1.4427, 0.0158, 0.2072],
  'bench-press': [0.864, 1.1205, 1.1227, 1.5406, 0.089, 0.0998],
  'bent-over-row': [0.7699, 0.9006, 1.0097, 1.4064, 0.1175, 0.0061],
  'biceps-curl': [0.9309, 0.5558, 0.5414, 1.8448, 0.0101, -0.0173],
  'calf-raise': [0.9563, 0.4254, 0.4718, 1.9228, -0.0291, -0.0092],
  deadlift: [0.9607, 0.9268, 1.0023, 1.3689, 0.0248, 0.2301],
  'lateral-raise': [0.9365, 0.8133, 0.5781, 1.8254, -0.0281, -0.0233],
  'overhead-press': [1.1799, 0.8937, 0.7159, 2.3624, 0.0506, 0.0038],
  'pull-up': [1.2094, 0.7584, 0.7024, 2.5794, 0.0115, 0.0315],
  'push-up': [0.5666, 1.0317, 0.9228, 1.6411, -0.0657, 0.2656],
  'reverse-lunge': [0.9595, 0.7762, 0.7226, 1.5237, 0.0178, 0.1909],
  'romanian-deadlift': [0.9532, 0.8652, 1.0105, 1.3496, 0.0866, 0.2211],
};
