// The picture-book figure, solved rather than keyed: every move plants its feet, hands and seat as points on the page
// and two-bone reach works out the knees and elbows, so nothing planted can slide. Each frame becomes a short list of
// plain path strings that BigFigure paints. Side view, facing right; the floor is y = 226. Original Form drawing.
import type { ClipId, PlanMove } from '../model';

export type Tool = PlanMove['tool'];

export const FLOOR = 226;
const THIGH = 48, SHIN = 46, SPINE = 52, UPPER = 33, FORE = 33;
/** Head size: about a sixth of the height, a grown-up's proportions. */
const HEAD = 0.77;

/** What each path is painted with, in order from back to front. */
export type LayerId =
  | 'farLeg' | 'farShoe' | 'farArm' | 'farSleeve' | 'farWeight'
  | 'neck' | 'torso' | 'head' | 'bun' | 'hair' | 'ear' | 'eye' | 'smile'
  | 'nearLeg' | 'nearShoe' | 'sole' | 'band' | 'nearArm' | 'nearSleeve' | 'bar' | 'plates' | 'hand';
export const LAYERS: readonly LayerId[] = [
  'farLeg', 'farShoe', 'farArm', 'farSleeve', 'farWeight', 'neck', 'torso', 'head', 'bun', 'hair', 'ear', 'eye', 'smile',
  'nearLeg', 'nearShoe', 'sole', 'band', 'nearArm', 'nearSleeve', 'bar', 'plates', 'hand',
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
  row: { ms: 4400, view: [8, 8, 228], tell: 0.44, start: 0, prop: 'chair', propX: 160, says: 'Someone rests one hand on a chair and pulls a weight up beside their ribs.' },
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
  band: XY | null; blink: boolean; flatHand?: boolean;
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
  if (clip === 'squat' && tool === 'none') return 'Someone sits down between their feet and stands tall.';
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
    const hand: XY = [mix(107, chest[0] + 7, up) + 30 * lean, mix(156, chest[1] + 63, up) - 22 * lean];
    return { ...base, hip, torso, neck: -torso * 0.45, near: flat(124), far: flat(124 + FAR), nearHand: hand, farHand: [hand[0] + 5, hand[1] - 1] };
  }
  if (clip === 'squat') {
    const k = trip(p, 0.06, 0.42, 0.52, 0.88);
    const hip: XY = [mix(103, 80, k), mix(121, 171, k)];
    const torso = mix(2, 27, k);
    const chest = along(hip, torso, SPINE, 0);
    const hand = along(chest, torso, -20, 25);
    return { ...base, hip, torso, neck: -torso * 0.7, near: flat(124), far: flat(124 + FAR), nearHand: hand, farHand: [hand[0] + 4, hand[1] - 5], weight: bare ? 0 : 2 };
  }
  if (clip === 'hinge') {
    const k = trip(p, 0.06, 0.42, 0.54, 0.9);
    const hip: XY = [mix(103, 74, k), mix(121, 138, k)];
    const torso = mix(2, 68, k);
    const chest = along(hip, torso, SPINE, 0);
    const hand: XY = bare ? along(hip, torso, 13, 13) : [mix(chest[0] + 9, 121, k), mix(chest[1] + 62, 180, k)];
    return { ...base, hip, torso, neck: -torso * 0.35, near: flat(124), far: flat(124 + FAR), nearHand: hand, farHand: bare ? [hand[0] + 4, hand[1] - 2] : [hand[0] + 7, hand[1] - 2], weight: bare ? 0 : 3 };
  }
  if (clip === 'wall-push') {
    const k = trip(p, 0.06, 0.42, 0.52, 0.88);
    const lean = mix(13, 22.5, k);
    const near = flat(94), far = flat(94 - FAR);
    const hip = along(ankleOf(near), lean, THIGH + SHIN - 0.8, 0);
    return { ...base, hip, torso: lean, neck: -lean * 0.4, near, far, nearHand: [168, 90], farHand: [169, 84], flatHand: true };
  }
  if (clip === 'floor-press') {
    const k = trip(p, 0.08, 0.38, 0.5, 0.86);
    const hand: XY = [mix(101, 80, k), mix(183, 143, k)];
    return { ...base, hip: [128, 208], torso: -90, neck: 0, near: flat(192), far: flat(192 + FAR), nearHand: hand, farHand: [hand[0] + 9, hand[1] - 5], weight: 3 };
  }
  if (clip === 'row') {
    const k = trip(p, 0.08, 0.38, 0.52, 0.86);
    const hip: XY = [78, 132];
    const torso = mix(54, 51, k);
    const chest = along(hip, torso, SPINE, 0);
    return { ...base, hip, torso, neck: -22, near: flat(96), far: flat(126), nearHand: [mix(chest[0] + 3, 100, k), mix(chest[1] + 64, 129, k)], farHand: [160, 116], weight: 1 };
  }
  if (clip === 'band-row') {
    const k = trip(p, 0.08, 0.36, 0.56, 0.88);
    const hip: XY = [83, 122.5];
    const torso = mix(1, -3, k);
    const chest = along(hip, torso, SPINE, 0);
    const hand: XY = [mix(chest[0] + 62, chest[0] + 15, k), mix(86, 96, k)];
    return { ...base, hip, torso, neck: 2, near: flat(106), far: flat(106 + FAR * 2), nearHand: hand, farHand: [hand[0] + 6, hand[1] - 4], band: bare ? null : [206, 86] };
  }
  if (clip === 'heel-raise') {
    const k = trip(p, 0.08, 0.36, 0.54, 0.9);
    const near: Foot = [112, FLOOR, 40 * k, true], far: Foot = [112 + FAR, FLOOR, 40 * k, true];
    const ankle = ankleOf(near);
    const hip: XY = [ankle[0] - 1, ankle[1] - 93];
    const chest = along(hip, 1, SPINE, 0);
    return { ...base, hip, torso: 1, near, far, nearHand: [133, 116], farHand: [chest[0] - 3, chest[1] + 65] };
  }
  if (clip === 'march') {
    const a = trip(p, 0.03, 0.17, 0.27, 0.44), b = trip(p, 0.53, 0.67, 0.77, 0.94);
    const lift = (x: number, k: number): Foot => {
      return [mix(x, x + 26, k), mix(FLOOR, 184, k), 12 * k, false];
    };
    const hip: XY = [103, 121 - 0.6 * (a + b)];
    const chest = along(hip, 1, SPINE, 0);
    const swing = (k: number): XY => {
      return [chest[0] + mix(4, 42, k), chest[1] + mix(65, 34, k)];
    };
    return { ...base, hip, torso: 1, near: lift(124, a), far: lift(124 + FAR, b), nearHand: swing(b), farHand: swing(a) };
  }
  // A slow walk on the spot: each planted foot travels back with the floor marks under it.
  const step = (q: number, x: number): Foot => {
    const u = q - Math.floor(q);
    if (u < WALK.plant) return [x + mix(WALK.stride, -WALK.stride, u / WALK.plant), FLOOR, 30 * soft((u - 0.42) / 0.16), true];
    const v = (u - WALK.plant) / (1 - WALK.plant);
    return [x + mix(-WALK.stride, WALK.stride, soft(v)), FLOOR - 11 * Math.sin(Math.PI * v), 30 * (1 - soft(v / 0.8)), false];
  };
  const hip: XY = [103, 124 + 1.6 * Math.cos(4 * Math.PI * (p - 0.04))];
  const chest = along(hip, 0, SPINE, 0);
  const sway = Math.cos(2 * Math.PI * (p - 0.04));
  return { ...base, hip, torso: 0, near: step(p, 123), far: step(p + 0.5, 126), nearHand: [chest[0] + 3 - 4 * sway, chest[1] + 65], farHand: [chest[0] + 3 + 20 * sway, chest[1] + 62 - 5 * Math.abs(sway)], weight: 1 };
}

