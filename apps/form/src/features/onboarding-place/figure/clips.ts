// The movements, authored for this place from plain coaching descriptions (no motion capture, no third-party
// data). Each one is a function of "how far through the cycle", written with heights above the floor, then baked
// into the shared clip format so the UI thread only has to sample it.
import type { CompiledClip } from '../../shared/figure/clip';
import type { ClipId, Place, Prop, Support } from '../model';
import { anglesOf, BALL, BOARD, CH, CHANNELS, shoulderAt, SOLE, type Hold } from './solve';
import type { StationKind } from './stationArt';

type Point = readonly [x: number, up: number];
type Foot = readonly [x: number, up: number, turn: number];
type Hand = readonly [x: number, up: number, turn: number | 'along'];
type Pose = {
  hip: Point; pelvis: number; spine?: number; neck?: number;
  feet: readonly [Foot, Foot]; hands: readonly [Hand, Hand];
  prop?: number; elbows?: 1 | -1; shadow: readonly [x: number, width: number];
};
export type Station = Readonly<{ kind: StationKind; x: number; up: number; flip?: boolean; /** A band goes round it. */ tied?: boolean }>;
export type Movement = Readonly<{
  id: string;
  clip: CompiledClip;
  hold: Hold;
  /** Closed hands hold something; open hands reach, press or rest. */
  grip: boolean;
  /** A warm drink in the near hand. */
  cup: boolean;
  /** Where the band or cable is fixed. */
  anchor: Point | null;
  station: Station | null;
}>;

const FLOOR = BOARD.floor;
const RAD = Math.PI / 180;
const SAMPLES = 72;

/* ---------------- small helpers ---------------- */

const soft = (t: number) => t * t * t * (t * (t * 6 - 15) + 10);
/** Eased value through [when, value] marks; `when` runs 0..1 through the cycle. */
function along(u: number, marks: readonly (readonly [number, number])[]): number {
  if (u <= marks[0][0]) return marks[0][1];
  for (let i = 1; i < marks.length; i += 1) {
    const [a, from] = marks[i - 1];
    const [b, to] = marks[i];
    if (u <= b) return from + (to - from) * soft((u - a) / (b - a));
  }
  return marks[marks.length - 1][1];
}
const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
const between = (a: Point, b: Point, k: number): Point => [lerp(a[0], b[0], k), lerp(a[1], b[1], k)];
/** A point that leaves the straight line by `rise` in the middle of its journey. */
const over = (a: Point, b: Point, k: number, rise: number): Point => [lerp(a[0], b[0], k), lerp(a[1], b[1], k) + Math.sin(Math.PI * k) * rise];

function shoulder(hip: Point, pelvis: number, spine = 0): Point {
  const [x, y] = shoulderAt(hip[0], FLOOR - hip[1], pelvis, spine);
  return [x, FLOOR - y];
}
/** A wrist `length` from the shoulder: 0 hangs down, 90 is straight ahead, 180 is overhead. */
const reach = (from: Point, angle: number, length = 63.4): Hand => [from[0] + length * Math.sin(angle * RAD), from[1] - length * Math.cos(angle * RAD), 'along'];
/** A wrist held at a spot on the chest: `ahead` of the shoulder and `down` the ribs, turning with the torso. */
function onChest(from: Point, torso: number, ahead: number, down: number): Point {
  const c = Math.cos(torso * RAD);
  const s = Math.sin(torso * RAD);
  return [from[0] + ahead * c - down * s, from[1] - (ahead * s + down * c)];
}
/** Both feet or both hands do the same thing; the solver draws the far one a touch further away. */
const pair = <T,>(p: T): readonly [T, T] => [p, p];
/** Both hands on a wall: the far one keeps to the wall's face. */
const onWall = (p: Hand): readonly [Hand, Hand] => [p, [p[0] - 4.5, p[1] + 1.5, p[2]]];
const stood = (x: number): readonly [Foot, Foot] => pair<Foot>([x, SOLE, 0]);
/** Ankle position when the foot pivots on its ball, which stays on the spot. */
function onBall(ball: number, turn: number): Foot {
  const c = Math.cos(turn * RAD);
  const s = Math.sin(turn * RAD);
  return [ball - (BALL[0] * c - BALL[1] * s), SOLE - BALL[1] + (BALL[0] * s + BALL[1] * c), turn];
}

