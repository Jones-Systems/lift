// The twelve movements the 3D body can show, in the words the app uses. The body plays the engine's own exercise files, so
// a movement here is always the one on screen: a back squat is a back squat, never a stand-in for another lift.
import { EXERCISE_FILES } from '../../features/shared/figure3d/exercises';
import type { WorldId } from './tokens';

export type MoveId = 'back-squat' | 'reverse-lunge' | 'calf-raise' | 'deadlift' | 'romanian-deadlift' | 'bench-press' | 'push-up'
  | 'overhead-press' | 'lateral-raise' | 'bent-over-row' | 'pull-up' | 'biceps-curl';
export type Kind = 'Legs' | 'Hips' | 'Push' | 'Shoulders' | 'Pull';
export type MoveInfo = {
  id: MoveId; name: string; kind: Kind; world: WorldId;
  /** The one thing to think about while doing it. */ cue: string;
  /** Muscle groups named on the body, main ones first. Kept few, so the names stay readable on a phone. */ main: readonly string[]; help: readonly string[];
  /** Where the camera starts: turn, height, closeness. */ view: readonly [yaw: number, pitch: number, zoom: number];
  /** Two moments that explain the movement on their own: its start and its far end. */ stills: readonly [number, number];
};

const WORLD: Record<Kind, WorldId> = { Legs: 'aqua', Hips: 'leaf', Push: 'coral', Shoulders: 'sun', Pull: 'sky' };
const move = (id: MoveId, name: string, kind: Kind, cue: string, main: string[], help: string[], view: MoveInfo['view'], stills: MoveInfo['stills'] = [0, 0.45]): MoveInfo =>
  ({ id, name, kind, world: WORLD[kind], cue, main, help, view, stills });

export const MOVE_LIST: readonly MoveInfo[] = [
  move('back-squat', 'Back squat', 'Legs', 'Sit between your feet.', ['quads', 'gluteMax'], ['adductors'], [0.62, 0.16, 1.02], [0, 0.56]),
  move('bench-press', 'Bench press', 'Push', 'Lower with control.', ['pecs', 'triceps'], ['deltFront'], [2.55, 0.55, 1.06], [0, 0.55]),
  move('bent-over-row', 'Bent-over row', 'Pull', 'Pull toward your belly.', ['lats', 'trapMid'], ['deltRear', 'biceps'], [2.3, 0.3, 1], [0, 0.48]),
  move('romanian-deadlift', 'Romanian deadlift', 'Hips', 'Send your hips back.', ['hams', 'gluteMax'], ['erectors'], [2.3, 0.18, 1], [0, 0.55]),
  move('calf-raise', 'Calf raise', 'Legs', 'Rise, pause, lower.', ['calves'], [], [2.5, 0.14, 1.04], [0, 0.42]),
  move('push-up', 'Push-up', 'Push', 'Keep one long line.', ['pecs', 'triceps'], ['deltFront'], [0.86, 0.2, 1.06], [0, 0.56]),
  move('overhead-press', 'Overhead press', 'Shoulders', 'Ribs down, legs still.', ['deltFront', 'triceps'], ['trapUpper'], [0.55, 0.12, 1], [0, 0.5]),
  move('pull-up', 'Pull-up', 'Pull', 'Drive your elbows down.', ['lats', 'biceps'], ['deltRear'], [2.4, 0.1, 1], [0, 0.5]),
  move('reverse-lunge', 'Reverse lunge', 'Legs', 'Drop straight down.', ['quads', 'gluteMax'], ['hams'], [1.0, 0.14, 1.02], [0, 0.57]),
  move('deadlift', 'Deadlift', 'Hips', 'Push the floor away.', ['gluteMax', 'hams', 'erectors'], ['quads'], [2.3, 0.2, 1], [0.05, 0.6]),
  move('lateral-raise', 'Lateral raise', 'Shoulders', 'Stop at shoulder height.', ['deltSide'], ['deltFront', 'trapUpper'], [0.45, 0.12, 1.06], [0, 0.42]),
  move('biceps-curl', 'Biceps curl', 'Pull', 'Lower slower than you lift.', ['biceps'], ['forearm'], [0.6, 0.12, 1.06], [0, 0.48]),
];
export const moveInfo = (id: MoveId): MoveInfo => MOVE_LIST.find((m) => m.id === id) ?? MOVE_LIST[0];

/** Muscle groups in everyday words. */
const MUSCLE: Record<string, string> = {
  abs: 'Abs', adductors: 'Inner thighs', biceps: 'Biceps', calves: 'Calves', cuff: 'Rotator cuff', deltFront: 'Front shoulders', deltRear: 'Rear shoulders',
  deltSide: 'Side shoulders', erectors: 'Lower back', forearm: 'Forearms', gluteMax: 'Glutes', gluteMed: 'Side glutes', hams: 'Hamstrings', lats: 'Lats',
  obliques: 'Obliques', pecs: 'Chest', quads: 'Quads', rhomboids: 'Mid back', serratus: 'Side ribs', trapLower: 'Lower traps', trapMid: 'Mid back', trapUpper: 'Upper traps', triceps: 'Triceps',
};
export const muscleName = (group: string): string => MUSCLE[group] ?? group;

type ExerciseFile = { cues: string[]; muscles: { primary: string[]; secondary: string[] } };
const fileOf = (id: MoveId) => EXERCISE_FILES[id] as ExerciseFile;
/** The movement's own coaching points, from its exercise file. */
export const cuesOf = (id: MoveId): readonly string[] => fileOf(id).cues;
/** Every main and helping muscle in the exercise file, in everyday words, each once. */
export function musclesOf(id: MoveId): { main: string[]; help: string[] } {
  const { primary, secondary } = fileOf(id).muscles, main = [...new Set(primary.map(muscleName))];
  return { main, help: [...new Set(secondary.map(muscleName))].filter((name) => !main.includes(name)) };
}
/** What a screen reader hears for the 3D body. */
export function describeMove(id: MoveId): string {
  const { main, help } = musclesOf(id);
  return `3D figure doing a ${moveInfo(id).name.toLowerCase()}. Main muscles: ${main.join(', ')}.${help.length ? ` Helping: ${help.join(', ')}.` : ''}`;
}
