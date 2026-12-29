// The movements the 3D person can show. Each id has its own exercise file and the figure plays exactly that file, so what
// is on screen is always the movement it is named for. Files checked by the shared engine stay there; the ones done at home
// live in ./exercises. All of them pass the engine's own audit (tests/moves.test.cjs).
import { EXERCISE_FILES } from '../../shared/figure3d/exercises';
import bandPress from './exercises/band-press.json';
import bandRow from './exercises/band-row.json';
import chairSquat from './exercises/chair-squat.json';
import counterPushUp from './exercises/counter-push-up.json';
import dumbbellDeadlift from './exercises/dumbbell-deadlift.json';
import dumbbellRow from './exercises/dumbbell-row.json';
import gobletSquat from './exercises/goblet-squat.json';
import heldCalfRaise from './exercises/held-calf-raise.json';
import hipHinge from './exercises/hip-hinge.json';
import lowStep from './exercises/low-step.json';
import oneLegStand from './exercises/one-leg-stand.json';
import supportedRow from './exercises/supported-row.json';
import towelRow from './exercises/towel-row.json';

export type FigureMoveId = 'chair-squat' | 'dumbbell-deadlift' | 'dumbbell-row' | 'counter-push-up' | 'goblet-squat' | 'hip-hinge' | 'push-up' | 'calf-raise' | 'reverse-lunge'
  | 'low-step' | 'held-calf-raise' | 'one-leg-stand' | 'supported-row' | 'band-row' | 'band-press' | 'towel-row' | 'lateral-raise' | 'overhead-press' | 'biceps-curl' | 'bench-press' | 'bent-over-row' | 'romanian-deadlift' | 'back-squat' | 'deadlift';

export type MoveInfo = {
  /** The movement in everyday words. */ name: string;
  /** Muscle groups `focus` tints. Kept few. */ main: readonly string[];
  /** Where the camera starts: turn, height, closeness. */ view: readonly [yaw: number, pitch: number, zoom: number];
  /** The far end of the movement, 0 to 1 through one repetition. It is also the moment the calm version holds. */ far: number;
  /** What stands round the person and is part of the movement. */ around?: Surroundings;
};
/** Furniture, in metres: where the middle of a seat stands ahead of the heels (and to the left, and whether it faces the person), the near edge of a worktop, the level of either, the bottom of a staircase with its rail, where a band is fixed: in a closed door this far ahead and this high, or under the feet, and an open door seen from its edge with a towel round both handles. */
export type Surroundings = { chair?: { at: number; level?: number; aside?: number; facing?: boolean }; counter?: { edge: number; level: number }; stair?: { edge: number; rise: number; run: number; rail: { x: number; above: number } }; band?: { door: [ahead: number, level: number] } | 'feet'; towel?: { edge: number; level: number } };