/** When the hips have moved on, the heel peels off the floor and the leg follows; the ball of the foot stays. */
function heelUp(hip: Point, foot: Foot): Foot {
  const long = 89.4;
  let next = foot;
  for (let turn = foot[2]; turn < 70 && Math.hypot(next[0] - hip[0], next[1] - hip[1] + 2) > long; turn += 0.5) {
    const flat = onBall(0, foot[2]);
    const up = onBall(0, turn);
    next = [foot[0] + up[0] - flat[0], foot[1] + up[1] - flat[1], turn];
  }
  return next;
}

/* ---------------- the movements ---------------- */

type Script = {
  ms: number;
  /** The most instructive moment, shown when nothing moves. */
  still: number;
  hold?: Hold; grip?: boolean; cup?: boolean; anchor?: Point; station?: Station;
  pose: (u: number) => Pose;
};
type Kit = { prop: Prop; support: Support; place: Place };

/** What stands in for a wall, and what a band is fixed to, in each place. */
const UPRIGHT: Readonly<Record<Place, StationKind>> = { home: 'wall', outside: 'tree', gym: 'rack' };
const FIXING: Readonly<Record<Place, readonly [kind: StationKind, up: number]>> = { home: ['wall', 128], outside: ['tree', 128], gym: ['rack', 128] };
const SEAT: Readonly<Record<Place, StationKind>> = { home: 'stool', outside: 'plank', gym: 'box' };

/** Down, a short stay, up, a breath: 0 is the start position and 1 the far end of the movement. */
const rep = (u: number, down = 0.42, up = 0.52, back = 0.9) => along(u, [[0.04, 0], [down, 1], [up, 1], [back, 0]]);

/** Push-ups on the floor or a raised edge: one straight line from heels to shoulders, turning on the toes. */
function plank({ hands, up, ms, high, low, station }: { hands: number; up: number; ms: number; high: number; low: number; station?: Station }): Script {
  const wrist = up + 4.5;
  const body = 142.4;
  const place = (height: number, ball: number, turn: number) => {
    const foot = onBall(ball, turn);
    const lift = height - foot[1];
    return { foot, lift, x: foot[0] + Math.sqrt(body * body - lift * lift) };
  };
  /** The shoe turn that brings the shoulders to (x, height) while the toes stay where they are. */
  const solve = (height: number, x: number, ball: number) => {
    let least = 20;
    let most = 88;
    for (let i = 0; i < 40; i += 1) {
      const mid = (least + most) / 2;
      if (place(height, ball, mid).x < x) least = mid; else most = mid;
    }
    return place(height, ball, (least + most) / 2);
  };
  // At the top the shoe stands at 62 degrees; that fixes where the toes go.
  const ball = hands - 1 - place(wrist + high, 0, 62).x;
  return {
    ms, still: 0.46, station,
    pose: (u) => {
      const k = rep(u, 0.42, 0.5, 0.86);
      const { foot, lift } = solve(wrist + lerp(high, low, k), hands - 1 + 5 * k, ball);
      const angle = Math.asin(lift / body);
      const hip: Point = [foot[0] + Math.cos(angle) * 92, foot[1] + Math.sin(angle) * 92];
      const palm: Hand = [hands, wrist, -90];
      return {
        hip, pelvis: 90 - angle / RAD, neck: -8, feet: pair(foot), hands: pair(palm),
        shadow: up ? [ball + 40, 120] : [(ball + hands) / 2, 176],
      };
    },
  };
}

