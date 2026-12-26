// The ladybug, cut from paper: a real beetle seen from the side, who carries a note about a problem to the people who build
// Form. It has no face; it shows what it is doing the way an insect does, with its legs, antennae, shell and wings. Drawn like
// the paper figure: flat colours, a thin pale cut edge, and each piece its own small SVG inside a view centred on that piece's
// hinge, so a frame only updates view transforms. Units are ladybug units (100 wide, feet on the bottom edge).
import { useEffect, useRef, type ComponentProps, type ReactNode } from 'react';
import { View } from 'react-native';
import Svg, { G, Path } from 'react-native-svg';
import Reanimated, {
  cancelAnimation, Easing, interpolate, useAnimatedStyle, useDerivedValue, useSharedValue, withDelay, withRepeat, withSequence, withTiming,
  type DerivedValue, type SharedValue,
} from 'react-native-reanimated';
import { timingConfig } from '../../shared/motion';
import { useReduceMotion } from '../../shared/motionProvider';
import { bug } from './bug-tokens';

export type BugMood = 'idle' | 'walk' | 'fly' | 'nap' | 'puzzled' | 'search' | 'cheer';
export type LadybugProps = {
  /** Width in points. Height is `size * LADYBUG_RATIO`; the feet rest on the bottom edge. */
  size: number;
  mood?: BugMood;
  /** Holds a small folded note. */
  carrying?: boolean;
  /** Which way it looks. Default right. */
  facing?: 'left' | 'right';
  /** While it flies: 0 legs tucked, 1 legs reaching down for the ground. */
  legsDown?: SharedValue<number>;
  /** The width it is seen at, when something scales it after it is drawn: small ones get slightly heavier lines. */
  seenAt?: number;
  testID?: string;
};
export const LADYBUG_RATIO = 0.82;

const WIDTH = 100;
const HEIGHT = WIDTH * LADYBUG_RATIO;
const C = bug.color;

/* ---------------- drawing, in ladybug units ---------------- */

type Point = readonly [number, number];
const BODY: Point = [50, 50];
const SHELL_HINGE: Point = [71, 46];
const FAR_HINGE: Point = [70, 45];
const WING_HINGE: Point = [66, 43];
const NECK: Point = [82, 60];
const FEELER_NEAR: Point = [91, 58.8];
const FEELER_FAR: Point = [89.6, 57];

