// The ladybug, cut from paper: a side-on, slightly turned character who carries a note about a problem to the people who build
// Form. Drawn like the paper figure: flat colours, a thin pale cut edge, and each piece its own small SVG inside a view centred
// on that piece's hinge, so a frame only updates view transforms. Units are ladybug units (100 wide, feet on the bottom edge).
import { useEffect, type ComponentProps, type ReactNode } from 'react';
import { View } from 'react-native';
import Svg, { Circle, Ellipse, G, Path } from 'react-native-svg';
import Reanimated, {
  cancelAnimation, Easing, interpolate, useAnimatedStyle, useSharedValue, withDelay, withRepeat, withSequence, withSpring, withTiming,
  type SharedValue,
} from 'react-native-reanimated';
import { springConfig, timingConfig } from '../../shared/motion';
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
  testID?: string;
};
export const LADYBUG_RATIO = 0.82;

const WIDTH = 100;
const HEIGHT = WIDTH * LADYBUG_RATIO;
const C = bug.color;

/* ---------------- drawing, in ladybug units ---------------- */

type Point = readonly [number, number];
const SHELL_HINGE: Point = [65, 31];
const WING_HINGE: Point = [61, 35];
const NECK: Point = [71, 59];
const EYES: Point = [84, 48.5];
const BODY: Point = [50, 50];

const SHELL_FAR = 'M67 32 C66 20 56.5 13 43.5 13.4 C22 14.2 6.4 33 8.4 60 C25 56 50 44 67 32 Z';
const SHELL_NEAR = 'M67.5 29 C61 22 53 19.3 43.5 19.9 C24.5 21.3 9.4 37 7.4 58.5 C7 64 9.6 66.6 14 67.8 C31 72.4 52 72 66.4 66.6 C71.4 55 72.6 38 67.5 29 Z';
const SPOTS_NEAR = [
  'M33.2 35.4 C40.2 32.6 46.4 36.8 46.4 43.8 C46.4 51.4 40 56.4 33 55.4 C26.4 54.4 23.8 49 25.4 43 C26.4 39.2 29.4 36.8 33.2 35.4 Z',
  'M52.4 25.2 C57 25 60.2 27.8 59.6 31.4 C59 34.6 55 35.8 51.2 34.2 C48 32.6 48 25.6 52.4 25.2 Z',
  'M55 50.4 C59.2 49.8 61.6 53 61 57.2 C60.4 61.4 56.6 63.8 53.2 62.2 C50 60.6 50.6 51.2 55 50.4 Z',
  'M15.6 51.6 C19.2 50.8 21.4 53.4 20.8 57 C20.2 60.6 16.8 62.6 14.4 61.2 C11.8 59.6 12.4 52.4 15.6 51.6 Z',
];
const SPOT_FAR = 'M23.6 27.6 C24.6 22.4 29.6 18.6 35 18.2 C35.6 21.6 30.4 26.8 23.6 27.6 Z';
const BELLY = 'M14 57 C27 47 56 47 70 53 C71.4 61 68.6 68.4 62.4 70.8 C48 74.8 27 73.8 17 67.4 C13.2 65 12.2 60.6 14 57 Z';
const COLLAR = 'M62.6 30.4 C64.4 25.4 72 25.8 76.4 32 C81 38.6 81.8 50 79.8 58 C78 64.8 74 68 69.4 68.6 C64.6 63 63.2 54 64.2 44.4 C64.6 39 64.2 34.6 62.6 30.4 Z';
const COLLAR_PATCH = 'M67 30.8 C70.2 29.6 73.6 32.4 73.8 36 C74 39.2 70.6 40 68.6 37.8 C66.8 35.8 65.4 31.6 67 30.8 Z';
const HEAD = 'M63.2 51 C62.6 40 70.4 32.6 80.8 32.8 C91.6 33 98.8 40.8 98.2 51.4 C97.6 62.2 90 68.6 79.8 68.2 C69.8 67.8 63.8 61.2 63.2 51 Z';
const LEG = 'M-2.9 -6 C-3.2 0 -3.2 6 -3 10.4 C-3 12.6 -2.2 13 -1 13 L5.6 13 C7.9 13 7.7 9.3 4.7 8.5 C3.3 8.1 3 7 3 5.6 L3 -6 Z';
const WING = 'M0 0 C-12 -14 -42 -24 -60 -17 C-72 -12 -68 3 -53 6.4 C-35 10 -12 7.4 0 0 Z';
const WING_VEINS = 'M-9 -2.4 C-22 -9 -40 -13 -56 -9.6 M-11 0.8 C-24 1 -38 -1.6 -51 -1.4';
const ANTENNA = 'M0 0 C-1.6 -8.6 0.8 -16 7 -19.6';
const ANTENNA_TIP: Point = [7.4, -19.8];
const ANTENNA_BENT = 'M0 0 C-1 -5 -0.4 -9 1.6 -12.4 L10.4 -9.6';
const ANTENNA_BENT_TIP: Point = [11, -9.2];
const SMILE = 'M81.6 59.4 C84 63 89.4 62.8 91.4 59';
const SMILE_OPEN = 'M80.8 58.6 C84 59.8 89 59.6 92 58.2 C91.6 63.4 88.8 65.4 86.2 65.4 C83.4 65.4 81 63 80.8 58.6 Z';
const SMILE_OH = 'M86.4 58.4 C89 58.4 90 60 89.8 61.9 C89.6 63.7 88.2 64.7 86.2 64.6 C84.2 64.5 83 63.4 83 61.6 C83 59.7 84.2 58.4 86.4 58.4 Z';
const SMILE_SMALL = 'M83.6 61.2 C85 62.8 88 62.8 89.4 61';
const EYES_SHUT = 'M71.4 48.4 C73.4 53 81.4 53 83.6 48.2 M88.6 48.2 C89.8 52 94.2 52 95.4 48';
const EYES_GLAD = 'M71.6 51.4 C73 44.6 81.6 44.6 83.4 51.2 M88.6 51 C89.6 45.4 94.4 45.4 95.4 50.8';

