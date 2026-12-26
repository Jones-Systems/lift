// Each exercise as a loop of poses, matched to its setup and cues in ../model.
import type { MoveArt } from '../model';
import { bone, foot, type Cut } from './tokens';
import { clip, type Clip, type Pose } from './rig';
import { bar, bench, box, chair, COUNTER, counter, gymBench, LOW_COUNTER, mat, railing, SEAT, shadow, tree, wall } from './props';

export type Place = 'home' | 'gym' | 'out';
export type Tool = 'dumbbell' | 'kettlebell' | 'band' | 'towel';
/** Hips when standing tall: legs all but straight. */
const UP = foot.ankle + bone.thigh + bone.shin - 0.4;
/** How each hand is shaped: closed round something, flat on a surface, or hanging free. */
export type Grasp = 'grip' | 'flat' | 'rest';
/** What is held. `hang` hangs from the near hand, `pair` is one in each, `front` is one held by both, `chest` one held close. */
export type Load = Readonly<{ hold: 'hang' | 'pair' | 'front' | 'chest'; tool: 'dumbbell' | 'kettlebell' }>;
export type Scene = Readonly<{
  clip: Clip;
  /** Left edge and width of the square in world units, and how much of it is below the floor. */
  view: readonly [left: number, width: number, below: number];
  props: readonly Cut[];
  /** What stands there instead at a gym or outdoors, touched at the same height. */
  places?: Readonly<Record<'gym' | 'out', readonly Cut[]>>;
  floor: readonly Cut[];
  load?: Load;
  tether?: 'band' | 'towel';
  hands: readonly [near: Grasp, far: Grasp];
  /** The body spends the exercise bent forward, so its shaded side is the front. */
  bent?: boolean;
}>;

const HAND_ON = COUNTER + 5, HAND_LOW = LOW_COUNTER + 5;
const PALM_DOWN = -90, PALM_AWAY = 180;

const STAND: Pose = {
  hip: [2, UP], torso: 0, head: 0, armNear: [2, 12], armFar: [4, 14], legNear: [0, 0, 0], legFar: [3, 0, 0],
};

/* ---------------- legs ---------------- */

const SAT: Pose = { ...STAND, hip: [-31, SEAT + 11], torso: 1, head: 0, armNear: [26, 68], armFar: [30, 72] };
const sitStand = clip(6400, 0.29, SAT, [
  [0.05, {}],
  [0.16, { torso: 40, head: 16, armNear: [58, 74], armFar: [62, 78] }],
  [0.21, { hip: [-25, 50], torso: 42, head: 16, armNear: [66, 78], armFar: [70, 82] }],
  [0.3, { hip: [-10, 67], torso: 30, head: 10, armNear: [56, 72], armFar: [60, 76] }],
  [0.4, { hip: [2, UP], torso: 0, head: 0, armNear: [2, 12], armFar: [4, 14] }],
  [0.45, { hip: [2, UP], torso: 0, head: 0, armNear: [4, 14], armFar: [6, 16] }],
  [0.51, {}],
  [0.68, { hip: [-14, 67], torso: 31, head: 10, armNear: [54, 70], armFar: [58, 74] }],
  [0.86, { hip: [-31, SEAT + 11], torso: 33, head: 12, armNear: [56, 72], armFar: [60, 76] }],
], { trail: 0.015 });

const squat = clip(5400, 0.44, { ...STAND, hip: [1, UP], armNear: [36, HAND_ON], armFar: [40, HAND_ON + 1] }, [
  [0.06, {}],
  [0.24, { hip: [-9, 73.6], torso: 16, head: 5 }],
  [0.42, { hip: [-17, 63], torso: 26, head: 7 }],
  [0.53, {}],
  [0.7, { hip: [-6, 73.6], torso: 15, head: 4 }],
  [0.84, { hip: [1, UP], torso: 0, head: 0 }],
  [0.91, { hip: [1, UP], torso: 0, head: 0 }],
], { arms: ['at', 'at'], hands: [PALM_DOWN, PALM_DOWN] });

const CHEST: Pick<Pose, 'armNear' | 'armFar'> = { armNear: [16, 38.4], armFar: [18, 39.4] };
const goblet = clip(5600, 0.46, { ...STAND, ...CHEST, legFar: [5, 0, 0] }, [
  [0.05, {}],
  [0.24, { hip: [-10, 67], torso: 18, head: 6 }],
  [0.43, { hip: [-20, 47], torso: 29, head: 10 }],
  [0.52, {}],
  [0.68, { hip: [-10, 66], torso: 22, head: 6 }],
  [0.82, { hip: [2, UP], torso: 0, head: 0 }],
  [0.9, { hip: [2, UP], torso: 0, head: 0 }],
], { arms: ['body', 'body'], hands: [null, null] });

