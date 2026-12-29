// The steps of this set as poses of the app's own 3D person. The shared engine knows lifts; getting up from the floor,
// a deep squat, a raised push-up and a hang from a step need contacts it has no file for. So the key moments are placed
// here and solved with the engine's own body and joints, and what comes out is an ordinary track the renderer can draw.
import { type Body, type Side, SIDES } from '../../../shared/figure3d/body';
import { add, mix, rotate, scale, slerp, unit, type Vec } from '../../../shared/figure3d/math';
import { at, centreOfMass, createGrasp, solveArm, solveArmAngles, solveFoot, solveHelpers, solveLeg, solveTrunk, type Bones } from '../../../shared/figure3d/solve';
import { EXTRA, STRIDE, type Track } from '../../../shared/figure3d/track';

/** A plain support: a seat, a step, a worktop or a bar. Centre and half sizes in metres. */
export type Prop = { kind: 'box' | 'rod'; at: Vec; half: Vec; legs?: boolean };
type Foot = { x: number; y?: number; z: number; yaw?: number; heel?: number; hang?: number; pole?: Vec };
/** A shin that rests on the floor: where the knee is, which way the shin points from it, and whether the toes are tucked under. */
type Shin = { kx: number; kz: number; turn: number; tuck: number };
type Free = { up: number; plane: number; bend: number; spin?: number; palm?: number };
type Held = { hold: 'palm' | 'grip'; x: number; y: number; z: number; pole?: Vec };
type Arm = Free | Held;
type Key = {
  /** Height of the hip joints and how far forward they are. A null z balances the body over its feet. */ y: number; z: number | null; x?: number;
  tilt: number; roll?: number; lumbar: number; neck: number;
  left: Foot; right: Foot | Shin; armL: Arm; armR: Arm; /** Hangs from straight arms: the height follows from the hands. */ hangs?: boolean;
};
export type Move = { keys: readonly Key[]; /** Seconds from each key to the next. */ times: readonly number[]; /** Seconds to wait at each end. */ wait: readonly [number, number]; props: readonly Prop[]; view: readonly [yaw: number, pitch: number, zoom: number]; /** The moments to show as a picture, as shares of the way out. */ stills: readonly [number, number] };

const THIGH = 0.41, SHANK = 0.384, KNEE = 0.058, SOLE = 0.018, RAD = Math.PI / 180;
const isShin = (f: Foot | Shin): f is Shin => 'kx' in f;
const isHeld = (a: Arm): a is Held => 'hold' in a;

