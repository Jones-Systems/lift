// The camera's picture: a softly drawn room with the paper lifter in it, edge to edge. The still parts (wall, hills,
// floor, stand, plant) are drawn once; the sun is a paper disc that carries the numbers; only the figure's own layer is
// redrawn while something moves. Every piece has the figure's white cut edge, so the room and the lifter are one paper.
import { memo, type ReactNode, useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Reanimated, { cancelAnimation, useAnimatedStyle, useSharedValue, withDelay, withSpring, withTiming } from 'react-native-reanimated';
import Svg, { Circle, Ellipse, G, Path } from 'react-native-svg';
import { useReduceMotion } from '../../shared/motionProvider';
import { GradientFill } from '../kit';
import { PaperLifter } from './PaperLifter';
import { REPS, RACKED_BAR } from './scanModel';
import type { RoomLayout } from './scanLayout';
import { scan } from './scan.tokens';
import { REVIEW_FLOOR_Y, type Point } from './reviewModel';

const K = scan.color;
const CUT = scan.line.cut;
const hidden = { accessibilityElementsHidden: true, importantForAccessibility: 'no-hide-descendants' as const };
const GROUND = REVIEW_FLOOR_Y;

/** A potted plant in rig units, standing on the ground line at x = 0. */
export const Plant = memo(function Plant() {
  return (
    <G stroke={K.cut} strokeWidth={CUT} strokeLinejoin="round">
      <Path d="M-2 -30 C-22 -44 -30 -66 -26 -88 C-12 -78 -2 -58 -2 -30 Z" fill={K.leafLight} />
      <Path d="M2 -30 C20 -46 30 -70 24 -96 C10 -84 0 -60 2 -30 Z" fill={K.leafLight} />
      <Path d="M0 -28 C-10 -56 -10 -90 2 -116 C12 -90 12 -56 0 -28 Z" fill={K.leaf} />
      <Path d="M-2 -28 C-20 -32 -36 -46 -40 -62 C-22 -60 -8 -48 -2 -28 Z" fill={K.leaf} />
      <Path d="M2 -28 C18 -30 36 -42 42 -58 C24 -58 8 -46 2 -28 Z" fill={K.leaf} />
      <Path d="M-15 -30 L15.5 -31 C15 -18 13 -8 10.5 0 L-10 0.5 C-13 -8 -15 -18 -15 -30 Z" fill={K.pot} />
    </G>
  );
});

/** Everything behind the figure that never moves, except the sun, which sits between the wall and the hills. */
const Ground = memo(function Ground({ layout, stand }: { layout: RoomLayout; stand: boolean }) {
  const { width: W, height: H, k, ox, oy, horizonY, tall } = layout;
  const hill = (rise: number) => horizonY - rise * k;
  return (
    <View style={StyleSheet.absoluteFill} {...hidden}>
      <Svg width={W} height={H}>
        <Path d={`M${-10} ${hill(30)} C${W * 0.16} ${hill(44)} ${W * 0.34} ${hill(12)} ${W * 0.56} ${hill(26)} S${W * 0.9} ${hill(56)} ${W + 10} ${hill(38)} V${H} H-10 Z`}
          fill={K.hillFar} stroke={K.cut} strokeWidth={CUT * 1.4} />
        <Path d={`M-10 ${hill(8)} C${W * 0.2} ${hill(24)} ${W * 0.42} ${hill(20)} ${W * 0.62} ${hill(8)} S${W * 0.88} ${hill(20)} ${W + 10} ${hill(10)} V${H} H-10 Z`}
          fill={K.hillNear} stroke={K.cut} strokeWidth={CUT * 1.4} />
        <Path d={`M-10 ${horizonY + 2} C${W * 0.3} ${horizonY - 3} ${W * 0.7} ${horizonY + 3} ${W + 10} ${horizonY - 1} V${H + 10} H-10 Z`}
          fill={K.floor} stroke={K.cut} strokeWidth={CUT * 1.4} />
        <G transform={`translate(${ox} ${oy}) scale(${k})`}>
          <Ellipse cx={112} cy={GROUND + 1.5} rx={scan.room.matU.rx} ry={scan.room.matU.ry} fill={K.matEdge} />
          <Ellipse cx={112} cy={GROUND} rx={scan.room.matU.rx} ry={scan.room.matU.ry} fill={K.mat} stroke={K.cut} strokeWidth={CUT * 0.7} />
          {stand ? <Stand /> : null}
        </G>
        <G transform={`translate(${W - (tall ? 22 : 12)} ${horizonY + 10 * k}) scale(${k * 0.78})`}><Plant /></G>
      </Svg>
    </View>
  );
});

/** The squat stand the bar rests on: one post, a hook and a foot, in pale paper so the lifter reads in front of it. */
const Stand = memo(function Stand() {
  const x = 141;
  const hook = RACKED_BAR[1];
  return (
    <G stroke={K.cut} strokeWidth={CUT} strokeLinejoin="round">
      <Path d={`M${x - 26} ${GROUND + 1} C${x - 25} ${GROUND - 5} ${x + 21} ${GROUND - 6} ${x + 22} ${GROUND} Z`} fill={K.rackDeep} />
      <Path d={`M${x - 3.6} ${hook - 26} C${x - 2} ${hook - 29} ${x + 2.5} ${hook - 29} ${x + 3.8} ${hook - 26} L${x + 4.2} ${GROUND - 3} L${x - 4} ${GROUND - 3} Z`} fill={K.rack} />
      <Path d={`M${x} ${hook + 3} L${x - 34} ${hook + 2.4} L${x - 35} ${hook - 6} L${x - 39} ${hook - 5.6} C${x - 39.5} ${hook + 6} ${x - 38} ${hook + 8} ${x - 34} ${hook + 8.4} L${x} ${hook + 9} Z`} fill={K.rackDeep} />
    </G>
  );
});

/**
 * The sun rises one notch with every finished rep, whatever the rep was like: it counts, it never judges.
 * `done` brings it behind the lifter for the finish.
 */
export function Sun({ layout, notch, done, children }: { layout: RoomLayout; notch: number; done?: boolean; children?: ReactNode }) {
  const reduce = useReduceMotion();
  const { sun } = layout;
  const u = Math.min(1, notch / REPS.length);
  // The first rep already lifts it clear of the hills, so its number is readable straight away.
  const lift = notch === 0 ? 0 : 0.36 + 0.64 * ((notch - 1) / (REPS.length - 1));
  const target = done ? { x: sun.doneX, y: sun.doneY, r: sun.doneR }
    : { x: sun.x, y: sun.startY + (sun.topY - sun.startY) * lift, r: sun.fromR + (sun.toR - sun.fromR) * u };
  const x = useSharedValue(target.x);
  const y = useSharedValue(target.y);
  const r = useSharedValue(target.r);
  useEffect(() => {
    const to = (value: number) => (reduce ? value : withSpring(value, scan.motion.sun));
    x.value = to(target.x);
    y.value = to(target.y);
    r.value = to(target.r);
  }, [r, reduce, target.r, target.x, target.y, x, y]);
  const place = useAnimatedStyle(() => ({ transform: [{ translateX: x.value }, { translateY: y.value }] }));
  const size = useAnimatedStyle(() => ({ transform: [{ scale: r.value / 100 }] }));
  return (
    <Reanimated.View style={[s.sun, place]}>
      <Reanimated.View style={[s.disc, size]} {...hidden}>
        <Svg width={400} height={400} viewBox="-200 -200 400 400">
          <Circle r={152} fill={K.sunSoft} opacity={0.38} />
          <Circle r={126} fill={K.sunSoft} opacity={0.6} />
          <Circle r={100} fill={K.sun} stroke={K.cut} strokeWidth={3} />
        </Svg>
      </Reanimated.View>
      {children ? <View style={s.sunNumber}>{children}</View> : null}
    </Reanimated.View>
  );
}

/** Something that lands with one overshoot each time `playKey` changes: a rep number, a countdown number. */
export function Bump({ playKey, children }: { playKey: string | number; children: ReactNode }) {
  const reduce = useReduceMotion();
  const size = useSharedValue(1);
  useEffect(() => {
    cancelAnimation(size);
    if (reduce) { size.value = 1; return undefined; }
    size.value = scan.motion.bumpFrom;
    size.value = withSpring(1, scan.motion.settle);
    return () => cancelAnimation(size);
  }, [playKey, reduce, size]);
  const motion = useAnimatedStyle(() => ({ transform: [{ scale: size.value }] }));
  return <Reanimated.View style={motion}>{children}</Reanimated.View>;
}

/** The room. `children` is the figure's own layer and whatever words the step puts on the picture. */
export const Room = memo(function Room({ layout, sun, stand = true }: { layout: RoomLayout; sun?: ReactNode; stand?: boolean }) {
  return (
    <>
      <GradientFill stops={scan.gradient.wall} />
      {sun ?? null}
      <Ground layout={layout} stand={stand} />
    </>
  );
});

/** The bar seen end on: a paper plate you can see the lifter through, and the sleeve the thread is tied to. */
export function Plate({ at, glow }: { at: Point; glow?: number }) {
  return (
    <G>
      {glow ? <Circle cx={at[0]} cy={at[1]} r={21 + 5 * glow} fill="none" stroke={K.sun} strokeWidth={3.4 * glow} /> : null}
      <Circle cx={at[0]} cy={at[1]} r={19} fill={K.plateFill} fillOpacity={scan.opacity.plate} stroke={K.plate} strokeWidth={2.4} />
      <Circle cx={at[0]} cy={at[1]} r={3.4} fill={K.thread} stroke={K.cut} strokeWidth={CUT} />
    </G>
  );
}

/** One frame of the lifter, in rig units over the room. */
export function LifterLayer({ layout, solved, behind, front, label }: {
  layout: RoomLayout; solved: readonly number[]; behind?: ReactNode; front?: ReactNode; label: string;
}) {
  return (
    <View style={s.layer} accessible accessibilityRole="image" accessibilityLabel={label}>
      <Svg width={layout.width} height={layout.height}>
        <G transform={`translate(${layout.ox} ${layout.oy}) scale(${layout.k})`}>
          {behind ?? null}
          <PaperLifter solved={solved} />
          {front ?? null}
        </G>
      </Svg>
    </View>
  );
}

/** A quick value that settles after a delay; used for marks drawn on the picture. */
export function useSettle(on: boolean, delayMs = 0) {
  const reduce = useReduceMotion();
  const value = useSharedValue(on && reduce ? 1 : 0);
  useEffect(() => {
    if (reduce) { value.value = on ? 1 : 0; return; }
    value.value = on ? withDelay(delayMs, withSpring(1, scan.motion.settle)) : withTiming(0, { duration: scan.motion.stepMs });
  }, [delayMs, on, reduce, value]);
  return value;
}

/** The rounded outline that closes around the lifter: four soft corners drawn as one line, in rig units. */
export function framePath(cx: number, cy: number, rx: number, ry: number): { d: string; length: number } {
  // A superellipse: rounder than a box, squarer than an egg, like the edge of a cut paper mount.
  const points: [number, number][] = [];
  const n = 0.62;
  for (let i = 0; i <= 72; i += 1) {
    const a = -Math.PI / 2 + (i / 72) * Math.PI * 2;
    const c = Math.cos(a);
    const q = Math.sin(a);
    points.push([cx + rx * Math.sign(c) * Math.abs(c) ** n, cy + ry * Math.sign(q) * Math.abs(q) ** n]);
  }
  let length = 0;
  for (let i = 1; i < points.length; i += 1) length += Math.hypot(points[i][0] - points[i - 1][0], points[i][1] - points[i - 1][1]);
  return { d: `${points.map(([x, y], i) => `${i ? 'L' : 'M'}${x.toFixed(1)} ${y.toFixed(1)}`).join(' ')} Z`, length };
}

const s = StyleSheet.create({
  layer: { ...StyleSheet.absoluteFill, pointerEvents: 'none' },
  sun: { position: 'absolute', left: 0, top: 0, width: 0, height: 0, alignItems: 'center', justifyContent: 'center', pointerEvents: 'none' },
  disc: { position: 'absolute' },
  sunNumber: { position: 'absolute', alignItems: 'center', justifyContent: 'center' },
});
