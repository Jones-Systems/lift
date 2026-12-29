// Inverse kinematics from contacts. An exercise says where the feet, hands or bar are and how the trunk is
// held; limbs are solved so contacts are exact. Joint angles are therefore an output, which is what lets
// validate.ts compare them with published values instead of trusting authored numbers.
import { BACK, BAR_RADIUS, FINGERS, LITTLE, PAD, SEGMENT_MASS, SIDES, THUMB_PAD, type Body, type Hold, type Side } from './body';
import { RAD, add, angle, clamp, cross, dot, frame, inv, len, mix, mul, reject, rotate, scale, slerp, sub, turn, twist, unit, type Quat, type Vec } from './math';

const X: Vec = [1, 0, 0], Y: Vec = [0, 1, 0], Z: Vec = [0, 0, 1];
export type Bone = { r: Quat; p: Vec };
export type Bones = Record<string, Bone>;
export type Trunk = { pelvisTilt: number; lumbar: number; neck: number; /** Head drawn straight back with the face level: the lower neck turns back and the head turns forward as far. */ chin?: number; roll?: number };
export type FootContact = { toe: Vec; yaw: number; heelRaise: number; /** Degrees the toes hang down while the foot is in the air. */ hang?: number };
export type HandContact = { at: Vec; /** Direction of the held bar, body-left for an overhand grip. */ bar: Vec; wristExtension: number; /** Elbow angle at which this arm counts as fully let out, 5 degrees unless set. */ bend?: number; /** Bar in the fingers unless set. */ hold?: Hold; /** For a flat hand on the floor: the direction from knuckles to wrist. */ flat?: Vec; /** Set when the arm carries weight straight up or down through the hold. */ loaded?: boolean; /** Metres the bent elbow stays behind that weight. */ trail?: number };
export type Shoulder = { retract: number; elevate?: number; pole: Vec };

/** Share of lumbar flexion taken at each level, L5/S1 up to T12/L1. The lower levels carry most of it. */
const LUMBAR: readonly [string, number][] = [['L5', 0.2], ['L4', 0.23], ['L3', 0.2], ['L2', 0.16], ['L1', 0.12], ['thorax', 0.09]];
const NECK: readonly [string, number][] = [['neckA', 0.3], ['neckB', 0.3], ['head', 0.4]];
const CHIN = [-0.5, -0.5, 1];

export const at = (body: Body, bones: Bones, name: string, restPoint: Vec): Vec =>
  add(bones[name].p, rotate(bones[name].r, sub(restPoint, body.rest[name])));

export function solveTrunk(body: Body, pelvis: Vec, t: Trunk): Bones {
  const bones: Bones = { pelvis: { r: mul(turn(Z, t.roll ?? 0), turn(X, t.pelvisTilt)), p: pelvis } };
  let parent = 'pelvis';
  const bend = (name: string, degrees: number) => {
    bones[name] = { r: mul(bones[parent].r, turn(X, degrees)), p: at(body, bones, parent, body.rest[name]) };
    parent = name;
  };
  for (const [name, share] of LUMBAR) bend(name, t.lumbar * share);
  NECK.forEach(([name, share], i) => bend(name, t.neck * share + (t.chin ?? 0) * CHIN[i]));
  return bones;
}

/** Foot from its toe-joint contact: heel raise pivots on the ball of the foot and the toes stay flat on the floor. */
export function solveFoot(body: Body, bones: Bones, S: Side, c: FootContact): Vec {
  const leg = body.leg[S];
  const flat = turn(Y, c.yaw - leg.yaw);
  const side = rotate(turn(Y, c.yaw), X);
  const r = mul(turn(side, c.heelRaise), flat);
  bones['toe' + S] = { r: mul(turn(side, c.hang ?? 0), flat), p: c.toe };
  const ankle = add(c.toe, rotate(r, sub(leg.ankle, leg.toe)));
  bones['foot' + S] = { r, p: ankle };
  return ankle;
}

/** Two-bone solve. Returns the middle joint for lengths a and b, bent toward `pole`. */
function middle(from: Vec, to: Vec, a: number, b: number, pole: Vec): { mid: Vec; dir: Vec; pole: Vec; end: Vec } {
  const dir = unit(sub(to, from));
  const d = clamp(len(sub(to, from)), Math.abs(a - b) + 1e-4, (a + b) * 0.99995);
  const p = reject(pole, dir);
  const along = (a * a - b * b + d * d) / (2 * d);
  return { mid: add(from, add(scale(dir, along), scale(p, Math.sqrt(Math.max(0, a * a - along * along))))), dir, pole: p, end: add(from, scale(dir, d)) };
}

