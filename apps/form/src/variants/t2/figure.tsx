// Chronophotography, alive: a lit figure with one light at the temple and bands at wrist and ankle, and the thin bright
// exposures of its last positions behind it. Standing still leaves no smear, because light only shows where it moved.
import { memo, useEffect, useId, useMemo, type ReactNode } from 'react';
import { View } from 'react-native';
import Reanimated, {
  cancelAnimation, Easing, ReduceMotion, useAnimatedProps, useAnimatedStyle, useDerivedValue, useSharedValue, withDelay, withSequence, withTiming, type SharedValue,
} from 'react-native-reanimated';
import Svg, { Circle, Defs, Ellipse, G, LinearGradient, Path, Rect, Stop } from 'react-native-svg';
import { mixPoses, sampleClip, type CompiledClip } from '../../features/shared/figure/clip';
import { clampAngles, contactPoint, JOINTS, solveRig } from '../../features/shared/figure/rig';
import { useApp } from '../lab/app';
import { movement, type MoveId } from '../lab/data';
import { clipOf, RIG_BOX, RIG_PAINT_ORDER, RIG_PARTS, useFigure, type FigureMode } from '../lab/figure';
import { figure, figureStyles } from './figure.tokens';

const AnimatedPath = Reanimated.createAnimatedComponent(Path);
const PELVIS = 0, TORSO = 1, HEAD = 2, HAND = 5, HAND_FAR = 8;
/** The head is drawn a little larger than it stands, and set down on the neck at an adult's proportion. */
const HEAD_FIT = 'translate(1 -60.500) scale(0.890) translate(-1 60.500)';
const PIVOT_Y = -56;
/** The light at the temple, from the head's pivot. */
const TEMPLE = [3.700, -20.400] as const;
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
        <G transform={HEAD_FIT}>
          <Path d="M-10.500 -73 C-10.500 -83 -4.500 -88 2 -88 C8.500 -88 13 -84 13.300 -78 L13.500 -75 C14.100 -73 16.200 -71.200 15.700 -70.200 C15.200 -69.400 13.900 -69.600 13.900 -68.700 C14 -66.800 13.900 -64.700 12.800 -63 C11.200 -60.600 6.500 -60 2.800 -60.800 C-4.500 -62.200 -10.500 -65.500 -10.500 -73 Z" fill={near.skin} />
          <Path d="M-9.800 -65.400 C-13.200 -71 -14.300 -79.500 -10.200 -86 C-6.200 -92 2.200 -94 8.600 -91.800 C13 -90.300 15 -86.400 13.800 -82.600 C11.600 -84.600 8.600 -84.900 6 -83.600 C3.600 -82.300 3 -80 2.500 -77.300 C2.200 -75.300 1.500 -73.800 0.300 -73.600 C-0.900 -76.400 -4.300 -76.200 -4.700 -73 C-5 -70.200 -5.900 -67.500 -7 -65.600 C-7.900 -64.500 -9.100 -64.500 -9.800 -65.400 Z" fill={figure.hair} />
          <Path d="M2.900 -80.600 C2.700 -78 2.200 -75.300 0.700 -73.900 C-0.200 -75.700 -1.500 -76.200 -2.700 -75.600 C-2.200 -78.600 -0.200 -81 2.900 -80.600 Z M-11.900 -73.600 C-11.500 -70.400 -10.700 -67.600 -9.700 -65.700 C-8.700 -64.600 -7.600 -65 -7 -65.800 C-6.200 -67.200 -5.500 -69 -5.100 -71 C-7.300 -70.600 -10 -71.400 -11.900 -73.600 Z" fill={figure.grey} fillOpacity={0.75} />
          <Path d="M-9.300 -83.500 C-5.500 -89.500 1.500 -91.200 8.500 -89.300 M-10.800 -78.500 C-9.300 -83 -6 -86 -1 -87 M4 -86 C6.500 -87.200 9 -87.300 11.400 -86.300" stroke={figure.hairLight} strokeWidth={1.300} strokeLinecap="round" fill="none" />
          <Path d="M-0.400 -73.400 C-1.200 -75 -3.600 -74.700 -3.700 -72.400 C-3.800 -70.600 -2.500 -69.200 -1.300 -69.600" stroke={near.skinShade} strokeWidth={1.300} strokeLinecap="round" fill="none" />
          <Path d="M8.300 -79.300 C9.700 -80.300 11.500 -80.300 12.700 -79.500" stroke={figure.brow} strokeWidth={1.200} strokeLinecap="round" fill="none" />
          <Path d="M8.900 -75.600 C9.900 -76.500 11.500 -76.500 12.300 -75.800" stroke={figure.eye} strokeWidth={0.900} strokeLinecap="round" fill="none" />
          <Ellipse cx={10.800} cy={-74.900} rx={0.950} ry={1.150} fill={figure.eye} />
          <Path d="M9.700 -65.300 C10.900 -64.800 12.200 -65 13.100 -65.700" stroke={figure.crease} strokeWidth={0.950} strokeLinecap="round" fill="none" />
        </G>
        {glow ? <><Circle cx={TEMPLE[0]} cy={TEMPLE[1] + PIVOT_Y} r={3} fill={figure.light} fillOpacity={figure.templeGlow} /><Circle cx={TEMPLE[0]} cy={TEMPLE[1] + PIVOT_Y} r={1.450} fill={figure.light} /></> : null}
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

