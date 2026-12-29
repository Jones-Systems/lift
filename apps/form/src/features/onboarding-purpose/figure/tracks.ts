// Solved movements. The engine solves a whole repetition once; here that is done a few poses at a time, and every figure on
// every page shares the result.
import type { Body } from '../../shared/figure3d/body';
import { parseExercise } from '../../shared/figure3d/exercise';
import { createClip, repSeconds, type Pose } from '../../shared/figure3d/motion';
import { compileTrack, sampleTrack, type Track } from '../../shared/figure3d/track';
import type { FigureMove } from './contract';
import { MOVES } from './moves';
import type { Work } from './slices';

const solved = new Map<unknown, Track>();
export const trackOf = (move: FigureMove): Track | undefined => solved.get(MOVES[move].file);
export function* solving(body: Body, move: FigureMove): Work<Track> {
  const { file } = MOVES[move], hit = solved.get(file); if (hit) return hit;
  const read = parseExercise(file); if (!read.ok) throw new Error(read.errors.join('; '));
  const { exercise } = read, clip = createClip(body, exercise); yield;
  // compileTrack asks for these same moments, in this order. Solving them first leaves it only copying to do.
  const samples = Math.min(360, Math.max(60, Math.ceil(repSeconds(exercise) * 30))), ready = new Map<number, Pose>();
  for (let i = 0; i < samples; i += 1) { ready.set(i / samples, clip.pose(i / samples)); yield; }
  const track = compileTrack(body, exercise, { ...clip, pose: (t) => ready.get(t) ?? clip.pose(t) }); solved.set(file, track); return track;
}

/** Where one figure is in its repetition. */
export type Frame = { track: Track; row: Float32Array; t: number };
export const startOf = (track: Track, t: number): Frame => { const f = { track, row: new Float32Array(track.row), t }; sampleTrack(track, t, f.row); return f; };
export function moveTo(f: Frame, t: number): void { f.t = ((t % 1) + 1) % 1; sampleTrack(f.track, f.t, f.row); }