/** How strictly the load line is kept, in metres: smaller holds the elbow closer to it against the file's direction. */
const OFF_LINE = 0.03;

/**
 * How far behind the wrist the elbow stays when the hands press on the floor, in metres: about 12 degrees of lean. The floor
 * grips a hand where a bar would roll away. Tracked athletes lean 6 to 27 degrees half way down.
 */
const FLOOR_LEAN = 0.055;

/**
 * Swings a loaded elbow around the line from shoulder to hold until the forearm stands in the upright plane through the
 * bar, or `trail` metres behind it, as a lifter's does: off it, the weight twists the upper arm to no purpose. The file's
 * direction picks the side, and decides alone while the arm is straight and has no elbow to place.
 */
function underLoad(from: Vec, e: ReturnType<typeof middle>, load: Vec, trail: number): ReturnType<typeof middle> {
  const centre = add(from, scale(e.dir, dot(sub(e.mid, from), e.dir))), r = len(sub(e.mid, centre)), q = cross(e.dir, e.pole);
  const x = clamp((r / len(sub(e.mid, from)) - 0.1) / 0.7, 0, 1), sure = x * x * (3 - 2 * x) / OFF_LINE;
  const a = r * e.pole[2] * sure, b = r * q[2] * sure, c = (centre[2] - load[2] + trail) * sure;
  let f = 0;
  for (let i = 0; i < 24; i += 1) {
    const s = Math.sin(f), t = Math.cos(f), off = c + a * t + b * s, slope = b * t - a * s;
    const step = (off * slope + s) / Math.max(slope * slope + Math.abs(off * (a * t + b * s)) + Math.abs(t), 0.3);
    f -= clamp(step, -0.25, 0.25);
    if (Math.abs(step) < 1e-7) break;
  }
  const pole = add(scale(e.pole, Math.cos(f)), scale(q, Math.sin(f)));
  return { ...e, pole, mid: add(centre, scale(pole, r)) };
}

export function solveLeg(body: Body, bones: Bones, S: Side, ankle: Vec, kneeToward: Vec): void {
  const leg = body.leg[S];
  const hip = at(body, bones, 'pelvis', leg.hip);
  const k = middle(hip, ankle, leg.thigh, leg.shank, kneeToward);
  const axis = cross(k.pole, k.dir);
  bones['fem' + S] = { r: mul(frame(sub(hip, k.mid), axis), inv(leg.femur)), p: hip };
  bones['tib' + S] = { r: mul(frame(sub(k.mid, k.end), axis), inv(leg.tibia)), p: k.mid };
  bones['pat' + S] = { r: slerp(bones['fem' + S].r, bones['tib' + S].r, 0.5), p: k.mid };
}

/** Humerothoracic elevation: 0 with the arm along the trunk, 180 straight overhead. */
export const armElevation = (bones: Bones, S: Side, elbow: Vec): number =>
  angle(sub(elbow, bones['hum' + S].p), rotate(bones.thorax.r, [0, -1, 0]));

/**
 * Shoulder girdle. The scapula rotates upward about 0.3 degrees per degree of arm elevation past the setting
 * phase (Braman 2009: 2.3:1 glenohumeral to scapulothoracic), tilts back and carries the socket with it.
 */
function solveGirdle(body: Body, bones: Bones, S: Side, elevation: number, s: Shoulder): Vec {
  const k = S === 'L' ? 1 : -1;
  const up = 0.31 * Math.max(0, elevation - 22);
  const lift = (s.elevate ?? 0) + up * 0.34;
  const back = s.retract + up * 0.28;
  const t = bones.thorax.r;
  bones['clav' + S] = { r: mul(t, mul(turn(Y, k * back * 0.8), turn(Z, k * lift))), p: at(body, bones, 'thorax', body.rest['clav' + S]) };
  bones['scap' + S] = { r: mul(t, mul(turn(Y, k * back * 0.55), mul(turn(Z, k * up), turn(X, -up * 0.3)))), p: at(body, bones, 'clav' + S, body.rest['scap' + S]) };
  return at(body, bones, 'scap' + S, body.rest['hum' + S]);
}

/** Share of a forearm's sideways lean that the hand takes up by letting the bar cross the palm at a slant. */
const DIAGONAL = 0.6;
/**
 * A pressed bar runs from the web of the thumb to the heel of the palm on the little finger's side, so the knuckles point
 * inward by this many degrees. Six of the seven pressing athletes in design/form-figure-engine/match hold it so.
 */
const SLANT = 10;

/** Elbow angle, in degrees, of an arm the engine calls straight. Fully locked would leave the solve no room to correct. */
const STRAIGHT = 5;

