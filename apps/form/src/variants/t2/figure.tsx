// Chronophotography, alive: a lit figure with bands of light at the head, wrist and ankle, and the thin bright exposures
// of its last positions fanned out behind it. Standing still leaves no smear, because light only shows where it moved.
import { memo, useEffect, useId, useMemo, type ReactNode } from 'react';
import { View } from 'react-native';
import Reanimated, { Easing, ReduceMotion, useAnimatedProps, useAnimatedStyle, useDerivedValue, useSharedValue, withTiming, type SharedValue } from 'react-native-reanimated';
import Svg, { Circle, Defs, G, LinearGradient, Path, Rect, Stop } from 'react-native-svg';
import { mixPoses, sampleClip, type CompiledClip } from '../../features/shared/figure/clip';
import { celebratePose, standingClip } from '../../features/shared/figure/exercises';
import { clampAngles, contactPoint, JOINTS, solveRig } from '../../features/shared/figure/rig';
import { useApp } from '../lab/app';
import { movement, type MoveId } from '../lab/data';
import { clipOf, RIG_BOX, RIG_PAINT_ORDER, RIG_PARTS, useFigure, type FigureMode } from '../lab/figure';
import { figure, figureStyles } from './figure.tokens';

const AnimatedPath = Reanimated.createAnimatedComponent(Path);
const PELVIS = 0, TORSO = 1, HEAD = 2, HAND = 5, HAND_FAR = 8;
/** Where the fingers close, measured from the wrist. */
const GRIP = [0.5, 6] as const;

/* ---------------- how a movement is loaded ---------------- */

type Hold = 'chest' | 'ends' | 'bar' | null;
/** `chest`: one weight held upright in both hands. `ends`: seen end-on, one in each hand. `bar`: seen from the side in one hand. */
const HOLD: Partial<Record<MoveId, Hold>> = { squat: 'chest', press: 'ends', hinge: 'ends', curl: 'ends', overhead: 'ends', row: 'bar', split: 'bar', calf: 'bar' };
const ARMS = (['shoulderNear', 'elbowNear', 'wristNear', 'shoulderFar', 'elbowFar', 'wristFar'] as const).map((joint) => JOINTS.indexOf(joint));
/** A weight at the chest folds both arms in front of the body for the whole movement. */
const AT_CHEST = [20, 136, 0, 14, 140, 0] as const;
function hugged(angles: readonly number[], chest: boolean): number[] {
  'worklet';
  if (!chest) return [...angles];
  const out = [...angles];
  for (let i = 0; i < ARMS.length; i += 1) out[ARMS[i]] = AT_CHEST[i];
  return out;
}

/* ---------------- the body, part by part ---------------- */

const near = figure.near;
const far = figure.far;
type Ids = { torso: string; leg: string; arm: string };

