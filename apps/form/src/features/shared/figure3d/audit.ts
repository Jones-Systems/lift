// Physical checks on a solved exercise. parseExercise catches bad files; this catches files that parse but
// describe a movement the body cannot do: hands off the bar, a limb through the floor, a joint that snaps.
import { BAR_RADIUS, SIDES, type Body, type Hold, type Side } from './body';
import { read, type Exercise } from './exercise';
import { add, clamp, cross, dot, inv, len, mix, rotate, scale, sub, unit, type Vec } from './math';
import { createClip, holdOf, type Clip, type Pose, type Props } from './motion';
import { at, type Bones } from './solve';
import { compileTrack, PLATE, sampleTrack, STRIDE } from './track';

/**
 * How far an upper arm turns outward, in degrees: at the side, then raised to a right angle or beyond; and inward. Each is
 * the passive mean plus 1.5 standard deviations, 82.3 (12.3), 104.6 (10.8) and 58.9 (14.0), of a fit young group: Vairo
 * and others 2012, doi 10.1186/1758-2555-4-33.
 */
const TURN_OUT = [101, 121] as const, TURN_IN = 80;
/** Full turn of the forearm from palm up: 85.0 and 76.9 degrees (Soucie and others 2011, men of 20 to 44), and ten to spare. */
const FOREARM_TURN = 172;

/**
 * How far a wrist bends sideways while its hand lies square on what it holds, toward the thumb. A pressed bar slants across
 * the palm, so there the wrist starts from this. Pressing athletes average 4 to 21 degrees through the rep.
 */
export const SIDEWAYS: Record<Hold, number> = { grip: 0, press: 8, palm: 0 };

/**
 * Skin of the head and neck seen from the side, at rest: metres up, metres forward, and how far the point goes with the
 * head and with the upper neck. The lower neck carries what is left. Read off the figure; a test compares the two.
 */
export const HEAD_OUTLINE: readonly (readonly [number, number, number, number])[] = [
  [1.42, 0.074, 0, 0], [1.455, 0.1, 0.3, 0.25], [1.47, 0.138, 0.9, 0.05], [1.515, 0.155, 1, 0], [1.545, 0.165, 1, 0], [1.575, 0.145, 1, 0], [1.62, 0.14, 1, 0], [1.65, 0.125, 1, 0],
  [1.675, 0.099, 1, 0], [1.686, 0.066, 1, 0], [1.685, 0.008, 1, 0], [1.66, -0.034, 1, 0], [1.625, -0.053, 1, 0], [1.6, -0.057, 1, 0], [1.525, -0.03, 0.65, 0.3], [1.49, -0.025, 0.3, 0.35], [1.425, -0.047, 0, 0],
];
const headLine = (body: Body, bones: Bones): Vec[] => (body.collision?.headOutline ?? HEAD_OUTLINE).map(([up, ahead, head, upper]) => { const [y, z] = body.grown.skin(up, ahead); return mix(at(body, bones, 'neckA', [0, y, z]), add(scale(at(body, bones, 'head', [0, y, z]), head / (head + upper || 1)), scale(at(body, bones, 'neckB', [0, y, z]), upper / (head + upper || 1))), head + upper); });
/** Metres the back of the head lies above the pad of a bench. Negative when it sinks in. */
export const headRest = (body: Body, bones: Bones, pad: number): number => Math.min(...headLine(body, bones).map((q) => q[1])) - pad;
/** Metres between a bar and the skin of the head and neck. Negative when the bar is inside them. */
export function headGap(body: Body, bones: Bones, bar: Vec): number {
  const line = headLine(body, bones);
  let near = Infinity, inside = false;
  line.forEach((a, i) => {
    const b = line[(i + 1) % line.length], d = sub(b, a);
    near = Math.min(near, len(sub(bar, add(a, scale(d, clamp(dot(sub(bar, a), d) / dot(d, d), 0, 1))))));
    if (a[1] > bar[1] !== b[1] > bar[1] && bar[2] < a[2] + (bar[1] - a[1]) / (b[1] - a[1]) * (b[2] - a[2])) inside = !inside;
  });
  return (inside ? -near : near) - BAR_RADIUS;
}

