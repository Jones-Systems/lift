// The movements the body shows in this set. Lifts with a bar are the engine's own files. The others reuse those files and
// change only what the hands do and hold.
import { EXERCISE_FILES } from '../../../shared/figure3d/exercises';

const plain = (id: string, from: keyof typeof EXERCISE_FILES, change: Record<string, unknown>) => { const { targets, ...file } = EXERCISE_FILES[from] as unknown as Record<string, unknown>; return { ...file, targets: {}, load: { kind: 'none', share: 0 }, ...change, id }; };
/** In hip widths. */
const STANCE = 1.6;
const arms = { hands: { mode: 'free', elevation: [10, 10], plane: 10, bend: 12, pronation: 80 } };
const PAIR = { kind: 'dumbbells', share: 0.2 };
const SQUAT = {
  root: { mode: 'stand', over: 'balance' }, elbows: undefined, tempo: { first: 'lower', start: 0.7, out: 2, end: 0.3, back: 1.7 }, feet: { width: STANCE, toeOut: 14 },
  pose: { knee: [6, 92], pelvis: [4, 24], lumbar: [0, 8], neck: [-2, -20], chin: [2, 8], retract: 4 },
};
export const FIGURE_MOVES = {
  /** Without a weight, arms out in front. */
  air: plain('sbk-air-squat', 'back-squat', { ...SQUAT, hands: { mode: 'free', elevation: [22, 74], plane: [80, 88], bend: [24, 14], pronation: [80, 80] } }),
  /** Both palms at one dumbbell in front of the chest. The engine puts one in each hand; `oneBell` makes them one. */
  squat: plain('sbk-goblet-squat', 'back-squat', { ...SQUAT, load: PAIR, hands: { mode: 'free', elevation: [34, 34], plane: 50, rotation: -30, bend: 120, pronation: 68 } }),
  calf: plain('sbk-calf', 'calf-raise', { ...arms, elbows: undefined }),
  pushup: plain('sbk-pushup', 'push-up', {}),
  lunge: EXERCISE_FILES['reverse-lunge'], hinge: EXERCISE_FILES['romanian-deadlift'], bench: EXERCISE_FILES['bench-press'], deadlift: EXERCISE_FILES.deadlift, curl: EXERCISE_FILES['biceps-curl'],
  row: plain('sbk-row', 'bent-over-row', { load: PAIR, elbows: undefined, hands: { mode: 'free', elevation: [62, 2], plane: 86, bend: [8, 74], pronation: [80, 40] } }),
  press: plain('sbk-press', 'overhead-press', { load: PAIR, elbows: undefined, hands: { mode: 'free', elevation: [55, 168], plane: [30, 48], rotation: [50, 30], bend: [120, 10], pronation: [120, 120] } }),
} as const;
export type FigureMove = keyof typeof FIGURE_MOVES;
export const VIEW: Record<FigureMove, readonly [yaw: number, pitch: number, zoom: number, /** The far end of the rep. */ far: number]> = { air: [0.72, 0.12, 1.06, 0.5], squat: [0.72, 0.12, 1.06, 0.5], calf: [2.5, 0.12, 1.06, 0.4], pushup: [0.86, 0.2, 1.08, 0.5], lunge: [1, 0.12, 1.16, 0.5], hinge: [1.05, 0.12, 1.16, 0.5], bench: [0.86, 0.24, 1.2, 0.5], deadlift: [0.9, 0.12, 1.18, 0.02], curl: [0.5, 0.1, 1.06, 0.45], row: [0.95, 0.12, 1.04, 0.45], press: [0.42, 0.08, 1.04, 0.45] };
export type FigureProps = { move: FigureMove; playing: boolean; ground: string; mat: string; height: number; label: string };
