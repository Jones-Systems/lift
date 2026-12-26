// The picture-book figure, solved rather than keyed: every move plants its feet, hands and seat as points on the page
// and two-bone reach works out the knees and elbows, so nothing planted can slide. Each frame becomes a short list of
// plain path strings that BigFigure paints. Side view, facing right; the floor is y = 226. Original Form drawing.
import type { ClipId, PlanMove } from '../model';

export type Tool = PlanMove['tool'];

export const FLOOR = 226;
/** Adult proportions: about seven heads tall, hips a little above half way. */
const THIGH = 48, SHIN = 46, SPINE = 56, UPPER = 35, FORE = 34, HEAD = 0.63;

/** What each path is painted with, in order from back to front. */
export type LayerId =
  | 'farLeg' | 'farShoe' | 'farArm' | 'farSleeve' | 'farWeight'
  | 'neck' | 'torso' | 'head' | 'hair' | 'ear' | 'eye' | 'smile'
  | 'midBar' | 'midPlates' | 'nearLeg' | 'nearShoe' | 'sole' | 'band' | 'nearArm' | 'nearSleeve' | 'bar' | 'plates' | 'hand';
export const LAYERS: readonly LayerId[] = [
  'farLeg', 'farShoe', 'farArm', 'farSleeve', 'farWeight', 'neck', 'torso', 'head', 'hair', 'ear', 'eye', 'smile',
  'midBar', 'midPlates', 'nearLeg', 'nearShoe', 'sole', 'band', 'nearArm', 'nearSleeve', 'bar', 'plates', 'hand',
];

export type ClipInfo = Readonly<{
  /** One slow repetition. */
  ms: number;
  /** Square view: left, top, side. */
  view: readonly [number, number, number];
  /** Phase of the most telling pose, and of the starting pose. */
  tell: number; start: number;
  prop: 'chair' | 'wall' | 'post' | 'machine' | 'mat' | 'track' | 'none';
  /** Left edge of the prop. */
  propX: number;
  /** What the picture shows, for people who listen instead of look. */
  says: string;
}>;

export const CLIPS: Readonly<Record<ClipId, ClipInfo>> = {
  'sit-to-stand': { ms: 5600, view: [-4, 10, 224], tell: 0.27, start: 0, prop: 'chair', propX: 38, says: 'Someone leans forward and stands up from a chair, then sits back down slowly.' },
  squat: { ms: 4800, view: [-4, 10, 224], tell: 0.46, start: 0, prop: 'none', propX: 0, says: 'Someone holds a weight to their chest, sits down between their feet and stands tall.' },
  hinge: { ms: 5200, view: [-7, 10, 224], tell: 0.48, start: 0, prop: 'none', propX: 0, says: 'Someone pushes their hips back with a long back, then stands tall.' },
  'wall-push': { ms: 5000, view: [10, 10, 224], tell: 0.45, start: 0, prop: 'wall', propX: 176, says: 'Someone leans on a wall, bends their elbows and pushes the wall away.' },
  'floor-press': { ms: 4800, view: [0, 60, 220], tell: 0.44, start: 0, prop: 'mat', propX: 12, says: 'Someone lies on their back with bent knees and presses two weights up.' },
  row: { ms: 4400, view: [8, 8, 228], tell: 0.44, start: 0, prop: 'chair', propX: 172, says: 'Someone rests one hand on a chair and pulls a weight up beside their ribs.' },
  'band-row': { ms: 4600, view: [13, 6, 232], tell: 0.44, start: 0, prop: 'post', propX: 206, says: 'Someone stands tall and pulls a stretchy band back until their elbows pass their ribs.' },
  'heel-raise': { ms: 4600, view: [-3, 2, 232], tell: 0.45, start: 0, prop: 'chair', propX: 134, says: 'Someone holds a chair, rises onto their toes and lowers slowly.' },
  march: { ms: 5600, view: [-6, 10, 224], tell: 0.22, start: 0, prop: 'none', propX: 0, says: 'Someone lifts one knee, pauses, then lifts the other.' },
  carry: { ms: 2600, view: [-8, 10, 224], tell: 0.04, start: 0.29, prop: 'track', propX: 0, says: 'Someone walks slowly and tall with one weight at their side.' },
};

