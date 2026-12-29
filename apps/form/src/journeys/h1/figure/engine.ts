// One solved rep per movement and one clock for the whole app. Every figure reads the same moment of the same rep, so changing
// the finish or the light never restarts a movement.
import anatomy from '../../../../assets/figure/anatomy.json';
import { createBody, type AnatomyHeader, type Body } from '../../../features/shared/figure3d/body';
import { EXERCISE_FILES } from '../../../features/shared/figure3d/exercises';
import { parseExercise } from '../../../features/shared/figure3d/exercise';
import { compileTrack, phaseAt, sampleTrack, type Track } from '../../../features/shared/figure3d/track';
import type { PlayerFrame } from '../../../features/shared/figure3d/player';

let made: Body | null = null; const tracks = new Map<string, Track>();
export const body = () => made ??= createBody(anatomy as unknown as AnatomyHeader);
export function trackOf(id: string): Track {
  const hit = tracks.get(id); if (hit) return hit;
  const parsed = parseExercise(EXERCISE_FILES[id]); if (!parsed.ok) throw new Error(parsed.errors[0]);
  const t = compileTrack(body(), parsed.exercise); tracks.set(id, t); return t;
}
/** The deepest or highest point of the rep, where a still picture says the most. */
export const tellingMoment = (t: Track) => (t.exercise.tempo.start + t.exercise.tempo.out) / t.seconds * 0.98;
export const rowOf = (t: Track) => new Float32Array(t.row);
export function frameAt(track: Track, t: number, row: Float32Array, version: number): PlayerFrame {
  sampleTrack(track, t, row); const p = phaseAt(track.exercise, t);
  return { version, row, t, rep: 0, phase: p.phase, depth: p.depth, track, opacity: 1 };
}