/**
 * Returns the metres of reach left before the arm is straight, or as straight as its `bend` lets it be; negative when
 * the hold is too far away. Callers that want a straight arm move the hold by this much, which converges even from out
 * of reach.
 */
export function solveArm(body: Body, bones: Bones, S: Side, hand: HandContact, shoulder: Shoulder): number {
  const arm = body.arm[S];
  const k = S === 'L' ? 1 : -1;
  const hold = arm[hand.hold ?? 'grip'];
  const across = scale(hand.bar, -1);
  let elevation = 40, pron = 100;
  // First guess at the forearm line, from the elbow direction, so the solve starts on the right side of the bar.
  let toward: Vec = unit(sub(middle(solveGirdle(body, bones, S, elevation, shoulder), hand.at, arm.upper, len(sub(arm.elbow, arm.wrist)), shoulder.pole).mid, hand.at));
  let elbow: Vec = arm.elbow;
  let spare = 0;
  // Shoulder blade, wrist and forearm twist all depend on each other. Repeat until they agree.
  for (let i = 0; i < 48; i += 1) {
    const gh = solveGirdle(body, bones, S, elevation, shoulder);
    bones['hum' + S] = { r: bones['scap' + S].r, p: gh };
    // The bar may lie a little diagonally across the palm, as in any real grip, so the hand turns part of the way to
    // the forearm and the wrist is spared most of the sideways bend. Then it bends back by the wrist extension.
    const lean = (clamp(DIAGONAL * Math.asin(clamp(dot(toward, across), -1, 1)) / RAD, -14, 14) - (hand.hold === 'press' ? k * SLANT : 0)) * RAD;
    const y = hand.flat ?? add(scale(rotate(turn(across, hand.wristExtension), reject(toward, across)), Math.cos(lean)), scale(across, Math.sin(lean)));
    const handR = mul(frame(y, across), inv(arm.hand));
    const wrist = sub(hand.at, rotate(handR, sub(hold, arm.wrist)));
    // Pronation carries the wrist around the ulna, so the forearm line is measured after it.
    const wrist0 = add(arm.radHead, rotate(turn(arm.pronAxis, pron), sub(arm.wrist, arm.radHead)));
    const fore = len(sub(arm.elbow, wrist0));
    const free = middle(gh, wrist, arm.upper, fore, shoulder.pole), e = hand.loaded ? underLoad(gh, free, hand.flat ? add(wrist, scale(hand.flat, FLOOR_LEAN)) : hand.at, hand.trail ?? 0) : free;
    spare = Math.sqrt(arm.upper ** 2 + fore ** 2 + 2 * arm.upper * fore * Math.cos(Math.max(STRAIGHT, hand.bend ?? 0) * RAD)) - len(sub(wrist, gh));
    const axis = cross(e.dir, e.pole);
    elbow = e.mid;
    bones['hum' + S] = { r: mul(frame(sub(gh, elbow), axis), inv(arm.humerus)), p: gh };
    const ulna = mul(frame(sub(elbow, e.end), axis), inv(frame(sub(arm.elbow, wrist0), arm.elbowAxis)));
    bones['ulna' + S] = { r: ulna, p: elbow };
    let next = twist(mul(inv(ulna), handR), arm.pronAxis);
    if (next * k < -60) next += 360 * k;
    pron = next;
    bones['rad' + S] = { r: mul(ulna, turn(arm.pronAxis, pron)), p: at(body, bones, 'ulna' + S, arm.radHead) };
    bones['hand' + S] = { r: handR, p: e.end };
    // Near straight, a hair of reach swings the elbow by many degrees, and a wrist that chased the forearm would
    // feed that swing back in. There the hand and shoulder blade follow the shoulder-to-hold line, which barely moves.
    const x = clamp((len(sub(hand.at, gh)) / (arm.upper + fore + len(sub(hold, arm.wrist))) - 0.94) / 0.055, 0, 1), taut = x * x * (3 - 2 * x);
    const line = unit(mix(unit(sub(elbow, e.end)), unit(sub(gh, hand.at)), taut)), raised = armElevation(bones, S, elbow) * (1 - taut) + armElevation(bones, S, hand.at) * taut;
    const change = len(sub(line, toward)) + Math.abs(raised - elevation) * RAD;
    if (i > 2 && change < 1e-5) break;
    // Full steps settle most grips in a few rounds; half steps after that stop the rare one that swings.
    const step = i < 6 ? 1 : 0.5;
    toward = unit(mix(toward, line, step));
    elevation += (raised - elevation) * step;
  }
  return spare;
}