/* ---------------- hips ---------------- */

const hinge = clip(5600, 0.46, { ...STAND, armNear: [4, 6], armFar: [6, 7] }, [
  [0.06, {}],
  [0.25, { hip: [-11, 80.4], torso: 32, head: 22 }],
  [0.43, { hip: [-21, 77], torso: 66, head: 48 }],
  [0.53, {}],
  [0.7, { hip: [-9, 80.4], torso: 32, head: 20 }],
  [0.83, { hip: [2, UP], torso: 0, head: 0 }],
  [0.92, { hip: [2, UP], torso: 0, head: 0 }],
], { arms: ['body', 'body'], hands: [-60, -60] });

const deadlift = clip(6000, 0.46, { ...STAND, armNear: [10, 20], armFar: [12, 21] }, [
  [0.06, {}],
  [0.25, { hip: [-12, 79.4], torso: 32, head: 20, armNear: [8, 10], armFar: [10, 11] }],
  [0.43, { hip: [-22, 74.8], torso: 62, head: 42, armNear: [8, 6], armFar: [9, 7] }],
  [0.52, {}],
  [0.69, { hip: [-9, 79.8], torso: 31, head: 18, armNear: [9, 10], armFar: [11, 11] }],
  [0.83, { hip: [2, UP], torso: 0, head: 0, armNear: [10, 20], armFar: [12, 21] }],
  [0.92, { hip: [2, UP], torso: 0, head: 0 }],
], { trail: 0.006, hands: [0, 0] });

const LIE: Pose = {
  hip: [0, 11.6], torso: -90, head: -90, armNear: [51, 4.6], armFar: [50.4, 5.6], legNear: [76, 0, 0], legFar: [79.6, 0, 0],
};
const bridge = clip(5400, 0.42, LIE, [
  [0.06, {}],
  [0.36, { torso: -113 }],
  [0.52, {}],
  [0.88, { torso: -90 }],
], { rootAtShoulder: true, arms: ['at', 'at'], hands: [PALM_DOWN, PALM_DOWN] });

/* ---------------- push ---------------- */

/** One long line from the ball of the foot to the shoulders, leaning by `lean` with the heels lifted by `rise`. */
function line(lean: number, rise: number, sag = 0): Pick<Pose, 'hip' | 'torso' | 'legNear' | 'legFar'> {
  const s = Math.sin((lean * Math.PI) / 180), c = Math.cos((lean * Math.PI) / 180);
  const rs = Math.sin((rise * Math.PI) / 180), rc = Math.cos((rise * Math.PI) / 180);
  const up = foot.ankle - foot.ballY, leg = bone.thigh + bone.shin - 0.05;
  const x = foot.ballX - foot.ballX * rc + up * rs, y = foot.ballY + foot.ballX * rs + up * rc;
  return { hip: [x + leg * s + sag, y + leg * c - sag], torso: lean, legNear: [0, 0, rise], legFar: [1.7, 0, rise] };
}

const counterPush = clip(5200, 0.47, { ...line(31, 20), head: 24, armNear: [104, HAND_LOW], armFar: [106, HAND_LOW + 1] }, [
  [0.06, {}],
  [0.43, { ...line(48, 36), head: 38 }],
  [0.52, {}],
  [0.84, { ...line(31, 20), head: 24 }],
], { arms: ['at', 'at'], hands: [PALM_DOWN, PALM_DOWN] });

const wallPush = clip(5200, 0.47, { ...line(9, 0), head: 6, armNear: [69, 113], armFar: [70, 118] }, [
  [0.06, {}],
  [0.43, { ...line(20, 6), head: 5 }],
  [0.52, {}],
  [0.84, { ...line(9, 0), head: 6 }],
], { arms: ['at', 'at'], hands: [PALM_AWAY, PALM_AWAY] });

const LIE_BENT = { legNear: [79, 0, 0], legFar: [82.6, 0, 0] } as const;
const floorPress = clip(5200, 0.3, { ...LIE, ...LIE_BENT, armNear: [26, 32], armFar: [29.6, 34] }, [
  [0.08, {}],
  [0.3, { armNear: [3, 63.4], armFar: [6, 64] }],
  [0.44, {}],
  [0.84, { armNear: [26, 32], armFar: [29.6, 34] }],
], { rootAtShoulder: true, arms: ['at', 'at'], hands: [180, 180] });

/* ---------------- pull ---------------- */