/** A dark iron weight round its own centre: the whole dumbbell from the side, or its near plate seen end-on. The peach is its edge. */
function Dumbbell({ endOn, bold = false }: { endOn: boolean; bold?: boolean }) {
  const edge = bold ? figure.edgeBold : figure.edgeFine;
  if (endOn) return <><Circle cx={0} cy={0} r={11.200 - edge / 2} fill={figure.iron} stroke={figure.edge} strokeWidth={edge} /><Circle cx={0} cy={0} r={6} fill={figure.ironFace} /><Circle cx={0} cy={0} r={2.400} fill={figure.ironCore} /></>;
  return (
    <>
      <Rect x={-18.500} y={-1.700} width={37} height={3.400} rx={1.700} fill={figure.bar} />
      {[-1, 1].map((end) => (
        <G key={end} transform={`scale(${end} 1)`}>
          <Rect x={13.500} y={-7.500} width={5} height={15} rx={1.600} fill={figure.ironFace} />
          <Rect x={8.500 + edge / 2} y={-11 + edge / 2} width={6.500 - edge / 3} height={22 - edge} rx={2} fill={figure.iron} stroke={figure.edge} strokeWidth={edge} />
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

/** `fit` fills a round mark with a still figure: give it the mark's whole size. `close` comes in on what the movement is about, for the smallest. */
export type FigureProps = { move: MoveId; size: number; mode?: FigureMode; weight?: boolean; trail?: boolean; fit?: boolean | 'close' };
/** Still figures are one light drawing, so a screen can carry a whole line-up of them. */
export function Figure(props: FigureProps) {
  // Every celebration in this design is the same quiet one.
  if (props.mode === 'celebrate') return <Rise size={props.size} go />;
  const label = `${movement(props.move).name}, shown by a ${props.mode === 'still' ? 'still' : 'moving'} figure`;
  return (
    <View accessible accessibilityRole="image" accessibilityLabel={label} style={{ width: props.size, height: props.size }}>
      {props.mode === 'still' ? <Still {...props} /> : <Moving {...props} />}
    </View>
  );
}

/** The furthest points of each part, enough to frame a pose. */
const EDGES = [[HEAD, 0, -33], [HEAD, 14, -14], [HEAD, -12, -20], [HAND, 0, 14], [HAND_FAR, 0, 14], [11, 25, 6], [11, -9, 6], [14, 25, 6], [14, -9, 6], [PELVIS, -14, 0], [PELVIS, 13, 0], [10, 7, 0], [4, 0, 0]] as const;
/**
 * In a small round mark a whole standing person says little, so each movement comes in close on what it is about: a point
 * on the body and how much round it to show, in rig units. The rest are shown whole.
 */
const CLOSE: Partial<Record<MoveId, readonly [part: number, x: number, y: number, side: number]>> = {
  squat: [PELVIS, 16, -14, 146], press: [TORSO, -40, -36, 142], row: [TORSO, 14, -14, 134], hinge: [PELVIS, 24, 22, 146], calf: [10, 8, 26, 104], curl: [TORSO, 10, -34, 104], overhead: [TORSO, 2, -72, 128],
};
function frame(solved: readonly number[], close: (typeof CLOSE)[MoveId]): string {
  if (close) {
    const [x, y] = [solved[close[0] * 3] + close[1], solved[close[0] * 3 + 1] + close[2]];
    return `${x - close[3] / 2} ${y - close[3] / 2} ${close[3]} ${close[3]}`;
  }
  const points = EDGES.map(([part, x, y]) => contactPoint(solved, part, [x, y]));
  const xs = points.map(([x]) => x);
  const ys = points.map(([, y]) => y);
  const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
  // Room for the corners a circle cuts off.
  const side = Math.max(x1 - x0, y1 - y0) * 1.14;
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
  return <Svg pointerEvents="none" width={size} height={size} viewBox={fit ? frame(solved, fit === 'close' ? CLOSE[move] : undefined) : `${-room / 2} ${-room} ${RIG_BOX.width + room} ${RIG_BOX.height + room}`}><Body solved={solved} hold={hold} bold={size < figure.boldBelow} /></Svg>;
});

/** The whole figure at one moment, inside someone else's Svg. */
function Body({ solved, hold = null, bold = false }: { solved: readonly number[]; hold?: Hold; bold?: boolean }) {
  const ids = useIds();
  const place = (index: number) => `translate(${solved[index * 3]} ${solved[index * 3 + 1]}) rotate(${solved[index * 3 + 2]}) translate(${-RIG_PARTS[index].pivot[0]} ${-RIG_PARTS[index].pivot[1]})`;
  const chest = hold === 'chest' ? contactPoint(solved, HAND, GRIP) : null;
  return (
    <>
      <Lamp ids={ids} />
      {RIG_PAINT_ORDER.map((index) => (
        <G key={index}>
          {index === 3 && chest ? <G transform={`translate(${chest[0] + 2} ${chest[1]}) rotate(${solved[TORSO * 3 + 2] + 90})`}><Dumbbell endOn={false} bold={bold} /></G> : null}
          <G transform={place(index)}>
            {weightAt(hold, index) === 'bar' ? <G transform="translate(0.500 18)"><Dumbbell endOn={false} bold={bold} /></G> : null}
            <Part index={index} ids={ids} />
            {weightAt(hold, index) === 'end' ? <G transform="translate(0.500 18)"><Dumbbell endOn bold={bold} /></G> : null}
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
/** Temple, neck, hip, shoulder, elbow, grip, knee, ankle: what a band of light would draw. */
const TRACED = [[HEAD, TEMPLE[0], TEMPLE[1]], [HEAD, 0, 0], [PELVIS, 0, 2], [3, 0, 0], [4, 0, 0], [HAND, 0.5, 6], [10, 0, 0], [11, 0, 0]] as const;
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
  return `M${n(0)} ${n(1)}h0.1M${n(2)} ${n(3)}L${n(4)} ${n(5)}L${n(12)} ${n(13)}L${n(14)} ${n(15)}M${n(6)} ${n(7)}L${n(8)} ${n(9)}L${n(10)} ${n(11)}`;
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

/* ---------------- light at the end of a set, and at the end of the workout ---------------- */

/** One position as the light would draw it: temple, back and leg, and the arm in front. */
export function lightLine(solved: readonly number[]): string {
  return linesOf(TRACED.flatMap(([part, x, y]) => contactPoint(solved, part, [x, y])));
}
/** The clearest moment of a movement, ready to draw. */
export function keyPose(move: MoveId, weight = false): number[] {
  const clip = clipOf(move);
  return solveRig(clampAngles(hugged(clip.keys[clip.keyPoseIndex], upright(move, weight) === 'chest')), clip.anchor, clip.at);
}
function LightLine({ d }: { d: string }) {
  return (
    <>
      <Path d={d} stroke={figure.light} strokeOpacity={figure.glowOpacity * 1.6} strokeWidth={figure.glowWidth} strokeLinecap="round" strokeLinejoin="round" fill="none" />
      <Path d={d} stroke={figure.trailHot} strokeWidth={figure.exposureWidth} strokeLinecap="round" strokeLinejoin="round" fill="none" />
    </>
  );
}

/** The set just finished leaves four thin lines of light that drift apart and fade. Plays once each time `beat` goes up; nothing under Reduce Motion. */
export function AfterImages({ beat, move, weight, size }: { beat: number; move: MoveId; weight: boolean; size: number }) {
  const { reduceMotion } = useApp();
  const p = useSharedValue(1);
  const seen = useSharedValue(beat);
  const line = useMemo(() => lightLine(keyPose(move, weight)), [move, weight]);
  useEffect(() => {
    if (reduceMotion || beat === seen.value) return;
    seen.value = beat;
    p.value = 0;
    p.value = withTiming(1, { duration: figure.driftMs, easing: Easing.out(Easing.cubic), reduceMotion: ReduceMotion.Never });
  }, [beat, reduceMotion, p, seen]);
  if (reduceMotion) return null;
  return (
    <View pointerEvents="none" aria-hidden style={[figureStyles.layer, figureStyles.behind]}>
      {figure.drift.map((step) => <Drifting key={step} step={step} p={p} line={line} size={size} />)}
    </View>
  );
}
function Drifting({ step, p, line, size }: { step: number; p: SharedValue<number>; line: string; size: number }) {
  const far = Math.abs(step);
  const style = useAnimatedStyle(() => ({ opacity: p.value >= 1 ? 0 : (1 - p.value) * (figure.driftOpacity / far), transform: [{ translateX: step * p.value * size * figure.driftReach }] }));
  return (
    <Reanimated.View style={[figureStyles.drifting, style]}>
      <Svg width={size} height={size} viewBox={`0 0 ${RIG_BOX.width} ${RIG_BOX.height}`}><LightLine d={line} /></Svg>
    </Reanimated.View>
  );
}

const HEELS = [JOINTS.indexOf('ankleNear'), JOINTS.indexOf('ankleFar')] as const;
const STANDING = JOINTS.map((joint) => (joint === 'shoulderNear' ? 4 : joint === 'shoulderFar' ? -3 : 0));
const OPENED = JOINTS.map((joint) => figure.opened[joint] ?? 0);
/** Standing, with the arms `open` of the way out and the heels `up` off the floor (both 0 to 1). Hinged at the toes, so the feet never slide. */
export function openPose(open: number, up: number): number[] {
  'worklet';
  const angles = mixPoses(STANDING, OPENED, open);
  for (const heel of HEELS) angles[heel] = figure.heel * up;
  return solveRig(clampAngles(angles), 'nearToe', [136, 226]);
}
/** Both arms on their way: what the light has left behind by each waymark. */
function armLine(solved: readonly number[]): string {
  const at = (part: number, x: number, y: number) => contactPoint(solved, part, [x, y]).map((v) => v.toFixed(1)).join(' ');
  return `M${at(HEAD, TEMPLE[0], TEMPLE[1])}h0.1M${at(3, 0, 0)}L${at(4, 0, 0)}L${at(HAND, 0.5, 6)}M${at(6, 0, 0)}L${at(7, 0, 0)}L${at(HAND_FAR, 0.5, 6)}`;
}
const WAYMARKS = figure.waymarks.map((open) => armLine(openPose(open, open)));

/**
 * The end of a workout: slowly up onto the toes with the arms opening, held for a breath, and quietly down again. The
 * arms leave thin lines of light where they have been. Under Reduce Motion the last picture is there at once.
 */
export function Rise({ size, go }: { size: number; go: boolean }) {
  const { reduceMotion } = useApp();
  const open = useSharedValue(reduceMotion && go ? 1 : 0);
  const up = useSharedValue(0);
  useEffect(() => {
    if (!go) return undefined;
    if (reduceMotion) { open.value = 1; up.value = 0; return undefined; }
    const slow = { easing: Easing.inOut(Easing.sin), reduceMotion: ReduceMotion.Never };
    open.value = withTiming(1, { duration: figure.riseMs, ...slow });
    up.value = withSequence(withTiming(1, { duration: figure.riseMs, ...slow }), withDelay(figure.holdMs, withTiming(0, { duration: figure.settleMs, ...slow })));
    return () => { cancelAnimation(open); cancelAnimation(up); };
  }, [go, reduceMotion, open, up]);
  const solved = useDerivedValue(() => openPose(open.value, up.value));
  const ids = useIds();
  const scale = size / RIG_BOX.width;
  return (
    <View aria-hidden pointerEvents="none" style={{ width: size, height: size }}>
      <Svg width={size} height={size} viewBox={`0 0 ${RIG_BOX.width} ${RIG_BOX.height}`} style={figureStyles.layer}>
        {WAYMARKS.map((d, i) => <Waymark key={i} d={d} at={figure.waymarks[i]} opacity={figure.waymarkOpacity[i]} open={open} />)}
      </Svg>
      {RIG_PAINT_ORDER.map((index) => <Piece key={index} index={index} scale={scale} solved={solved} hold={null} chest={false} ids={ids} />)}
    </View>
  );
}
const AnimatedG = Reanimated.createAnimatedComponent(G);
function Waymark({ d, at, opacity, open }: { d: string; at: number; opacity: number; open: SharedValue<number> }) {
  const lit = useAnimatedProps(() => ({ opacity: Math.min(1, Math.max(0, (open.value - at) / 0.1)) * opacity }));
  return <AnimatedG animatedProps={lit}><LightLine d={d} /></AnimatedG>;
}
