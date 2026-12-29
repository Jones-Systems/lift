// The movements a snack can use, all bodyweight, as data for the shared 3D engine. The squat borrows the shared file and
// lets the bar go; nothing in the shared folder changes.
import { EXERCISE_FILES } from '../../shared/figure3d/exercises';

export type MoveId = 'squat' | 'pushup' | 'calf' | 'lunge';
type Loose = Record<string, unknown>;
const from = (id: string, over: Loose): Loose => ({ ...(EXERCISE_FILES[id] as Loose), ...over });
const pose = (id: string) => (EXERCISE_FILES[id] as { pose: Loose }).pose;
const squatPose = { ...pose('back-squat') };
delete squatPose.wrist;

export const MOVE_FILES: Record<MoveId, unknown> = {
  squat: from('back-squat', {
    id: 'ls3-squat', name: 'Squat', root: { mode: 'stand', over: 'balance' }, hands: { mode: 'sides' }, load: { kind: 'none', share: 0 },
    elbows: [[0, 0, -1], [0, 0, -1]], pose: { ...squatPose, knee: [6, 96], pelvis: [4, 30], lumbar: [1, 12], neck: [-4, -28], chin: 0, retract: 8, elevate: 0 }, targets: {}, sources: [],
  }),
  pushup: EXERCISE_FILES['push-up'],
  calf: from('calf-raise', { id: 'ls3-calf', load: { kind: 'none', share: 0 } }),
  lunge: from('reverse-lunge', { id: 'ls3-lunge', load: { kind: 'none', share: 0 } }),
};
/** Where the camera starts, and the moment that best shows the movement standing still. */
export const VIEWS: Record<MoveId, { yaw: number; pitch: number; zoom: number; far: number }> = {
  squat: { yaw: 0.95, pitch: 0.1, zoom: 1.02, far: 0.5 },
  pushup: { yaw: 1.1, pitch: 0.16, zoom: 1.04, far: 0.5 },
  calf: { yaw: 0.85, pitch: 0.1, zoom: 1.02, far: 0.42 },
  lunge: { yaw: 1.15, pitch: 0.1, zoom: 1.02, far: 0.55 },
};
