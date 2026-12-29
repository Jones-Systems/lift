// Movements of the first weeks that the shared 3D engine does not ship. Exercises are data only: to add one, add its JSON
// file here. Every target in them is Form's own estimate, not a published range.
import chairSquat from './chair-squat.json';
import dumbbellRdl from './dumbbell-rdl.json';
import dumbbellRow from './dumbbell-row.json';
import dumbbellSquat from './dumbbell-squat.json';
import hipHinge from './hip-hinge.json';
import raisedPushUp from './raised-push-up.json';

export { openHands } from './finish';

/** Typed as unknown on purpose: parseExercise is the only way from a file to an Exercise. */
export const ON12_EXERCISE_FILES: Readonly<Record<string, unknown>> = {
  'chair-squat': chairSquat,
  'dumbbell-squat': dumbbellSquat,
  'dumbbell-rdl': dumbbellRdl,
  'hip-hinge': hipHinge,
  'raised-push-up': raisedPushUp,
  'dumbbell-row': dumbbellRow,
};

export type MoveView = {
  /** Where the camera starts: turn, height, closeness. */ view: readonly [yaw: number, pitch: number, zoom: number];
  /** Two moments that explain the movement on their own, as shares of one repetition: its start and its far end. */ stills: readonly [start: number, end: number];
};
export const ON12_VIEWS: Readonly<Record<string, MoveView>> = {
  'chair-squat': { view: [0.95, 0.1, 1], stills: [0, 0.6] },
  'dumbbell-squat': { view: [0.8, 0.1, 1], stills: [0, 0.59] },
  'dumbbell-rdl': { view: [1.05, 0.1, 1], stills: [0, 0.58] },
  'hip-hinge': { view: [1.1, 0.1, 1], stills: [0, 0.59] },
  'raised-push-up': { view: [1.2, 0.14, 1], stills: [0, 0.6] },
  'dumbbell-row': { view: [0.95, 0.12, 1], stills: [0, 0.5] },
};

/**
 * A plain block that the body meets, in metres, centred from side to side. `from` and `to` run along the way the person faces,
 * so a seat lies behind the feet and an edge for the hands lies in front of them. The exercise format has no word for either,
 * so whoever draws the figure draws these too. The raised push-up means nothing without its edge: show both or neither.
 */
export type Support = { kind: 'seat' | 'edge'; /** Top surface above the floor. */ high: number; from: number; to: number; /** Side to side. */ across: number; /** Thickness of the top. */ thick: number };
export const ON12_SUPPORTS: Readonly<Record<string, Support>> = {
  'chair-squat': { kind: 'seat', high: 0.45, from: -0.46, to: -0.06, across: 0.44, thick: 0.04 },
  'raised-push-up': { kind: 'edge', high: 0.76, from: 0.91, to: 1.3, across: 0.84, thick: 0.04 },
};