/**
 * Skin of the Athletic build, in metres. A thigh and the front of the trunk are both close to ellipses when cut across, so
 * two numbers do for each cut. `front` and `side` of a thigh are measured from the line between hip and knee, by share of
 * the way down. The trunk is as deep as `body.front` says and as wide as this, by height at rest. A test compares both
 * with the mesh.
 */
export const THIGH = {
  front: [[0, 0.11], [0.2, 0.114], [0.4, 0.116], [0.6, 0.107], [0.8, 0.091], [1, 0.072]] as [number, number][],
  side: [[0, 0.081], [0.2, 0.093], [0.4, 0.091], [0.6, 0.081], [0.8, 0.061], [1, 0.053]] as [number, number][],
};
export const TRUNK_WIDTH: [number, number][] = [[0.86, 0.165], [0.96, 0.158], [1.04, 0.15], [1.12, 0.16], [1.2, 0.178], [1.36, 0.163]];
const SPINE = ['pelvis', 'L5', 'L4', 'L3', 'L2', 'L1', 'thorax', 'neckA'];
type Gap = { thigh: number; trunk: number };
/** Metres from a point to the skin of the nearer thigh and of the front of the trunk. Negative inside. */
export function skinGap(body: Body, bones: Bones, point: Vec): Gap {
  const { size, skin } = body.grown, gap = { thigh: Infinity, trunk: Infinity };
  const cut = (part: keyof Gap, ahead: number, aside: number, front: number, side: number) => { gap[part] = Math.min(gap[part], Math.hypot(ahead, aside) * (1 - 1 / Math.max(1e-6, Math.hypot(ahead / front, aside / side)))); };
  const resting = (name: string): Vec => add(body.rest[name], rotate(inv(bones[name].r), sub(point, bones[name].p)));
  for (const S of SIDES) {
    const { p: hip, r } = bones['fem' + S], thigh = sub(bones['tib' + S].p, hip), down = unit(thigh), aside = unit(cross(down, rotate(r, [0, 0, 1]))), ahead = cross(aside, down), d = sub(point, hip), t = dot(d, down) / len(thigh);
    if (t > 0 && t < 1) cut('thigh', dot(d, ahead), dot(d, aside), read(THIGH.front, t) * size, read(THIGH.side, t) * size);
  }
  for (let i = 0; i + 1 < SPINE.length; i += 1) {
    const [x, y, z] = resting(SPINE[i]);
    if (z > 0 && y > body.rest[SPINE[i]][1] - 0.01 && y < body.rest[SPINE[i + 1]][1] + 0.01) cut('trunk', z, x, body.front(y), read((body.collision?.trunkWidth ?? TRUNK_WIDTH).map(([up, wide]) => [skin(up, 0)[0], wide * size]), y));
  }
  return gap;
}
/** A dumbbell as it is drawn, in metres: how far along the handle each end starts and stops, and how thick it is. */
const BELL = { from: 0.066, to: 0.134, radius: 0.055 };
/** Metres between what the hands hold and the skin of the thighs and trunk. Negative when it is inside them. */
export function loadGap(body: Body, bones: Bones, props: Props): Gap {
  const near = { thigh: Infinity, trunk: Infinity };
  const touch = (p: Vec, thick: number) => { const gap = skinGap(body, bones, p); near.thigh = Math.min(near.thigh, gap.thigh - thick); near.trunk = Math.min(near.trunk, gap.trunk - thick); };
  if (props.bar) for (let x = -0.32; x < 0.33; x += 0.02) touch([x, props.bar[1], props.bar[2]], BAR_RADIUS);
  for (const { at: middle, dir } of props.bells) {
    const a = unit(cross(dir, Math.abs(dir[0]) < 0.9 ? [1, 0, 0] : [0, 1, 0])), b = cross(dir, a);
    for (const along of [-BELL.to, -BELL.from, BELL.from, BELL.to]) for (let i = 0; i < 16; i += 1) {
      const f = i * Math.PI / 8;
      touch(add(middle, add(scale(dir, along), add(scale(a, Math.cos(f) * BELL.radius), scale(b, Math.sin(f) * BELL.radius)))), 0);
    }
  }
  return near;
}