const SHELL_FAR = 'M72 45.5 C65 33.4 53.6 27.4 41 28.2 C23.6 29.4 9.6 43.4 8.4 64 C26 60 54 56 72 45.5 Z';
const SPOT_FAR = 'M36 30.2 C39 28.9 43 28.8 46.4 29.6 C44.6 31.2 39 32 36 30.2 Z';
const SHELL = 'M72.5 46.5 C66 36 54 30.8 41.5 31.6 C25 32.8 12 45.5 8.6 64.5 C8.2 67 9.6 68.6 12 69.2 C30 73.4 54 72.8 70.5 67.6 C74.5 61 75.4 53 72.5 46.5 Z';
const SHELL_LIGHT = 'M66.4 40.4 C58.8 34.8 50 32.8 41.8 33.6 C27.6 34.8 16.8 44.4 12.4 57.6 C19.6 47 30.4 40.6 43.6 39 C52.6 38 60 38.4 66.4 40.4 Z';
const SHELL_RIM = 'M8.8 64.4 C26 69.4 54 69.2 72.6 62.6 C72.2 64.6 71.4 66.4 70.4 67.6 C54 72.8 30 73.4 12 69.2 C9.6 68.6 8.4 67 8.8 64.4 Z';
/** Seven spots on a real one: three on this half, one shared across the front of the seam, and the far three out of sight but for a sliver. */
const SPOTS = [
  'M36.4 41 C41 39 46.6 39.6 48.4 43 C50 46.4 47 50.4 42 51.2 C37 52 32.8 50 32.6 46.6 C32.4 44.2 34 42 36.4 41 Z',
  'M56.6 52 C60.6 50.8 64 53 64.2 56.6 C64.4 60.4 61.6 63.4 58 63.4 C54.6 63.4 52.6 60.8 52.8 57.6 C53 55 54.4 52.8 56.6 52 Z',
  'M22 53.6 C25 52 28.2 53.4 28.6 56.6 C29 60 26.4 63.4 23 63.8 C19.8 64 18 61.8 18.4 58.8 C18.6 56.6 20 54.6 22 53.6 Z',
  'M72 45.8 C69 41 65.4 37.8 61 35.6 C59.8 39.2 63 44 68 46.2 C70 47 72.2 47 72 45.8 Z',
];
const BELLY = 'M12 62 C28 54 56 53 73 56 C75 62 73.6 67.4 69 70 C52 74.6 30 74.2 15 69.6 C11.6 68 10.6 64.6 12 62 Z';
const BELLY_JOINTS = 'M25.6 58 C24.4 62 24.6 67 25.8 71 M37.6 56 C36.4 61 36.8 67.4 38 72 M49.8 55.4 C48.6 60 49 67.4 50.2 72';
const COLLAR = 'M70.6 44.4 C75.4 43.4 82 47 85.6 53.4 C87.4 57 87.4 61.6 84.8 64.6 C80.6 67.6 75 68.4 71 67 C74.8 60.6 75 51.4 70.6 44.4 Z';
const COLLAR_MARK = 'M81 50.8 C84.2 53 86.2 57.2 85.8 61.2 C82.8 61.6 79.6 58.6 79.2 55 C79 53 79.8 51.2 81 50.8 Z';
const COLLAR_MARK_FAR = 'M75 46.5 C77 46.7 78.8 47.7 79.6 49.1 C77.8 49.2 75.8 48.3 75 46.5 Z';
const HEAD = 'M84.2 56.8 C88 55.2 92.6 57.6 93.2 61.6 C93.6 65 91 67.8 87.4 67.8 C84.2 67.8 82.2 65.6 82.2 62.4 C82.2 60 82.8 57.4 84.2 56.8 Z';
/** The eye is only a softer patch on the side of the head, as on a real beetle. */
const HEAD_SHEEN = 'M87.6 59.4 C89.6 58.6 91.4 60 91.4 62 C89.6 63 87.4 61.6 87.6 59.4 Z';
/** Antennae from their base: a fine stalk and a short clubbed tip. */
const FEELER = { near: 'M0 0 C2.2 -3.4 4.8 -5.2 8.4 -5', nearTip: 'M6.8 -5.1 L8.8 -4.9', far: 'M0 0 C1 -4.2 3.4 -7 6.8 -8', farTip: 'M5.3 -7.4 L7.2 -8.1' };
const WING = 'M0 0 C-14 -9 -38 -15 -62 -9 C-72 -6 -72 1 -62 4 C-42 9 -16 7 0 0 Z';
const WING_VEINS = 'M-4 -1 C-22 -7 -42 -10 -62 -7 M-6 0.4 C-24 -1 -40 -3 -56 -1.6 M-26 -1.2 C-34 1.6 -44 3 -54 2.8';

/* ---------------- legs ---------------- */

type LegPlan = Readonly<{
  hip: Point; knee: Point; ankle: Point; toe: Point;
  /** Where the ankle goes folded for flight, and drawn in under the shell for a nap. */
  tucked: Point; under: Point;
  /** Gait phase: the front and back legs of one side step with the middle leg of the other. */
  phase: number; far: boolean;
}>;
const LEG_PLANS: readonly LegPlan[] = [
  { hip: [40, 66], knee: [29.4, 69.6], ankle: [27, 79], toe: [23, 80.4], tucked: [21, 74.6], under: [30, 72], phase: 0.5, far: true },
  { hip: [57, 65.4], knee: [64, 71], ankle: [64.4, 79.2], toe: [68.6, 80.6], tucked: [56, 77], under: [60, 73], phase: 0, far: true },
  { hip: [70, 64], knee: [81.6, 67.4], ankle: [87, 77], toe: [91.6, 79.8], tucked: [83, 73.6], under: [76, 71], phase: 0.5, far: true },
  { hip: [33, 66], knee: [21.4, 70], ankle: [16.2, 79.2], toe: [11.2, 81.3], tucked: [14.6, 73.6], under: [22, 72], phase: 0, far: false },
  { hip: [51, 65.4], knee: [43.6, 71.6], ankle: [42.2, 79.7], toe: [37.6, 81.3], tucked: [41, 77.4], under: [46, 73], phase: 0.5, far: false },
  { hip: [65, 65], knee: [75.8, 69.4], ankle: [79.8, 79.1], toe: [84.6, 81.3], tucked: [76, 75.4], under: [70, 72], phase: 0, far: false },
];
/** Lengths and resting angles, worked out once from the drawing. */
const LEGS = LEG_PLANS.map((leg) => {
  const angle = (a: Point, b: Point) => Math.atan2(b[1] - a[1], b[0] - a[0]);
  const thighRest = angle(leg.hip, leg.knee);
  return {
    ...leg, thighRest, shinRest: angle(leg.knee, leg.ankle),
    thigh: Math.hypot(leg.knee[0] - leg.hip[0], leg.knee[1] - leg.hip[1]), shin: Math.hypot(leg.ankle[0] - leg.knee[0], leg.ankle[1] - leg.knee[1]),
    /** Which way the knee points off the line from hip to ankle. */
    bend: Math.sin(thighRest - angle(leg.hip, leg.ankle)) < 0 ? -1 : 1,
  };
});
type LegShape = (typeof LEGS)[number];
const STEP = { reach: 3.8, lift: 3 };