/** Free arm from joint angles: raises, curls and swings, where no contact fixes the hand. */
export type ArmAngles = { elevation: number; /** 0 out to the side, 90 straight ahead. */ plane: number; /** Spin about the upper arm; positive turns the forearm outward. */ rotation: number; elbow: number; /** 0 palm forward, 90 palm facing in, 170 palm back. */ pronation: number; /** How far the hand bends back; 0 continues the forearm. */ wrist?: number };
export function solveArmAngles(body: Body, bones: Bones, S: Side, a: ArmAngles, shoulder: Omit<Shoulder, 'pole'>): void {
  const arm = body.arm[S];
  const k = S === 'L' ? 1 : -1;
  const gh = solveGirdle(body, bones, S, a.elevation, { ...shoulder, pole: Z });
  const e = a.elevation * RAD, p = a.plane * RAD;
  const dir: Vec = [k * Math.sin(e) * Math.cos(p), -Math.cos(e), Math.sin(e) * Math.sin(p)];
  // Shortest swing from hanging to `dir`, then spin about the arm: no gimbal flip anywhere below 180.
  const swingAxis = cross([0, -1, 0], dir);
  const swing = len(swingAxis) < 1e-6 ? turn(X, 0) : turn(unit(swingAxis), a.elevation);
  const world = mul(bones.thorax.r, mul(turn(dir, -k * a.rotation), swing));
  const hum = mul(world, inv(arm.humerus));
  const elbow = add(gh, rotate(hum, sub(arm.elbow, arm.gh)));
  const fore = frame(sub(arm.elbow, arm.wrist), arm.elbowAxis);
  const ulna = mul(mul(world, turn(X, -a.elbow)), inv(fore));
  const rad = mul(ulna, turn(arm.pronAxis, k * a.pronation));
  bones['hum' + S] = { r: hum, p: gh };
  bones['ulna' + S] = { r: ulna, p: elbow };
  bones['rad' + S] = { r: rad, p: at(body, bones, 'ulna' + S, arm.radHead) };
  const wrist = at(body, bones, 'rad' + S, arm.wrist), line = unit(sub(elbow, wrist)), across = reject(rotate(rad, rotate(arm.hand, X)), line);
  bones['hand' + S] = { r: mul(frame(rotate(turn(across, a.wrist ?? 0), line), across), inv(arm.hand)), p: wrist };
}

/** Free leg from joint angles, for hanging and lying work. */
export function solveLegAngles(body: Body, bones: Bones, S: Side, hipFlexion: number, abduction: number, knee: number, ankle: number): void {
  const leg = body.leg[S];
  const k = S === 'L' ? 1 : -1;
  const hip = at(body, bones, 'pelvis', leg.hip);
  const world = mul(bones.pelvis.r, mul(turn(Z, k * abduction), turn(X, -hipFlexion)));
  const fem = mul(world, inv(leg.femur));
  const kneeAt = add(hip, rotate(fem, sub(leg.knee, leg.hip)));
  const shin = mul(world, turn(X, knee));
  const tib = mul(shin, inv(leg.tibia));
  const ankleAt = add(kneeAt, rotate(tib, sub(leg.ankle, leg.knee)));
  const foot = mul(shin, mul(turn(X, -ankle), turn(Y, -leg.yaw * 0.6)));
  bones['fem' + S] = { r: fem, p: hip };
  bones['tib' + S] = { r: tib, p: kneeAt };
  bones['pat' + S] = { r: slerp(fem, tib, 0.5), p: kneeAt };
  bones['foot' + S] = { r: foot, p: ankleAt };
  bones['toe' + S] = { r: foot, p: at(body, { ['foot' + S]: { r: foot, p: ankleAt } }, 'foot' + S, leg.toe) };
}

/** How each bone of a finger or thumb is turned against the hand. */
export type Grasp = Record<string, Quat>;
/** The joints of a finger bend no further than this, in degrees: knuckle, middle joint, last joint. */
const FINGER_LIMIT = [100, 108, 88];
/** Closed fingers press against the middle one: degrees each leans toward it at the knuckle, and half as much beyond. */
const TOGETHER = { i: -4, m: 0, r: 4, l: 12 };
/** Metres that the flesh gives way under a weight. */
const GIVE = 0.0015;
/**
 * The first bone of the thumb is placed: the way it points and the way its pad faces, for a left hand with x toward the
 * thumb, y toward the wrist and z out of the palm, round a bar straight across the palm. The other two curl together, by
 * no more than `limit` degrees each, until the thumb rests on the fingers or on the bar. Closed one after the other, they
 * would jump from one resting place to another as the bar turns in the hand.
 */