/** One part in its own rest-pose space (hip at the origin). Drawn by this design; only the pivots are shared. */
function Part({ index, ids, glow = true }: { index: number; ids: Ids; glow?: boolean }): ReactNode {
  const side = RIG_PARTS[index].side === 'far' ? far : near;
  const isFar = side === far;
  switch (RIG_PARTS[index].id) {
    case 'pelvis': return <Path d="M-11.500 -10 C-4 -8 5 -8 12 -10 C14.500 -2 14 6 10 11 C3 13.500 -4 13.500 -9.500 11 C-14.500 7 -15 -2 -11.500 -10 Z" fill={`url(#${ids.leg})`} />;
    case 'torso': return <Path d="M-11.500 -4 C-12.500 -16 -15 -30 -14 -46 C-13 -56 -8 -61.500 -1.500 -62 C6 -62.500 11.500 -58 13.200 -49 C14.600 -38 13 -20 12.300 -4 C5 -1 -5 -1 -11.500 -4 Z" fill={`url(#${ids.torso})`} />;
    case 'head': return (
      <>
        <Path d="M-5 -50 C-4.600 -55 -5.600 -60 -6 -64 L6 -62 C5 -58 5.400 -54 6 -50 C2 -47 -2 -47 -5 -50 Z" fill={near.skinShade} />
        <Path d="M-11.500 -74 C-11.500 -83 -5 -88 2 -88 C9 -88 13.400 -83 13.500 -77 L13.600 -74.500 C14.200 -72.700 16.600 -70.800 16 -69.700 C15.500 -68.900 14 -69.200 14 -68.300 C14 -66.500 13.800 -64.800 12.600 -63.200 C11 -61 7 -60.200 3.500 -60.600 C-4.500 -61.200 -11.500 -65.500 -11.500 -74 Z" fill={near.skin} />
        <Path d="M-12.800 -71 C-16.500 -84 -7.500 -92.500 3 -92 C12 -91.500 16 -85.500 14.300 -79.800 C9.500 -82.200 4.500 -81.300 0.500 -78.600 C-1.600 -76.500 -2.400 -74 -2.800 -71.500 C-3.400 -67.500 -5 -64.800 -8 -64.400 C-10.800 -64.600 -12.200 -67.600 -12.800 -71 Z" fill={figure.hair} />
        <Path d="M-6 -88 C-1 -91 7 -90.800 11.500 -87" stroke={figure.hairLight} strokeWidth={2} strokeLinecap="round" fill="none" />
        <Circle cx={0.200} cy={-71.800} r={2.700} fill={figure.ear} />
        <Path d="M9.800 -73.800 C10.300 -74.700 11.400 -74.700 11.800 -73.800" stroke={figure.brow} strokeWidth={1.300} strokeLinecap="round" fill="none" />
        <Path d="M-13.400 -78.500 C-5 -83.500 6 -84 14.400 -80.300 L14 -76.600 C6 -80 -4.500 -79.400 -13.400 -74.500 Z" fill={figure.light} />
      </>
    );
    case 'upperArmNear': case 'upperArmFar': return (
      <>
        <Path d="M-5.400 -40 C-5.800 -32 -5.400 -24 -4.900 -17 C-2 -14.600 2 -14.600 5 -17 C5.800 -25 6 -33 5.800 -40 Z" fill={side.skin} />
        <Path d="M-7.400 -53 C-8.200 -45 -7.800 -38 -7 -31.500 C-2.500 -29.800 2.500 -29.800 6.900 -31.500 C7.800 -39 8.200 -46 7.300 -53 C5.500 -60.500 -5.500 -60.500 -7.400 -53 Z" fill={isFar ? far.shirt : `url(#${ids.arm})`} />
      </>
    );
    case 'forearmNear': case 'forearmFar': return (
      <>
        <Path d="M-4.900 -19 C-3.500 -23.500 3.500 -23.500 5 -19 C5.800 -9 4.600 3 3.700 13 L-3.500 13 C-4.600 3 -5.700 -9 -4.900 -19 Z" fill={side.skin} />
        <Rect x={-4.700} y={5} width={9.200} height={4.600} rx={2.200} fill={isFar ? far.shoe : figure.light} />
      </>
    );
    case 'handNear': case 'handFar': return <Path d="M-3.700 10.500 C-5.800 14 -5.800 19.500 -3.600 23.500 C-2.200 26 1.600 26 3 23.400 C4.200 21.200 4.700 18.600 4.700 16.200 L6.900 18.900 C8 20.100 9.500 18.700 8.700 17.200 C7.600 14.700 5.900 12.200 3.800 10.500 Z" fill={side.skin} />;
    case 'thighNear': case 'thighFar': return <Path d="M-10 -3 C-12 12 -10.200 33 -7.800 49 C-5 55.500 5 55.500 7.700 49 C9.600 34 12 14 10.600 -3 C7 -9.500 -7 -9.500 -10 -3 Z" fill={isFar ? far.trousers : `url(#${ids.leg})`} />;
    case 'shinNear': case 'shinFar': return (
      <>
        <Path d="M-7.500 47 C-10.200 57 -9.200 68 -5.800 79 L-5 92 L5 92 C5.600 79 7 63 7.500 47 C4.500 41.500 -4.500 41.500 -7.500 47 Z" fill={isFar ? far.trousers : `url(#${ids.leg})`} />
        {glow ? <Rect x={-5.700} y={82.500} width={11.200} height={3.600} rx={1.700} fill={isFar ? far.shoe : figure.light} /> : null}
      </>
    );
    default: return (
      <>
        <Path d="M-6.600 87 C-3 85.600 2.500 85.600 5.600 87 C8 90.800 15 91.200 20.500 93 C25.500 94.700 26.500 98 25 98 L-7.500 98 C-9.200 94.500 -8.600 90 -6.600 87 Z" fill={side.shoe} />
        <Path d="M-8.400 95.200 L25.900 95.200 C26.500 97 26 98.300 24.600 98.300 L-7.400 98.300 C-8.800 98.300 -8.900 96.600 -8.400 95.200 Z" fill={side.sole} />
      </>
    );
  }
}

