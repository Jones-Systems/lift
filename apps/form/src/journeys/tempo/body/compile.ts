// Works out a rep in short slices. The shared engine solves a whole rep at once, which can hold a phone still for a second;
// here every pose is solved first with regular pauses, and the engine then only has to store them.
import type { Body } from '../../../features/shared/figure3d/body';
import type { Exercise } from '../../../features/shared/figure3d/exercise';
import { createClip, type Clip } from '../../../features/shared/figure3d/motion';
import { compileTrack, type Track } from '../../../features/shared/figure3d/track';

/** Milliseconds of work before the page gets a turn. */
const SLICE = 6;
const breath = () => new Promise<void>(done => { setTimeout(done, 0); });

export async function compile(body: Body, exercise: Exercise, clip: Clip = createClip(body, exercise)): Promise<Track> {
  const poses = new Map<number, ReturnType<Clip['pose']>>();
  let since = performance.now();
  // The same count as the engine's own. If that ever differs it only costs time: a moment missing here is solved there.
  const samples = Math.min(360, Math.max(60, Math.ceil(clip.seconds * 30)));
  for (let i = 0; i < samples; i += 1) {
    poses.set(i / samples, clip.pose(i / samples));
    if (performance.now() - since > SLICE) { await breath(); since = performance.now(); }
  }
  return compileTrack(body, exercise, { ...clip, pose: t => poses.get(t) ?? clip.pose(t) });
}