const SCRIPTS: Record<ClipId, (kit: Kit) => Script> = {
  stand: () => ({
    ms: 5200, still: 0,
    pose: (u) => {
      const x = 138;
      // One slow breath: in over the first part, out a little longer, while the weight drifts towards the toes and back.
      const breath = along(u, [[0.02, 0], [0.42, 1], [0.5, 1], [0.98, 0]]);
      const sway = Math.sin(2 * Math.PI * u);
      const hip: Point = [x + 1.4 + 1.1 * sway, 97.3 + 0.5 * breath];
      const spine = 0.6 - 2.6 * breath;
      const from = shoulder(hip, -0.5 * sway, spine);
      return {
        hip, pelvis: -0.5 * sway, spine, neck: 0.4 + 1.8 * breath, feet: stood(x),
        hands: [reach(from, 4 + 2.4 * breath + 0.6 * sway, 62.8), reach(from, 7 + 3 * breath + 0.6 * sway, 62.6)], shadow: [x + 6, 78],
      };
    },
  }),

  sit: ({ place }) => {
    const x = 118;
    const seat = 46;
    const cup = place === 'home';
    return {
      ms: cup ? 13000 : 10400, still: 0, cup, station: { kind: SEAT[place], x: x + 2, up: seat },
      pose: (u) => {
        // Two easy breaths, one longer look up at the view and, at home, one sip.
        const breath = 0.5 - 0.5 * Math.cos(4 * Math.PI * u);
        const look = along(u, [[0.06, 0], [0.16, 1], [0.36, 1], [0.46, 0]]);
        const sip = cup ? along(u, [[0.58, 0], [0.68, 1], [0.75, 1], [0.87, 0]]) : 0;
        const hip: Point = [x, seat + 11.4];
        const pelvis = -2;
        const spine = 5 - 2.4 * breath - 1.4 * look;
        const from = shoulder(hip, pelvis, spine);
        const knee: Hand = [x + 29, 63 + 0.4 * breath, -80];
        const lap: Hand = [x + 23, 71.6 + 0.4 * breath, -74];
        const lips: Hand = [from[0] + 15.8, from[1] + 4.6, -112];
        const near: Hand = cup ? [lerp(lap[0], lips[0], sip) + 7 * Math.sin(Math.PI * sip), lerp(lap[1], lips[1], sip), lerp(lap[2] as number, lips[2] as number, sip)] : knee;
        return {
          hip, pelvis, spine, neck: 1 - 8 * look + 3 * sip, feet: [[x + 47, SOLE, 0], [x + 38, SOLE, 0]],
          hands: [near, [x + 26, 62.8 + 0.4 * breath, -80]], prop: -7 * sip, shadow: [x + 24, 104],
        };
      },
    };
  },

  squat: ({ prop }) => {
    const x = 134;
    const bar = prop === 'barbell';
    const goblet = prop === 'dumbbells' || prop === 'kettlebell';
    return {
      ms: 4300, still: 0.47, grip: goblet || bar, hold: bar ? 'back' : 'chest',
      pose: (u) => {
        const k = rep(u);
        const hip = between([x + 1, 97.88], [x - 25, 57], k);
        const pelvis = (bar ? 40 : 35) * k;
        const spine = 3 * k + (bar ? 4 : 0);
        const from = shoulder(hip, pelvis, spine);
        const torso = pelvis + spine;
        let hands: readonly [Hand, Hand];
        if (bar) {
          const h: Hand = [...onChest(from, torso, -12.5, 6), 176 + torso];
          hands = pair(h);
        } else if (goblet) {
          const h: Hand = [...onChest(from, torso, prop === 'kettlebell' ? 20.5 : 18.5, 10), -128 + torso * 0.4];
          hands = pair(h);
        } else {
          const a = lerp(5, 88, k);
          const bow = Math.sin(Math.PI * k);
          hands = [reach(from, a, 63.4 - 3 * bow), reach(from, a - 6, 63 - 4 * bow)];
        }
        return { hip, pelvis, spine, neck: -0.62 * torso, feet: stood(x), hands, prop: prop === 'dumbbells' ? 90 + torso * 0.5 : 0, elbows: bar ? -1 : 1, shadow: [x + 2 - 6 * k, 76 + 14 * k] };
      },
    };
  },

  'chair-squat': ({ support }) => {
    const x = 164;
    const bench = support === 'bench';
    const seat = 47;
    return {
      ms: 6200, still: 0.21, station: { kind: bench ? 'bench' : 'chair', x: x - (bench ? 74 : 38), up: seat },
      pose: (u) => {
        // k: 0 sitting, 1 standing. lean: nose over toes, just before the seat leaves the chair.
        const k = along(u, [[0.19, 0], [0.42, 1], [0.54, 1], [0.82, 0]]);
        const lean = along(u, [[0.06, 0], [0.2, 1], [0.42, 0], [0.54, 0], [0.72, 1], [0.84, 0.92], [0.96, 0]]);
        const hip: Point = [lerp(x - 37, x + 1, k), lerp(seat + 12, 97.88, k)];
        const pelvis = 4 * (1 - k) + 36 * lean;
        const from = shoulder(hip, pelvis, 2);
        const a = lerp(lerp(32, 5, k), 74, lean);
        const r = lerp(lerp(56.5, 63.4, k), 62.6, lean);
        return { hip, pelvis, spine: 2, neck: -0.5 * pelvis, feet: stood(x), hands: [reach(from, a, r), reach(from, a - 4, r)], shadow: [x - 16 + 12 * k, 96 - 16 * k] };
      },
    };
  },

  hinge: ({ prop }) => {
    const x = 136;
    const loaded = prop === 'dumbbells' || prop === 'kettlebell' || prop === 'barbell';
    return {
      ms: 4600, still: 0.47, grip: loaded, hold: prop === 'dumbbells' ? 'each' : 'both',
      pose: (u) => {
        const k = rep(u, 0.44, 0.52, 0.88);
        const hip = between([x + 1, 97.88], [x - 24, 91.5], k);
        const pelvis = 66 * k;
        const spine = 2 * k;
        const from = shoulder(hip, pelvis, spine);
        // Hands stay close: they travel down the front of the legs in one straight line.
        const start: Point = loaded ? [x + (prop === 'dumbbells' ? 5 : 15), prop === 'dumbbells' ? 87 : 88.5] : [x + 9, 91];
        const end: Point = loaded ? [x + 15, 49.5] : [x + 8, 60];
        const h = between(start, end, k);
        const kept = Math.min(1, 63.4 / Math.hypot(h[0] - from[0], h[1] - from[1]));
        const turned = loaded ? 0 : lerp(-4, 14, k);
        const hand: Hand = [from[0] + (h[0] - from[0]) * kept, from[1] + (h[1] - from[1]) * kept, turned];
        return { hip, pelvis, spine, neck: -20 * k, feet: stood(x), hands: pair(hand), shadow: [x + 2, 78 + 16 * k] };
      },
    };
  },

  'push-up': () => plank({ hands: 196, up: 0, ms: 4400, high: 63, low: 31 }),
  'raised-push-up': ({ support }) => {
    const bench = support === 'bench';
    const up = 47;
    return plank({ hands: 172, up, ms: 4400, high: 62.6, low: bench ? 31 : 33, station: { kind: bench ? 'bench' : 'chair', x: bench ? 224 : 194, up, flip: !bench } });
  },

  'wall-push-up': ({ place }) => {
    const x = 86;
    const wall = 178;
    return {
      ms: 4400, still: 0.46, station: { kind: UPRIGHT[place], x: wall, up: 0 },
      pose: (u) => {
        const k = rep(u, 0.42, 0.5, 0.88);
        const lean = lerp(11, 24, k);
        const line = (d: number): Point => [x + Math.sin(lean * RAD) * d, SOLE + Math.cos(lean * RAD) * d];
        const palm: Hand = [wall - 3.8, 133, -178];
        return { hip: line(91.8), pelvis: lean, neck: -6, feet: stood(x), hands: onWall(palm), shadow: [x + 14, 84] };
      },
    };
  },

  press: ({ prop }) => ({
    ms: 4200, still: 0.46, grip: prop !== 'none', hold: prop === 'barbell' ? 'both' : 'each',
    pose: (u) => {
      const x = 138;
      const k = rep(u, 0.4, 0.5, 0.9);
      const hip: Point = [x + 1, 97.4];
      const spine = -1 - 5 * k;
      const from = shoulder(hip, 0, spine);
      // Up past the face, not through it, then in over the shoulders.
      const h: Hand = [from[0] + 25 + 3 * Math.sin(Math.PI * Math.min(1, k * 1.4)) - 36 * along(k, [[0.6, 0], [1, 1]]), from[1] + lerp(-3, 61.5, k), -176 - 10 * k];
      return { hip, pelvis: 0, spine, neck: 1 + 10 * k, feet: stood(x), hands: pair(h), shadow: [x + 6, 78] };
    },
  }),

  row: ({ prop }) => ({
    ms: 4400, still: 0.46, grip: true, hold: prop === 'dumbbells' || prop === 'none' ? 'each' : 'both',
    pose: (u) => {
      const x = 134;
      const k = rep(u, 0.36, 0.48, 0.88);
      const hip: Point = [x - 23, 90];
      const pelvis = 60 - 3 * k;
      const from = shoulder(hip, pelvis, 2);
      const h: Hand = [...between([from[0] - 3, from[1] - 61.5], [from[0] - 20, from[1] - 25], k), lerp(0, -14, k)];
      return { hip, pelvis, spine: 2, neck: -18, feet: stood(x), hands: pair(h), shadow: [x + 2, 92] };
    },
  }),

  'band-row': ({ prop, place }) => {
    const x = 82;
    const [kind, up] = prop === 'cable' ? (['column', 128] as const) : FIXING[place];
    const at = kind === 'column' ? 218 : 212;
    return {
      ms: 4400, still: 0.46, grip: true, anchor: [at, up], station: { kind, x: at, up, tied: true },
      pose: (u) => {
        const k = rep(u, 0.38, 0.5, 0.9);
        const hip: Point = [x + 1 - 1.5 * k, 97.3];
        const spine = lerp(2, -3, k);
        const from = shoulder(hip, 0, spine);
        const h: Hand = [...between([from[0] + 58, from[1] - 18], [from[0] + 1, from[1] - 30], k), -88];
        return { hip, pelvis: 0, spine, neck: -1, feet: stood(x), hands: pair(h), shadow: [x + 6, 78] };
      },
    };
  },

  'back-squeeze': () => ({
    ms: 4200, still: 0.46,
    pose: (u) => {
      const x = 134;
      const k = rep(u, 0.38, 0.54, 0.92);
      const hip: Point = [x + 1, 97.5];
      const spine = lerp(3, -5, k);
      const from = shoulder(hip, 0, spine);
      const h: Hand = [...between([from[0] + 60.5, from[1] - 6], [from[0] + 5, from[1] - 30], k), -90];
      return { hip, pelvis: 0, spine, neck: lerp(-2, 3, k), feet: stood(x), hands: pair(h), shadow: [x + 6, 78] };
    },
  }),

  'calf-raise': ({ place }) => {
    const x = 128;
    const wall = 190;
    return {
      ms: 4300, still: 0.46, station: { kind: UPRIGHT[place], x: wall, up: 0 },
      pose: (u) => {
        const k = rep(u, 0.38, 0.52, 0.92);
        const foot = onBall(x + BALL[0], 36 * k);
        const tips: Hand = [wall - 13.2, 133, -128];
        return { hip: [lerp(x + 1, x + 6, k), foot[1] + 91.7], pelvis: 1, neck: -1, feet: pair(foot), hands: onWall(tips), shadow: [x + 8, 78 - 14 * k] };
      },
    };
  },

  march: () => ({
    ms: 4400, still: 0.24,
    pose: (u) => {
      const x = 136;
      const a = along(u, [[0.03, 0], [0.2, 1], [0.3, 1], [0.47, 0]]);
      const b = along(u, [[0.53, 0], [0.7, 1], [0.8, 1], [0.97, 0]]);
      const hip: Point = [x + 1, 97.88];
      const from = shoulder(hip, 0, 0);
      const lifted = (k: number, [fx, up]: Foot): Foot => [...over([fx, up], [x + 34, 49], k, 5), 12 * k];
      const swing = (f: number): Hand => reach(from, lerp(5, f > 0 ? 62 : 1, Math.abs(f)), lerp(63.2, f > 0 ? 46 : 54, Math.abs(f)));
      const [near, away] = stood(x);
      return { hip, pelvis: 0, neck: 0, feet: [lifted(a, near), lifted(b, away)], hands: [swing(b - a), swing(a - b)], shadow: [x + 6, 78 - 10 * Math.max(a, b)] };
    },
  }),

  carry: () => ({
    ms: 1500, still: 0.12, grip: true,
    pose: (u) => {
      const x = 137;
      const long = 19;
      // One leg's walk: heel down in front, the floor passing underneath, heel peeling off, and a low swing forward.
      const walk = (phase: number): Foot => {
        const t = phase - Math.floor(phase);
        if (t < 0.6) {
          const k = t / 0.6;
          const heel = -13 * (1 - soft(Math.min(1, k / 0.16)));
          const peel = 40 * soft(Math.max(0, (k - 0.62) / 0.38));
          const flat = onBall(0, 0);
          const now = peel > 0 ? onBall(0, peel) : flat;
          return [x + long - 2 * long * k + now[0] - flat[0], now[1] - 0.2 * heel, heel + peel];
        }
        const k = (t - 0.6) / 0.4;
        const off = onBall(0, 40);
        const from: Point = [x - long + off[0] - onBall(0, 0)[0], off[1]];
        const to: Point = [x + long, SOLE + 2.6];
        const way = soft(k) * 0.5 + k * 0.5;
        return [lerp(from[0], to[0], way), lerp(from[1], to[1], Math.min(1, k * 1.5)) + 4.5 * Math.sin(Math.PI * k), lerp(40, -13, soft(Math.min(1, k * 1.25)))];
      };
      const near = walk(u);
      const far = walk(u + 0.5);
      const hip: Point = [x + 0.6, 97 - 0.7 * Math.cos(4 * Math.PI * (u - 0.05))];
      const from = shoulder(hip, 2, 0);
      const swing = 5 * Math.cos(2 * Math.PI * (u - 0.02));
      return { hip, pelvis: 2, neck: -1, feet: [near, far], hands: [reach(from, 3 - swing, 62.6), reach(from, 3 + swing, 62.6)], shadow: [x + 6, 84] };
    },
  }),

  bridge: () => ({
    ms: 4400, still: 0.46,
    pose: (u) => {
      const k = rep(u, 0.36, 0.52, 0.9);
      const sx = 100;
      // The shoulders stay on the floor and the hips swing up to one long line from knees to shoulders.
      const rise = 23 * k;
      const pelvis = -90 - rise;
      const level = shoulderAt(0, 0, pelvis, 0);
      const hip: Point = [sx - level[0], 12.5 + level[1]];
      const ankle: Foot = [sx + 93, SOLE, 0];
      const palm: Hand = [sx + 61, 5, -90];
      return { hip, pelvis, spine: 0, neck: 4 + rise, feet: pair(ankle), hands: pair(palm), shadow: [sx + 38, 172] };
    },
  }),

  'bird-dog': () => ({
    ms: 7600, still: 0.72,
    pose: (u) => {
      const kx = 128;
      const a = along(u, [[0.03, 0], [0.15, 1], [0.32, 1], [0.46, 0]]);
      const b = along(u, [[0.53, 0], [0.65, 1], [0.82, 1], [0.96, 0]]);
      const hip: Point = [kx + 1, 54.5];
      const pelvis = 80;
      const from = shoulder(hip, pelvis, 0);
      const palm: Point = [from[0] + 13, 4.5];
      const arm = (k: number, base: Point): Hand => [...between(base, [from[0] + 63, from[1] + 1], k), lerp(-90, -92, k)];
      const leg = (k: number, base: Point): Foot => [...between(base, [kx - 90.4, 56], k), lerp(143, 112, k)];
      return {
        hip, pelvis, spine: 0, neck: -22,
        feet: [leg(b, [kx - 43, 10.4]), leg(a, [kx - 43, 10.4])], hands: [arm(a, palm), arm(b, palm)],
        shadow: [kx + 12, 170],
      };
    },
  }),

  'step-up': () => {
    const x = 104;
    const top = 27;
    return {
      ms: 6400, still: 0.22, station: { kind: 'step', x: x + 57, up: top },
      pose: (u) => {
        const near = along(u, [[0.02, 0], [0.2, 1], [0.79, 1], [0.98, 0]]);
        const second = along(u, [[0.25, 0], [0.46, 1], [0.56, 1], [0.76, 0]]);
        // Weight moves over the step first, then the leg stands up; the way down is the same, slower.
        const shift = along(u, [[0.06, 0], [0.4, 1], [0.58, 1], [0.86, 0]]);
        const rise = along(u, [[0.2, 0], [0.44, 1], [0.56, 1], [0.83, 0]]);
        const hip: Point = [lerp(x + 1, x + 48, shift), lerp(97.7, 97.7 + top, rise)];
        const pelvis = 1 + 20 * Math.sin(Math.PI * shift) ** 2;
        const from = shoulder(hip, pelvis, 1);
        // Feet go up before they go forward, so the toes always clear the edge.
        const travel = (k: number): Foot => {
          const high = Math.sin(Math.min(1, k / 0.7) * Math.PI / 2) ** 1.5;
          const ahead = Math.max(0, (k - 0.18) / 0.82) ** 1.3;
          return [x + 47 * ahead, SOLE + top * high + 8 * Math.sin(Math.PI * k), 14 * Math.sin(Math.PI * k)];
        };
        const s = 15 * Math.sin(Math.PI * near) - 15 * Math.sin(Math.PI * second);
        return {
          hip, pelvis, spine: 1, neck: -0.5 * pelvis, feet: [travel(near), heelUp(hip, travel(second))],
          hands: [reach(from, 10 - s, 62), reach(from, 10 + s, 62)], shadow: [lerp(x + 6, x + 34, shift), 82],
        };
      },
    };
  },

  stretch: () => ({
    ms: 6200, still: 0.44,
    pose: (u) => {
      const x = 138;
      const k = along(u, [[0.05, 0], [0.38, 1], [0.56, 1], [0.94, 0]]);
      const breath = Math.sin(Math.PI * Math.min(1, Math.max(0, (u - 0.3) / 0.36)));
      const hip: Point = [x + 1 + k, 97.88];
      const spine = -7 * k - 1.2 * breath;
      const from = shoulder(hip, 0, spine);
      const bow = 7 * Math.sin(Math.PI * k);
      return { hip, pelvis: 0, spine, neck: 1 + 11 * k - 4 * breath, feet: stood(x), hands: [reach(from, lerp(4, 194, k), 63.5 - bow), reach(from, lerp(1, 190, k), 63.3 - bow)], shadow: [x + 6, 78] };
    },
  }),
};

