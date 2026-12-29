// One solved rep per movement and one clock for the whole app. Every figure reads the same moment of the same rep, so changing
// the finish or the light never restarts a movement.
import anatomy from '../../../../assets/figure/anatomy.json';
import { createBody, type AnatomyHeader, type Body } from '../../../features/shared/figure3d/body';
import { EXERCISE_FILES } from '../../../features/shared/figure3d/exercises';
import { parseExercise } from '../../../features/shared/figure3d/exercise';
import { compileTrack, phaseAt, sampleTrack, type Track } from '../../../features/shared/figure3d/track';
import type { PlayerFrame } from '../../../features/shared/figure3d/player';
import { momentOf } from '../muscle/timing';

let made: Body | null = null; const tracks = new Map<string, Track>();
export const body = () => made ??= createBody(anatomy as unknown as AnatomyHeader);
export function trackOf(id: string): Track {
  const hit = tracks.get(id); if (hit) return hit;
  const parsed = parseExercise(EXERCISE_FILES[id]); if (!parsed.ok) throw new Error(parsed.errors[0]);
  const t = compileTrack(body(), parsed.exercise); tracks.set(id, t); return t;
}
/** Where the camera stands: round the body, then up. It shows the way the body moves and the muscles that do it, in both finishes. */
const ANGLES: Record<string, [number, number]> = {
  'back-squat': [1, 0.12], 'bent-over-row': [2.05, 0.2], 'push-up': [0.9, 0.13], 'calf-raise': [2.45, 0.08], deadlift: [2.05, 0.12], 'overhead-press': [0.55, 0.05],
  'pull-up': [2.5, 0.04], 'reverse-lunge': [1.25, 0.1], 'bench-press': [2.4, 0.42], 'romanian-deadlift': [2.0, 0.12], 'lateral-raise': [0.45, 0.08], 'biceps-curl': [0.7, 0.06],
};
export const angleOf = (id: string) => ANGLES[id] ?? [0.7, 0.1];
/** The deepest or highest point of the rep, where a still picture says the most. A deadlift says it just off the floor. */
export const tellingMoment = (t: Track) => t.id === 'deadlift' ? momentOf(t.exercise, 'lift', 0.2) : (t.exercise.tempo.start + t.exercise.tempo.out) / t.seconds * 0.98;
/** The clock of one figure that can be paused and moved by hand. Without one, a figure follows the app's own clock. */
export type Reel = { playing: boolean; /** Place in the rep when last touched, 0 to 1, and when that was. */ t: number; since: number };
export const wall = () => performance.timeOrigin + performance.now();
export const placeOf = (seconds: number, reel?: Reel | null, now = wall()) => reel ? reel.playing ? (reel.t + (now - reel.since) / 1000 / seconds) % 1 : reel.t : now / 1000 / seconds % 1;
export const rowOf = (t: Track) => new Float32Array(t.row);
export function frameAt(track: Track, t: number, row: Float32Array, version: number): PlayerFrame {
  sampleTrack(track, t, row); const p = phaseAt(track.exercise, t);
  return { version, row, t, rep: 0, phase: p.phase, depth: p.depth, track, opacity: 1 };
}
