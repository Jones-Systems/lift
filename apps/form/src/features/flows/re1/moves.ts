// The four movements of the sample workout. The 3D person plays the engine's own exercise files, and the cues are those
// files' cues in plainer words.
export type MoveId = 'back-squat' | 'bench-press' | 'reverse-lunge' | 'push-up';
export type Cue = { text: string; /** The moment of the rep it is about, 0 to 1. */ at: number };
export type Move = {
  name: string; load: 'bar' | 'bells' | 'body'; /** Seconds. */ rest: number; repsLabel: string; cues: readonly Cue[];
  /** Camera turn and height beside the words during rest, and on its own during the set. */ aside: readonly [number, number]; front: readonly [number, number];
};
export const MOVES: Record<MoveId, Move> = {
  'back-squat': { name: 'Back squat', load: 'bar', rest: 90, repsLabel: 'Reps', aside: [1.4, 0.08], front: [0.66, 0.12], cues: [{ text: 'Keep your whole foot flat', at: 0.56 }, { text: 'Knees follow your toes', at: 0.4 }, { text: 'Bar over the middle of your foot', at: 0.56 }] },
  'bench-press': { name: 'Bench press', load: 'bar', rest: 90, repsLabel: 'Reps', aside: [1.72, 0.14], front: [2.4, 0.4], cues: [{ text: 'Bar to your lower chest', at: 0.53 }, { text: 'Shoulder blades back and down', at: 0.02 }, { text: 'Forearms upright under the bar', at: 0.45 }] },
  'reverse-lunge': { name: 'Reverse lunge', load: 'bells', rest: 60, repsLabel: 'Reps each side', aside: [1.3, 0.08], front: [0.9, 0.12], cues: [{ text: 'Drop straight down', at: 0.55 }, { text: 'Front foot stays flat', at: 0.55 }, { text: 'Front knee over your toes', at: 0.45 }] },
  'push-up': { name: 'Push-up', load: 'body', rest: 60, repsLabel: 'Reps', aside: [1.4, 0.1], front: [0.95, 0.18], cues: [{ text: 'Head, hips and heels in one line', at: 0.55 }, { text: 'Elbows angle back', at: 0.5 }, { text: 'Lower with control', at: 0.3 }] },
};
