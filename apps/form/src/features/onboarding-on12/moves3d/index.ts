// Movements of the first weeks that the shared 3D engine does not ship. Exercises are data only: to add one, add its JSON
// file here. Every target in them is Form's own estimate, not a published range.
import chairSquat from './chair-squat.json';
import dumbbellRdl from './dumbbell-rdl.json';
import dumbbellRow from './dumbbell-row.json';
import dumbbellSquat from './dumbbell-squat.json';
import hipHinge from './hip-hinge.json';

/** Typed as unknown on purpose: parseExercise is the only way from a file to an Exercise. */
export const ON12_EXERCISE_FILES: Readonly<Record<string, unknown>> = {
  'chair-squat': chairSquat,
  'dumbbell-squat': dumbbellSquat,
  'dumbbell-rdl': dumbbellRdl,
  'hip-hinge': hipHinge,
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
  'dumbbell-row': { view: [0.95, 0.12, 1], stills: [0, 0.5] },
};