/** The lamp stands in front of the figure and a little above it, so each part is brighter toward the front. */
function Lamp({ ids }: { ids: Ids }) {
  const ramp = (id: string, from: string, to: string, x: number) => (
    <LinearGradient id={id} gradientUnits="userSpaceOnUse" x1={-x} y1={0} x2={x} y2={0}><Stop offset={0} stopColor={from} /><Stop offset={0.72} stopColor={to} /></LinearGradient>
  );
  return <Defs>{ramp(ids.torso, near.shirtShade, near.shirt, 13)}{ramp(ids.leg, near.trousersShade, near.trousers, 10)}{ramp(ids.arm, near.shirtShade, near.shirt, 9)}</Defs>;
}

/** A weight drawn round its own centre: a side view of the whole dumbbell, or its near plate seen end-on. */
function Dumbbell({ endOn }: { endOn: boolean }) {
  if (endOn) return <><Circle cx={0} cy={0} r={11.500} fill={figure.ironShade} /><Circle cx={0.800} cy={-0.800} r={9.800} fill={figure.iron} /><Circle cx={0} cy={0} r={3.400} fill={figure.ironCore} /></>;
  return (
    <>
      <Rect x={-10} y={-2.200} width={20} height={4.400} rx={2.200} fill={figure.bar} />
      {[-1, 1].map((end) => (
        <G key={end}>
          <Rect x={end < 0 ? -15.500 : 8.500} y={-10} width={7} height={20} rx={3.400} fill={figure.iron} />
          <Rect x={end < 0 ? -19.500 : 14.500} y={-7.500} width={5} height={15} rx={2.400} fill={figure.ironShade} />
        </G>
      ))}
    </>
  );
}

function useIds(): Ids {
  const base = useId().replace(/[^a-zA-Z0-9]/g, '');
  return useMemo(() => ({ torso: `t2t${base}`, leg: `t2l${base}`, arm: `t2a${base}` }), [base]);
}

/** Movements done lying down or on the hands. Their floor sits higher, so the figure keeps to the wide part of a circle. */
const LOW: ReadonlySet<MoveId> = new Set<MoveId>(['press', 'bridge', 'deadbug', 'plank', 'pushup']);
export const raisedBy = (move: MoveId, size: number): number => (LOW.has(move) ? size * figure.lowRise : 0);

/* ---------------- drawings ---------------- */

/** The weight goes in the hand: behind the fingers for a bar, in front of the body and under the near arm at the chest. */
const weightAt = (hold: Hold, index: number): 'end' | 'bar' | null => (hold === 'ends' && (index === HAND || index === HAND_FAR) ? 'end' : hold === 'bar' && index === HAND ? 'bar' : null);
const upright = (move: MoveId, weight: boolean): Hold => (weight ? HOLD[move] ?? null : null);

