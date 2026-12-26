// Still pictures of the host, drawn by the same renderer as the live figure: one per movement, at its most telling moment
// and from its best side, in the first outfit. All of them share one scale and one floor, so nothing jumps between them.
import type { ImageSourcePropType } from 'react-native';
import type { MoveId } from '../moves';
import type { OutfitId } from './looks';
import type { SpotId } from './types';

export type StillPicture = { picture: ImageSourcePropType; /** The shadow by itself, tinted by the light of the room. */ shadow: ImageSourcePropType; /** Metres the whole movement needs, from Bounds in renderer.ts: height, and half the width as seen. */ tall: number; wide: number };
/** Metres each picture shows above and below the floor line, and to either side of the middle. */
export const FRAME = { up: 2.34, down: 0.14, gesture: 0.62, exercise: 0.96 } as const;
export const SHADOW_FRAME = { from: -1, to: 2.6, up: 0.4, down: 0.15 } as const;

export const STILLS: Readonly<Record<MoveId, StillPicture>> = {
  rest: { picture: require('./stills/rest.png'), shadow: require('./stills/rest-shadow.png'), tall: 1.734, wide: 0.403 },
  wave: { picture: require('./stills/wave.png'), shadow: require('./stills/wave-shadow.png'), tall: 1.834, wide: 0.648 },
  offer: { picture: require('./stills/offer.png'), shadow: require('./stills/offer-shadow.png'), tall: 1.734, wide: 0.738 },
  think: { picture: require('./stills/think.png'), shadow: require('./stills/think-shadow.png'), tall: 1.734, wide: 0.394 },
  heart: { picture: require('./stills/heart.png'), shadow: require('./stills/heart-shadow.png'), tall: 1.734, wide: 0.41 },
  stretch: { picture: require('./stills/stretch.png'), shadow: require('./stills/stretch-shadow.png'), tall: 2.289, wide: 0.747 },
  cheer: { picture: require('./stills/cheer.png'), shadow: require('./stills/cheer-shadow.png'), tall: 2.194, wide: 0.709 },
  march: { picture: require('./stills/march.png'), shadow: require('./stills/march-shadow.png'), tall: 1.734, wide: 0.592 },
  sit: { picture: require('./stills/sit.png'), shadow: require('./stills/sit-shadow.png'), tall: 1.422, wide: 0.532 },
  'shoulder-roll': { picture: require('./stills/shoulder-roll.png'), shadow: require('./stills/shoulder-roll-shadow.png'), tall: 1.733, wide: 0.574 },
  proud: { picture: require('./stills/proud.png'), shadow: require('./stills/proud-shadow.png'), tall: 1.725, wide: 0.58 },
  'sit-to-stand': { picture: require('./stills/sit-to-stand.png'), shadow: require('./stills/sit-to-stand-shadow.png'), tall: 1.733, wide: 0.76 },
  squat: { picture: require('./stills/squat.png'), shadow: require('./stills/squat-shadow.png'), tall: 1.733, wide: 0.743 },
  'front-squat': { picture: require('./stills/front-squat.png'), shadow: require('./stills/front-squat-shadow.png'), tall: 1.735, wide: 0.517 },
  hinge: { picture: require('./stills/hinge.png'), shadow: require('./stills/hinge-shadow.png'), tall: 1.733, wide: 0.522 },
  'db-hinge': { picture: require('./stills/db-hinge.png'), shadow: require('./stills/db-hinge-shadow.png'), tall: 1.735, wide: 0.558 },
  lunge: { picture: require('./stills/lunge.png'), shadow: require('./stills/lunge-shadow.png'), tall: 1.733, wide: 0.737 },
  'calf-raise': { picture: require('./stills/calf-raise.png'), shadow: require('./stills/calf-raise-shadow.png'), tall: 1.789, wide: 0.41 },
  'db-press': { picture: require('./stills/db-press.png'), shadow: require('./stills/db-press-shadow.png'), tall: 2.22, wide: 0.575 },
  'reach-press': { picture: require('./stills/reach-press.png'), shadow: require('./stills/reach-press-shadow.png'), tall: 2.263, wide: 0.584 },
  'db-row': { picture: require('./stills/db-row.png'), shadow: require('./stills/db-row-shadow.png'), tall: 1.487, wide: 0.586 },
  'band-pull': { picture: require('./stills/band-pull.png'), shadow: require('./stills/band-pull-shadow.png'), tall: 1.734, wide: 0.972 },
  'lift-up': { picture: require('./stills/lift-up.png'), shadow: require('./stills/lift-up-shadow.png'), tall: 2.261, wide: 0.644 },
  balance: { picture: require('./stills/balance.png'), shadow: require('./stills/balance-shadow.png'), tall: 1.734, wide: 0.761 },
  'back-squat': { picture: require('./stills/back-squat.png'), shadow: require('./stills/back-squat-shadow.png'), tall: 1.724, wide: 0.797 },
  'bench-press': { picture: require('./stills/bench-press.png'), shadow: require('./stills/bench-press-shadow.png'), tall: 1.263, wide: 0.977 },
  'bent-over-row': { picture: require('./stills/bent-over-row.png'), shadow: require('./stills/bent-over-row-shadow.png'), tall: 1.348, wide: 0.802 },
  'biceps-curl': { picture: require('./stills/biceps-curl.png'), shadow: require('./stills/biceps-curl-shadow.png'), tall: 1.731, wide: 0.558 },
  deadlift: { picture: require('./stills/deadlift.png'), shadow: require('./stills/deadlift-shadow.png'), tall: 1.735, wide: 0.821 },
  'lateral-raise': { picture: require('./stills/lateral-raise.png'), shadow: require('./stills/lateral-raise-shadow.png'), tall: 1.732, wide: 0.795 },
  'overhead-press': { picture: require('./stills/overhead-press.png'), shadow: require('./stills/overhead-press-shadow.png'), tall: 2.237, wide: 0.831 },
  'pull-up': { picture: require('./stills/pull-up.png'), shadow: require('./stills/pull-up-shadow.png'), tall: 2.313, wide: 0.664 },
  'push-up': { picture: require('./stills/push-up.png'), shadow: require('./stills/push-up-shadow.png'), tall: 0.779, wide: 1.035 },
  'romanian-deadlift': { picture: require('./stills/romanian-deadlift.png'), shadow: require('./stills/romanian-deadlift-shadow.png'), tall: 1.734, wide: 0.739 },
};
/** Standing easy, seen from behind. */
export const BACK: StillPicture = { picture: require('./stills/rest-back.png'), shadow: require('./stills/rest-back-shadow.png'), tall: 1.734, wide: 0.355 };
/** Head and shoulders of every guide, 168 pixels square. */
export const GUIDES: Readonly<Record<OutfitId, ImageSourcePropType>> = { pine: require('./stills/guide-pine.png'), slate: require('./stills/guide-slate.png'), clay: require('./stills/guide-clay.png'), ochre: require('./stills/guide-ochre.png') };

