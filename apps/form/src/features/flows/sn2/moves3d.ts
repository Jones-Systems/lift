// The movements the person shows in this flow. Each is one the shared figure already has, with the weights left out where a
// snack uses none. The squat takes its legs and trunk from the back squat and holds the arms forward instead of a bar.
import { EXERCISE_FILES } from '../../shared/figure3d/exercises';
import type { MoveId } from './model';

type File = Record<string, unknown> & { pose: Record<string, unknown>; tempo: Record<string, unknown> };
const file = (id: string) => EXERCISE_FILES[id] as File;
const bare = (id: string) => ({ ...file(id), load: { kind: 'none', share: 0 } });
const squat = file('back-squat');

export const SHOWN: Readonly<Record<MoveId, unknown>> = {
  'squat': {
    ...squat, id: 'squat', name: 'Squat', root: { mode: 'stand', over: 'balance' }, load: { kind: 'none', share: 0 },
    hands: { mode: 'free', elevation: [10, 78], plane: [40, 88], bend: [10, 12], pronation: [85, 90], rotation: 0 },
    tempo: { first: 'lower', start: 0.5, out: 2, end: 0.2, back: 1.8 },
    pose: { knee: [6, 96], pelvis: [4, 24], lumbar: [0, 10], neck: [-4, -22] },
    elbows: undefined, targets: {}, sources: [], cues: ['Sit back and down'],
  },
  'reverse-lunge': bare('reverse-lunge'),
  'calf-raise': bare('calf-raise'),
  'push-up': file('push-up'),
  'biceps-curl': file('biceps-curl'),
  'lateral-raise': file('lateral-raise'),
};
/** Where the camera stands (turn, height, closeness) and the moment that explains the move when nothing plays. */
export const VIEW: Readonly<Record<MoveId, { yaw: number; pitch: number; zoom: number; still: number }>> = {
  'squat': { yaw: 0.85, pitch: 0.1, zoom: 1, still: 0.5 },
  'reverse-lunge': { yaw: 1.05, pitch: 0.1, zoom: 1, still: 0.55 },
  'calf-raise': { yaw: 2.35, pitch: 0.08, zoom: 1, still: 0.42 },
  'push-up': { yaw: 0.95, pitch: 0.2, zoom: 1.02, still: 0.54 },
  'biceps-curl': { yaw: 0.62, pitch: 0.08, zoom: 1, still: 0.46 },
  'lateral-raise': { yaw: 0.5, pitch: 0.08, zoom: 1, still: 0.42 },
};