/** A tapering joint of a leg, rounded at both ends. */
function limb(a: Point, b: Point, from: number, to: number): string {
  const n = (value: number) => Math.round(value * 100) / 100;
  const length = Math.hypot(b[0] - a[0], b[1] - a[1]);
  const nx = -(b[1] - a[1]) / length / 2;
  const ny = (b[0] - a[0]) / length / 2;
  return `M${n(a[0] + nx * from)} ${n(a[1] + ny * from)} A${n(from / 2)} ${n(from / 2)} 0 0 1 ${n(a[0] - nx * from)} ${n(a[1] - ny * from)} `
    + `L${n(b[0] - nx * to)} ${n(b[1] - ny * to)} A${n(to / 2)} ${n(to / 2)} 0 0 1 ${n(b[0] + nx * to)} ${n(b[1] + ny * to)} Z`;
}

/** Turns of the two joints that put the ankle at a place, so a foot stays where it stands while the body moves. */
const reachFor = (leg: LegShape, x: number, y: number) => {
  'worklet';
  const dx = x - leg.hip[0];
  const dy = y - leg.hip[1];
  const d = Math.min(leg.thigh + leg.shin - 0.05, Math.max(Math.abs(leg.thigh - leg.shin) + 0.05, Math.hypot(dx, dy)));
  const along = Math.atan2(dy, dx);
  const thigh = along + leg.bend * Math.acos(Math.min(1, Math.max(-1, (leg.thigh * leg.thigh + d * d - leg.shin * leg.shin) / (2 * leg.thigh * d))));
  const shin = Math.atan2(Math.sin(along) * d - Math.sin(thigh) * leg.thigh, Math.cos(along) * d - Math.cos(thigh) * leg.thigh);
  return { thigh: ((thigh - leg.thighRest) * 180) / Math.PI, shin: ((shin - leg.shinRest) * 180) / Math.PI };
};

/** Part of a step spent pushing back along the ground; the rest swings the foot forward, lifted. */
const PUSH = 0.6;
const gait = (at: number) => {
  'worklet';
  const p = at % 1;
  if (p < PUSH) return { reach: 1 - (p / PUSH) * 2, lift: 0 };
  const q = (p - PUSH) / (1 - PUSH);
  return { reach: -1 + q * 2, lift: Math.sin(q * Math.PI) };
};

/* ---------------- moods ---------------- */

/** Where each moving value settles in a mood. Movements play on top of it; reduced motion simply stays here. */
type Pose = Readonly<{
  /** Shell and wings, legs folded for flight, legs drawn in under the shell. */
  open: number; tuck: number; under: number;
  /** How far the body sits below its standing height, in ladybug units. */
  low: number;
  headTilt: number; headDrop: number; headReach: number;
  feelers: number;
}>;
const STILL: Pose = { open: 0, tuck: 0, under: 0, low: 0, headTilt: 0, headDrop: 0, headReach: 0, feelers: 0 };
const POSE: Readonly<Record<BugMood, Pose>> = {
  idle: STILL,
  walk: { ...STILL, headTilt: 3, feelers: 8 },
  fly: { ...STILL, open: 1, tuck: 1, headTilt: 2, headReach: 0.6, feelers: -6 },
  // Folded up under its shell, resting on the ground.
  nap: { ...STILL, under: 1, low: 8.2, headTilt: 16, headDrop: 0.6, headReach: -4.4, feelers: 64 },
  puzzled: { ...STILL, headTilt: -5, feelers: -10 },
  search: { ...STILL, headTilt: 7, headDrop: 1.2, headReach: 1, feelers: 14 },
  cheer: STILL,
};