/** `fit` closes in on a still figure so it fills its frame: for marks and other small places. */
export type FigureProps = { move: MoveId; size: number; mode?: FigureMode; weight?: boolean; trail?: boolean; fit?: boolean };
/** Still figures are one light drawing, so a screen can carry a whole line-up of them. */
export function Figure(props: FigureProps) {
  const label = `${movement(props.move).name}, shown by a ${props.mode === 'still' ? 'still' : 'moving'} figure`;
  return (
    <View accessible accessibilityRole="image" accessibilityLabel={label} style={{ width: props.size, height: props.size }}>
      {props.mode === 'still' ? <Still {...props} /> : <Moving {...props} />}
    </View>
  );
}

/** The furthest points of each part, enough to frame a pose. */
const EDGES = [[HEAD, 0, -36], [HEAD, 16, -14], [HEAD, -14, -20], [HAND, 0, 14], [HAND_FAR, 0, 14], [11, 25, 6], [11, -9, 6], [14, 25, 6], [14, -9, 6], [PELVIS, -14, 0], [PELVIS, 13, 0], [10, 7, 0], [4, 0, 0]] as const;
function frame(solved: readonly number[], hold: Hold): string {
  const points = EDGES.map(([part, x, y]) => contactPoint(solved, part, [x, y]));
  const extra = hold ? 9 : 2;
  const xs = points.map(([x]) => x);
  const ys = points.map(([, y]) => y);
  const x0 = Math.min(...xs) - extra, x1 = Math.max(...xs) + extra, y0 = Math.min(...ys) - extra, y1 = Math.max(...ys) + 2;
  const side = Math.max(x1 - x0, y1 - y0);
  return `${(x0 + x1 - side) / 2} ${(y0 + y1 - side) / 2} ${side} ${side}`;
}

const Still = memo(function Still({ move, size, weight = false, fit = false }: FigureProps) {
  const hold = upright(move, weight);
  const solved = useMemo(() => {
    const clip = clipOf(move);
    return solveRig(clampAngles(hugged(clip.keys[clip.keyPoseIndex], hold === 'chest')), clip.anchor, clip.at);
  }, [move, hold]);
  // Weights overhead reach past the usual box.
  const room = move === 'overhead' ? 16 : 0;
  return <Svg pointerEvents="none" width={size} height={size} viewBox={fit ? frame(solved, hold) : `${-room / 2} ${-room} ${RIG_BOX.width + room} ${RIG_BOX.height + room}`}><Body solved={solved} hold={hold} /></Svg>;
});

/** The whole figure at one moment, inside someone else's Svg. */
function Body({ solved, hold = null }: { solved: readonly number[]; hold?: Hold }) {
  const ids = useIds();
  const place = (index: number) => `translate(${solved[index * 3]} ${solved[index * 3 + 1]}) rotate(${solved[index * 3 + 2]}) translate(${-RIG_PARTS[index].pivot[0]} ${-RIG_PARTS[index].pivot[1]})`;
  const chest = hold === 'chest' ? contactPoint(solved, HAND, GRIP) : null;
  return (
    <>
      <Lamp ids={ids} />
      {RIG_PAINT_ORDER.map((index) => (
        <G key={index}>
          {index === 3 && chest ? <G transform={`translate(${chest[0] + 2} ${chest[1]}) rotate(${solved[TORSO * 3 + 2] + 90})`}><Dumbbell endOn={false} /></G> : null}
          <G transform={place(index)}>
            {weightAt(hold, index) === 'bar' ? <G transform="translate(0.500 18)"><Dumbbell endOn={false} /></G> : null}
            <Part index={index} ids={ids} />
            {weightAt(hold, index) === 'end' ? <G transform="translate(0.500 18)"><Dumbbell endOn /></G> : null}
          </G>
        </G>
      ))}
    </>
  );
}