function placeArm(body: Body, bones: Bones, S: Side, a: Arm): void {
  const k = S === 'L' ? 1 : -1;
  if (!isHeld(a)) { solveArmAngles(body, bones, S, { elevation: a.up, plane: a.plane, rotation: a.spin ?? 0, elbow: a.bend, pronation: a.palm ?? 90, wrist: 0 }, { retract: 2, elevate: 0 }); return; }
  const pole = rotate(bones.thorax.r, unit([(a.pole?.[0] ?? 1) * k, a.pole?.[1] ?? -0.86, a.pole?.[2] ?? -0.2]));
  const grip = a.hold === 'grip';
  solveArm(body, bones, S, { at: [a.x * k, a.y, a.z], bar: unit([1, 0, grip ? 0 : k * 0.08]), wristExtension: grip ? 4 : 0, hold: a.hold, flat: grip ? undefined : unit([-k * 0.08, 0.14, -1]) }, { retract: grip ? -6 : -4, elevate: grip ? 8 : 0, pole });
}
function spareOf(body: Body, bones: Bones, S: Side, a: Held): number {
  const k = S === 'L' ? 1 : -1;
  return solveArm(body, bones, S, { at: [a.x * k, a.y, a.z], bar: [1, 0, 0], wristExtension: 4, hold: 'grip' }, { retract: -6, elevate: 8, pole: rotate(bones.thorax.r, unit([k, -0.4, 0.35])) });
}
/** Solves one key moment. */
function solve(body: Body, key: Key): { bones: Bones; free: Record<Side, boolean> } {
  const trunk = { pelvisTilt: key.tilt, lumbar: key.lumbar, neck: key.neck, roll: key.roll ?? 0 }, x = key.x ?? 0;
  const { right } = key;
  let z = key.z ?? 0, y = key.y;
  // A knee on the floor carries the hip above it, so how far back the hips are follows from how high they are.
  if (isShin(right)) { const dx = x - body.hipWidth / 2 - right.kx, dy = y - KNEE; z = right.kz - Math.sqrt(Math.max(0, THIGH * THIGH - dx * dx - dy * dy)); }
  const build = (): Bones => {
    const bones = solveTrunk(body, [x, y, z], trunk);
    const foot = (S: Side, f: Foot) => { const k = S === 'L' ? 1 : -1, yaw = (f.yaw ?? 6) * k, a = solveFoot(body, bones, S, { toe: [f.x, f.y ?? SOLE, f.z], yaw, heelRaise: f.heel ?? 0, hang: f.hang }); solveLeg(body, bones, S, a, f.pole ?? [Math.sin(yaw * RAD) * 1.2, 0.35, 1]); };
    foot('L', key.left);
    if (!isShin(right)) foot('R', right);
    else {
      const high = KNEE - 0.012 + right.tuck * 0.075, flat = Math.sqrt(SHANK * SHANK - (high - KNEE) ** 2), t = right.turn * RAD, ankle: Vec = [right.kx + Math.sin(t) * flat, high, right.kz - Math.cos(t) * flat], raise = 140 - 65 * right.tuck;
      const probe: Bones = {}, was = solveFoot(body, probe, 'R', { toe: [0, 0, 0], yaw: -right.turn, heelRaise: raise, hang: raise * (1 - right.tuck) });
      solveFoot(body, bones, 'R', { toe: [ankle[0] - was[0], ankle[1] - was[1], ankle[2] - was[2]], yaw: -right.turn, heelRaise: raise, hang: raise * (1 - right.tuck) });
      const hip = at(body, bones, 'pelvis', body.leg.R.hip), knee: Vec = [right.kx, KNEE, right.kz], m = mix(hip, ankle, 0.5);
      solveLeg(body, bones, 'R', ankle, add(knee, scale(m, -1)));
    }
    placeArm(body, bones, 'L', key.armL); placeArm(body, bones, 'R', key.armR);
    return bones;
  };
  if (key.hangs && isHeld(key.armL)) for (let i = 0; i < 14; i += 1) { const b = solveTrunk(body, [x, y, z], trunk), spare = spareOf(body, b, 'L', key.armL); y -= spare; if (Math.abs(spare) < 1e-4) break; }
  if (key.z === null && !isShin(right)) {
    const mid = (key.left.z + right.z) / 2 - 0.055;
    for (let i = 0; i < 10; i += 1) { const off = centreOfMass(body, build())[2] - mid; z -= off * 0.95; if (Math.abs(off) < 5e-4) break; }
  }
  return { bones: build(), free: { L: !isHeld(key.armL), R: !isHeld(key.armR) } };
}
const n = (a: number | undefined, b: number | undefined, w: number, or = 0): number => (a ?? or) + ((b ?? or) - (a ?? or)) * w;
const v3 = (a: Vec | undefined, b: Vec | undefined, w: number): Vec | undefined => (a && b ? mix(a, b, w) : w < 0.5 ? a : b);
const footBetween = (a: Foot, b: Foot, w: number): Foot => {
  // A foot that travels is lifted on the way.
  const far = Math.hypot(a.x - b.x, a.z - b.z), lift = far > 0.05 ? Math.sin(Math.PI * w) * 0.07 : 0;
  return { x: n(a.x, b.x, w), y: n(a.y, b.y, w, SOLE) + lift, z: n(a.z, b.z, w), yaw: n(a.yaw, b.yaw, w, 6), heel: n(a.heel, b.heel, w), hang: n(a.hang, b.hang, w), pole: v3(a.pole, b.pole, w) };
};
/** The two keys need the same kind of right leg; a key where a knee leaves the floor is written twice, once each way. */
function between(a: Key, b: Key, w: number): Key | null {
  if (isShin(a.right) !== isShin(b.right)) return null;
  const right = isShin(a.right) && isShin(b.right) ? { kx: n(a.right.kx, b.right.kx, w), kz: n(a.right.kz, b.right.kz, w), turn: n(a.right.turn, b.right.turn, w), tuck: n(a.right.tuck, b.right.tuck, w) } : footBetween(a.right as Foot, b.right as Foot, w);
  return { ...a, y: n(a.y, b.y, w), x: n(a.x, b.x, w), z: a.z === null && b.z === null ? null : n(a.z ?? 0, b.z ?? 0, w), tilt: n(a.tilt, b.tilt, w), roll: n(a.roll, b.roll, w), lumbar: n(a.lumbar, b.lumbar, w), neck: n(a.neck, b.neck, w), left: footBetween(a.left, b.left, w), right, hangs: a.hangs && b.hangs };
}
/** Turns an arm part of the way from one solved position to another, keeping it joined to the shoulder. */
function blendArm(body: Body, into: Bones, a: Bones, b: Bones, S: Side, w: number): void {
  for (const name of ['clav', 'scap', 'hum', 'ulna', 'rad', 'hand']) into[name + S] = { ...into[name + S], r: slerp(a[name + S].r, b[name + S].r, w) };
  const join = (child: string, parent: string) => { into[child + S] = { r: into[child + S].r, p: at(body, into, parent, body.rest[child + S]) }; };
  into['clav' + S] = { r: into['clav' + S].r, p: at(body, into, 'thorax', body.rest['clav' + S]) };
  join('scap', 'clav' + S); join('hum', 'scap' + S); join('ulna', 'hum' + S); join('rad', 'ulna' + S); join('hand', 'rad' + S);
}
const ease = (x: number) => x * x * (3 - 2 * x);