type Values = Readonly<Record<keyof Pose | 'beat' | 'step' | 'stride' | 'feelNear' | 'feelFar' | 'look' | 'turn', SharedValue<number>>>;
const POSED = Object.keys(STILL) as (keyof Pose)[];

function useBugValues(mood: BugMood, facing: 'left' | 'right', reduceMotion: boolean): Values {
  const pose = POSE[mood];
  const side = facing === 'left' ? -1 : 1;
  const v: Values = {
    open: useSharedValue(pose.open), tuck: useSharedValue(pose.tuck), under: useSharedValue(pose.under), low: useSharedValue(pose.low),
    headTilt: useSharedValue(pose.headTilt), headDrop: useSharedValue(pose.headDrop), headReach: useSharedValue(pose.headReach),
    feelers: useSharedValue(pose.feelers), feelNear: useSharedValue(0), feelFar: useSharedValue(0),
    beat: useSharedValue(0), step: useSharedValue(0), stride: useSharedValue(0),
    // `look` is a turn it makes by itself; `turn` is the way it was asked to face.
    look: useSharedValue(1), turn: useSharedValue(side),
  };
  const before = useRef(mood);

  useEffect(() => {
    const was = before.current;
    before.current = mood;
    const all = Object.values(v).filter((value) => value !== v.turn);
    all.forEach(cancelAnimation);
    if (reduceMotion) {
      for (const name of POSED) v[name].value = pose[name];
      for (const value of [v.feelNear, v.feelFar, v.beat, v.step, v.stride]) value.value = 0;
      v.look.value = 1;
      return undefined;
    }

    const tween = (to: number, duration: number, easing = Easing.inOut(Easing.quad)) => withTiming(to, timingConfig(duration, false, easing));
    /** Moves one after another: [where to, how long, how long it rests there]. */
    const play = (moves: readonly (readonly [number, number, number?])[]) => withSequence(
      ...moves.flatMap(([to, duration, rest]) => (rest ? [tween(to, duration), withDelay(rest, tween(to, 1))] : [tween(to, duration)])),
    );
    const out = Easing.out(Easing.quad);
    v.open.value = tween(pose.open, pose.open ? 120 : 260, pose.open ? out : undefined);
    v.tuck.value = tween(pose.tuck, 150);
    v.under.value = tween(pose.under, mood === 'nap' ? 520 : 220);
    // Coming down out of the air, the legs give a little as they take the weight.
    v.low.value = was === 'fly' && mood !== 'nap' ? withSequence(tween(2.4, 80, out), tween(pose.low, 240)) : tween(pose.low, mood === 'nap' ? 620 : 260);
    for (const name of ['headTilt', 'headDrop', 'headReach', 'feelers'] as const) v[name].value = tween(pose[name], mood === 'nap' ? 520 : 200);
    for (const value of [v.feelNear, v.feelFar, v.stride]) value.value = tween(0, 160);
    v.look.value = tween(1, 160);
    v.beat.value = 0;

    if (mood === 'idle' || mood === 'cheer') {
      // Still, but for one antenna or the other now and then. The two run on their own clocks, so it never looks like a loop.
      v.feelNear.value = withRepeat(withSequence(withDelay(3100, tween(-16, 170)), withDelay(260, tween(5, 200)), withDelay(90, tween(0, 220))), -1);
      v.feelFar.value = withRepeat(withSequence(withDelay(5300, tween(13, 190)), withDelay(180, tween(0, 260))), -1);
    }
    if (mood === 'walk') {
      v.stride.value = tween(1, 90);
      v.step.value = 0;
      v.step.value = withRepeat(tween(1, 170, Easing.linear), -1);
      v.feelNear.value = withRepeat(play([[-9, 130], [6, 150]]), -1);
      v.feelFar.value = withRepeat(play([[8, 140], [-6, 150]]), -1);
    }
    if (mood === 'fly') v.beat.value = withRepeat(withSequence(tween(1, 42, Easing.linear), tween(0, 42, Easing.linear)), -1);
    if (mood === 'search' || mood === 'puzzled') {
      // It stops, feels ahead with one antenna and then the other, turns round to feel there, and turns back. Then it waits.
      const far = mood === 'search' ? 15 : 11;
      v.look.value = withRepeat(withSequence(withDelay(2700, tween(-1, 190)), withDelay(1700, tween(1, 190)), withDelay(1900, tween(1, 1))), -1);
      v.feelNear.value = withRepeat(play([[far, 210], [-far, 260], [far * 0.7, 230], [-far * 0.6, 240], [0, 200, 1800], [far, 210], [-far, 270], [0, 200, 2861]]), -1);
      v.feelFar.value = withRepeat(play([[-far, 260], [far * 0.8, 240], [-far * 0.7, 260], [0, 220, 2160], [-far, 250], [far * 0.6, 240], [0, 190, 2861]]), -1);
    }
    if (mood === 'cheer') {
      // It opens its shell, shakes its wings out once and folds them away again.
      v.open.value = withSequence(tween(0.62, 200, out), withDelay(260, tween(0, 420)));
      v.beat.value = withDelay(60, withRepeat(withSequence(tween(1, 46, Easing.linear), tween(0, 46, Easing.linear)), 5));
    }
    return () => { all.forEach(cancelAnimation); };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- the shared values are stable for the ladybug's life
  }, [mood, reduceMotion]);

  useEffect(() => {
    // Turning round is a paper flip about the body's centre line.
    v.turn.value = reduceMotion ? side : withTiming(side, timingConfig(170, false, Easing.inOut(Easing.quad)));
    // eslint-disable-next-line react-hooks/exhaustive-deps -- as above
  }, [side, reduceMotion]);
  return v;
}