type XY = readonly [number, number];
/** A foot: where the ball touches (y = FLOOR when planted), how far the heel is lifted, and whether the toes stay flat. */
type Foot = readonly [number, number, number, boolean];
type Pose = {
  hip: XY; torso: number; neck: number; near: Foot; far: Foot; nearHand: XY; farHand: XY;
  /** 0 none, 1 level at the near hand, 2 upright at the chest, 3 level in both hands. */
  weight: 0 | 1 | 2 | 3;
  band: XY | null; blink: boolean;
  /** What the hands do. Left out: closed round a weight or the band, open when there is neither. */
  hands?: 'open' | 'closed' | 'wall';
};

/* ---------------- small maths ---------------- */

function mix(a: number, b: number, k: number): number {
  'worklet';
  return a + (b - a) * k;
}
function soft(u: number): number {
  'worklet';
  const x = Math.min(1, Math.max(0, u));
  return x * x * x * (x * (x * 6 - 15) + 10);
}
/** Rests at 0 until a, travels to 1 by b, rests until c, is back at 0 by d. */
function trip(p: number, a: number, b: number, c: number, d: number): number {
  'worklet';
  return p < b ? soft((p - a) / (b - a)) : 1 - soft((p - c) / (d - c));
}
/** A point `up` along and `forward` across a line tilted forward by `deg`. */
function along(from: XY, deg: number, up: number, forward: number): XY {
  'worklet';
  const r = (deg * Math.PI) / 180;
  return [from[0] + Math.sin(r) * up + Math.cos(r) * forward, from[1] - Math.cos(r) * up + Math.sin(r) * forward];
}
/** Middle joint of a two-bone reach; `side` 1 bends forward (knees), -1 bends back (elbows). */
function bend(a: XY, b: XY, l1: number, l2: number, side: 1 | -1): XY {
  'worklet';
  const vx = b[0] - a[0], vy = b[1] - a[1];
  const d = Math.max(0.01, Math.hypot(vx, vy));
  const reach = Math.min(d, l1 + l2 - 0.01);
  const m = (l1 * l1 - l2 * l2 + reach * reach) / (2 * reach);
  const h = Math.sqrt(Math.max(0, l1 * l1 - m * m)) * side;
  return [a[0] + (vx / d) * m + (vy / d) * h, a[1] + (vy / d) * m - (vx / d) * h];
}
function n(v: number): string {
  'worklet';
  return String(Math.round(v * 10) / 10);
}
function disc(c: XY, r: number): string {
  'worklet';
  return `M${n(c[0] - r)} ${n(c[1])}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0Z`;
}
/** Two rounds and everything between them: one soft, tapered limb. */
function limb(a: XY, r1: number, b: XY, r2: number): string {
  'worklet';
  const dx = b[0] - a[0], dy = b[1] - a[1];
  const d = Math.hypot(dx, dy);
  if (d <= Math.abs(r1 - r2) + 0.01) return disc(r1 > r2 ? a : b, Math.max(r1, r2));
  const base = Math.atan2(dy, dx), phi = Math.acos((r1 - r2) / d);
  const p = (c: XY, r: number, t: number) => {
    return `${n(c[0] + Math.cos(t) * r)} ${n(c[1] + Math.sin(t) * r)}`;
  };
  const wide = r1 >= r2;
  return `M${p(a, r1, base - phi)}A${r1} ${r1} 0 ${wide ? 1 : 0} 0 ${p(a, r1, base + phi)}L${p(b, r2, base + phi)}A${r2} ${r2} 0 ${wide ? 0 : 1} 0 ${p(b, r2, base - phi)}Z`;
}

/* ---------------- the moves ---------------- */

const FAR = 7;
const WALK = { stride: 21, plant: 0.58 } as const;
/** How far the floor marks travel in one walk cycle; matches the planted foot. */
export const WALK_TRAVEL = (WALK.stride * 2) / WALK.plant;