/** Arms up and two happy hops, then a gentle bounce. */
function cheer(p: number): Pose {
  'worklet';
  // Standing tall, one breath in, both arms opening wide and staying there.
  const t = Math.min(1, p / 0.55);
  const open = t * t * (3 - 2 * t);
  const lean = mix(2, -2, open);
  const hip: XY = [103, 119];
  const chest = along(hip, lean, SPINE, 0);
  // Each hand travels on one long arc: from the side of the leg, out and up to just above shoulder height.
  const near = (mix(78, -12, open) * Math.PI) / 180, far = (mix(96, 190, open) * Math.PI) / 180;
  return {
    hip, torso: lean, neck: mix(3, -5, open), near: [112, FLOOR, 0, true], far: [119, FLOOR, 0, true],
    nearHand: [chest[0] + 63 * Math.cos(near), chest[1] + 63 * Math.sin(near)], farHand: [chest[0] + 63 * Math.cos(far), chest[1] + 63 * Math.sin(far)], weight: 0, band: null, blink: p > 0.62 && p < 0.7,
  };
}

/* ---------------- drawing ---------------- */

function leg(hip: XY, foot: Foot, near: boolean): string {
  'worklet';
  const ankle = ankleOf(foot);
  const knee = bend(hip, ankle, THIGH, SHIN, 1);
  return limb(hip, near ? 18.5 : 16, knee, 13.5) + limb(knee, 13.5, ankle, 10);
}
function shoe(foot: Foot): string {
  'worklet';
  const ball: XY = [foot[0], foot[1]];
  const tip = foot[3] ? 0 : foot[2];
  const heel = along(ball, foot[2], 8, -27), mid = along(ball, foot[2], 7.5, -2), toe = along(ball, tip, 6.5, 10);
  return limb(heel, 8, mid, 7.5) + limb(mid, 7.5, toe, 6.5) + limb(along(ball, foot[2], 13, -21), 9, mid, 7);
}
function sole(foot: Foot): string {
  'worklet';
  const ball: XY = [foot[0], foot[1]];
  const a = along(ball, foot[2], 2.2, -28), b = along(ball, foot[2], 2.2, 0), c = along(ball, foot[3] ? 0 : foot[2], 2.2, 11);
  return `M${n(a[0])} ${n(a[1])}L${n(b[0])} ${n(b[1])}L${n(c[0])} ${n(c[1])}`;
}
/** A dumbbell seen from the side: a short bar with a round-cornered head on each end. */
function plates(at: XY, deg: number, big: number): string {
  'worklet';
  let d = '';
  for (const end of [-1, 1]) {
    const head = along(at, deg, 0, end * 17 * big);
    d += limb(along(head, deg, 5 * big, 0), 7 * big, along(head, deg, -5 * big, 0), 7 * big);
  }
  return d;
}

