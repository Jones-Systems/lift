// The movements the 3D person can show. Each plays its own exercise file, the engine's or one of the first weeks' in
// moves3d, so what is on screen is always the movement that is named, never a stand-in for another one.
import figureHeader from '../../../../assets/figure/figure.json';
import { EXERCISE_FILES } from '../../shared/figure3d/exercises';
import { ON12_EXERCISE_FILES, ON12_SUPPORTS, ON12_VIEWS, type Support } from '../moves3d';

export type MoveId = 'chair-squat' | 'dumbbell-squat' | 'hip-hinge' | 'dumbbell-rdl' | 'raised-push-up' | 'dumbbell-row'
  | 'back-squat' | 'reverse-lunge' | 'calf-raise' | 'deadlift' | 'romanian-deadlift' | 'bench-press' | 'push-up'
  | 'overhead-press' | 'lateral-raise' | 'bent-over-row' | 'pull-up' | 'biceps-curl';
export type MoveInfo = {
  id: MoveId; name: string;
  /** The one thing to think about while doing it. */ cue: string;
  /** What it works, in plain words, main ones first. */ muscles: readonly string[];
  /** Where the camera starts: turn, height, closeness. */ view: readonly [yaw: number, pitch: number, zoom: number];
  /** Two moments that explain the movement on their own: its start and its far end, as shares of one repetition. */ stills: readonly [start: number, middle: number];
};

const move = (id: MoveId, name: string, cue: string, muscles: string[], view: MoveInfo['view'], middle = 0.45): MoveInfo => ({ id, name, cue, muscles, view, stills: [0, middle] });

const ALL: readonly MoveInfo[] = [
  move('chair-squat', 'Squat to a chair', 'Touch the seat lightly, then stand tall.', ['Front of the thighs', 'Glutes'], [0.95, 0.1, 1], 0.6),
  move('dumbbell-squat', 'Dumbbell squat', 'Sit down between your feet, whole foot on the floor.', ['Front of the thighs', 'Glutes'], [0.8, 0.1, 1], 0.59),
  move('hip-hinge', 'Hip hinge', 'Send your hips back and keep your back long.', ['Back of the thighs', 'Glutes'], [1.1, 0.1, 1], 0.59),
  move('dumbbell-rdl', 'Dumbbell Romanian deadlift', 'Send your hips back, weights close to your legs.', ['Back of the thighs', 'Glutes'], [1.05, 0.1, 1], 0.58),
  move('raised-push-up', 'Raised push-up', 'Keep one line from head to heels.', ['Chest', 'Back of the arms'], [1.0, 0.12, 1], 0.55),
  move('dumbbell-row', 'Dumbbell row', 'Pull your elbow back, body still.', ['Upper back', 'Sides of the back'], [0.95, 0.12, 1], 0.5),
  move('back-squat', 'Back squat', 'Sit down between your feet, whole foot on the floor.', ['Front of the thighs', 'Glutes'], [0.78, 0.1, 1], 0.5),
  move('reverse-lunge', 'Reverse lunge', 'Step back and drop straight down.', ['Front of the thighs', 'Glutes'], [1.0, 0.1, 1], 0.55),
  move('calf-raise', 'Calf raise', 'Rise, pause, then lower slowly.', ['Calves'], [0.9, 0.08, 1], 0.42),
  move('deadlift', 'Deadlift', 'Push the floor away and stand tall.', ['Glutes', 'Back of the thighs', 'Lower back'], [0.95, 0.12, 1], 0.5),
  move('romanian-deadlift', 'Romanian deadlift', 'Send your hips back and keep your back long.', ['Back of the thighs', 'Glutes'], [1.05, 0.1, 1], 0.5),
  move('bench-press', 'Bench press', 'Lower with control, then press.', ['Chest', 'Back of the arms'], [1.15, 0.3, 1], 0.5),
  move('push-up', 'Push-up', 'Keep one line from head to heels.', ['Chest', 'Back of the arms'], [1.0, 0.16, 1], 0.55),
  move('overhead-press', 'Overhead press', 'Ribs down, legs still.', ['Shoulders', 'Back of the arms'], [0.6, 0.06, 1], 0.5),
  move('lateral-raise', 'Lateral raise', 'Stop at shoulder height.', ['Sides of the shoulders'], [0.45, 0.08, 1], 0.42),
  move('bent-over-row', 'Bent-over row', 'Pull toward your belly, body still.', ['Upper back', 'Sides of the back'], [0.95, 0.12, 1], 0.45),
  move('pull-up', 'Pull-up', 'Drive your elbows down.', ['Sides of the back', 'Front of the arms'], [0.7, 0.04, 1], 0.5),
  move('biceps-curl', 'Biceps curl', 'Lower more slowly than you lift.', ['Front of the arms'], [0.6, 0.08, 1], 0.46),
];
/** Every exercise file the person can play. */
const FILES: Readonly<Record<string, unknown>> = { ...EXERCISE_FILES, ...ON12_EXERCISE_FILES };
export const exerciseFile = (id: MoveId): unknown => FILES[id];
/** Share of the filmed tempo to play at, easy to follow. The first weeks' files are already written slowly. */
export const paceOf = (id: MoveId): number => (ON12_EXERCISE_FILES[id] ? 0.85 : 0.62);
/** The seat or table a movement needs, if any. */
export const supportOf = (id: string): Support | undefined => ON12_SUPPORTS[id];
/** The movements that have a file. A view written beside the file wins over the one above. */
export const MOVES: readonly MoveInfo[] = ALL.filter((m) => FILES[m.id]).map((m) => ({ ...m, ...ON12_VIEWS[m.id] }));
/** Whether there is a moving figure for a movement. */
export const hasFigure = (id: string | null): id is MoveId => MOVES.some((m) => m.id === id);
export const moveInfo = (id: MoveId): MoveInfo => MOVES.find((m) => m.id === id) ?? MOVES[0];
/** The movement's own coaching points, from its exercise file. */
export const cuesOf = (id: MoveId): readonly string[] => (FILES[id] as { cues: string[] }).cues;

/** The credit stored with the model. Every screen that shows the person shows this line. */
export const FIGURE_CREDIT: string = figureHeader.attribution;
