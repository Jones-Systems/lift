// Two things the shared exercise format cannot say, kept outside it so the shared engine stays as it is: an empty hand is
// relaxed and open instead of closed round a bar that is not there, and some movements need a solid thing beside the body.
import type { Body, Side } from '../../shared/figure3d/body';
import { add, IDENTITY, inv, mul, rotate, slerp, type Quat, type Vec } from '../../shared/figure3d/math';
import { at, createGrasp, type Bones } from '../../shared/figure3d/solve';
import { STRIDE, type Track } from '../../shared/figure3d/track';

/** 0 is a flat hand, 1 a closed one. A hand at ease lies between. */
const AT_EASE = 0.3;
const DIGITS = [...['i', 'm', 'r', 'l'].map((f) => [1, 2, 3].map((n) => f + n)), ['thA', 'thB', 'thC']];
type Finger = { name: string; r: Quat; p: Vec };

/** Where every finger bone of a relaxed hand lies, seen from the hand itself. */
function relaxed(body: Body, S: Side, ease: number): Finger[] {
  const hand = `hand${S}`, still = { r: IDENTITY, p: [0, 0, 0] as Vec }, flat: Bones = { [hand]: still }, closed: Bones = { [hand]: still }, made: Bones = { [hand]: still };
  const across = rotate(body.arm[S].hand, [1, 0, 0]);
  createGrasp(body, 'palm')(flat, S, across); createGrasp(body, 'grip')(closed, S, across);
  return DIGITS.flatMap((digit) => {
    let parent = hand;
    return digit.map((joint) => {
      const name = joint + S;
      // Joint by joint: the tip of a closed finger has turned past half way round, where a plain blend would take the short way back.
      const turned = (hold: Bones): Quat => mul(inv(hold[parent].r), hold[name].r);
      made[name] = { r: mul(made[parent].r, slerp(turned(flat), turned(closed), ease)), p: at(body, made, parent, body.rest[name]) };
      parent = name;
      return { name, ...made[name] };
    });
  });
}

const done = new WeakSet<Track>();
/**
 * Opens the hands of a compiled movement that has nothing in them. Call it when a track is chosen, before it is drawn. A
 * second call on the same track does nothing. Only finger bones change: every other joint stays as the engine solved it.
 */
export function openHands(body: Body, track: Track, ease = AT_EASE): Track {
  if (done.has(track) || track.exercise.load.kind !== 'none' || !['free', 'sides'].includes(track.exercise.hands.mode)) return track;
  done.add(track);
  const { data, row, samples } = track, place = (name: string): number => body.names.indexOf(name) * STRIDE;
  for (const S of ['L', 'R'] as const) {
    const fingers = relaxed(body, S, ease).map((f) => ({ ...f, to: place(f.name) })), from = place(`hand${S}`);
    for (let s = 0; s < samples; s += 1) {
      const o = s * row + from, r: Quat = [data[o], data[o + 1], data[o + 2], data[o + 3]], p: Vec = [data[o + 4], data[o + 5], data[o + 6]];
      for (const f of fingers) { data.set(mul(r, f.r), s * row + f.to); data.set(add(p, rotate(r, f.p)), s * row + f.to + 4); }
    }
  }
  return track;
}