const THUMB: Record<'grip' | 'press', { aim: Vec; pad: Vec; limit: [number, number] }> = {
  grip: { aim: [0.69, -0.5, 0.52], pad: [-0.79, -0.45, 0.43], limit: [64, 43] },
  press: { aim: [0.74, -0.36, 0.57], pad: [-0.74, -0.49, 0.47], limit: [70, 44] },
};
/** The thumb goes round the bar and not the hand, so it turns with a slanted one: degrees for each degree of slant. */
const FOLLOW = 1.1;
/** Flesh between the first bone of the thumb and the bar, in metres, at shares of the way along that bone. */
const BALL = [[0.6, 0.022], [0.8, 0.018], [1, 0.0135]];
/** The way the pad of the thumb faces in the scanned hand. */
const THUMB_REST: Vec = [-0.84, -0.45, 0.25];

/** Turns a joint from open toward `most` degrees and stops where the flesh first meets something. */
function until(gap: (degrees: number) => number, most: number): number {
  let lo = 0, hi = 0;
  while (hi < most && gap(hi) > 0) { lo = hi; hi = Math.min(most, hi + 3); }
  if (gap(hi) > 0) return most;
  for (let i = 0; i < 12; i += 1) { const m = (lo + hi) / 2; if (gap(m) > 0) lo = m; else hi = m; }
  return lo;
}

/**
 * Closes one finger from its root: all of it turns at the first joint until some of its flesh touches,
 * then what is left turns at the next. `turned` gives a bone's rotation for the bend added up to there, `room` how far a
 * point is from the nearest thing it could touch. Returns the joints, the tip last, and the rotations.
 */
function closeDigit(root: Vec, bones: readonly Vec[], pads: readonly (readonly number[])[], limits: readonly number[], turned: (bone: number, bend: number) => Quat, room: (p: Vec) => number): { joints: Vec[]; turns: Quat[] } {
  const joints = [root], turns: Quat[] = [];
  let bend = 0;
  bones.forEach((bone, i) => {
    bend += until((more) => {
      let p = joints[i], least = Infinity;
      for (let j = i; j < bones.length; j += 1) {
        const v = rotate(turned(j, bend + more), bones[j]);
        pads[j].forEach((pad, n) => { least = Math.min(least, room(add(p, scale(v, (n + 1) / 4))) - pad); });
        p = add(p, v);
      }
      return least;
    }, limits[i]);
    turns.push(turned(i, bend)); joints.push(add(joints[i], rotate(turns[i], bone)));
  });
  return { joints, turns };
}

/** From the last joint of a finger or the thumb to where its pad ends, in metres. */
const TIP = 0.02;
/** A bar rests on the flesh at both sides of a hollow this wide, in metres, so a thicker one stands out by more than its radius. */
const HOLLOW = 0.024;
/** Where the centre of a bar lies in a closed hand of the resting body. */
export function seatOf(body: Body, S: Side, hold: 'grip' | 'press', radius = BAR_RADIUS): Vec {
  const out = (r: number): number => Math.sqrt(r * r - HOLLOW * HOLLOW / 4);
  return add(body.arm[S][hold], rotate(body.arm[S].hand, [0, 0, out(radius) - out(BAR_RADIUS)]));
}
/** Closes a hand round a bar that crosses it at `slant` degrees. Fingers of different length bend differently, and a thicker bar opens them all. */
export function closeHand(body: Body, S: Side, hold: 'grip' | 'press', slant: number, radius = BAR_RADIUS): Grasp {
  const arm = body.arm[S], k = S === 'L' ? 1 : -1, q = arm.hand, axis = rotate(q, X), front = rotate(q, Z), out: Grasp = {}, under: [Vec, Vec, number][] = [];
  const along = rotate(q, [Math.cos(slant * RAD), Math.sin(slant * RAD), 0]), centre = seatOf(body, S, hold, radius);
  const toBar = (p: Vec): number => len(cross(sub(p, centre), along)) - radius + GIVE;
  const bonesOf = (names: string[]): Vec[] => { const v = names.slice(1).map((n, i) => sub(body.rest[n], body.rest[names[i]])); return [...v, scale(unit(v[v.length - 1]), TIP)]; };
  for (const f of FINGERS) {
    // The hand was sculpted relaxed, with its fingers apart and a little bent, so that is taken off first.
    const names = [1, 2, 3].map((n) => f + n + S), rest = arm.fingers[f], pads = f === 'l' ? PAD.map((row) => row.map((r) => r * LITTLE)) : PAD;
    const { joints, turns } = closeDigit(body.rest[names[0]], bonesOf(names), pads, FINGER_LIMIT, (i, bend) => mul(turn(axis, rest[i][1] - bend), turn(front, k * TOGETHER[f] / (i ? 2 : 1) - rest[i][0])), toBar);
    names.forEach((n, i) => { out[n] = turns[i]; if (f === 'i' || f === 'm') under.push([joints[i], joints[i + 1], BACK[i]]); });
  }
  // The thumb goes round the bar the other way and closes over the index and middle fingers. Flesh gives on both sides.
  const own = (v: Vec): Vec => rotate(q, [v[0] * k, v[1], v[2]]), across = (v: Vec): Vec => rotate(turn(front, FOLLOW * slant), own(v));
  const { aim, pad, limit } = THUMB[hold], names = ['thA' + S, 'thB' + S, 'thC' + S], [first, ...others] = bonesOf(names), root = body.rest[names[0]];
  const close = mul(frame(across(aim), across(pad)), inv(frame(first, own(THUMB_REST)))), raise = unit(cross(across(aim), front));
  // Its first bone lies as close to the palm as the bar lets it.
  const aside = until((lift) => Math.max(...BALL.map(([t, flesh]) => flesh - toBar(add(root, scale(rotate(mul(turn(raise, lift), close), first), t))))), 40);
  const base = mul(turn(raise, aside), close), hinge = unit(cross(first, own(THUMB_REST)));
  const room = (p: Vec): number => Math.min(toBar(p), ...under.map(([a, b, back]) => {
    const d = sub(b, a);
    return len(sub(p, add(a, scale(d, clamp(dot(sub(p, a), d) / dot(d, d), 0, 1))))) - back + 2 * GIVE;
  }));
  const curled = (percent: number): Quat[] => [limit[0], limit[0] + limit[1]].map((bend) => mul(base, turn(hinge, percent / 100 * bend)));
  const closed = curled(until((more) => {
    let p = add(root, rotate(base, first)), least = Infinity;
    curled(more).forEach((bone, j) => {
      const v = rotate(bone, others[j]);
      THUMB_PAD[j].forEach((pad, n) => { least = Math.min(least, room(add(p, scale(v, (n + 1) / 4))) - pad); });
      p = add(p, v);
    });
    return least;
  }, 100));
  names.forEach((n, i) => { out[n] = i ? closed[i - 1] : base; });
  return out;
}