/** The loop of a kettlebell, gripped at the top; the bell hangs below it. */
function handle(at: XY, deg: number): string {
  'worklet';
  const a = along(at, deg, 1, -8), b = along(at, deg, 1, 8), c = along(at, deg, -16, -11), d = along(at, deg, -16, 11);
  return limb(a, 3.6, b, 3.6) + limb(a, 3.6, c, 3.6) + limb(b, 3.6, d, 3.6);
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
  const pose = clip === 'cheer' ? cheer(p) : poseOf(clip, p, tool);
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
  const farChest = along(chest, torso, 0, 5);
  const nearElbow = bend(chest, pose.nearHand, UPPER, FORE, -1);
  const farElbow = bend(farChest, pose.farHand, UPPER, FORE, -1);
  const sleeve = (from: XY, elbow: XY): XY => {
    return [mix(from[0], elbow[0], 0.62), mix(from[1], elbow[1], 0.62)];
  };
  const hand = pose.flatHand ? limb([pose.nearHand[0], pose.nearHand[1] - 6], 6.5, [pose.nearHand[0], pose.nearHand[1] + 6], 6.5) : disc(pose.nearHand, 9.5);
  const w = pose.weight;
  const grip: XY = w === 2 ? along(pose.nearHand, torso, -7, 1) : pose.nearHand;
  const tip = w === 2 ? torso + 90 : 0;
  const bell = tool === 'kettlebell';
  const hang = w === 2 ? torso : 0;
  return [
    leg([hip[0] + 4, hip[1]], far, false),
    shoe(far),
    limb(farChest, 10, farElbow, 9) + limb(farElbow, 9, pose.farHand, 7.5) + disc(pose.farHand, 9),
    limb(farChest, 12.5, sleeve(farChest, farElbow), 11.5),
    tool === 'machines' && pose.band ? stack(pose.band, pose.nearHand) : w === 3 && !bell ? plates(pose.farHand, 0, 1) : '',
    limb(along(chest, tilt, 0, 1), 8, along(chest, tilt, 22, 2), 7.5),
    limb(along(hip, torso, 7, 0), 18, along(chest, torso, -8, 1), 20) + limb(along(hip, torso, 13, 6), 15, along(chest, torso, -14, 5), 18),
    disc(head, 22.5 * HEAD) + limb(at(20.5, 0), 2.2, at(22.4, 4.4), 2.9) + limb(at(2, 16), 8 * HEAD, at(13, 17), 7 * HEAD),
    disc(at(-21, -15), 8.5 * HEAD),
    `M${q(18, -15)}A${n(25.5 * HEAD)} ${n(25.5 * HEAD)} 0 0 0 ${q(-21.5, 13.5)}C${q(-14, 14)} ${q(-9.5, 7)} ${q(-7.5, 0)}C${q(-2, -3)} ${q(10, -6)} ${q(18, -15)}Z`,
    disc(at(-5, 4), 5 * HEAD),
    pose.blink ? limb(at(9.5, 0), 0.9, at(15, 0), 0.9) : limb(at(12.5, -1.6), 1.6, at(12.5, 0.6), 1.6),
    `M${q(10, 14)}Q${q(14, 16)} ${q(18.5, 13)}`,
    leg(hip, near, true),
    shoe(near),
    sole(near) + sole(far),
    pose.band ? `M${n(pose.band[0])} ${n(pose.band[1])}L${n(pose.nearHand[0])} ${n(pose.nearHand[1])}` : '',
    limb(chest, 10, nearElbow, 9.5) + limb(nearElbow, 9.5, pose.nearHand, 8),
    limb(chest, 13, sleeve(chest, nearElbow), 12),
    !w ? '' : bell ? handle(pose.nearHand, hang) : limb(along(grip, tip, 0, -24), 3.4, along(grip, tip, 0, 24), 3.4),
    !w ? '' : bell ? disc(along(pose.nearHand, hang, -23, 0), 14) + limb(along(pose.nearHand, hang, -33, -7), 4, along(pose.nearHand, hang, -33, 7), 4) : plates(grip, tip, w === 2 ? 1.25 : 1.15),
    hand,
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