function Moving({ move, size, mode = 'loop', weight = false, trail = true }: FigureProps) {
  const { reduceMotion } = useApp();
  const live = useFigure(move, mode, reduceMotion);
  const { clip, phase } = live;
  const hold = mode === 'celebrate' ? null : upright(move, weight);
  const chest = hold === 'chest';
  const looping = mode === 'loop' && !reduceMotion;
  const base = live.solved;
  const solved = useDerivedValue(() => {
    if (!chest) return base.value;
    return solveRig(clampAngles(hugged(looping ? sampleClip(clip, phase.value) : clip.keys[clip.keyPoseIndex], true)), clip.anchor, clip.at);
  }, [chest, looping, clip]);
  const scale = size / RIG_BOX.width;
  const ids = useIds();
  const showTrail = trail && looping && size >= figure.trailFrom;
  return (
    <>
      {showTrail ? <Trail clip={clip} phase={phase} chest={chest} size={size} /> : null}
      {RIG_PAINT_ORDER.map((index) => (
        <Piece key={index} index={index} scale={scale} solved={solved} hold={weightAt(hold, index)} chest={chest && index === 3} ids={ids} />
      ))}
    </>
  );
}

function Piece({ index, scale, solved, hold, chest, ids }: { index: number; scale: number; solved: Readonly<SharedValue<number[]>>; hold: 'end' | 'bar' | null; chest: boolean; ids: Ids }) {
  const [px, py] = RIG_PARTS[index].pivot;
  const reach = RIG_PARTS[index].reach + (hold ? 12 : 8);
  const at = useAnimatedStyle(() => ({
    transform: [{ translateX: (solved.value[index * 3] - px) * scale }, { translateY: (solved.value[index * 3 + 1] - py) * scale }, { rotate: `${solved.value[index * 3 + 2]}deg` }],
  }));
  const box = reach * 2 * scale;
  const own: Ids = { torso: `${ids.torso}${index}`, leg: `${ids.leg}${index}`, arm: `${ids.arm}${index}` };
  return (
    <>
      {chest ? <ChestWeight scale={scale} solved={solved} /> : null}
      <Reanimated.View pointerEvents="none" style={[figureStyles.layer, { left: (px - reach) * scale, top: (py - reach) * scale, width: box, height: box }, at]}>
        <Svg width={box} height={box} viewBox={`${px - reach} ${py - reach} ${reach * 2} ${reach * 2}`}>
          <Lamp ids={own} />
          {hold === 'bar' ? <G transform="translate(0.500 18)"><Dumbbell endOn={false} /></G> : null}
          <Part index={index} ids={own} />
          {hold === 'end' ? <G transform="translate(0.500 18)"><Dumbbell endOn /></G> : null}
        </Svg>
      </Reanimated.View>
    </>
  );
}
const CHEST_BOX = 24;
function ChestWeight({ scale, solved }: { scale: number; solved: Readonly<SharedValue<number[]>> }) {
  const at = useAnimatedStyle(() => {
    const [x, y] = contactPoint(solved.value, HAND, GRIP);
    return { transform: [{ translateX: (x + 2 - CHEST_BOX) * scale }, { translateY: (y - CHEST_BOX) * scale }, { rotate: `${solved.value[TORSO * 3 + 2] + 90}deg` }] };
  });
  const box = CHEST_BOX * 2 * scale;
  return (
    <Reanimated.View pointerEvents="none" style={[figureStyles.layer, { width: box, height: box }, at]}>
      <Svg width={box} height={box} viewBox={`${-CHEST_BOX} ${-CHEST_BOX} ${CHEST_BOX * 2} ${CHEST_BOX * 2}`}><Dumbbell endOn={false} /></Svg>
    </Reanimated.View>
  );
}

/* ---------------- the light left behind ---------------- */

