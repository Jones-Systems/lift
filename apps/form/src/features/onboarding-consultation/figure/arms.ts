// Placing arms on top of a movement the shared engine has already balanced: straight arms, open hands, a dumbbell in each.
import { FINGERS, SIDES, type Body, type Side } from '../../shared/figure3d/body';
import { read, type Exercise } from '../../shared/figure3d/exercise';
import { inv, mix, mul, rotate, sub, turn, unit, type Quat, type Vec } from '../../shared/figure3d/math';
import { createClip, type Clip, type Pose } from '../../shared/figure3d/motion';
import { at, centreOfMass, createGrasp, measure, solveArm, solveHelpers, type Bones, type HandContact } from '../../shared/figure3d/solve';

export const sideOf = (S: Side) => (S === 'L' ? 1 : -1);

/** How far each joint of an empty hand is bent, in degrees from the back of the hand: a little more toward the small finger. */
const CURVE: Record<string, readonly [number, number, number]> = { i: [17, 36, 48], m: [21, 43, 56], r: [24, 48, 62], l: [27, 52, 66] };
/** How much of the way the thumb is brought in from where it stood out, joint by joint. */
const THUMB = [0.42, 0.68, 0.74];
/** An empty hand at ease: fingers side by side and a little curved, the thumb beside the first of them. */
export function openHands(body: Body, bones: Bones): void {
  for (const S of SIDES) {
    const hand = bones['hand' + S].r, own = body.arm[S].hand, across = rotate(own, [1, 0, 0]), front = rotate(own, [0, 0, 1]), lay = (n: string, parent: string, r: Quat) => { bones[n] = { r: mul(hand, r), p: at(body, bones, parent, body.rest[n]) }; };
    for (const f of FINGERS) body.arm[S].fingers[f].forEach(([aside, bent], i) => { lay(f + (i + 1) + S, i ? f + i + S : 'hand' + S, mul(turn(across, bent - CURVE[f][i]), turn(front, -aside))); });
    const out = (a: string, b: string) => { const d = rotate(inv(own), sub(body.rest[b + S], body.rest[a + S])); return Math.atan2(d[0], -d[1]) * 180 / Math.PI; }, away = [out('thA', 'thB'), out('thB', 'thC'), out('thB', 'thC')];
    ['thA', 'thB', 'thC'].forEach((n, i) => { lay(n + S, i ? ['thA', 'thB'][i - 1] + S : 'hand' + S, mul(turn(across, -4 * i), turn(front, -away[i] * THUMB[i]))); });
  }
}
/** Straight arms: lets the hand down from the shoulder, along `place`, until the elbow is as straight as `bend` allows. */
export function hang(body: Body, bones: Bones, S: Side, place: (drop: number) => HandContact, shoulder: Parameters<typeof solveArm>[4]): Vec {
  let drop = 0.56, contact = place(drop);
  for (let i = 0; i < 14; i += 1) { const spare = solveArm(body, bones, S, contact, shoulder); if (Math.abs(spare) < 1e-6) break; drop += spare * 0.95; contact = place(drop); }
  return contact.at;
}
export const poleOf = (bones: Bones, e: Exercise, S: Side, d: number): Vec => { const [a, b] = e.elbows ?? [[0.5, 0, -1], [0.5, 0, -1]], v = mix(a, b, d); return rotate(bones.thorax.r, [sideOf(S) * v[0], v[1], v[2]]); };
export const shoulderOf = (bones: Bones, e: Exercise, S: Side, d: number) => ({ retract: read(e.pose.retract, d, 4), elevate: read(e.pose.elevate, d), pole: poleOf(bones, e, S, d) });

/** Changes only the arms of a movement. `arm` places one hand and says where its dumbbell points, or null for an empty hand. */
export function withArms(arm: (body: Body, bones: Bones, S: Side, d: number, e: Exercise) => Vec | null) {
  return (body: Body, e: Exercise): Clip => {
    const base = createClip(body, e), grasp = createGrasp(body, 'grip');
    return { ...base, pose: (t) => {
      const p = base.pose(t), bells: Pose['props']['bells'] = []; let empty = false;
      for (const S of SIDES) {
        const dir = arm(body, p.bones, S, p.depth, e); if (!dir) { empty = true; continue; }
        grasp(p.bones, S, dir); bells.push({ at: at(body, p.bones, 'hand' + S, body.arm[S].grip), dir: unit(rotate(p.bones['hand' + S].r, rotate(body.arm[S].hand, [1, 0, 0]))) });
      }
      if (empty) openHands(body, p.bones);
      return finish(body, e, { ...p, props: { ...p.props, bar: null, bells } });
    } };
  };
}
export function finish(body: Body, e: Exercise, p: Pose): Pose {
  solveHelpers(body, p.bones); const load = p.props.bells.map((b) => ({ at: b.at, share: e.load.share / 2 }));
  return { ...p, angles: { L: measure(body, p.bones, 'L'), R: measure(body, p.bones, 'R') }, com: centreOfMass(body, p.bones, load) };
}
/** The engine's own arms, but hands that hold nothing are open. */
export const empty = (body: Body, e: Exercise): Clip => { const base = createClip(body, e); return { ...base, pose: (t) => { const p = base.pose(t); openHands(body, p.bones); return finish(body, e, p); } }; };