const row = clip(4800, 0.38, {
  ...STAND, hip: [-22, 72], torso: 71, head: 53, armNear: [17.5, 34.6], armFar: [41, SEAT + 5], legNear: [-9, 0, 0], legFar: [8, 0, 0],
}, [
  [0.08, {}],
  [0.34, { armNear: [-3, 65], torso: 70, head: 50 }],
  [0.46, {}],
  [0.86, { armNear: [17.5, 34.6], torso: 71, head: 53 }],
], { arms: ['at', 'at'], hands: [0, PALM_DOWN] });

const SAT_REACH: Pose = {
  ...SAT, torso: 7, head: 2, armNear: [20, 73], armFar: [24, 75], legNear: [31, 0, -40], legFar: [35.4, 0, -40],
};
const bandPull = clip(5000, 0.42, SAT_REACH, [
  [0.07, {}],
  [0.36, { torso: -3, head: -3, armNear: [-19, 68], armFar: [-13, 70] }],
  [0.5, {}],
  [0.88, { torso: 7, head: 2, armNear: [20, 73], armFar: [24, 75] }],
], { arms: ['at', 'at'], hands: [-90, -90] });
const towelPull = clip(5200, 0.42, { ...SAT_REACH, legNear: [31, 14, -30], legFar: [2, 0, 0], armNear: [6, 74], armFar: [9, 76] }, [
  [0.07, {}],
  [0.36, { torso: -3, head: -3, armNear: [-17, 69], armFar: [-13, 71], legNear: [16, 20, -22] }],
  [0.5, {}],
  [0.88, { torso: 7, head: 2, armNear: [6, 74], armFar: [9, 76], legNear: [31, 14, -30] }],
], { arms: ['at', 'at'], hands: [-90, -90] });

/* ---------------- ankles, march, middle, carry ---------------- */

/** Three seconds on the way down, as the cue asks. */
const calfRaise = clip(6000, 0.29, { ...STAND, armNear: [36, HAND_ON], armFar: [39.6, HAND_ON + 1] }, [
  [0.05, {}],
  [0.21, { hip: [8.4, UP + 7.8], legNear: [0, 0, 42], legFar: [3, 0, 42] }],
  [0.38, {}],
  [0.88, { hip: [2, UP], legNear: [0, 0, 0], legFar: [3, 0, 0] }],
], { arms: ['at', 'at'], hands: [PALM_DOWN, PALM_DOWN] });

const march = clip(6400, 0.24, { ...STAND, armNear: [0, 10], armFar: [33, HAND_ON] }, [
  [0.05, { legNear: [0, 0, 24] }],
  [0.17, { legNear: [31, 31, 8], armNear: [-10, 6] }],
  [0.31, {}],
  [0.44, { legNear: [0, 0, 0], armNear: [0, 10] }],
  [0.5, {}],
  [0.55, { legFar: [3, 0, 24] }],
  [0.67, { legFar: [34, 31, 8], armNear: [14, 24] }],
  [0.81, {}],
  [0.94, { legFar: [3, 0, 0], armNear: [0, 10] }],
], { arms: ['swing', 'at'], hands: [null, PALM_DOWN] });

const seatedMarch = clip(6000, 0.24, { ...SAT, torso: 0, armNear: [-37, SEAT + 6], armFar: [-32, SEAT + 6.6] }, [
  [0.05, {}],
  [0.18, { legNear: [1, 19, 6], torso: -2 }],
  [0.3, {}],
  [0.44, { legNear: [0, 0, 0], torso: 0 }],
  [0.55, {}],
  [0.68, { legFar: [4, 19, 6], torso: -2 }],
  [0.8, {}],
  [0.94, { legFar: [3, 0, 0], torso: 0 }],
], { arms: ['at', 'at'], hands: [0, 0] });

const TABLE: Pick<Pose, 'armNear' | 'armFar' | 'legNear' | 'legFar'> = {
  armNear: [178, 178], armFar: [174, 174], legNear: [178, 92, 0], legFar: [174, 90, 0],
};
const deadBug = clip(9200, 0.32, { ...LIE, ...TABLE }, [
  [0.06, {}],
  [0.27, { armFar: [246, 250], legNear: [104, 98, 6] }],
  [0.36, {}],
  [0.5, TABLE],
  [0.56, {}],
  [0.77, { armNear: [246, 250], legFar: [104, 98, 6] }],
  [0.86, {}],
], { rootAtShoulder: true, legs: ['swing', 'swing'], trail: 0.008 });

const plank = clip(7600, 0.5, { ...line(34, 28), head: 26, armNear: [95, HAND_LOW], armFar: [98, HAND_LOW + 0.8] }, [
  [0.5, { ...line(34.5, 28.4), head: 27.5 }],
], { arms: ['at', 'at'], hands: [PALM_DOWN, PALM_DOWN], breaths: 2, depth: 2 });