function flat(x: number): Foot {
  'worklet';
  return [x, FLOOR, 0, true];
}
function ankleOf(foot: Foot): XY {
  'worklet';
  return along([foot[0], foot[1]], foot[2], 12, -20);
}

/** What the picture shows, in words, with whatever is really in the hands. */
export function saysOf(clip: ClipId, tool: Tool): string {
  if (clip === 'squat' && tool === 'none') return 'Someone bends their knees and sits back a little way, arms forward, then stands tall.';
  if (clip === 'band-row' && tool === 'none') return 'Someone stands tall and squeezes their elbows back past their ribs.';
  if (clip === 'band-row' && tool === 'machines') return 'Someone stands tall and pulls a cable handle back until their elbows pass their ribs.';
  return CLIPS[clip].says;
}

function poseOf(clip: ClipId, p: number, tool: Tool): Pose {
  'worklet';
  const bare = tool === 'none';
  const blink = p > 0.93 && p < 0.965;
  const base = { neck: 0, weight: 0 as Pose['weight'], band: null as XY | null, blink };
  if (clip === 'sit-to-stand') {
    const up = trip(p, 0.15, 0.4, 0.55, 0.84);
    const lean = Math.max(trip(p, 0.03, 0.17, 0.2, 0.4), trip(p, 0.55, 0.7, 0.72, 0.96));
    const hip: XY = [mix(74, 101, Math.pow(up, 0.85)), mix(162, 121, up)];
    const torso = mix(6, 2, up) + 34 * lean;
    const chest = along(hip, torso, SPINE, 0);
    const hand: XY = [mix(106, chest[0] + 6, up) + 26 * lean, mix(149, chest[1] + 67, up) - 16 * lean];
    return { ...base, hip, torso, neck: -torso * 0.45, near: flat(124), far: flat(124 + FAR), nearHand: hand, farHand: [hand[0] + 5, hand[1] - 1] };
  }
  if (clip === 'squat') {
    // Without a weight it is a small squat, about a third of the way down, arms reaching forward for balance.
    const k = trip(p, 0.06, 0.42, 0.52, 0.88) * (bare ? 0.42 : 1);
    const hip: XY = [mix(103, 80, k), mix(121, 171, k)];
    const torso = mix(1, 27, k);
    const chest = along(hip, torso, SPINE, 0);
    const hand: XY = bare ? [chest[0] + mix(5, 57, k / 0.42), chest[1] + mix(67, 30, k / 0.42)] : along(chest, torso, -20, 20);
    return { ...base, hip, torso, neck: -torso * 0.7, near: flat(124), far: flat(124 + FAR), nearHand: hand, farHand: [hand[0] + 4, hand[1] - 4], weight: bare ? 0 : 2 };
  }
  if (clip === 'hinge') {
    const k = trip(p, 0.06, 0.42, 0.54, 0.9);
    const hip: XY = [mix(103, 74, k), mix(121, 138, k)];
    const torso = mix(1, 68, k);
    const chest = along(hip, torso, SPINE, 0);
    // With a weight the arms hang straight down all the way; without one the hands rest on the hip bones.
    const hand: XY = bare ? along(hip, torso, 9, -1) : [chest[0] + mix(4, 0, k), chest[1] + 68];
    return { ...base, hip, torso, neck: -torso * 0.35, near: flat(124), far: flat(124 + FAR), nearHand: hand, farHand: bare ? [hand[0] + 4, hand[1] - 2] : [hand[0] + 7, hand[1] - 2], weight: bare ? 0 : 3 };
  }
  if (clip === 'wall-push') {
    const k = trip(p, 0.06, 0.42, 0.52, 0.88);
    const lean = mix(13, 22.5, k);
    const near = flat(94), far = flat(94 - FAR);
    const hip = along(ankleOf(near), lean, THIGH + SHIN - 0.8, 0);
    return { ...base, hip, torso: lean, neck: -lean * 0.4, near, far, nearHand: [170, 88], farHand: [171, 82], hands: 'wall' };
  }
  if (clip === 'floor-press') {
    const k = trip(p, 0.08, 0.38, 0.5, 0.86);
    const hand: XY = [mix(101, 77, k), mix(184, 142, k)];
    return { ...base, hip: [128, 211], torso: -90, neck: 0, near: flat(192), far: flat(192 + FAR), nearHand: hand, farHand: [hand[0] + 9, hand[1] - 5], weight: 3 };
  }
  if (clip === 'row') {
    const k = trip(p, 0.08, 0.38, 0.52, 0.86);
    const hip: XY = [78, 132];
    const torso = mix(54, 51, k);
    const chest = along(hip, torso, SPINE, 0);
    return { ...base, hip, torso, neck: -22, near: flat(96), far: flat(126), nearHand: [mix(chest[0] + 1, 103, k), mix(chest[1] + 68, 126, k)], farHand: [171, 114], weight: 1 };
  }
  if (clip === 'band-row') {
    const k = trip(p, 0.08, 0.36, 0.56, 0.88);
    const hip: XY = [83, 122.5];
    const torso = mix(1, -3, k);
    const chest = along(hip, torso, SPINE, 0);
    // Without a band the elbows start bent at the sides, and the forearms slide back beside the ribs.
    const hand: XY = bare ? [chest[0] + mix(34, 10, k), chest[1] + mix(34, 27, k)] : [mix(chest[0] + 65, chest[0] + 14, k), mix(84, 94, k)];
    return { ...base, hip, torso, neck: 2, near: flat(106), far: flat(106 + FAR * 2), nearHand: hand, farHand: [hand[0] + 6, hand[1] - 4], band: bare ? null : [206, 86], hands: 'closed' };
  }
  if (clip === 'heel-raise') {
    const k = trip(p, 0.08, 0.36, 0.54, 0.9);
    const near: Foot = [112, FLOOR, 40 * k, true], far: Foot = [112 + FAR, FLOOR, 40 * k, true];
    const ankle = ankleOf(near);
    const hip: XY = [ankle[0] - 1, ankle[1] - 93];
    const chest = along(hip, 1, SPINE, 0);
    return { ...base, hip, torso: 1, near, far, nearHand: [134, 114], farHand: [chest[0] - 1, chest[1] + 68], hands: 'open' };
  }
  if (clip === 'march') {
    const a = trip(p, 0.03, 0.17, 0.27, 0.44), b = trip(p, 0.53, 0.67, 0.77, 0.94);
    const lift = (x: number, k: number): Foot => {
      return [mix(x, x + 26, k), mix(FLOOR, 184, k), 12 * k, false];
    };
    const hip: XY = [103, 121 - 0.6 * (a + b)];
    const chest = along(hip, 1, SPINE, 0);
    const swing = (k: number): XY => {
      return [chest[0] + mix(4, 40, k), chest[1] + mix(68, 32, k)];
    };
    return { ...base, hip, torso: 1, near: lift(124, a), far: lift(124 + FAR, b), nearHand: swing(b), farHand: swing(a) };
  }
  // A slow walk on the spot: each planted foot travels back with the floor marks under it.
  const step = (q: number, x: number): Foot => {
    const u = q - Math.floor(q);
    if (u < WALK.plant) return [x + mix(WALK.stride, -WALK.stride, u / WALK.plant), FLOOR, 30 * soft((u - 0.42) / 0.16), true];
    const v = (u - WALK.plant) / (1 - WALK.plant);
    return [x + mix(-WALK.stride, WALK.stride, soft(v)), FLOOR - 7 * Math.sin(Math.PI * v), 30 * (1 - soft(v / 0.8)), false];
  };
  const hip: XY = [103, 121.9 + 1.4 * Math.cos(4 * Math.PI * (p - 0.04))];
  const chest = along(hip, 0, SPINE, 0);
  const sway = Math.cos(2 * Math.PI * (p - 0.04));
  return { ...base, hip, torso: 0, near: step(p, 123), far: step(p + 0.5, 126), nearHand: [chest[0] + 2 - 3 * sway, chest[1] + 68], farHand: [chest[0] + 3 + 18 * sway, chest[1] + 65 - 4 * Math.abs(sway)], weight: 1 };
}