/* ---------------- baking ---------------- */

function bakePose(pose: Pose): number[] {
  const out = new Array<number>(CHANNELS).fill(0);
  const put = (at: number, [px, up, turned]: Hand) => {
    out[at] = px; out[at + 1] = FLOOR - up; out[at + 2] = turned === 'along' ? 0 : turned;
  };
  out[CH.hipX] = pose.hip[0]; out[CH.hipY] = FLOOR - pose.hip[1];
  out[CH.pelvis] = pose.pelvis; out[CH.spine] = pose.spine ?? 0; out[CH.neck] = pose.neck ?? 0;
  out[CH.elbows] = pose.elbows ?? 1;
  put(CH.footNX, pose.feet[0]); put(CH.footFX, pose.feet[1]);
  put(CH.handNX, pose.hands[0]); put(CH.handFX, pose.hands[1]);
  // A hand "along" its forearm: ask the solver where the forearm points and turn the hand the same way.
  const angles = anglesOf(out);
  const torso = out[CH.pelvis] + out[CH.spine];
  if (pose.hands[0][2] === 'along') out[CH.handNR] = torso - angles[3] - angles[4];
  if (pose.hands[1][2] === 'along') out[CH.handFR] = torso - angles[6] - angles[7];
  out[CH.prop] = pose.prop ?? 0;
  out[CH.shadowX] = pose.shadow[0]; out[CH.shadowW] = pose.shadow[1]; out[CH.shadowO] = 1;
  return out;
}