/* ---------------- pieces ---------------- */

/** One paper piece: a square view centred on its hinge, so rotating the view turns the piece about that hinge. */
function Piece({ at, reach, origin = [0, 0], scale, motion, children, inner }: {
  at: Point; reach: number;
  /** Top left of the view this one sits in, in ladybug units. */
  origin?: Point;
  scale: number; motion?: ComponentProps<typeof Reanimated.View>['style'];
  /** SVG shapes in ladybug units. */
  children?: ReactNode;
  /** Pieces mounted on this one, in front of its own shapes. */
  inner?: ReactNode;
}) {
  const left = at[0] - reach;
  const top = at[1] - reach;
  const box = reach * 2 * scale;
  return (
    <Reanimated.View pointerEvents="none"
      style={[{ position: 'absolute', left: (left - origin[0]) * scale, top: (top - origin[1]) * scale, width: box, height: box }, motion]}>
      {children ? <Svg width={box} height={box} viewBox={`${left} ${top} ${reach * 2} ${reach * 2}`}>{children}</Svg> : null}
      {inner}
    </Reanimated.View>
  );
}

type Drawn = Readonly<{ v: Values; scale: number;
  /** Pen weight and cut edge for the size it is seen at. */
  pen: number; edge: number }>;
const cutEdge = (edge: number) => ({ stroke: C.cut, strokeWidth: edge, strokeLinejoin: 'round' as const });

const LEG_REACH = 20;
function Leg({ leg, v, tuck, scale, pen }: Omit<Drawn, 'edge'> & { leg: LegShape; tuck: DerivedValue<number> }) {
  const joints = useDerivedValue(() => {
    const { reach, lift } = gait(v.step.value + leg.phase);
    const walking = v.stride.value;
    const folded = tuck.value;
    const under = v.under.value;
    const footX = leg.ankle[0] + reach * walking * STEP.reach;
    // The body sinks and rises on its legs; the feet stay on the ground.
    const footY = leg.ankle[1] - lift * walking * STEP.lift - v.low.value;
    const x = footX + (leg.tucked[0] - footX) * folded;
    const y = footY + (leg.tucked[1] - footY) * folded;
    return reachFor(leg, x + (leg.under[0] - x) * under, y + (leg.under[1] - y) * under);
  });
  const thigh = useAnimatedStyle(() => ({ transform: [{ rotate: `${joints.value.thigh}deg` }] }));
  const shin = useAnimatedStyle(() => ({
    // Drawn in for a nap, the lower leg folds away against the upper one.
    transform: [{ rotate: `${joints.value.shin - joints.value.thigh}deg` }, { scale: 1 - v.under.value * 0.72 }],
  }));
  const fill = leg.far ? C.inkFar : C.ink;
  return (
    <Piece at={leg.hip} reach={LEG_REACH} scale={scale} motion={thigh} inner={(
      <Piece at={leg.knee} reach={LEG_REACH} origin={[leg.hip[0] - LEG_REACH, leg.hip[1] - LEG_REACH]} scale={scale} motion={shin}>
        <Path d={`${limb(leg.knee, leg.ankle, 2.3 * pen, 1.6 * pen)} ${limb(leg.ankle, leg.toe, 1.5 * pen, pen)}`} fill={fill} />
      </Piece>
    )}>
      <Path d={limb(leg.hip, leg.knee, 3.5 * pen, 2.6 * pen)} fill={fill} />
    </Piece>
  );
}