/** Works a move out once, there and back, as rows the renderer reads. */
export function compileMove(body: Body, id: string, move: Move): Track {
  const out = move.times.reduce((a, b) => a + b, 0), seconds = move.wait[0] + out + move.wait[1] + out, samples = Math.max(60, Math.ceil(seconds * 24)), row = body.names.length * STRIDE + EXTRA, data = new Float32Array(samples * row);
  const grasp = { palm: createGrasp(body, 'palm'), grip: createGrasp(body, 'grip') };
  const pose = (s: number): Bones => {
    let i = 0, left = s; while (i < move.times.length - 1 && left > move.times[i]) { left -= move.times[i]; i += 1; }
    const w = ease(Math.min(1, Math.max(0, left / move.times[i]))), a = move.keys[i], b = move.keys[i + 1], mid = between(a, b, w) ?? (w < 0.5 ? a : b);
    const same = (p: Arm, q: Arm) => isHeld(p) && isHeld(q) && p.hold === q.hold && Math.hypot(p.x - q.x, p.y - q.y, p.z - q.z) < 0.02;
    const one = solve(body, { ...mid, armL: a.armL, armR: a.armR }), two = solve(body, { ...mid, z: a.z === null && b.z === null ? one.bones.pelvis.p[2] : mid.z, armL: b.armL, armR: b.armR });
    for (const S of SIDES) if (!same(S === 'L' ? a.armL : a.armR, S === 'L' ? b.armL : b.armR)) blendArm(body, one.bones, one.bones, two.bones, S, w);
    for (const S of SIDES) { const arm = S === 'L' ? (w < 0.5 ? a : b).armL : (w < 0.5 ? a : b).armR; grasp[isHeld(arm) ? arm.hold : 'palm'](one.bones, S, [1, 0, 0]); }
    return solveHelpers(body, one.bones);
  };
  const steps = Math.max(24, Math.ceil(out * 24)), solved = Array.from({ length: steps + 1 }, (_, i) => pose(out * i / steps));
  let last: Float32Array | null = null;
  const write = (bones: Bones, o: number) => {
    body.names.forEach((name, b) => {
      const bone = bones[name] ?? { r: [0, 0, 0, 1] as const, p: body.rest[name] }, q = o + b * STRIDE; let s = 1;
      if (last) { let d = 0; for (let k = 0; k < 4; k += 1) d += last[b * STRIDE + k] * bone.r[k]; s = d < 0 ? -1 : 1; }
      for (let k = 0; k < 4; k += 1) data[q + k] = bone.r[k] * s; for (let k = 0; k < 3; k += 1) data[q + 4 + k] = bone.p[k];
    });
    last = data.slice(o, o + row);
  };
  for (let i = 0; i < samples; i += 1) { const s = i / samples * seconds, way = s < move.wait[0] ? 0 : s < move.wait[0] + out ? (s - move.wait[0]) / out : s < move.wait[0] + out + move.wait[1] ? 1 : 1 - (s - move.wait[0] - out - move.wait[1]) / out; write(solved[Math.round(Math.min(1, Math.max(0, way)) * steps)], i * row); }
  for (let i = 0; i < data.length; i += 1) if (!Number.isFinite(data[i])) throw new Error(`${id}: a pose has an invalid value`);
  const exercise = { id, muscles: { primary: [], secondary: [], stabilizer: [] }, tempo: { first: 'lower', start: move.wait[0], out, end: move.wait[1], back: out } } as unknown as Track['exercise'];
  return { id, exercise, seconds, samples, bones: body.names.length, row, data, hasBar: false, hasFixedBar: false, bells: 0, bench: null, midfoot: [0, 0, 0] };
}
/** Where a share of the way out falls in the whole there-and-back. */
export const timeAt = (move: Move, share: number): number => { const out = move.times.reduce((a, b) => a + b, 0); return (move.wait[0] + out * share) / (2 * out + move.wait[0] + move.wait[1]); };

