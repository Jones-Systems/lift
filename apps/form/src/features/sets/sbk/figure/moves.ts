// The movements the body shows in this set, without equipment. They reuse the engine's own files and change only what the
// hands do, so nothing is held.
import { EXERCISE_FILES } from '../../../shared/figure3d/exercises';

const plain = (id: string, from: keyof typeof EXERCISE_FILES, change: Record<string, unknown>) => { const { targets, ...file } = EXERCISE_FILES[from] as unknown as Record<string, unknown>; return { ...file, targets: {}, load: { kind: 'none', share: 0 }, ...change, id }; };
/** In hip widths. */
const STANCE = 1.6;
const arms = { hands: { mode: 'free', elevation: [10, 10], plane: 10, bend: 12, pronation: 80 } };
export const FIGURE_MOVES = {
  squat: plain('sbk-squat', 'back-squat', {
    root: { mode: 'stand', over: 'balance' }, hands: { mode: 'free', elevation: [22, 74], plane: [80, 88], bend: [24, 14], pronation: [80, 80] }, elbows: undefined,
    tempo: { first: 'lower', start: 0.7, out: 2, end: 0.3, back: 1.7 }, feet: { width: STANCE, toeOut: 14 },
    pose: { knee: [6, 92], pelvis: [4, 24], lumbar: [0, 8], neck: [-2, -20], chin: [2, 8], retract: 4 },
  }),
  calf: plain('sbk-calf', 'calf-raise', { ...arms, elbows: undefined }),
  pushup: plain('sbk-pushup', 'push-up', {}),
  lunge: plain('sbk-lunge', 'reverse-lunge', { ...arms, elbows: undefined }),
} as const;
export type FigureMove = keyof typeof FIGURE_MOVES;
export const VIEW: Record<FigureMove, readonly [yaw: number, pitch: number, zoom: number, /** The far end of the rep. */ far: number]> = { squat: [0.72, 0.12, 1.06, 0.5], calf: [2.5, 0.12, 1.06, 0.4], pushup: [0.86, 0.2, 1.08, 0.5], lunge: [1, 0.12, 1.04, 0.5] };
export type FigureProps = { move: FigureMove; playing: boolean; ground: string; mat: string; height: number; label: string };
