// The four bodyweight movements people talk about here. Each is the engine's own exercise with the weight put down.
import { EXERCISE_FILES } from '../../../shared/figure3d/exercises';

export type MoveId = 'squat' | 'reverse-lunge' | 'calf-raise' | 'push-up';
export type MoveInfo = {
  id: MoveId; name: string; cues: readonly string[];
  /** Where the camera starts: turn, height, closeness. */ view: readonly [number, number, number];
  /** The moment that explains the movement on its own. */ still: number; main: readonly string[]; help: readonly string[];
};
export const MOVE_LIST: readonly MoveInfo[] = [
  { id: 'squat', name: 'Squat to a chair', cues: ['Send your hips back first.', 'Touch the seat, then stand.'], view: [0.75, 0.14, 1.04], still: 0.5, main: [], help: [] },
  { id: 'reverse-lunge', name: 'Reverse lunge', cues: ['Step back, not forward.', 'Go only as low as feels right.'], view: [1.0, 0.14, 1.04], still: 0.5, main: [], help: [] },
  { id: 'calf-raise', name: 'Calf raise', cues: ['Rise over your big toes.', 'Pause, then lower slowly.'], view: [0.9, 0.12, 1.04], still: 0.42, main: [], help: [] },
  { id: 'push-up', name: 'Push-up', cues: ['Head, hips and heels in one line.', 'Lower with control.'], view: [0.86, 0.2, 1.06], still: 0.5, main: [], help: [] },
];
export const moveInfo = (id: MoveId): MoveInfo => MOVE_LIST.find((m) => m.id === id) ?? MOVE_LIST[0];

type File = Record<string, unknown> & { id: string; pose: Record<string, unknown> };
const none = { kind: 'none', share: 0 };
const FILES: Record<MoveId, unknown> = {
  squat: chairSquat(), 'reverse-lunge': { ...(EXERCISE_FILES['reverse-lunge'] as File), load: none },
  'calf-raise': { ...(EXERCISE_FILES['calf-raise'] as File), load: none }, 'push-up': EXERCISE_FILES['push-up'],
};
/** The back squat with no bar: arms reach forward as the hips go back, and the body balances over its feet. */
function chairSquat(): unknown {
  const { chin: _chin, wrist: _wrist, elevate: _elevate, ...pose } = (EXERCISE_FILES['back-squat'] as File).pose;
  return {
    ...(EXERCISE_FILES['back-squat'] as File), id: 'squat', name: 'Squat to a chair', load: none, root: { mode: 'stand', over: 'balance' }, pose,
    hands: { mode: 'free', elevation: [[0, 12], [1, 78]], plane: [[0, 80], [1, 84]], bend: [[0, 14], [1, 16]], pronation: [[0, 80], [1, 80]] },
  };
}
export const exerciseOf = (id: MoveId): unknown => FILES[id];