const SAMPLES = 90;
/** Head centre, neck, hip, shoulder, elbow, grip, knee, ankle: what a band of light would draw. */
const TRACED = [[HEAD, 1, -18], [HEAD, 0, 0], [PELVIS, 0, 2], [3, 0, 0], [4, 0, 0], [HAND, 0.5, 6], [10, 0, 0], [11, 0, 0]] as const;
const STRIDE = TRACED.length * 2;
/** The whole loop measured once, so a frame only reads and blends numbers. */
function measure(clip: CompiledClip, chest: boolean): number[] {
  const out: number[] = [];
  for (let s = 0; s < SAMPLES; s += 1) {
    const solved = solveRig(clampAngles(hugged(sampleClip(clip, s / SAMPLES), chest)), clip.anchor, clip.at);
    for (const [part, x, y] of TRACED) out.push(...contactPoint(solved, part, [x, y]));
  }
  return out;
}
function readAt(track: readonly number[], phase: number): number[] {
  'worklet';
  const at = (((phase % 1) + 1) % 1) * SAMPLES;
  const a = Math.floor(at) % SAMPLES;
  const b = (a + 1) % SAMPLES;
  const f = at - Math.floor(at);
  const out: number[] = [];
  for (let i = 0; i < STRIDE; i += 1) out.push(track[a * STRIDE + i] * (1 - f) + track[b * STRIDE + i] * f);
  return out;
}
function linesOf(p: readonly number[]): string {
  'worklet';
  const n = (i: number) => Math.round(p[i] * 10) / 10;
  const r = 10.5;
  return `M${n(0) - r} ${n(1)}a${r} ${r} 0 1 0 ${r * 2} 0a${r} ${r} 0 1 0 ${-r * 2} 0M${n(2)} ${n(3)}L${n(4)} ${n(5)}L${n(12)} ${n(13)}L${n(14)} ${n(15)}M${n(6)} ${n(7)}L${n(8)} ${n(9)}L${n(10)} ${n(11)}`;
}
function Trail({ clip, phase, chest, size }: { clip: CompiledClip; phase: SharedValue<number>; chest: boolean; size: number }) {
  const track = useMemo(() => measure(clip, chest), [clip, chest]);
  return (
    <Svg pointerEvents="none" width={size} height={size} viewBox={`0 0 ${RIG_BOX.width} ${RIG_BOX.height}`} style={figureStyles.layer}>
      {figure.exposures.map((pair, i) => <Exposure key={pair[0]} track={track} phase={phase} pair={pair} opacity={figure.exposureOpacity[i]} />).reverse()}
    </Svg>
  );
}
/** Two exposures in one layer. How bright they are follows how far the body has moved since. */
function Exposure({ track, phase, pair, opacity }: { track: readonly number[]; phase: SharedValue<number>; pair: readonly [number, number]; opacity: number }) {
  const line = useDerivedValue(() => {
    const now = readAt(track, phase.value);
    const a = readAt(track, phase.value - pair[0]);
    const b = readAt(track, phase.value - pair[1]);
    let travel = 0;
    for (let i = 0; i < STRIDE; i += 1) travel += Math.abs(now[i] - b[i]);
    return { d: linesOf(a) + linesOf(b), lit: Math.min(1, travel / figure.litAt) };
  }, [track]);
  const core = useAnimatedProps(() => ({ d: line.value.d, strokeOpacity: opacity * line.value.lit }));
  const glow = useAnimatedProps(() => ({ d: line.value.d, strokeOpacity: figure.glowOpacity * line.value.lit * opacity * 1.6 }));
  return (
    <>
      <AnimatedPath animatedProps={glow} stroke={figure.light} strokeWidth={figure.glowWidth} strokeLinecap="round" strokeLinejoin="round" fill="none" />
      <AnimatedPath animatedProps={core} stroke={figure.trailHot} strokeWidth={figure.exposureWidth} strokeLinecap="round" strokeLinejoin="round" fill="none" />
    </>
  );
}

/* ---------------- after-images ---------------- */