const carry = clip(3800, 0.02, { ...STAND, hip: [1, 79.4], torso: 1, armNear: [0, 3], armFar: [-20, -4] }, [
  [0.31, { hip: [1, 81.2], armFar: [0, 14] }],
  [0.5, { hip: [1, 79.4], armFar: [18, 34] }],
  [0.81, { hip: [1, 81.2], armFar: [0, 14] }],
], { walk: 68, trail: 0.03, hands: [0, null] });

/* ---------------- scenes ---------------- */

const standing = (left: number, width = 174): Scene['view'] => [left, width, 8];
const FLAT = ['flat', 'flat'] as const, GRIP = ['grip', 'grip'] as const, FREE = ['rest', 'rest'] as const;

export const SCENES: Record<MoveArt | 'towel-pull', Scene> = {
  'sit-stand': { clip: sitStand, hands: FREE, view: standing(-87), props: chair(-52, -15), places: { gym: gymBench(-80, -15), out: bench(-52, -15) }, floor: shadow(-62, 92) },
  squat: { clip: squat, hands: FLAT, view: standing(-68), props: counter(28, 70), places: { gym: bar(28, 98), out: railing(28, 70) }, floor: shadow(-32, 128) },
  'goblet-squat': { clip: goblet, hands: GRIP, view: standing(-80), props: [], floor: shadow(-38, 84), load: { hold: 'chest', tool: 'dumbbell' } },
  hinge: { clip: hinge, hands: FLAT, bent: true, view: standing(-70), props: [], floor: shadow(-34, 78) },
  deadlift: { clip: deadlift, hands: GRIP, bent: true, view: standing(-68), props: [], floor: shadow(-34, 80), load: { hold: 'front', tool: 'kettlebell' } },
  bridge: { clip: bridge, hands: FLAT, view: [-50, 152, 46], props: [], floor: mat(-47, 146) },
  'counter-push': { clip: counterPush, hands: FLAT, bent: true, view: [-15, 166, 8], props: counter(95, 52, LOW_COUNTER), places: { gym: box(95, 52), out: railing(95, 52, LOW_COUNTER) }, floor: shadow(-14, 158) },
  'wall-push': { clip: wallPush, hands: FLAT, view: standing(-52), props: wall(74, 158), places: { gym: wall(74, 158), out: tree(74, 158) }, floor: shadow(-14, 112) },
  'floor-press': { clip: floorPress, hands: GRIP, view: [-50, 156, 38], props: [], floor: mat(-47, 150), load: { hold: 'pair', tool: 'dumbbell' } },
  row: { clip: row, hands: ['grip', 'flat'], bent: true, view: [-43, 134, 8], props: chair(76, 34), places: { gym: gymBench(33, 90), out: bench(76, 34) }, floor: shadow(-42, 122), load: { hold: 'hang', tool: 'dumbbell' } },
  'seated-pull': { clip: bandPull, hands: GRIP, view: [-70, 144, 8], props: chair(-52, -15), places: { gym: gymBench(-68, -15), out: bench(-52, -15) }, floor: shadow(-60, 118), tether: 'band' },
  'towel-pull': { clip: towelPull, hands: GRIP, view: [-70, 144, 8], props: chair(-52, -15), places: { gym: gymBench(-68, -15), out: bench(-52, -15) }, floor: shadow(-60, 118), tether: 'towel' },
  'calf-raise': { clip: calfRaise, hands: FLAT, view: standing(-54, 180), props: counter(28, 74), places: { gym: bar(28, 102), out: railing(28, 74) }, floor: shadow(-16, 116) },
  march: { clip: march, hands: ['rest', 'flat'], view: standing(-66), props: counter(-14, 104), places: { gym: bar(16, 90), out: railing(-14, 104) }, floor: shadow(-18, 112) },
  'seated-march': { clip: seatedMarch, hands: FLAT, view: [-84, 144, 8], props: chair(-64, -20), places: { gym: gymBench(-82, -20), out: bench(-64, -20) }, floor: shadow(-72, 100) },
  'dead-bug': { clip: deadBug, hands: FREE, view: [-60, 190, 58], props: [], floor: mat(-57, 184) },
  'counter-plank': { clip: plank, hands: FLAT, bent: true, view: [-15, 164, 8], props: counter(63, 78, LOW_COUNTER), places: { gym: box(63, 78), out: railing(63, 78, LOW_COUNTER) }, floor: shadow(-12, 154) },
  carry: { clip: carry, hands: ['grip', 'rest'], view: standing(-84), props: [], floor: [], load: { hold: 'hang', tool: 'kettlebell' } },
};