/** One of a pair: the wing itself, or the paler one a moment behind it that makes a beating pair read as a blur. */
function Wing({ v, scale, pen, far, blur }: Omit<Drawn, 'edge'> & { far?: boolean; blur?: boolean }) {
  const motion = useAnimatedStyle(() => {
    const open = Math.min(1, Math.max(0, v.open.value));
    const beat = blur ? 1 - v.beat.value : v.beat.value;
    return {
      opacity: interpolate(open, [0, 0.1, 0.35], [0, 0, blur ? bug.opacity.wingBlur : bug.opacity.wing]),
      transform: [{ rotate: `${((far ? 27 : -5) + (beat - 0.5) * 32) * open}deg` }, { scaleX: 0.5 + 0.5 * open }, { scaleY: 1 - beat * 0.25 }],
    };
  });
  return (
    <Piece at={WING_HINGE} reach={74} scale={scale} motion={motion}>
      <G x={WING_HINGE[0]} y={WING_HINGE[1]}>
        <Path d={WING} fill={C.wing} stroke={C.wingVein} strokeOpacity={0.6} strokeWidth={0.6 * pen} strokeLinejoin="round" />
        <Path d={WING_VEINS} fill="none" stroke={C.wingVein} strokeOpacity={0.6} strokeWidth={0.6 * pen} strokeLinecap="round" />
      </G>
    </Piece>
  );
}

const HEAD_REACH = 26;
const HEAD_ORIGIN: Point = [NECK[0] - HEAD_REACH, NECK[1] - HEAD_REACH];
function Feeler({ v, scale, pen, far }: Omit<Drawn, 'edge'> & { far?: boolean }) {
  const motion = useAnimatedStyle(() => ({
    transform: [{ rotate: `${v.feelers.value * (far ? 0.86 : 1) + (far ? v.feelFar.value : v.feelNear.value)}deg` }],
  }));
  const at = far ? FEELER_FAR : FEELER_NEAR;
  const line = { fill: 'none', stroke: far ? C.inkFar : C.ink, strokeLinecap: 'round' as const };
  return (
    <Piece at={at} reach={14} origin={HEAD_ORIGIN} scale={scale} motion={motion}>
      <G x={at[0]} y={at[1]}>
        <Path d={far ? FEELER.far : FEELER.near} strokeWidth={1.25 * pen} {...line} />
        <Path d={far ? FEELER.farTip : FEELER.nearTip} strokeWidth={2 * pen} {...line} />
      </G>
    </Piece>
  );
}

function Head({ v, scale, pen, edge }: Drawn) {
  const motion = useAnimatedStyle(() => ({
    transform: [{ translateX: v.headReach.value * scale }, { translateY: v.headDrop.value * scale }, { rotate: `${v.headTilt.value}deg` }],
  }));
  return (
    <Piece at={NECK} reach={HEAD_REACH} scale={scale} motion={motion} inner={(
      <>
        <Feeler v={v} scale={scale} pen={pen} far />
        <Piece at={NECK} reach={HEAD_REACH} origin={HEAD_ORIGIN} scale={scale}>
          <Path d={HEAD} fill={C.ink} {...cutEdge(edge)} />
          <Path d={HEAD_SHEEN} fill={C.inkFar} />
        </Piece>
        <Feeler v={v} scale={scale} pen={pen} />
      </>
    )} />
  );
}