/** One exposure as a flat shape of light: the figure's own outline, all in one colour. */
export const Exposed = memo(function Exposed({ solved, size, color }: { solved: readonly number[]; size: number; color: string }) {
  return (
    <Svg pointerEvents="none" width={size} height={size} viewBox={`0 0 ${RIG_BOX.width} ${RIG_BOX.height}`}>
      {RIG_PAINT_ORDER.map((index) => (
        <G key={index} transform={`translate(${solved[index * 3]} ${solved[index * 3 + 1]}) rotate(${solved[index * 3 + 2]}) translate(${-RIG_PARTS[index].pivot[0]} ${-RIG_PARTS[index].pivot[1]})`}>
          <Path d={index === HEAD ? HEAD_SHAPE : RIG_PARTS[index].path} fill={color} />
        </G>
      ))}
    </Svg>
  );
});
const HEAD_SHAPE = 'M-5 -50 L-5.500 -61 C-15 -66 -16 -84 -6 -90 C4 -95 16 -89 14.500 -79 C15 -76 16.600 -71 16 -69.700 C14 -68 14.500 -60.500 6 -60.500 L6 -50 Z';

/** The clearest moment of a movement, as numbers an `Exposed` can draw. */
export function keyPose(move: MoveId, weight = false): number[] {
  const clip = clipOf(move);
  return solveRig(clampAngles(hugged(clip.keys[clip.keyPoseIndex], upright(move, weight) === 'chest')), clip.anchor, clip.at);
}
/** Standing with the arms partly raised: 0 is at the sides, 1 is the finish pose. */
export function cheerPose(lift: number): number[] {
  return solveRig(clampAngles(mixPoses(standingClip.keys[0], celebratePose, lift)), standingClip.anchor, standingClip.at);
}

/** The set just finished, flung outward as a burst of light. Plays once each time `beat` goes up; nothing under Reduce Motion. */
export function AfterImages({ beat, move, weight, size }: { beat: number; move: MoveId; weight: boolean; size: number }) {
  const { reduceMotion } = useApp();
  const p = useSharedValue(1);
  const seen = useSharedValue(beat);
  const solved = useMemo(() => keyPose(move, weight), [move, weight]);
  useEffect(() => {
    if (reduceMotion || beat === seen.value) return;
    seen.value = beat;
    p.value = 0;
    p.value = withTiming(1, { duration: figure.burstMs, easing: Easing.out(Easing.cubic), reduceMotion: ReduceMotion.Never });
  }, [beat, reduceMotion, p, seen]);
  if (reduceMotion) return null;
  return (
    <View pointerEvents="none" aria-hidden style={[figureStyles.layer, figureStyles.burst]}>
      {figure.burst.map((step) => <Flung key={step} step={step} p={p} solved={solved} size={size} />)}
    </View>
  );
}
function Flung({ step, p, solved, size }: { step: number; p: SharedValue<number>; solved: readonly number[]; size: number }) {
  const far = Math.abs(step);
  const style = useAnimatedStyle(() => ({
    opacity: p.value >= 1 ? 0 : (1 - p.value) * (0.85 / far),
    transform: [{ translateX: step * p.value * size * 0.17 }, { translateY: -p.value * far * size * 0.012 }, { scale: 1 + p.value * far * 0.035 }],
  }));
  return <Reanimated.View style={[figureStyles.flung, style]}><Exposed solved={solved} size={size} color={far > 2 ? figure.light : figure.trailHot} /></Reanimated.View>;
}
/** The figure standing with its arms part-way up, drawn in full. Decorative: whoever shows it says what it means. */
export const Stand = memo(function Stand({ size, lift = 0 }: { size: number; lift?: number }) {
  const solved = useMemo(() => cheerPose(lift), [lift]);
  return <View aria-hidden pointerEvents="none"><Svg width={size} height={size} viewBox={`0 0 ${RIG_BOX.width} ${RIG_BOX.height}`}><Body solved={solved} /></Svg></View>;
});
