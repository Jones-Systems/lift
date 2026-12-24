// Physical checks on a solved exercise. parseExercise catches bad files; this catches files that parse but
// describe a movement the body cannot do: hands off the bar, a limb through the floor, a joint that snaps.
import { SIDES, type Body } from './body';
import type { Exercise } from './exercise';
import { dot, inv, len, rotate, sub, unit, type Vec } from './math';
import { createClip } from './motion';
import { at } from './solve';
import { compileTrack, sampleTrack, STRIDE } from './track';

export type Finding = { level: 'fail' | 'warn'; code: string; detail: string };
export type Audit = { findings: Finding[]; measured: Record<string, number>; targets: { name: string; value: number; range: [number, number]; basis: string; ok: boolean }[]; stats: { gripMm: number; slipMm: number; jointMm: number; floorMm: number; blendMm: number; balanceCm: number; peakTurn: number; fileBytes: number; trackKb: number } };

export function audit(body: Body, e: Exercise): Audit {
  const clip = createClip(body, e);
  const findings: Finding[] = [];
  const fail = (code: string, detail: string) => { if (!findings.some((f) => f.code === code)) findings.push({ level: 'fail', code, detail }); };
  const warn = (code: string, detail: string) => { if (!findings.some((f) => f.code === code)) findings.push({ level: 'warn', code, detail }); };
  const N = 120;
  let crossed = 0, splay = 0, cocked = 0;
  let grip = 0, slip = 0, joint = 0, floor = 0, balance = 0, turn = 0, blend = 0;
  const first = clip.pose(0);
  let last = clip.pose((N - 1) / N), end = first;
  const gap = (a: Vec, b: Vec) => len(sub(a, b)) * 1000;
  const hands = 'grip' in e.hands ? e.hands.grip * body.biacromial / 2 : 0;
  for (let i = 0; i < N; i += 1) {
    const p = clip.pose(i / N);
    if (p.depth >= end.depth) end = p;
    for (const S of SIDES) {
      const k = S === 'L' ? 1 : -1;
      joint = Math.max(joint, gap(at(body, p.bones, 'tib' + S, body.leg[S].ankle), p.bones['foot' + S].p), gap(at(body, p.bones, 'fem' + S, body.leg[S].knee), p.bones['tib' + S].p), gap(at(body, p.bones, 'hum' + S, body.arm[S].elbow), p.bones['ulna' + S].p), gap(at(body, p.bones, 'rad' + S, body.arm[S].wrist), p.bones['hand' + S].p));
      const held = p.props.bar ?? p.props.fixedBar;
      // A bent arm that holds a bar. The hands are fixed, so a poor grip shows up in the elbow: it is pulled in across
      // the ribs, or the forearm splays far from the line of the load.
      const u = rotate(inv(p.bones.thorax.r), unit(sub(p.bones['ulna' + S].p, p.bones['hum' + S].p))), f = sub(p.bones['hand' + S].p, p.bones['ulna' + S].p);
      if (held && p.angles[S].elbow > 30) { crossed = Math.max(crossed, -Math.asin(u[0] * k) * 180 / Math.PI); splay = Math.max(splay, Math.atan2(Math.abs(f[0]), Math.hypot(f[1], f[2])) * 180 / Math.PI); }
      if (held) cocked = Math.max(cocked, p.angles[S].deviation);
      if (p.angles[S].elbow > 150) fail('elbow', `The elbow is folded to ${p.angles[S].elbow.toFixed(0)} degrees, past where it stops.`);
      if (held) grip = Math.max(grip, gap(at(body, p.bones, 'hand' + S, body.arm[S].grip), [k * hands, held[1], held[2]]));
      if (e.hands.mode === 'floor') grip = Math.max(grip, gap(at(body, p.bones, 'hand' + S, body.arm[S].palm), at(body, first.bones, 'hand' + S, body.arm[S].palm)));
      if (e.root.mode !== 'hang' && !(S === 'R' && e.feet.rear)) slip = Math.max(slip, gap(p.bones['toe' + S].p, first.bones['toe' + S].p));
      for (const [name, clear] of [['tib', 0.045], ['ulna', 0.03], ['hand', 0.015]] as const) floor = Math.max(floor, (clear - p.bones[name + S].p[1]) * 1000);
    }
    if (e.root.mode === 'stand' && !e.feet.rear) balance = Math.max(balance, Math.abs(p.com[2] - p.midfoot[2]) * 100);
    const dt = clip.seconds / N;
    for (const name of body.names) {
      const a = last.bones[name].r, b = p.bones[name].r;
      const deg = 2 * Math.acos(Math.min(1, Math.abs(a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3]))) * 180 / Math.PI / dt;
      if (deg > turn) { turn = deg; if (deg > 900) fail('snap', `${name} turns at ${deg.toFixed(0)} degrees a second near ${(i / N * 100).toFixed(0)}% of the rep`); }
    }
    last = p;
  }
  const track = compileTrack(body, e, clip);
  const row = new Float32Array(track.row);
  for (let i = 0; i < 40; i += 1) {
    const t = (Math.floor(i * track.samples / 40) + 0.5) / track.samples;
    sampleTrack(track, t, row);
    const p = clip.pose(t);
    body.names.forEach((n, b) => { const q = b * STRIDE + 4; blend = Math.max(blend, gap([row[q], row[q + 1], row[q + 2]], p.bones[n].p)); });
  }
  if (grip > 3) fail('grip', `Hands miss their contact by up to ${grip.toFixed(0)} mm. The bar path or grip is out of reach.`);
  if (joint > 3) fail('joint', `A limb is ${joint.toFixed(0)} mm short of its contact. The stance or depth is out of reach.`);
  if (blend > 3) fail('jump', `Playback jumps by up to ${blend.toFixed(0)} mm between samples, so two nearby moments solve to different poses.`);
  if (crossed > 4) fail('elbow-in', `The upper arm crosses in front of the ribs by ${crossed.toFixed(0)} degrees. Move the grip or the elbows out.`);
  if (cocked > 6) fail('wrist-side', `The wrist bends ${cocked.toFixed(0)} degrees sideways under the load. Move the grip so the forearm lines up with the hand.`);
  if (splay > 25) fail('forearm', `The forearm leans ${splay.toFixed(0)} degrees sideways under the load. Bring the elbows under the bar.`);
  if (slip > 1) fail('slip', `A planted foot moves ${slip.toFixed(0)} mm.`);
  if (floor > 5) fail('floor', `A joint passes ${floor.toFixed(0)} mm into the floor.`);
  if (balance > 7) warn('balance', `Body plus load is ${balance.toFixed(1)} cm from the middle of the foot.`);
  // Lifts pressed off a bench are also judged on where the elbow points: `tuck` is how far the upper arm stands out
  // from the trunk seen from above, `lean` how far the forearm is from upright under the bar.
  const upper = sub(end.bones.ulnaL.p, end.bones.humL.p), fore = sub(end.bones.handL.p, end.bones.ulnaL.p), side = rotate(end.bones.thorax.r, [1, 0, 0]), down = rotate(end.bones.thorax.r, [0, -1, 0]);
  const measured: Record<string, number> = { ...end.angles.L, trunk: end.trunk, tuck: Math.atan2(dot(upper, side), dot(upper, down)) * 180 / Math.PI, lean: Math.acos(Math.min(1, fore[1] / len(fore))) * 180 / Math.PI };
  // A weight locked out overhead is held up by bone, so it stands over the shoulder joints as well as over the feet.
  const lockout = e.hands.mode === 'bar' && e.root.mode === 'stand' && e.hands.to === 'lockout' && end.props.bar ? Math.abs(end.props.bar[2] - end.bones.humL.p[2]) * 100 : 0;
  if (lockout > 4) fail('lockout', `The bar locks out ${lockout.toFixed(0)} cm in front of or behind the shoulders. Bring the body under it.`);
  const targets = Object.entries(e.targets).map(([name, t]) => { const value = measured[name]; return { name, value, range: t.range, basis: t.basis, ok: value >= t.range[0] && value <= t.range[1] }; });
  for (const t of targets) { if (t.value === undefined) fail('target', `${t.name} is not an angle the engine measures`); else if (!t.ok) fail('range:' + t.name, `${t.name} ends at ${t.value.toFixed(0)} degrees; the source range is ${t.range[0]} to ${t.range[1]}`); }
  return { findings, measured, targets, stats: { gripMm: grip, slipMm: slip, jointMm: joint, floorMm: Math.max(0, floor), blendMm: blend, balanceCm: balance, peakTurn: turn, fileBytes: JSON.stringify(e).length, trackKb: track.data.byteLength / 1024 } };
}