const INFO: Record<FigureMoveId, MoveInfo> = {
  'chair-squat': { name: 'Chair squat', main: ['quads', 'gluteMax'], view: [0.85, 0.12, 1], far: 0.5, around: { chair: { at: -0.33, level: 0.445 } } },
  'dumbbell-deadlift': { name: 'Dumbbell deadlift', main: ['hams', 'gluteMax'], view: [0.95, 0.12, 1], far: 0.52 },
  'dumbbell-row': { name: 'Dumbbell row', main: ['lats', 'trapMid'], view: [0.95, 0.12, 1], far: 0.46 },
  'counter-push-up': { name: 'Counter push-up', main: ['pecs', 'triceps'], view: [0.95, 0.1, 1], far: 0.56, around: { counter: { edge: 0.973, level: 0.9 } } },
  'goblet-squat': { name: 'Goblet squat', main: ['quads', 'gluteMax'], view: [0.75, 0.12, 1], far: 0.52 },
  'hip-hinge': { name: 'Hip hinge', main: ['hams', 'gluteMax'], view: [0.95, 0.12, 1], far: 0.52 },
  'low-step': { name: 'Low step-up', main: ['quads', 'gluteMax'], view: [1.5, 0.14, 1], far: 0.5, around: { stair: { edge: -0.045, rise: 0.16, run: 0.3, rail: { x: 0.38, above: 0.74 } } } },
  'held-calf-raise': { name: 'Calf raise, hand on the counter', main: ['calves'], view: [1.95, 0.1, 1], far: 0.42, around: { counter: { edge: 0.44, level: 0.9 } } },
  'one-leg-stand': { name: 'One-leg stand', main: ['gluteMed', 'gluteMax'], view: [-1.8, 0.1, 1], far: 0.5, around: { counter: { edge: 0.44, level: 0.9 } } },
  'supported-row': { name: 'Supported row', main: ['lats', 'trapMid'], view: [0.95, 0.14, 1], far: 0.42, around: { chair: { at: 0.5, level: 0.445, aside: -0.13, facing: true } } },
  'band-row': { name: 'Band row', main: ['lats', 'trapMid'], view: [1.95, 0.12, 1], far: 0.46, around: { band: { door: [1.2, 1.2] } } },
  'band-press': { name: 'Band press', main: ['deltFront', 'triceps'], view: [0.6, 0.1, 1], far: 0.46, around: { band: 'feet' } },
  'towel-row': { name: 'Doorway row', main: ['lats', 'trapMid'], view: [1.4, 0.1, 1], far: 0.46, around: { towel: { edge: 0.45, level: 1.0 } } },
  'push-up': { name: 'Push-up', main: ['pecs', 'triceps'], view: [0.95, 0.16, 1], far: 0.56 },
  'calf-raise': { name: 'Calf raise', main: ['calves'], view: [0.8, 0.1, 1], far: 0.42 },
  'reverse-lunge': { name: 'Reverse lunge', main: ['quads', 'gluteMax'], view: [1.0, 0.12, 1], far: 0.57 },
  'lateral-raise': { name: 'Lateral raise', main: ['deltSide'], view: [0.45, 0.1, 1], far: 0.42 },
  'overhead-press': { name: 'Overhead press', main: ['deltFront', 'triceps'], view: [0.6, 0.1, 1], far: 0.5 },
  'biceps-curl': { name: 'Biceps curl', main: ['biceps'], view: [0.6, 0.1, 1], far: 0.48 },
  'bench-press': { name: 'Bench press', main: ['pecs', 'triceps'], view: [0.8, 0.35, 1], far: 0.55 },
  'bent-over-row': { name: 'Bent-over row', main: ['lats', 'trapMid'], view: [0.95, 0.14, 1], far: 0.46 },
  'romanian-deadlift': { name: 'Romanian deadlift', main: ['hams', 'gluteMax'], view: [0.95, 0.14, 1], far: 0.55 },
  'back-squat': { name: 'Back squat', main: ['quads', 'gluteMax'], view: [0.7, 0.12, 1], far: 0.56 },
  deadlift: { name: 'Deadlift', main: ['gluteMax', 'hams'], view: [0.95, 0.14, 1], far: 0.6 },
};
const HOME: Partial<Record<FigureMoveId, unknown>> = { 'chair-squat': chairSquat, 'counter-push-up': counterPushUp, 'dumbbell-deadlift': dumbbellDeadlift, 'dumbbell-row': dumbbellRow, 'goblet-squat': gobletSquat, 'hip-hinge': hipHinge,
  'low-step': lowStep, 'held-calf-raise': heldCalfRaise, 'one-leg-stand': oneLegStand, 'supported-row': supportedRow, 'band-row': bandRow, 'band-press': bandPress, 'towel-row': towelRow };

export const FIGURE_MOVES: readonly FigureMoveId[] = Object.keys(INFO) as FigureMoveId[];
export const moveInfo = (id: FigureMoveId): MoveInfo => INFO[id];
export const fileOf = (id: FigureMoveId): unknown => HOME[id] ?? EXERCISE_FILES[id];
/** The name to show for a movement. */
export const moveName = (id: FigureMoveId): string => INFO[id].name;
/** Where in one repetition the movement is at its far end: the bottom of a squat, the top of a raise. For `at`. */
export const farOf = (id: FigureMoveId): number => INFO[id].far;
/** Up to three short coaching points from the movement's own file. */
export const cuesOf = (id: FigureMoveId): readonly string[] => (fileOf(id) as { cues: string[] }).cues;
