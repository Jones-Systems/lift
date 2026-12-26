// Shapes and colours of the Precision Grid figure, in the shared rig's own units.
import type { RigContact } from '../../features/shared/figure/rig';
import { C } from './tokens';

export type FigurePaint = Record<'near' | 'far' | 'joint' | 'path' | 'dot' | 'weight' | 'floor', string>;
/** A limb is one round-ended stroke from its joint to the next. [length down from the joint, thickness]. */
export const LIMB: Record<string, readonly [number, number]> = {
  upperArmNear: [34, 13], forearmNear: [30, 11], upperArmFar: [34, 13], forearmFar: [30, 11],
  thighNear: [46, 18], shinNear: [44, 14], thighFar: [46, 18], shinFar: [44, 14],
};
/** What to watch in each exercise: the part whose path the red dot traces. */
export const WATCH: Record<string, RigContact> = {
  'goblet-squat': 'sacrum', squat: 'sacrum', 'floor-press': 'nearPalm', 'supported-row': 'nearPalm', 'romanian-deadlift': 'shoulders',
  'calf-raise': 'headTop', 'split-squat': 'sacrum', 'glute-bridge': 'sacrum', 'wall-push-up': 'shoulders', 'push-up': 'shoulders',
  'overhead-press': 'nearPalm', 'bicep-curl': 'nearPalm', 'dead-bug': 'nearPalm', 'forearm-plank': 'sacrum',
};
export const FIGURE = {
  pad: 18, ground: 226, headSize: 30, headUp: 20, foot: 'M-6 86 A7 7 0 0 1 6 84 C14 88 25 90 25 95 A3.5 3.5 0 0 1 21.5 98.5 H-4 A5 5 0 0 1 -9 93 Z',
  torso: 'M-10 -2 L-12 -47 A12 12 0 0 1 12 -47 L10 -2 A10 10 0 0 1 -10 -2 Z', hip: 'M-11 -3 A11 11 0 1 1 11 -3 A11 11 0 0 1 -11 -3 Z',
  handSize: 11, handDown: 6, jointSize: 5, traceDot: 3.4, traceCount: 18, redDot: 11,
  floorDot: 4, floorGap: 10, weightBox: 56, weight: { bar: 24, barThick: 5, plate: 9, plateTall: 26 },
  standingBox: { x: 24, y: 10, width: 186, height: 238 },
  onWhite: { near: C.ink, far: '#9C9C95', joint: C.white, path: C.redSoft, dot: C.red, weight: C.red, floor: C.planned },
  onRed: { near: C.white, far: '#FFB4AB', joint: C.red, path: '#FFC9C2', dot: C.ink, weight: C.ink, floor: '#FF9C90' },
} as const;