/* ---------------- the moments ---------------- */

const ahead: Free = { up: 72, plane: 82, bend: 10, palm: 140 }, down: Free = { up: 8, plane: 20, bend: 8, palm: 118 }, relaxed: Free = { up: 24, plane: 78, bend: 36, palm: 150 };
const feet = (x: number, z: number, more: Partial<Foot> = {}): Pick<Key, 'left' | 'right'> => ({ left: { x, z, ...more }, right: { x: -x, z, ...more } });
const both = (arm: Arm): Pick<Key, 'armL' | 'armR'> => ({ armL: arm, armR: arm });
const upright: Key = { y: 0.853, z: null, tilt: 2, lumbar: -2, neck: 0, ...feet(0.14, 0.06), ...both(down) };
const seat = (height: number, z: number, x = 0, wide = 0.23, deep = 0.21): Prop => ({ kind: 'box', at: [x, height - 0.03, z], half: [wide, 0.03, deep], legs: true });

/* Up from the floor: the left foot stays where it is and the right knee is the hinge. */
const FRONT: Foot = { x: 0.13, z: 0.5, yaw: 4 }, KX = -0.12, KZ = 0.12;
const floorSit: Key = { y: 0.115, z: 0, tilt: -14, lumbar: 34, neck: -8, left: FRONT, right: { kx: -0.17, kz: 0.1, turn: 52, tuck: 0 }, ...both({ up: 48, plane: 80, bend: 26, palm: 145 }) };
const floorLean: Key = { ...floorSit, y: 0.19, tilt: 26, lumbar: 40, neck: -26, right: { kx: KX, kz: KZ, turn: 34, tuck: 0 }, ...both({ up: 82, plane: 84, bend: 10, palm: 140 }) };
const oneKnee: Key = { y: 0.455, z: 0, tilt: 2, lumbar: 2, neck: 0, left: FRONT, right: { kx: KX, kz: KZ, turn: 0, tuck: 0 }, ...both(relaxed) };
const tucked: Key = { ...oneKnee, right: { kx: KX, kz: KZ, turn: 0, tuck: 1 } };
const REAR: Foot = { x: KX - 0.045, z: KZ - 0.405, heel: 75, yaw: 0, pole: [0, -0.5, 1] };
const pushing = (arm: Arm = { up: 58, plane: 82, bend: 16, palm: 140 }): Key[] => [
  { ...oneKnee, z: 0.115, right: REAR, ...both(relaxed) },
  { ...oneKnee, y: 0.52, z: 0.25, tilt: 30, lumbar: 10, neck: -22, right: REAR, ...both(arm) },
  { ...oneKnee, y: 0.72, z: 0.38, tilt: 24, lumbar: 8, neck: -16, right: { ...REAR, heel: 82 }, ...both(arm) },
  { ...upright, z: 0.46, left: FRONT, right: { x: -0.13, z: 0.5, yaw: 4, pole: [0, 0.35, 1] } },
];
const onSeat: Held = { hold: 'palm', x: 0.35, y: 0.475, z: 0.54, pole: [0.5, -0.3, -1] };
/** Leaning further over the seat keeps the hand on it until the hips are high. */
const seatPush: Key[] = pushing().map((k, i) => (i > 2 ? k : { ...k, armL: relaxed, armR: onSeat, ...(i === 0 ? { y: 0.47, z: 0.17, tilt: 24, lumbar: 8, neck: -18 } : i === 2 ? { y: 0.66, z: 0.36, tilt: 38, lumbar: 12, neck: -32 } : {}) }));