type Marks = Partial<Record<SpotId, readonly (readonly [x: number, y: number, size: number])[]>>;
/** Where the sore spots of spots.ts lie on the standing pictures, in metres from the middle of the floor line. */
export const FRONT_MARKS: Marks = {
  neck: [[0.014, 1.453, 0.085]],
  shoulder: [[0.204, 1.341, 0.105], [-0.168, 1.349, 0.105]],
  'elbow-wrist': [[0.22, 1.072, 0.075], [-0.186, 1.081, 0.075], [0.212, 0.844, 0.065], [-0.208, 0.855, 0.065]],
  hip: [[0.135, 0.877, 0.105], [-0.108, 0.884, 0.105]],
  knee: [[0.101, 0.46, 0.09], [-0.082, 0.466, 0.09]],
  'ankle-foot': [[0.124, 0.087, 0.095], [-0.085, 0.094, 0.095]],
};
export const BACK_MARKS: Marks = {
  neck: [[0.004, 1.44, 0.085]],
  shoulder: [[-0.192, 1.329, 0.105], [0.192, 1.329, 0.105]],
  'upper-back': [[0, 1.273, 0.15]],
  'lower-back': [[0, 1, 0.13]],
  'elbow-wrist': [[-0.21, 1.059, 0.075], [0.21, 1.059, 0.075], [-0.215, 0.848, 0.065], [0.215, 0.848, 0.065]],
  hip: [[-0.125, 0.865, 0.105], [0.125, 0.865, 0.105]],
  knee: [[-0.094, 0.45, 0.09], [0.094, 0.45, 0.09]],
  'ankle-foot': [[-0.108, 0.058, 0.095], [0.108, 0.058, 0.095]],
};