/** The folded note: tucked under the shell at the back on the ground, hanging from its legs in the air. */
const NOTE: Point = [13, 47];
function NotePiece({ tuck, scale, edge }: { tuck: DerivedValue<number>; scale: number; edge: number }) {
  const motion = useAnimatedStyle(() => ({
    transform: [{ translateX: tuck.value * 31 * scale }, { translateY: tuck.value * 37 * scale }, { rotate: `${-22 + tuck.value * 18}deg` }],
  }));
  return (
    <Piece at={NOTE} reach={30} scale={scale} motion={motion}>
      <G x={NOTE[0]} y={NOTE[1]}>
        <Path d="M-20 -9 C-19 -10.6 -17 -11 -15 -11 L14 -10 L14 12 L-17 12.4 C-19.4 12.4 -20.4 11 -20.4 9 Z" fill={C.note} {...cutEdge(edge)} />
        <Path d="M-20 -9 L-3 3 L14 -10 L-15 -11 C-17 -11 -19 -10.6 -20 -9 Z" fill={C.noteFold} />
        <Path d="M-4.9 1.6 C-4.9 0.4 -4 -0.4 -3 -0.4 C-2 -0.4 -1.1 0.4 -1.1 1.6 C-1.1 2.8 -2 3.6 -3 3.6 C-4 3.6 -4.9 2.8 -4.9 1.6 Z" fill={C.noteSeal} />
      </G>
    </Piece>
  );
}

export function Ladybug({ size, mood = 'idle', carrying, facing = 'right', legsDown, seenAt = size, testID }: LadybugProps) {
  const reduceMotion = useReduceMotion();
  const v = useBugValues(mood, facing, reduceMotion);
  const tuck = useDerivedValue(() => v.tuck.value * (1 - (legsDown ? legsDown.value : 0)));
  const scale = size / WIDTH;
  const height = size * LADYBUG_RATIO;
  const pen = Math.min(bug.line.heaviest, 1 + Math.max(0, bug.line.fineAt - seenAt) * bug.line.perPoint);
  const edge = bug.line.edge * pen * pen;

  const whole = useAnimatedStyle(() => {
    const turn = v.turn.value * v.look.value;
    // Never quite edge-on, so it does not blink out while it turns round.
    return { transform: [{ translateY: v.low.value * scale }, { scaleX: Math.abs(turn) < 0.16 ? (turn < 0 ? -0.16 : 0.16) : turn }] };
  });
  const shell = useAnimatedStyle(() => ({ transform: [{ rotate: `${v.open.value * 52}deg` }] }));
  const shellFar = useAnimatedStyle(() => ({ transform: [{ rotate: `${v.open.value * 70}deg` }] }));
  const drawn = { v, scale, pen, edge };

  return (
    <View testID={testID} pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants"
      style={{ width: size, height }}>
      <Reanimated.View style={[{ width: size, height }, whole]}>
        {LEGS.filter((leg) => leg.far).map((leg) => <Leg key={leg.phase + leg.hip[0]} leg={leg} v={v} tuck={tuck} scale={scale} pen={pen} />)}
        {carrying ? <NotePiece tuck={tuck} scale={scale} edge={edge} /> : null}
        <Piece at={FAR_HINGE} reach={68} scale={scale} motion={shellFar}>
          <Path d={SHELL_FAR} fill={C.shellFar} {...cutEdge(edge)} />
          <Path d={SPOT_FAR} fill={C.ink} />
        </Piece>
        <Wing v={v} scale={scale} pen={pen} far blur />
        <Wing v={v} scale={scale} pen={pen} far />
        <Piece at={BODY} reach={44} scale={scale}>
          <Path d={BELLY} fill={C.ink} />
          <Path d={BELLY_JOINTS} fill="none" stroke={C.inkFar} strokeWidth={0.9 * pen} strokeLinecap="round" />
        </Piece>
        <Wing v={v} scale={scale} pen={pen} blur />
        <Wing v={v} scale={scale} pen={pen} />
        {LEGS.filter((leg) => !leg.far).map((leg) => <Leg key={leg.phase + leg.hip[0]} leg={leg} v={v} tuck={tuck} scale={scale} pen={pen} />)}
        <Piece at={SHELL_HINGE} reach={68} scale={scale} motion={shell}>
          <Path d={SHELL} fill={C.shell} {...cutEdge(edge)} />
          <Path d={SHELL_LIGHT} fill={C.shellLight} />
          <Path d={SHELL_RIM} fill={C.shellRim} />
          {SPOTS.map((d) => <Path key={d} d={d} fill={C.ink} />)}
        </Piece>
        <Piece at={BODY} reach={44} scale={scale}>
          <Path d={COLLAR} fill={C.ink} {...cutEdge(edge)} />
          <Path d={COLLAR_MARK_FAR} fill={C.mark} />
          <Path d={COLLAR_MARK} fill={C.mark} />
        </Piece>
        <Head {...drawn} />
      </Reanimated.View>
    </View>
  );
}