/* Squats. */
const squat = (y: number, tilt: number, lumbar: number, more: Partial<Key> = {}, foot: Partial<Foot> = {}): Key => ({ y, z: null, tilt, lumbar, neck: -(tilt + lumbar) * 0.72, ...feet(0.21, 0.08, { yaw: 20, ...foot }), ...both(ahead), ...more });
const tall: Key = { ...squat(0.838, 2, -2), ...both(down), neck: 0 };
const chairUp: Key[] = [
  { y: 0.555, z: -0.4, tilt: -2, lumbar: 6, neck: -2, ...feet(0.16, 0.09, { yaw: 10 }), ...both(relaxed) },
  { y: 0.56, z: -0.36, tilt: 38, lumbar: 12, neck: -34, ...feet(0.16, 0.09, { yaw: 10 }), ...both({ up: 78, plane: 84, bend: 10, palm: 140 }) },
  { y: 0.68, z: -0.2, tilt: 34, lumbar: 8, neck: -28, ...feet(0.16, 0.09, { yaw: 10 }), ...both({ up: 66, plane: 84, bend: 14, palm: 140 }) },
  { ...upright, z: -0.02, ...feet(0.16, 0.09, { yaw: 10 }) },
];
const rail: Held = { hold: 'grip', x: 0.2, y: 0.98, z: 0.42, pole: [0.4, -1, -0.2] };

