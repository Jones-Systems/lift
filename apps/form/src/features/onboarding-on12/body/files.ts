// Where the live person's files are: one for each person and one for each movement, made by make/. Web only.
import { Asset } from 'expo-asset';
import type { MoveId } from './moves';
import type { Age } from './tokens';

const PERSONS: Readonly<Record<Age, number>> = { older: require('./assets/older.bin'), younger: require('./assets/younger.bin') };
const CLIPS: Readonly<Record<MoveId, number>> = {
  'chair-squat': require('./assets/chair-squat.bin'),
  'dumbbell-squat': require('./assets/dumbbell-squat.bin'),
  'hip-hinge': require('./assets/hip-hinge.bin'),
  'dumbbell-rdl': require('./assets/dumbbell-rdl.bin'),
  'raised-push-up': require('./assets/raised-push-up.bin'),
  'dumbbell-row': require('./assets/dumbbell-row.bin'),
  'back-squat': require('./assets/back-squat.bin'),
  'reverse-lunge': require('./assets/reverse-lunge.bin'),
  'calf-raise': require('./assets/calf-raise.bin'),
  'deadlift': require('./assets/deadlift.bin'),
  'romanian-deadlift': require('./assets/romanian-deadlift.bin'),
  'bench-press': require('./assets/bench-press.bin'),
  'push-up': require('./assets/push-up.bin'),
  'overhead-press': require('./assets/overhead-press.bin'),
  'lateral-raise': require('./assets/lateral-raise.bin'),
  'bent-over-row': require('./assets/bent-over-row.bin'),
  'pull-up': require('./assets/pull-up.bin'),
  'biceps-curl': require('./assets/biceps-curl.bin'),
};
async function load(file: number): Promise<ArrayBuffer> {
  const res = await fetch(Asset.fromModule(file).uri); if (!res.ok) throw new Error('A file of the figure did not download'); return res.arrayBuffer();
}
export const personFile = (age: Age): Promise<ArrayBuffer> => load(PERSONS[age]);
export const clipFile = (move: MoveId): Promise<ArrayBuffer> => load(CLIPS[move]);