function bake(id: ClipId, script: Script): CompiledClip {
  const keys: number[][] = [];
  for (let i = 0; i < SAMPLES; i += 1) {
    const pose = bakePose(script.pose(i / SAMPLES));
    const before = keys[i - 1];
    // Keep turning hands continuous, so a sample never spins the long way round.
    if (before) for (const at of [CH.handNR, CH.handFR]) pose[at] -= Math.round((pose[at] - before[at]) / 360) * 360;
    keys.push(pose);
  }
  const step = script.ms / SAMPLES;
  return {
    id, movement: 'stand', label: id, anchor: 'nearAnkle', at: [0, 0], keys,
    holds: keys.map(() => 0), travels: keys.map(() => step), eases: keys.map(() => 0), lag: keys[0].map(() => 0),
    cycleMs: script.ms, stillIndex: Math.round(script.still * SAMPLES),
  };
}

const baked = new Map<string, Movement>();

/** The movement for a clip with what is held and leaned on. Baked once, on first use. */
export function movementOf(clip: ClipId, prop: Prop = 'none', support: Support = 'none', place: Place | null = null): Movement {
  const id = `${clip}:${prop}:${support}:${place ?? 'home'}`;
  const known = baked.get(id);
  if (known) return known;
  const script = SCRIPTS[clip]({ prop, support, place: place ?? 'home' });
  const made: Movement = {
    id, clip: bake(clip, script), hold: script.hold ?? 'each', grip: script.grip ?? false, cup: script.cup ?? false, anchor: script.anchor ?? null, station: script.station ?? null,
  };
  baked.set(id, made);
  return made;
}

/** The clearest single moment of a movement, as pose channels. */
export function stillPoseOf(clip: ClipId, prop: Prop = 'none', support: Support = 'none', place: Place | null = null): readonly number[] {
  const { clip: c } = movementOf(clip, prop, support, place);
  return c.keys[c.stillIndex];
}

export const CLIP_IDS = Object.keys(SCRIPTS) as ClipId[];