/** Hip, resting angle, gait phase (0 or 0.5) and which side of the body it is on. */
const LEGS: readonly Readonly<{ at: Point; rest: number; phase: number; far: boolean }>[] = [
  { at: [31, 69], rest: 9, phase: 0.5, far: true },
  { at: [46, 70], rest: 0, phase: 0, far: true },
  { at: [62, 69], rest: -9, phase: 0.5, far: true },
  { at: [22, 69], rest: 12, phase: 0, far: false },
  { at: [38, 71], rest: 2, phase: 0.5, far: false },
  { at: [54.5, 70], rest: -8, phase: 0, far: false },
];

/* ---------------- moods ---------------- */

/** Where each moving value settles in a mood. Loops play on top of it; reduced motion simply stays here. */
type Pose = Readonly<{
  open: number; tuck: number; lid: number; glad: number; headTilt: number; headDrop: number; lean: number; antenna: number;
  gazeX: number; gazeY: number;
}>;
const IDLE: Pose = { open: 0, tuck: 0, lid: 0, glad: 0, headTilt: 0, headDrop: 0, lean: 0, antenna: 0, gazeX: 0, gazeY: 0 };
const POSE: Readonly<Record<BugMood, Pose>> = {
  idle: IDLE,
  walk: { ...IDLE, headTilt: -2, gazeX: 0.8 },
  fly: { ...IDLE, open: 1, tuck: 1, headTilt: -4, antenna: -20, gazeX: 1 },
  nap: { ...IDLE, lid: 1, headTilt: 11, headDrop: 5.5, antenna: 26 },
  puzzled: { ...IDLE, headTilt: -13, gazeX: -0.4, gazeY: -1.6 },
  search: { ...IDLE, headTilt: 15, headDrop: 7, lean: 3, antenna: 14, gazeX: 0.9, gazeY: 1.6 },
  cheer: { ...IDLE, glad: 1, headTilt: -7, open: 0.32, antenna: -6 },
};