/**
 * How sharply a part of the body may change speed for how far and how fast it goes. An even swing scores 2, whatever its
 * size. The hips and heads of 16 tracked athletes in nine lifts score 2 to 9, with the jitter of the marks left in, so a
 * figure past 10 jolts as no lifter does. design/form-figure-engine/match/build/jolt.py measures them.
 */
const JOLT = 10;
/** Metres. A part that hardly travels cannot jolt to the eye, and its share of the measure would be noise. */
const STILL = 0.05;
/**
 * The sharpest change of speed along a closed path of points `dt` seconds apart: peak acceleration times the distance
 * between the ends of the path, over the square of the top speed. `at` is the step where it happens.
 */
export function joltOf(path: readonly Vec[], dt: number): { sharp: number; peak: number; at: number } {
  const n = path.length, reach = len([0, 1, 2].map((k) => Math.max(...path.map((p) => p[k])) - Math.min(...path.map((p) => p[k]))) as Vec);
  const speeds = path.map((p, i) => len(sub(path[(i + 1) % n], p)) / dt).sort((a, b) => a - b), top = speeds[Math.floor(0.98 * (n - 1))];
  let peak = 0, at = 0;
  path.forEach((b, i) => {
    const a = path[(i + n - 1) % n], c = path[(i + 1) % n], change = len([0, 1, 2].map((k) => a[k] + c[k] - 2 * b[k]) as Vec) / dt / dt;
    if (change > peak) { peak = change; at = i; }
  });
  return { sharp: reach < STILL ? 0 : peak * reach / (top * top), peak, at };
}

/** On the floor a forearm leans back from the wrist by this many degrees, where one under a bar stands upright. */
const FLOOR_ANGLE = 12;

export type Finding = { level: 'fail' | 'warn'; code: string; detail: string };
export type Audit = { findings: Finding[]; measured: Record<string, number>; targets: { name: string; value: number; range: [number, number]; basis: string; ok: boolean }[]; stats: { gripMm: number; slipMm: number; jointMm: number; floorMm: number; blendMm: number; /** Closest a held weight comes to the skin of the thighs and trunk; negative inside. */ skinMm: number; balanceCm: number; /** Sharpest change of speed of the hips, head or bar; an even swing is 2. */ jolt: number; peakTurn: number; fileBytes: number; trackKb: number } };