/* Push-ups: one straight line from the ankles, turned about the toes until the hands meet the support. */
const LINE = 0.786 + 0.476, REACH = 0.5;
function pushUp(top: number): { up: Key; low: Key } {
  const line = (deg: number, hands: { y: number; z: number } | null): { key: Key; shoulder: Vec } => {
    const t = deg * RAD, heel = Math.max(0, Math.min(76, (90 - deg) * 0.9 - 4)), toe: Vec = [0, SOLE, -0.95], a = (151 - heel) * RAD, ankle: Vec = [0, toe[1] + 0.119 * Math.sin(a), toe[2] + 0.119 * Math.cos(a)];
    const hip: Vec = [0, ankle[1] + 0.784 * Math.sin(t), ankle[2] + 0.784 * Math.cos(t)], shoulder: Vec = [0, ankle[1] + LINE * Math.sin(t), ankle[2] + LINE * Math.cos(t)];
    const h = hands ?? { y: 0, z: 0 };
    return { shoulder, key: { y: hip[1], z: hip[2], tilt: 90 - deg, lumbar: 0, neck: 9, left: { x: 0.12, z: toe[2], yaw: 2, heel, pole: [0, -0.5, 1] }, right: { x: -0.12, z: toe[2], yaw: 2, heel, pole: [0, -0.5, 1] }, ...both({ hold: 'palm', x: 0.29, y: h.y, z: h.z, pole: [1, -0.86, -0.15] }) } };
  };
  let lo = 5, hi = 80;
  for (let i = 0; i < 40; i += 1) { const m = (lo + hi) / 2, s = line(m, null).shoulder; if (s[1] - REACH * (0.35 + 0.65 * Math.cos(m * RAD)) > top) hi = m; else lo = m; }
  const s = line(lo, null).shoulder, hands = { y: top + 0.014, z: s[2] + 0.045 + REACH * Math.sin(lo * RAD) * 0.62 };
  let bottom = lo; while (bottom > 1) { const p = line(bottom, null).shoulder; if (Math.hypot(p[1] - hands.y, p[2] - hands.z) < (top ? 0.25 : 0.3)) break; bottom -= 0.25; }
  return { up: line(lo, hands).key, low: line(bottom, hands).key };
}
const press = (top: number, props: readonly Prop[], times: readonly number[] = [2], view: Move['view'] = [1.15, 0.14, 1]): Move => { const { up, low } = pushUp(top); return { keys: [up, low], times, wait: [0.5, 0.3], props, view, stills: [0, 1] }; };
const worktop = (top: number): Prop => { const { up } = pushUp(top), a = up.armL as Held; return { kind: 'box', at: [0, top - 0.025, a.z + 0.12], half: [0.46, 0.025, 0.24], legs: true }; };

/* Hanging, always with a step under the feet. */
const BAR = 2.16, STEP = 0.3, hands: Held = { hold: 'grip', x: 0.24, y: BAR, z: 0.02, pole: [1, -0.4, 0.35] };
const stepProp: Prop = { kind: 'box', at: [0, STEP / 2, -0.02], half: [0.27, STEP / 2, 0.2] }, barProp: Prop = { kind: 'rod', at: [0, BAR, 0.02], half: [0.62, 0.016, 0.016] };
const onStep = (y: number, z: number, more: Partial<Foot> = {}, key: Partial<Key> = {}): Key => ({ y, z, tilt: -2, lumbar: -2, neck: -14, ...feet(0.11, 0.05, { y: STEP + SOLE, yaw: 4, ...more }), ...both(hands), ...key });
const hanging = (fz: number, fy: number): Key => ({ y: 1.1, z: 0, tilt: -4, lumbar: -4, neck: -12, hangs: true, ...feet(0.09, fz, { y: fy, yaw: 0, heel: 62, hang: 40, pole: [0, 0.1, 1] }), ...both(hands) });
const barView: Move['view'] = [0.62, 0.04, 1];