/** A hand laid flat: fingers a little bent, thumb out to the side. */
const FLAT = [0, 5, 9], FLAT_THUMB = [-24, -6, 0];
function flatHand(body: Body, S: Side): Grasp {
  const q = body.arm[S].hand, k = S === 'L' ? 1 : -1, out: Grasp = {};
  for (const f of FINGERS) body.arm[S].fingers[f].forEach(([, bent], i) => { out[f + (i + 1) + S] = turn(rotate(q, X), bent - FLAT[i]); });
  let r = turn(X, 0);
  ['thA', 'thB', 'thC'].forEach((n, i) => { r = mul(r, turn(rotate(q, Y), -k * FLAT_THUMB[i])); out[n + S] = r; });
  return out;
}

/** A hand with nothing in it, hanging loosely: how far each finger is bent at its three joints, added up, in degrees. */
const LOOSE = { i: [16, 38, 50], m: [21, 47, 62], r: [25, 53, 69], l: [28, 57, 72] }, LOOSE_THUMB = [6, 14, 24];
/** How far a softly closed hand has gone from hanging loosely to a fist, and the radius of the thin handle that fist would fit, in metres. */
const SOFT = 0.9, SLIM = 0.0121;
/** Sets the fingers of a hand with nothing in it. */
export function createEmptyHand(body: Body, look: 'relaxed' | 'soft' | 'flat'): (bones: Bones, S: Side) => void {
  const made = {} as Record<Side, Grasp>;
  for (const S of SIDES) {
    if (look === 'flat') { made[S] = flatHand(body, S); continue; }
    const q = body.arm[S].hand, k = S === 'L' ? 1 : -1, out: Grasp = {};
    for (const f of FINGERS) body.arm[S].fingers[f].forEach(([aside, bent], i) => { out[f + (i + 1) + S] = mul(turn(rotate(q, X), bent - LOOSE[f][i]), turn(rotate(q, Z), k * TOGETHER[f] / (i ? 2 : 1) - aside * 0.6)); });
    let r = turn(X, 0);
    ['thA', 'thB', 'thC'].forEach((n, i) => { r = mul(r, turn(rotate(q, Y), -k * LOOSE_THUMB[i])); out[n + S] = r; });
    if (look === 'soft') { const fist = closeHand(body, S, 'grip', 0, SLIM); for (const n of Object.keys(out)) out[n] = slerp(out[n], fist[n], SOFT); }
    made[S] = out;
  }
  return (bones, S) => {
    for (const digit of DIGITS) {
      let parent = 'hand' + S;
      for (const n of digit) { bones[n + S] = { r: mul(bones['hand' + S].r, made[S][n + S]), p: at(body, bones, parent, body.rest[n + S]) }; parent = n + S; }
    }
  };
}