/** The finish: standing tall, one hand settling on the hip, and one calm breath. */
function proud(p: number): Pose {
  'worklet';
  const t = soft(p / 0.22);
  const breath = Math.sin(Math.PI * Math.min(1, Math.max(0, (p - 0.12) / 0.7)));
  const lean = mix(1, -1, t);
  const hip: XY = [103.5, 119.6 - 0.5 * breath];
  const chest = along(hip, lean, SPINE, 0);
  const rest = along(hip, lean, 9, 0);
  return {
    hip, torso: lean, neck: mix(1, -2, t) - 1.5 * breath, near: flat(122), far: flat(131),
    nearHand: [mix(chest[0] + 5, rest[0], t), mix(chest[1] + 67, rest[1], t)], farHand: [chest[0] + 2, chest[1] + 67 - breath], weight: 0, band: null, blink: p > 0.6 && p < 0.65, hands: 'open',
  };
}

/* ---------------- drawing ---------------- */

/** Thigh, a calf that is fullest a third of the way down, and a slim ankle. */
function leg(hip: XY, foot: Foot, near: boolean): string {
  'worklet';
  const ankle = ankleOf(foot);
  const knee = bend(hip, ankle, THIGH, SHIN, 1);
  const deg = (Math.atan2(ankle[0] - knee[0], knee[1] - ankle[1]) * 180) / Math.PI;
  const calf = along(knee, deg, 15, 2);
  return limb(hip, near ? 14.5 : 13.5, knee, 9.4) + limb(knee, 9.2, calf, 9) + limb(calf, 9, ankle, 5.8);
}
function shoe(foot: Foot): string {
  'worklet';
  const ball: XY = [foot[0], foot[1]];
  const tip = foot[3] ? 0 : foot[2];
  const heel = along(ball, foot[2], 5.4, -23), mid = along(ball, foot[2], 5.2, -3), toe = along(ball, tip, 4.6, 6);
  return limb(heel, 5.4, mid, 5.2) + limb(mid, 5.2, toe, 4.6) + limb(along(ball, foot[2], 9.5, -19.5), 6, along(ball, foot[2], 6, -6), 5);
}
function sole(foot: Foot): string {
  'worklet';
  const ball: XY = [foot[0], foot[1]];
  const a = along(ball, foot[2], 1.4, -25), b = along(ball, foot[2], 1.4, 0), c = along(ball, foot[3] ? 0 : foot[2], 1.4, 7);
  return `M${n(a[0])} ${n(a[1])}L${n(b[0])} ${n(b[1])}L${n(c[0])} ${n(c[1])}`;
}
/** A hand at the end of its forearm: closed round something, open and relaxed, or flat on the wall. */
function hand(elbow: XY, at: XY, how: Pose['hands'], k: number): string {
  'worklet';
  if (how === 'wall') return limb([at[0] + 1.5, at[1] - 7], 2.6, [at[0] + 0.5, at[1] + 5], 4 * k) + limb([at[0] - 1, at[1]], 2.2, [at[0] - 1, at[1] - 6], 1.9);
  const deg = (Math.atan2(at[0] - elbow[0], elbow[1] - at[1]) * 180) / Math.PI;
  if (how === 'closed') return limb(along(at, deg, -1.5, 0), 5.2 * k, along(at, deg, 2.5, 0), 5.6 * k);
  return limb(along(at, deg, -2, 0), 4.4 * k, along(at, deg, 9, 0.5), 2.9 * k) + limb(along(at, deg, -1, 2.5), 2.1, along(at, deg, 5, 5), 1.8);
}
function arm(shoulder: XY, elbow: XY, at: XY, k: number): string {
  'worklet';
  const deg = (Math.atan2(at[0] - elbow[0], elbow[1] - at[1]) * 180) / Math.PI;
  return limb(shoulder, 7.4 * k, elbow, 5.9 * k) + limb(elbow, 6 * k, along(at, deg, -2, 0), 4 * k);
}
/** A dumbbell seen from the side: a slim bar with two plates on each end. */
function plates(at: XY, deg: number, big: number): string {
  'worklet';
  let d = '';
  for (const end of [-1, 1]) {
    const inner = along(at, deg, 0, end * 13.5 * big), outer = along(at, deg, 0, end * 18.5 * big);
    d += limb(along(inner, deg, 6.6 * big, 0), 2.8, along(inner, deg, -6.6 * big, 0), 2.8) + limb(along(outer, deg, 4.6 * big, 0), 2.6, along(outer, deg, -4.6 * big, 0), 2.6);
  }
  return d;
}