export const MOVES = {
  chair: { keys: chairUp, times: [0.7, 0.6, 0.9], wait: [0.7, 0.6], props: [seat(0.46, -0.47)], view: [0.95, 0.12, 1], stills: [0, 1] },
  'knee-seat': { keys: seatPush, times: [0.8, 0.8, 1.1], wait: [0.7, 0.6], props: [seat(0.46, 0.52, -0.43, 0.2, 0.2)], view: [0.55, 0.14, 1], stills: [0, 0.6] },
  'knee-free': { keys: pushing(), times: [0.8, 0.8, 1.1], wait: [0.7, 0.6], props: [seat(0.46, 0.42, -0.62, 0.2, 0.2)], view: [0.9, 0.12, 1], stills: [0, 0.6] },
  'floor-knee': { keys: [floorSit, floorLean, oneKnee], times: [1, 1.3], wait: [0.8, 0.8], props: [], view: [0.95, 0.2, 1], stills: [0, 1] },
  'floor-stand': { keys: [floorSit, floorLean, oneKnee, tucked, pushing()[0], ...pushing().slice(1)], times: [1, 1.2, 0.4, 0.05, 0.7, 0.8, 1.1], wait: [0.8, 0.8], props: [], view: [0.9, 0.14, 1], stills: [0, 0.42] },
  'squat-high': { keys: [tall, squat(0.63, 27, 4)], times: [1.8], wait: [0.5, 0.3], props: [seat(0.52, -0.5)], view: [0.95, 0.1, 0.93], stills: [0, 1] },
  'squat-seat': { keys: [tall, squat(0.5, 30, 10)], times: [2], wait: [0.5, 0.3], props: [seat(0.38, -0.52)], view: [0.95, 0.1, 0.93], stills: [0, 1] },
  'squat-rail': { keys: [{ ...tall, z: -0.01, ...both(rail) }, { ...squat(0.31, 8, 18), z: -0.24, ...both(rail) }], times: [2.2], wait: [0.5, 1.4], props: [{ kind: 'rod', at: [0, 0.98, 0.42], half: [0.5, 0.018, 0.018], legs: true }], view: [0.95, 0.1, 0.93], stills: [0, 1] },
  'squat-heels': { keys: [{ ...tall, ...feet(0.21, 0.08, { yaw: 20, heel: 15 }) }, squat(0.34, 17, 20, {}, { heel: 15 })], times: [2.2], wait: [0.5, 1.2], props: [{ kind: 'box', at: [0, 0.016, -0.075], half: [0.34, 0.016, 0.05] }], view: [0.95, 0.1, 0.93], stills: [0, 1] },
  'squat-deep': { keys: [tall, squat(0.29, 16, 25)], times: [2.4], wait: [0.5, 1.6], props: [], view: [0.95, 0.1, 0.93], stills: [0, 1] },
  'push-worktop': press(0.9, [worktop(0.9)]),
  'push-seat': press(0.46, [worktop(0.46)]),
  'push-step': press(0.22, [worktop(0.22)]),
  'push-slow': press(0, [], [4]),
  'push-full': press(0, []),
  'hang-hold': { keys: [onStep(1.13, 0, {}, both(down)), onStep(1.13, 0)], times: [1.6], wait: [0.6, 1.4], props: [stepProp, barProp], view: barView, stills: [0, 1] },
  'hang-knees': { keys: [onStep(1.13, 0), onStep(1.085, -0.03, {}, { hangs: true })], times: [1.4], wait: [0.6, 1.4], props: [stepProp, barProp], view: barView, stills: [0, 1] },
  'hang-toes': { keys: [onStep(1.13, 0), onStep(1.085, -0.03, { heel: 38, z: 0.02 }, { hangs: true })], times: [1.6], wait: [0.6, 1.6], props: [stepProp, barProp], view: barView, stills: [0, 1] },
  'hang-short': { keys: [onStep(1.085, -0.03, { heel: 38, z: 0.02 }, { hangs: true }), hanging(-0.34, 0.6)], times: [1.3], wait: [0.6, 2.4], props: [stepProp, barProp], view: barView, stills: [0, 1] },
  'hang-free': { keys: [onStep(1.085, -0.03, { heel: 38, z: 0.02 }, { hangs: true }), hanging(-0.3, 0.54)], times: [1.3], wait: [0.6, 5], props: [stepProp, barProp], view: barView, stills: [0, 1] },
} as const satisfies Record<string, Move>;
export type PoseId = keyof typeof MOVES;