const DIGITS = [...FINGERS.map((f) => [1, 2, 3].map((n) => f + n)), ['thA', 'thB', 'thC']];
/** The slants a hold is solved at, in degrees. The bar turns a little in the palm as the elbows open, and the fingers follow. */
const SLANTS = { from: -24, step: 6, count: 9 };
/** Solves a hold once. What it returns only blends, and sets the fingers of a hand whose bar points along `bar`. */
export function createGrasp(body: Body, hold: Hold, radius = BAR_RADIUS): (bones: Bones, S: Side, bar: Vec) => void {
  const made = {} as Record<Side, Grasp[]>;
  for (const S of SIDES) made[S] = hold === 'palm' ? [flatHand(body, S)] : Array.from({ length: SLANTS.count }, (_, i) => closeHand(body, S, hold, SLANTS.from + SLANTS.step * i, radius));
  return (bones, S, bar) => {
    const hand = bones['hand' + S].r, d = rotate(inv(mul(hand, body.arm[S].hand)), bar), all = made[S];
    const f = clamp((Math.atan(d[1] / (d[0] || 1e-9)) / RAD - SLANTS.from) / SLANTS.step, 0, all.length - 1), i = Math.max(0, Math.min(Math.floor(f), all.length - 2)), next = all[i + 1] ?? all[i];
    for (const digit of DIGITS) {
      let parent = 'hand' + S;
      for (const n of digit) { const name = n + S; bones[name] = { r: mul(hand, slerp(all[i][name], next[name], f - i)), p: at(body, bones, parent, body.rest[name]) }; parent = name; }
    }
  };
}

/** From the hinge of the elbow to the skin over its point, in metres. */
const ELBOW_POINT = 0.03;
/**
 * The deltoid hangs from the shoulder blade and the collarbone. It swings half as far as the arm but hardly twists with it,
 * and it hinges where it starts, on the blade, this far from the joint of the left arm in metres. These are the values that
 * bring the skin nearest to a solid, elastic shoulder over all lifts; design/form-figure-engine/bake/skin.py weighs it for them.
 */
const DELTOID_SPIN = 0.2, DELTOID_ROOT: Vec = [-0.073, 0.013, -0.01];

/** Half-way helper bones that keep volume in deeply bent hips, knees, shoulders and elbows. */
export function solveHelpers(body: Body, bones: Bones): Bones {
  for (const S of SIDES) {
    for (const [h, a, b] of [['hipH', 'pelvis', 'fem'], ['kneeH', 'fem', 'tib'], ['shoH', 'scap', 'hum'], ['elbH', 'hum', 'ulna']]) {
      const from = (a === 'pelvis' ? bones.pelvis : bones[a + S]).r, to = bones[b + S].r;
      const limb = unit(sub(body.rest[(b === 'hum' ? 'ulna' : b === 'fem' ? 'tib' : b === 'tib' ? 'foot' : 'hand') + S], body.rest[b + S]));
      // Swing and spin are halved separately. A raised, turned-out arm is near half a turn in total, where a plain
      // half-way blend can pick the wrong way round and fold the shoulder through itself.
      const rel = mul(inv(from), to), now = rotate(rel, limb), axis = cross(limb, now), bend = Math.atan2(len(axis), dot(limb, now)) / RAD;
      const about = len(axis) < 1e-6 ? X : unit(axis), swing = turn(about, bend), spin = twist(mul(inv(swing), rel), limb);
      const r = mul(from, mul(turn(about, bend / 2), turn(limb, spin * (h === 'shoH' ? DELTOID_SPIN : 0.5))));
      let p = bones[b + S].p;
      if (h === 'shoH') {
        const root: Vec = [S === 'L' ? DELTOID_ROOT[0] : -DELTOID_ROOT[0], DELTOID_ROOT[1], DELTOID_ROOT[2]];
        p = add(p, sub(rotate(from, root), rotate(r, root)));
      } else if (h === 'elbH') {
        // The point of the elbow is bone: it stands out as the corner where the back of the arm meets the forearm.
        const out = unit(add(unit(sub(p, bones['hum' + S].p)), unit(sub(p, bones['hand' + S].p))));
        p = add(p, scale(out, Math.min(ELBOW_POINT * (1 / Math.cos(bend / 2 * RAD) - 1), 0.011)));
      }
      bones[h + S] = { r, p };
    }
  }
  return bones;
}