const gait = (phase: number, offset: number) => {
  'worklet';
  const p = (phase + offset) % 1;
  // Two thirds of a step pushes back along the ground; the last third swings forward, lifted.
  return p < 0.6 ? 1 - (p / 0.6) * 2 : -1 + ((p - 0.6) / 0.4) * 2;
};

type Values = Readonly<Record<
  'open' | 'beat' | 'step' | 'stride' | 'tuck' | 'lid' | 'glad' | 'headTilt' | 'headDrop' | 'headReach' | 'lean' | 'antenna' | 'twitch' |
  'gazeX' | 'gazeY' | 'hop' | 'squash' | 'breath' | 'turn', SharedValue<number>>>;

function useBugValues(mood: BugMood, facing: 'left' | 'right', reduceMotion: boolean): Values {
  const pose = POSE[mood];
  const side = facing === 'left' ? -1 : 1;
  const v: Values = {
    open: useSharedValue(pose.open), beat: useSharedValue(0), step: useSharedValue(0), stride: useSharedValue(0), tuck: useSharedValue(pose.tuck),
    lid: useSharedValue(pose.lid), glad: useSharedValue(pose.glad), headTilt: useSharedValue(pose.headTilt), headDrop: useSharedValue(pose.headDrop),
    headReach: useSharedValue(0), lean: useSharedValue(pose.lean), antenna: useSharedValue(pose.antenna), twitch: useSharedValue(0),
    gazeX: useSharedValue(pose.gazeX), gazeY: useSharedValue(pose.gazeY), hop: useSharedValue(0), squash: useSharedValue(0),
    breath: useSharedValue(0), turn: useSharedValue(side),
  };

  useEffect(() => {
    const settle = (value: SharedValue<number>, to: number, preset: 'snappy' | 'lively' | 'smooth' = 'snappy') => {
      value.value = reduceMotion ? to : withSpring(to, springConfig(preset, false));
    };
    const all = Object.values(v).filter((value) => value !== v.turn);
    all.forEach(cancelAnimation);
    settle(v.open, pose.open, 'lively');
    settle(v.tuck, pose.tuck);
    settle(v.headTilt, pose.headTilt, 'lively');
    settle(v.headDrop, pose.headDrop, 'smooth');
    settle(v.lean, pose.lean, 'smooth');
    settle(v.antenna, pose.antenna, 'lively');
    settle(v.gazeX, pose.gazeX);
    settle(v.gazeY, pose.gazeY);
    for (const value of [v.headReach, v.hop, v.squash, v.twitch, v.stride, v.breath]) settle(value, 0);
    v.glad.value = pose.glad;
    v.lid.value = reduceMotion ? pose.lid : withTiming(pose.lid, timingConfig(mood === 'nap' ? 420 : 90, false));
    v.beat.value = 0;
    if (reduceMotion) return undefined;

    const tween = (to: number, duration: number, easing = Easing.inOut(Easing.quad)) => withTiming(to, timingConfig(duration, false, easing));
    const linear = Easing.linear;
    // A blink is two quick moves with a long rest, so an idle ladybug is nearly always still.
    const blink = (rest: number) => [withDelay(rest, tween(1, 70)), tween(0, 120)] as const;
    if (mood === 'idle' || mood === 'puzzled' || mood === 'search') {
      v.lid.value = withSequence(tween(0, 90), withRepeat(withSequence(...blink(2600), ...blink(3400), ...blink(120)), -1));
    }
    if (mood === 'idle') {
      v.twitch.value = withRepeat(withSequence(withDelay(3900, tween(16, 90)), tween(-7, 110), tween(9, 100), tween(0, 180)), -1);
      v.gazeX.value = withRepeat(withSequence(withDelay(4700, tween(-2.4, 160)), withDelay(900, tween(0, 200)), withDelay(2600, tween(0, 10))), -1);
    }
    if (mood === 'walk') {
      v.stride.value = withSpring(1, springConfig('snappy', false));
      v.step.value = 0;
      v.step.value = withRepeat(tween(1, 250, linear), -1);
    }
    if (mood === 'fly') {
      v.beat.value = withRepeat(withSequence(tween(1, 58), tween(0, 66)), -1);
      v.twitch.value = withRepeat(withSequence(tween(5, 150), tween(-5, 150)), -1);
    }
    if (mood === 'nap') v.breath.value = withRepeat(withSequence(withDelay(500, tween(1, 1500)), tween(0, 1700)), -1);
    if (mood === 'puzzled') {
      v.headTilt.value = withSequence(
        withSpring(-15, springConfig('lively', false)),
        withRepeat(withSequence(withDelay(1500, tween(7, 380)), withDelay(1300, tween(-14, 420))), -1),
      );
      v.gazeX.value = withRepeat(withSequence(withDelay(1700, tween(1, 200)), withDelay(1500, tween(-1.6, 200))), -1);
    }
    if (mood === 'search') {
      v.headReach.value = withRepeat(withSequence(tween(4, 420), withDelay(160, tween(-5, 620)), withDelay(140, tween(0, 340))), -1);
      v.headTilt.value = withRepeat(withSequence(tween(19, 420), withDelay(160, tween(9, 620)), withDelay(140, tween(15, 340))), -1);
      v.twitch.value = withRepeat(withSequence(tween(9, 120), tween(-6, 130), withDelay(240, tween(0, 80))), -1);
    }
    if (mood === 'cheer') {
      // Three hops with the wings flicking open, then it stands there pleased.
      // One hop: 170 up, 160 down, then 70 bent at the knees before the next.
      const hop = (wait: number) => [withDelay(wait, tween(1, 170, Easing.out(Easing.quad))), tween(0, 160, Easing.in(Easing.quad))] as const;
      v.hop.value = withSequence(...hop(80), ...hop(70), ...hop(70));
      const knees = (wait: number) => [withDelay(wait, tween(0, 90)), withDelay(240, tween(1, 45))] as const;
      v.squash.value = withSequence(tween(1, 80), ...knees(0), ...knees(25), ...knees(25), tween(0, 180));
      const flick = (wait: number) => [withDelay(wait, tween(0.75, 130)), tween(0.22, 200)] as const;
      v.open.value = withSequence(...flick(80), ...flick(70), ...flick(70), withSpring(pose.open, springConfig('lively', false)));
      v.beat.value = withRepeat(withSequence(tween(1, 60), tween(0, 66)), 9);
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
  /** Pieces mounted on this one. */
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

/** Past this the eye is drawn as a closed lid, so a blink never passes through a scowl. */
const SHUT = 0.6;
const HEAD_REACH = 44;
const HEAD_ORIGIN: Point = [NECK[0] - HEAD_REACH, NECK[1] - HEAD_REACH];
const EYES_REACH = 17;
const EYES_ORIGIN: Point = [EYES[0] - EYES_REACH, EYES[1] - EYES_REACH];

function Leg({ index, v, scale, edge }: { index: number; v: Values; scale: number; edge: number }) {
  const leg = LEGS[index];
  const motion = useAnimatedStyle(() => {
    const swing = gait(v.step.value, leg.phase) * v.stride.value;
    const lift = Math.max(0, Math.sin(((v.step.value + leg.phase) % 1 - 0.6) / 0.4 * Math.PI)) * ((v.step.value + leg.phase) % 1 > 0.6 ? 1 : 0);
    return {
      transform: [
        { translateY: (-lift * 2.6 * v.stride.value - v.tuck.value * 4.5) * scale },
        { rotate: `${leg.rest - swing * 28 + v.tuck.value * (34 + index * 2)}deg` },
        { scaleY: 1 - v.tuck.value * 0.22 },
      ],
    };
  });
  return (
    <Piece at={leg.at} reach={16} scale={scale} motion={motion}>
      <G x={leg.at[0]} y={leg.at[1]}>
        <Path d={LEG} fill={leg.far ? C.inkFar : C.ink} stroke={C.cut} strokeWidth={edge} strokeLinejoin="round" />
      </G>
    </Piece>
  );
}

function Wing({ v, scale, edge, far }: { v: Values; scale: number; edge: number; far?: boolean }) {
  const motion = useAnimatedStyle(() => {
    const open = Math.min(1, Math.max(0, v.open.value));
    const beat = v.beat.value;
    return {
      opacity: interpolate(open, [0, 0.12, 0.3], [0, 0, bug.opacity.wing]),
      transform: [
        { rotate: `${(far ? 36 : 4) * open + (beat - 0.5) * (far ? 34 : 34) * open}deg` },
        { scaleX: 0.45 + 0.55 * open },
        { scaleY: 1 - beat * 0.35 },
      ],
    };
  });
  return (
    <Piece at={WING_HINGE} reach={72} scale={scale} motion={motion}>
      <G x={WING_HINGE[0]} y={WING_HINGE[1]}>
        <Path d={WING} fill={C.wing} stroke={C.cut} strokeWidth={edge} strokeLinejoin="round" />
        <Path d={WING_VEINS} fill="none" stroke={C.wingVein} strokeWidth={1.2} strokeLinecap="round" />
      </G>
    </Piece>
  );
}

function Antenna({ v, scale, edge, at, far, bent }: { v: Values; scale: number; edge: number; at: Point; far?: boolean; bent?: boolean }) {
  const motion = useAnimatedStyle(() => ({
    transform: [{ rotate: `${v.antenna.value + v.twitch.value * (far ? -0.6 : 1) + (far ? 9 : 0)}deg` }],
  }));
  const [tipX, tipY] = bent ? ANTENNA_BENT_TIP : ANTENNA_TIP;
  const path = bent ? ANTENNA_BENT : ANTENNA;
  return (
    <Piece at={at} reach={27} origin={HEAD_ORIGIN} scale={scale} motion={motion}>
      <G x={at[0]} y={at[1]}>
        <Path d={path} fill="none" stroke={C.cut} strokeWidth={2.7 + edge * 1.5} strokeLinecap="round" strokeLinejoin="round" />
        <Circle cx={tipX} cy={tipY} r={3.4 + edge * 0.75} fill={C.cut} />
        <Path d={path} fill="none" stroke={C.ink} strokeWidth={2.7} strokeLinecap="round" strokeLinejoin="round" />
        <Circle cx={tipX} cy={tipY} r={3.4} fill={C.ink} />
      </G>
    </Piece>
  );
}

function Head({ v, mood, scale, edge }: { v: Values; mood: BugMood; scale: number; edge: number }) {
  const motion = useAnimatedStyle(() => ({
    transform: [
      { translateX: v.headReach.value * scale },
      { translateY: (v.headDrop.value + v.breath.value * 1.2) * scale },
      { rotate: `${v.headTilt.value}deg` },
    ],
  }));
  const eyes = useAnimatedStyle(() => ({
    opacity: v.lid.value > SHUT || v.glad.value > 0.5 ? 0 : 1,
    transform: [{ scaleY: Math.max(0.08, 1 - v.lid.value) }],
  }));
  const pupils = useAnimatedStyle(() => ({ transform: [{ translateX: v.gazeX.value * scale }, { translateY: v.gazeY.value * scale }] }));
  const shut = useAnimatedStyle(() => ({ opacity: v.lid.value > SHUT && v.glad.value < 0.5 ? 1 : 0 }));
  const glad = useAnimatedStyle(() => ({ opacity: v.glad.value > 0.5 ? 1 : 0 }));
  const mouth = mood === 'cheer' ? SMILE_OPEN : mood === 'puzzled' ? SMILE_OH : mood === 'nap' || mood === 'search' ? SMILE_SMALL : SMILE;
  const lids = { fill: 'none', stroke: C.eye, strokeWidth: 2.4, strokeLinecap: 'round' as const };
  return (
    <Piece at={NECK} reach={HEAD_REACH} scale={scale} motion={motion} inner={(
      <View style={{ position: 'absolute', left: 0, top: 0 }}>
        <Antenna v={v} scale={scale} edge={edge} at={[87, 37]} far bent={mood === 'puzzled'} />
        <Antenna v={v} scale={scale} edge={edge} at={[77, 36]} />
        <Piece at={NECK} reach={HEAD_REACH} origin={HEAD_ORIGIN} scale={scale}>
          <Path d={HEAD} fill={C.ink} stroke={C.cut} strokeWidth={edge} strokeLinejoin="round" />
          <Ellipse cx={72.8} cy={58.6} rx={3.8} ry={2.8} fill={C.blush} />
          <Path d={mouth} fill={mood === 'cheer' || mood === 'puzzled' ? C.tongue : 'none'} stroke={C.eye} strokeWidth={2.1} strokeLinecap="round" strokeLinejoin="round" />
        </Piece>
        <Piece at={EYES} reach={EYES_REACH} origin={HEAD_ORIGIN} scale={scale} motion={eyes} inner={(
          <Piece at={EYES} reach={EYES_REACH} origin={EYES_ORIGIN} scale={scale} motion={pupils}>
            <Circle cx={80} cy={49} r={5.4} fill={C.ink} />
            <Circle cx={82} cy={46.7} r={2} fill={C.eye} />
            <Ellipse cx={92.6} cy={48.6} rx={3.4} ry={4.8} fill={C.ink} />
            <Circle cx={93.7} cy={46.6} r={1.4} fill={C.eye} />
          </Piece>
        )}>
          <Ellipse cx={77.8} cy={48.4} rx={8.2} ry={9} fill={C.eye} />
          <Ellipse cx={91.8} cy={47.8} rx={5} ry={7.6} fill={C.eye} />
        </Piece>
        <Piece at={EYES} reach={EYES_REACH} origin={HEAD_ORIGIN} scale={scale} motion={shut}><Path d={EYES_SHUT} {...lids} /></Piece>
        <Piece at={EYES} reach={EYES_REACH} origin={HEAD_ORIGIN} scale={scale} motion={glad}><Path d={EYES_GLAD} {...lids} /></Piece>
      </View>
    )} />
  );
}

/** The folded note: tucked under the shell at the back on the ground, hanging from its legs in the air. */
const NOTE: Point = [13, 47];
function NotePiece({ v, scale, edge }: { v: Values; scale: number; edge: number }) {
  const motion = useAnimatedStyle(() => ({
    transform: [
      { translateX: v.tuck.value * 31 * scale },
      { translateY: v.tuck.value * 37 * scale },
      { rotate: `${-22 + v.tuck.value * 18 + v.twitch.value * v.tuck.value * 0.8}deg` },
    ],
  }));
  return (
    <Piece at={NOTE} reach={30} scale={scale} motion={motion}>
      <G x={NOTE[0]} y={NOTE[1]}>
        <Path d="M-20 -9 C-19 -10.6 -17 -11 -15 -11 L14 -10 L14 12 L-17 12.4 C-19.4 12.4 -20.4 11 -20.4 9 Z" fill={C.note} stroke={C.cut} strokeWidth={edge} strokeLinejoin="round" />
        <Path d="M-20 -9 L-3 3 L14 -10 L-15 -11 C-17 -11 -19 -10.6 -20 -9 Z" fill={C.noteFold} />
        <Path d="M-20.4 3.4 L-11 12.4 L-17 12.4 C-19.4 12.4 -20.4 11 -20.4 9 Z" fill={C.noteCorner} />
      </G>
    </Piece>
  );
}

export function Ladybug({ size, mood = 'idle', carrying, facing = 'right', testID }: LadybugProps) {
  const reduceMotion = useReduceMotion();
  const v = useBugValues(mood, facing, reduceMotion);
  const scale = size / WIDTH;
  const height = size * LADYBUG_RATIO;
  const edge = size < bug.edge.smallBelow ? bug.edge.small : bug.edge.regular;

  // The whole ladybug: turning round, hopping, and squashing against the ground it stands on.
  const whole = useAnimatedStyle(() => {
    const squash = v.squash.value * 0.13;
    // Never quite edge-on, so it does not blink out while it turns round.
    const turn = Math.abs(v.turn.value) < 0.16 ? (v.turn.value < 0 ? -0.16 : 0.16) : v.turn.value;
    const bob = v.stride.value * Math.abs(Math.sin(v.step.value * Math.PI * 2)) * 1.6;
    return {
      transform: [
        { translateY: (-v.hop.value * 15 - bob) * scale + height / 2 },
        { scaleX: turn * (1 + squash) },
        { scaleY: 1 - squash },
        { translateY: -height / 2 },
      ],
    };
  });
  const body = useAnimatedStyle(() => ({ transform: [{ rotate: `${v.lean.value}deg` }] }));
  const shellNear = useAnimatedStyle(() => ({
    transform: [{ rotate: `${v.open.value * 72 + v.beat.value * v.open.value * 3}deg` }, { scaleY: 1 + v.breath.value * 0.035 - v.open.value * 0.2 }],
  }));
  const shellFar = useAnimatedStyle(() => ({
    transform: [{ rotate: `${v.open.value * 106 + v.beat.value * v.open.value * 3}deg` }, { scaleY: 1 + v.breath.value * 0.035 - v.open.value * 0.1 }],
  }));

  return (
    <View testID={testID} pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants"
      style={{ width: size, height }}>
      <Reanimated.View style={[{ width: size, height }, whole]}>
        {[0, 1, 2].map((index) => <Leg key={index} index={index} v={v} scale={scale} edge={edge} />)}
        <Piece at={BODY} reach={62} scale={scale} motion={body} inner={(
          <View style={{ position: 'absolute', left: (62 - BODY[0]) * scale, top: (62 - BODY[1]) * scale }}>
            {carrying ? <NotePiece v={v} scale={scale} edge={edge} /> : null}
            <Piece at={SHELL_HINGE} reach={64} scale={scale} motion={shellFar}>
              <Path d={SHELL_FAR} fill={C.shellFar} stroke={C.cut} strokeWidth={edge} strokeLinejoin="round" />
              <Path d={SPOT_FAR} fill={C.ink} />
            </Piece>
            <Wing v={v} scale={scale} edge={edge} far />
            <Piece at={BODY} reach={44} scale={scale}>
              <Path d={BELLY} fill={C.inkFar} stroke={C.cut} strokeWidth={edge} strokeLinejoin="round" />
            </Piece>
            <Wing v={v} scale={scale} edge={edge} />
          </View>
        )} />
        {[3, 4, 5].map((index) => <Leg key={index} index={index} v={v} scale={scale} edge={edge} />)}
        <Piece at={BODY} reach={62} scale={scale} motion={body} inner={(
          <View style={{ position: 'absolute', left: (62 - BODY[0]) * scale, top: (62 - BODY[1]) * scale }}>
            <Piece at={SHELL_HINGE} reach={64} scale={scale} motion={shellNear}>
              <Path d={SHELL_NEAR} fill={C.shell} stroke={C.cut} strokeWidth={edge} strokeLinejoin="round" />
              {SPOTS_NEAR.map((d) => <Path key={d} d={d} fill={C.ink} />)}
            </Piece>
            <Piece at={BODY} reach={44} scale={scale}>
              <Path d={COLLAR} fill={C.ink} stroke={C.cut} strokeWidth={edge} strokeLinejoin="round" />
              <Path d={COLLAR_PATCH} fill={C.eye} />
            </Piece>
            <Head v={v} mood={mood} scale={scale} edge={edge} />
          </View>
        )} />
      </Reanimated.View>
    </View>
  );
}
