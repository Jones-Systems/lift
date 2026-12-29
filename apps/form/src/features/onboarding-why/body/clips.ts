// From an exercise file to a solved movement. The shared engine does the solving; this adds what a movement at home needs
// that the file format has no word for: an open hand when nothing is held.
import { SIDES, type Body } from '../../shared/figure3d/body';
import { parseExercise, type Exercise } from '../../shared/figure3d/exercise';
import { createClip, type Clip } from '../../shared/figure3d/motion';
import { at } from '../../shared/figure3d/solve';
import { compileTrack, type Track } from '../../shared/figure3d/track';

const DIGITS = ['thA', 'thB', 'thC', ...['i', 'm', 'r', 'l'].flatMap((f) => [1, 2, 3].map((n) => f + n))];
/** Hands that hold nothing stay as the body was sculpted: open and a little bent, instead of closed round air. */
export function openHands(body: Body, clip: Clip): Clip {
  return { ...clip, pose: (t) => {
    const p = clip.pose(t);
    for (const S of SIDES) { const hand = p.bones['hand' + S]; for (const d of DIGITS) p.bones[d + S] = { r: hand.r, p: at(body, p.bones, 'hand' + S, body.rest[d + S]) }; }
    return p;
  } };
}
export function exerciseOf(file: unknown): Exercise { const p = parseExercise(file); if (!p.ok) throw new Error(p.errors.join('; ')); return p.exercise; }
export function clipOf(body: Body, e: Exercise): Clip { const clip = createClip(body, e); return e.hands.mode === 'free' && e.load.kind === 'none' ? openHands(body, clip) : clip; }
export const trackOf = (body: Body, file: unknown): Track => { const e = exerciseOf(file); return compileTrack(body, e, clipOf(body, e)); };