/** Whole-body centre of mass, as a share-weighted sum; `load` adds a bar or dumbbells as a share of body mass. */
export function centreOfMass(body: Body, bones: Bones, load: readonly { at: Vec; share: number }[] = []): Vec {
  let sum: Vec = [0, 0, 0], total = 0;
  const put = (p: Vec, m: number) => { sum = add(sum, scale(p, m)); total += m; };
  const m = SEGMENT_MASS;
  put(add(bones.head.p, rotate(bones.head.r, [0, 0.055, 0.02])), m.head);
  const hips = scale(add(bones.femL.p, bones.femR.p), 0.5);
  put(mix(at(body, bones, 'thorax', scale(add(body.rest.clavL, body.rest.clavR), 0.5)), hips, 0.4486), m.trunk);
  for (const S of SIDES) {
    put(mix(bones['hum' + S].p, bones['ulna' + S].p, 0.5772), m.upperArm);
    put(mix(bones['ulna' + S].p, bones['hand' + S].p, 0.4574), m.forearm);
    put(mix(bones['hand' + S].p, at(body, bones, 'hand' + S, body.rest['m1' + S]), 0.79), m.hand);
    put(mix(bones['fem' + S].p, bones['tib' + S].p, 0.4095), m.thigh);
    put(mix(bones['tib' + S].p, bones['foot' + S].p, 0.4395), m.shank);
    put(mix(at(body, bones, 'foot' + S, body.leg[S].heel), bones['toe' + S].p, 0.6), m.foot);
  }
  for (const l of load) put(l.at, l.share);
  return scale(sum, 1 / total);
}

export type Angles = { hip: number; knee: number; ankle: number; hipAbduction: number; shoulder: number; shoulderPlane: number; elbow: number; wrist: number; /** Sideways bend of the wrist: toward the thumb is positive. */ deviation: number; pronation: number; scapula: number; /** Turn of the upper arm about its own length, against the trunk; positive turns the forearm outward. */ rotation: number };

/** Anatomical angles for one side, standing upright = 0, flexion and dorsiflexion positive. */
export function measure(body: Body, bones: Bones, S: Side): Angles {
  const k = S === 'L' ? 1 : -1;
  const thigh = rotate(inv(bones.pelvis.r), unit(sub(bones['tib' + S].p, bones['fem' + S].p)));
  const hip = Math.atan2(thigh[2], -thigh[1]) / RAD;
  const u = unit(sub(bones['fem' + S].p, bones['tib' + S].p)), v = unit(sub(bones['tib' + S].p, bones['foot' + S].p));
  const foot = bones['foot' + S].r;
  // Measured from a shin that stands straight up from a flat foot, which is what published ankle angles count from.
  const shin = rotate(inv(foot), v);
  const yaw = body.leg[S].yaw * RAD;
  const ahead = (d: Vec) => Math.atan2(d[2] * Math.cos(yaw) + d[0] * Math.sin(yaw), d[1]) / RAD;
  const humerus = rotate(inv(bones.thorax.r), unit(sub(bones['ulna' + S].p, bones['hum' + S].p)));
  const f = unit(sub(bones['ulna' + S].p, bones['hand' + S].p));
  const h = rotate(bones['hand' + S].r, rotate(body.arm[S].hand, Y));
  const scap = mul(inv(bones.thorax.r), bones['scap' + S].r);
  // The arm is swung down to hanging by the shortest way. A forearm bent there would point straight ahead at zero.
  const hinge = rotate(inv(bones.thorax.r), rotate(bones['hum' + S].r, body.arm[S].elbowAxis)), fall = cross(humerus, [0, -1, 0]);
  const hung = len(fall) < 1e-6 ? hinge : rotate(turn(unit(fall), angle(humerus, [0, -1, 0])), hinge);
  return {
    hip, knee: angle(u, v), ankle: ahead(shin),
    hipAbduction: Math.asin(clamp(thigh[0] * k, -1, 1)) / RAD,
    shoulder: angle(humerus, [0, -1, 0]), shoulderPlane: Math.atan2(humerus[2], humerus[0] * k) / RAD,
    elbow: angle(sub(bones['ulna' + S].p, bones['hum' + S].p), sub(bones['hand' + S].p, bones['ulna' + S].p)),
    wrist: angle(f, h), deviation: Math.asin(clamp(dot(f, rotate(bones['hand' + S].r, rotate(body.arm[S].hand, X))), -1, 1)) * k / RAD, pronation: twist(mul(inv(bones['ulna' + S].r), bones['rad' + S].r), body.arm[S].pronAxis) * k,
    scapula: twist(scap, Z) * k, rotation: Math.atan2(-hung[2] * k, hung[0]) / RAD,
  };
}
export const kneeDistance = (body: Body, S: Side, knee: number): number => {
  const { thigh: a, shank: b } = body.leg[S];
  return Math.sqrt(a * a + b * b + 2 * a * b * Math.cos(knee * RAD));
};