export function audit(body: Body, e: Exercise, clip: Clip = createClip(body, e)): Audit {
  const findings: Finding[] = [];
  const fail = (code: string, detail: string) => { if (!findings.some((f) => f.code === code)) findings.push({ level: 'fail', code, detail }); };
  const warn = (code: string, detail: string) => { if (!findings.some((f) => f.code === code)) findings.push({ level: 'warn', code, detail }); };
  const N = 120, hold = holdOf(e);
  let crossed = 0, splay = 0, cocked = 0, off = 0, swung = 0, jolt = 0, flat = Infinity, folded = 0, clear = Infinity, rested = 0, skin = { thigh: Infinity, trunk: Infinity };
  // A weight on the hands, as against a bar that lies on the back.
  const loaded = e.hands.mode === 'floor' || e.hands.mode === 'fixedBar' || (e.hands.mode === 'bar' && e.hands.from !== 'back');
  const elbows: Record<Side, Vec[]> = { L: [], R: [] };
  let grip = 0, slip = 0, joint = 0, floor = 0, balance = 0, aside = 0, turn = 0, blend = 0;
  const first = clip.pose(0);
  let last = clip.pose((N - 1) / N), end = first;
  const gap = (a: Vec, b: Vec) => len(sub(a, b)) * 1000;
  const hands = 'grip' in e.hands ? e.hands.grip * body.biacromial / 2 : 0;
  for (let i = 0; i < N; i += 1) {
    const p = clip.pose(i / N);
    if (p.depth >= end.depth) end = p;
    const rod = p.props.bar ?? p.props.fixedBar;
    if (rod) clear = Math.min(clear, headGap(body, p.bones, rod));
    // A bar on the back lies in the muscle of the upper back, which this outline of the front does not cover.
    if (!('from' in e.hands && e.hands.from === 'back')) { const gap = loadGap(body, p.bones, p.props); skin = { thigh: Math.min(skin.thigh, gap.thigh), trunk: Math.min(skin.trunk, gap.trunk) }; }
    if (p.props.bench) { const over = headRest(body, p.bones, p.props.bench.height) * 1000; if (Math.abs(over) > Math.abs(rested)) rested = over; }
    for (const S of SIDES) {
      const k = S === 'L' ? 1 : -1;
      joint = Math.max(joint, gap(at(body, p.bones, 'tib' + S, body.leg[S].ankle), p.bones['foot' + S].p), gap(at(body, p.bones, 'fem' + S, body.leg[S].knee), p.bones['tib' + S].p), gap(at(body, p.bones, 'hum' + S, body.arm[S].elbow), p.bones['ulna' + S].p), gap(at(body, p.bones, 'rad' + S, body.arm[S].wrist), p.bones['hand' + S].p));
      const held = p.props.bar ?? p.props.fixedBar;
      // A bent arm that holds a bar. The hands are fixed, so a poor grip shows up in the elbow: it is pulled in across
      // the ribs, or the forearm splays far from the line of the load.
      const u = rotate(inv(p.bones.thorax.r), unit(sub(p.bones['ulna' + S].p, p.bones['hum' + S].p))), f = sub(p.bones['hand' + S].p, p.bones['ulna' + S].p);
      if (held && p.angles[S].elbow > 30) { crossed = Math.max(crossed, -Math.asin(u[0] * k) * 180 / Math.PI); splay = Math.max(splay, Math.atan2(Math.abs(f[0]), Math.hypot(f[1], f[2])) * 180 / Math.PI); }
      // Fore and aft is the one direction a held bar or a hanging body cannot push back in, so a bent forearm stays upright there.
      if (loaded && p.angles[S].elbow > 50) off = Math.max(off, Math.abs(Math.atan2(f[2], Math.abs(f[1])) * 180 / Math.PI - (hold === 'palm' ? FLOOR_ANGLE : 0)));
      if (hold === 'press') { flat = Math.min(flat, p.angles[S].wrist); folded = Math.max(folded, p.angles[S].wrist); }
      const turned = p.angles[S].rotation, room = TURN_OUT[0] + (TURN_OUT[1] - TURN_OUT[0]) * Math.min(1, p.angles[S].shoulder / 90);
      if (turned > room) fail('rotation', `The upper arm is turned out ${turned.toFixed(0)} degrees; at that height a shoulder stops near ${room.toFixed(0)}.`);
      if (turned < -TURN_IN) fail('rotation', `The upper arm is turned in ${(-turned).toFixed(0)} degrees; a shoulder stops near ${TURN_IN}.`);
      if (p.angles[S].pronation > FOREARM_TURN || p.angles[S].pronation < -10) fail('twist', `The forearm is twisted to ${p.angles[S].pronation.toFixed(0)} degrees from palm up, past where it stops.`);
      elbows[S].push(rotate(inv(p.bones.thorax.r), sub(p.bones['ulna' + S].p, p.bones.thorax.p)));
      if (held) cocked = Math.max(cocked, Math.abs(p.angles[S].deviation - SIDEWAYS[hold]));
      if (p.angles[S].elbow > 150) fail('elbow', `The elbow is folded to ${p.angles[S].elbow.toFixed(0)} degrees, past where it stops.`);
      if (held) grip = Math.max(grip, gap(at(body, p.bones, 'hand' + S, body.arm[S][hold]), [k * hands, held[1], held[2]]));
      if (e.hands.mode === 'floor') grip = Math.max(grip, gap(at(body, p.bones, 'hand' + S, body.arm[S].palm), at(body, first.bones, 'hand' + S, body.arm[S].palm)));
      if (e.root.mode !== 'hang' && !(S === 'R' && e.feet.rear)) slip = Math.max(slip, gap(p.bones['toe' + S].p, first.bones['toe' + S].p));
      for (const [name, clear] of [['tib', 0.045], ['ulna', 0.03], ['hand', 0.015]] as const) floor = Math.max(floor, (clear - p.bones[name + S].p[1]) * 1000);
    }
    if (e.root.mode === 'hang' && p.props.fixedBar) swung = Math.max(swung, Math.abs(p.com[2] - p.props.fixedBar[2]) * 100);
    if (e.root.mode === 'stand' && !e.feet.rear) balance = Math.max(balance, Math.abs(p.com[2] - p.midfoot[2]) * 100);
    // With one foot in the air the body has to stand over the other.
    if (e.feet.rear && p.bones.toeR.p[1] - first.bones.toeR.p[1] > 0.02) aside = Math.max(aside, Math.abs(p.com[0] - p.bones.toeL.p[0]) * 100);
    const dt = clip.seconds / N;
    for (const name of body.names) {
      const a = last.bones[name].r, b = p.bones[name].r;
      const deg = 2 * Math.acos(Math.min(1, Math.abs(a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3]))) * 180 / Math.PI / dt;
      if (deg > turn) { turn = deg; if (deg > 900) fail('snap', `${name} turns at ${deg.toFixed(0)} degrees a second near ${(i / N * 100).toFixed(0)}% of the rep`); }
    }
    last = p;
  }
  for (const S of SIDES) elbows[S].forEach((b, i, all) => {
    const a = all[(i + N - 1) % N], c = all[(i + 1) % N], dt = clip.seconds / N;
    jolt = Math.max(jolt, len([0, 1, 2].map((k) => a[k] + c[k] - 2 * b[k]) as Vec) / dt / dt);
  });
  const track = compileTrack(body, e, clip);
  const row = new Float32Array(track.row);
  for (let i = 0; i < 40; i += 1) {
    const t = (Math.floor(i * track.samples / 40) + 0.5) / track.samples;
    sampleTrack(track, t, row);
    const p = clip.pose(t);
    body.names.forEach((n, b) => { const q = b * STRIDE + 4; blend = Math.max(blend, gap([row[q], row[q + 1], row[q + 2]], p.bones[n].p)); });
  }
  // Looked at 30 times a second, as the athletes it is compared with were, whatever rate the lift is played at.
  const beats = Math.max(60, Math.ceil(clip.seconds * 30)), step = clip.seconds / beats, row0 = body.names.length * STRIDE, own = track.samples === beats;
  const seen = own ? null : Array.from({ length: beats }, (_, i) => clip.pose(i / beats)), path = (o: number, from: (p: Pose) => Vec): Vec[] => seen ? seen.map(from) : Array.from({ length: beats }, (_, i): Vec => { const q = i * track.row + o; return [track.data[q], track.data[q + 1], track.data[q + 2]]; });
  const paths: [string, Vec[]][] = ['pelvis', 'head'].map((n): [string, Vec[]] => [n === 'head' ? n : 'hips', path(body.names.indexOf(n) * STRIDE + 4, (p) => p.bones[n].p)]), bars = track.hasBar ? path(row0, (p) => p.props.bar!) : null;
  if (bars) paths.push(['bar', bars]);
  let rough = 0;
  for (const [name, line] of paths) {
    const { sharp, peak, at: i } = joltOf(line, step);
    rough = Math.max(rough, sharp);
    if (sharp > JOLT) fail('body-jolt', `The ${name} ${name === 'hips' ? 'jolt' : 'jolts'} ${(i * step).toFixed(2)} s into the rep: ${peak.toFixed(1)} m/s2, ${sharp.toFixed(0)} on a scale where an even swing is 2 and tracked athletes stay under ${JOLT}.`);
  }
  if (grip > 3) fail('grip', `Hands miss their contact by up to ${grip.toFixed(0)} mm. The bar path or grip is out of reach.`);
  if (joint > 3) fail('joint', `A limb is ${joint.toFixed(0)} mm short of its contact. The stance or depth is out of reach.`);
  if (blend > 3) fail('jump', `Playback jumps by up to ${blend.toFixed(0)} mm between samples, so two nearby moments solve to different poses.`);
  if (crossed > 4) fail('elbow-in', `The upper arm crosses in front of the ribs by ${crossed.toFixed(0)} degrees. Move the grip or the elbows out.`);
  if (cocked > 10) fail('wrist-side', `The wrist bends ${cocked.toFixed(0)} degrees sideways of its place on the bar. Move the grip so the forearm lines up with the hand.`);
  if (splay > 25) fail('forearm', `The forearm leans ${splay.toFixed(0)} degrees sideways under the load. Bring the elbows under the bar.`);
  if (off > 10) fail('load-line', `The forearm tips ${off.toFixed(0)} degrees forward or back of the load. The elbow belongs straight above or below the hand.`);
  if (hold === 'press' && (flat < 20 || folded > 50)) fail('press-wrist', `The wrist bends back ${(flat < 20 ? flat : folded).toFixed(0)} degrees under a pressed bar; 20 to 50 puts the bar over the forearm.`);
  if (clear < 0) fail('head', `The bar passes ${(-clear * 1000).toFixed(0)} mm into the head or neck. Bring the head back or the bar out.`);
  // The outline is good to about 6 mm where a leg meets the hip, and a bar on the chest lies in the hollow between the two sides of it.
  if (skin.thigh < -0.006) fail('skin', `The weight goes ${(-skin.thigh * 1000).toFixed(0)} mm into a thigh. Move the hands out or the bar forward.`);
  if (skin.trunk < -0.01) fail('skin', `The weight goes ${(-skin.trunk * 1000).toFixed(0)} mm into the trunk.`);
  if (Math.abs(rested) > 12) fail('head-rest', `The back of the head is ${Math.abs(rested).toFixed(0)} mm ${rested > 0 ? 'above' : 'into'} the bench. It belongs on the pad.`);
  if (swung > 4) fail('hang', `The body hangs ${swung.toFixed(0)} cm away from under the bar.`);
  if (jolt > 12) fail('elbow-jolt', `The elbow changes speed at ${jolt.toFixed(0)} m/s2 against the trunk.`);
  if (slip > 1) fail('slip', `A planted foot moves ${slip.toFixed(0)} mm.`);
  if (bars) {
    const low = Math.min(...bars.map((p) => p[1])) - PLATE, stands = e.hands.mode === 'bar' ? e.hands.stands : undefined, off = first.props.bar![1] - PLATE - (stands ?? 0);
    if (low < Math.min(0, (stands ?? 0)) - 0.005) fail('plates', `The plates go ${(-low * 1000).toFixed(0)} mm into the floor.`);
    else if (stands !== undefined && Math.abs(off) > 0.005) fail('plates', `The plates start ${Math.abs(off * 1000).toFixed(0)} mm ${off > 0 ? 'above' : 'below'} what they stand on.`);
  }
  if (floor > 5) fail('floor', `A joint passes ${floor.toFixed(0)} mm into the floor.`);
  if (balance > 7 * body.grown.size) warn('balance', `Body plus load is ${balance.toFixed(1)} cm from the point the feet balance on.`);
  if (aside > 6 * body.grown.size) warn('one-leg', `Body plus load is ${aside.toFixed(1)} cm to the side of the front foot while the other is in the air.`);
  // Lifts pressed off a bench are also judged on where the elbow points: `tuck` is how far the upper arm stands out
  // from the trunk seen from above, `lean` how far the forearm is from upright under the bar.
  const upper = sub(end.bones.ulnaL.p, end.bones.humL.p), fore = sub(end.bones.handL.p, end.bones.ulnaL.p), side = rotate(end.bones.thorax.r, [1, 0, 0]), down = rotate(end.bones.thorax.r, [0, -1, 0]);
  const measured: Record<string, number> = { ...end.angles.L, trunk: end.trunk, tuck: Math.atan2(dot(upper, side), dot(upper, down)) * 180 / Math.PI, lean: Math.acos(Math.min(1, fore[1] / len(fore))) * 180 / Math.PI };
  const targets = Object.entries(e.targets).map(([name, t]) => { const value = measured[name]; return { name, value, range: t.range, basis: t.basis, ok: value >= t.range[0] && value <= t.range[1] }; });
  for (const t of targets) { if (t.value === undefined) fail('target', `${t.name} is not an angle the engine measures`); else if (!t.ok) fail('range:' + t.name, `${t.name} ends at ${t.value.toFixed(0)} degrees; the source range is ${t.range[0]} to ${t.range[1]}`); }
  return { findings, measured, targets, stats: { gripMm: grip, slipMm: slip, jointMm: joint, floorMm: Math.max(0, floor), blendMm: blend, skinMm: Math.min(skin.thigh, skin.trunk) * 1000, balanceCm: balance, jolt: rough, peakTurn: turn, fileBytes: JSON.stringify(e).length, trackKb: track.data.byteLength / 1024 } };
}