/** The loop of a kettlebell, gripped at the top; the bell hangs below it. */
function handle(at: XY, deg: number): string {
  'worklet';
  const a = along(at, deg, 0, -6), b = along(at, deg, 0, 6), c = along(at, deg, -13, -8.5), d = along(at, deg, -13, 8.5);
  return limb(a, 2.6, b, 2.6) + limb(a, 2.6, c, 2.8) + limb(b, 2.6, d, 2.8);
}
function ball(at: XY, deg: number): string {
  'worklet';
  return disc(along(at, deg, -21, 0), 11.5) + limb(along(at, deg, -30.5, -5), 2.6, along(at, deg, -30.5, 5), 2.6);
}
/** The plates of a cable machine, rising as the cable is drawn out. */
function stack(pulley: XY, hand: XY): string {
  'worklet';
  const lift = Math.max(0, Math.hypot(pulley[0] - hand[0], pulley[1] - hand[1]) - 61) * 0.9;
  let d = '';
  for (let i = 0; i < 4; i += 1) d += limb([pulley[0] + 9, 214 - i * 10 - lift], 4, [pulley[0] + 17, 214 - i * 10 - lift], 4);
  return d;
}

/** One frame, as path strings in LAYERS order (an empty string paints nothing). */
export function frame(clip: ClipId | 'cheer', phase: number, tool: Tool): string[] {
  'worklet';
  const p = phase - Math.floor(phase);
  const pose = clip === 'cheer' ? proud(p) : poseOf(clip, p, tool);
  const { hip, torso, near, far } = pose;
  const chest = along(hip, torso, SPINE, 0);
  const tilt = torso + pose.neck;
  const head = along(chest, tilt, 32, 3);
  const at = (x: number, y: number): XY => {
    return along(head, tilt, -y * HEAD, x * HEAD);
  };
  const q = (x: number, y: number) => {
    const point = at(x, y);
    return `${n(point[0])} ${n(point[1])}`;
  };
  const farChest = along(chest, torso, 0, 4);
  const nearElbow = bend(chest, pose.nearHand, UPPER, FORE, -1);
  const farElbow = bend(farChest, pose.farHand, UPPER, FORE, -1);
  const sleeve = (from: XY, elbow: XY): XY => {
    return [mix(from[0], elbow[0], 0.5), mix(from[1], elbow[1], 0.5)];
  };
  const w = pose.weight;
  const how = pose.hands ?? (w ? 'closed' : 'open');
  const bell = tool === 'kettlebell';
  // A weight held at the chest sits between the thighs, behind the near leg; any other is in front of it.
  const deg = w === 2 ? torso : 0;
  const grip: XY = w === 2 ? along(pose.nearHand, torso, bell ? 4 : -4, 2) : pose.nearHand;
  const bar = !w ? '' : bell ? handle(grip, deg) : limb(along(grip, w === 2 ? torso + 90 : 0, 0, -20), 2.6, along(grip, w === 2 ? torso + 90 : 0, 0, 20), 2.6);
  const load = !w ? '' : bell ? ball(grip, deg) : plates(grip, w === 2 ? torso + 90 : 0, w === 2 ? 1.1 : 1);
  return [
    leg([hip[0] + 3, hip[1]], far, false),
    shoe(far),
    arm(farChest, farElbow, pose.farHand, 0.94) + hand(farElbow, pose.farHand, how, 0.94),
    limb(farChest, 9, sleeve(farChest, farElbow), 7.8),
    tool === 'machines' && pose.band ? stack(pose.band, pose.nearHand) : w === 3 && !bell ? plates(pose.farHand, 0, 0.94) : '',
    limb(along(chest, tilt, 0, 0), 7, along(chest, tilt, 20, 2), 5.6),
    limb(along(hip, torso, 4, 0), 14.2, along(hip, torso, 24, 1), 12.6) + limb(along(hip, torso, 24, 1), 12.6, along(chest, torso, -13, 1.5), 14.6) + limb(along(chest, torso, -13, 1.5), 14.6, along(chest, torso, -1, -1), 10),
    `M${q(15, -17)}Q${q(18.6, -11)} ${q(18.8, -5)}Q${q(18.4, -2.5)} ${q(20, 0.5)}L${q(24.2, 6.2)}Q${q(24.4, 8.4)} ${q(20.6, 8.8)}Q${q(20.4, 10)} ${q(21.4, 11.6)}Q${q(21.8, 13)} ${q(20.4, 13.6)}Q${q(21.8, 15)} ${q(20.4, 16.8)}Q${q(19, 18)} ${q(20.2, 20.4)}Q${q(20.2, 25.6)} ${q(14, 25.8)}Q${q(4, 25)} ${q(-3, 17.5)}Q${q(-10, 18)} ${q(-15, 13)}Q${q(-24.5, 2)} ${q(-20.5, -11)}Q${q(-15, -24.5)} ${q(-1, -25)}Q${q(10, -25)} ${q(15, -17)}Z`,
    `M${q(16.6, -14)}Q${q(14, -27)} ${q(-1, -28.4)}Q${q(-18, -28)} ${q(-23.6, -12)}Q${q(-27, 3)} ${q(-17.5, 15.5)}Q${q(-13, 18.5)} ${q(-9.6, 15)}Q${q(-7.4, 9)} ${q(-8, 3)}Q${q(-7, -2.5)} ${q(-1.5, -2.5)}L${q(0.5, 5.5)}Q${q(4, 3)} ${q(4, -5)}Q${q(5, -12.5)} ${q(16.6, -14)}Z`,
    limb(at(-4, 1.5), 3 * HEAD, at(-3.4, 7), 2.2 * HEAD),
    (pose.blink ? limb(at(12, -0.4), 0.55, at(16.4, 0), 0.55) : limb(at(14.4, -1.2), 1, at(14.4, 0.4), 1)) + limb(at(11, -6.6), 0.7, at(17.4, -6.8), 0.6),
    `M${q(14.6, 13.4)}Q${q(17.4, 14.8)} ${q(20.6, 13.6)}`,
    w === 2 ? bar : '',
    w === 2 ? load : '',
    leg(hip, near, true),
    shoe(near),
    sole(near) + sole(far),
    pose.band ? `M${n(pose.band[0])} ${n(pose.band[1])}L${n(pose.nearHand[0])} ${n(pose.nearHand[1])}` : '',
    arm(chest, nearElbow, pose.nearHand, 1),
    limb(chest, 9.6, sleeve(chest, nearElbow), 8.4),
    w === 2 ? '' : bar,
    w === 2 ? '' : load,
    hand(nearElbow, pose.nearHand, how, 1),
  ];
}

/** Marks on the floor that slide back under the walker, growing in and out at the ends. */
export function track(phase: number): string {
  'worklet';
  const gap = WALK_TRAVEL / 2, from = 28, to = 190;
  let d = '';
  for (let x = to - ((phase - Math.floor(phase)) * WALK_TRAVEL) % gap; x > from; x -= gap) {
    const half = 7 * Math.min(1, (to - x) / 14, (x - from) / 14);
    if (half > 0.5) d += `M${n(x - half)} ${FLOOR + 5}H${n(x + half)}`;
  }
  return d;
}
