// The camera's picture: a paper-cut room with the paper lifter in it, edge to edge. The still parts (wall, flats,
// floor, stand, box) are drawn once; the sun is a paper disc that carries the numbers; only the figure's own layer is
// redrawn while something moves. Every piece has the figure's white cut edge, so the room and the lifter are one paper.
import { memo, type ReactNode, useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Reanimated, { cancelAnimation, useAnimatedStyle, useSharedValue, withDelay, withSpring } from 'react-native-reanimated';
import Svg, { Circle, Defs, Ellipse, G, LinearGradient, Path, Stop } from 'react-native-svg';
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

/** A box to step on with a bell in front of it, in rig units, standing on the ground line at x = 0. */
export const Kit = memo(function Kit() {
  return (
    <G stroke={K.cut} strokeWidth={CUT} strokeLinejoin="round">
      <Path d="M-27 -44 L25 -45 L26.5 0.5 L-28 0 Z" fill={K.wood} />
      <Path d="M-11 -31 C-11 -34 9 -34.4 9.4 -31.4 C9.4 -28 -11 -27.4 -11 -31 Z" fill={K.woodDeep} />
      <Path d="M-30 -21 C-31 -31 -13 -31 -14 -21 L-18 -21 C-18.4 -26 -25.6 -26 -26 -21 Z" fill={K.iron} />
      <Path d="M-27 -22 C-37 -17 -37 2 -30 3 L-14 3 C-7 2 -7 -17 -17 -22 Z" fill={K.iron} />
    </G>
  );
});

/**
 * One of the room's paper flats, like the scenery of a paper theatre: a low screen with big soft shoulders and a
 * slightly uneven top, cut by hand. `x1` to `x2` across, `top` and `floor` down, all in points.
 */
export function flatPath(x1: number, x2: number, top: number, floor: number, shoulder: number, lean = 0): string {
  const r = shoulder;
  return `M${x1} ${floor} L${x1} ${top + r} Q${x1} ${top} ${x1 + r} ${top} C${x1 + (x2 - x1) * 0.45} ${top - 1.5} ${x1 + (x2 - x1) * 0.55} ${top + lean} ${x2 - r} ${top + lean} Q${x2} ${top + lean} ${x2} ${top + r + lean} L${x2} ${floor} Z`;
}

/** Everything behind the figure that never moves, except the sun, which sits between the wall and the flats. */
const Ground = memo(function Ground({ layout, stand }: { layout: RoomLayout; stand: boolean }) {
  const { width: W, height: H, k, ox, oy, horizonY, tall } = layout;
  const edge = CUT * 1.4;
  const top = (rise: number) => horizonY - rise * k;
  return (
    <View style={StyleSheet.absoluteFill} {...hidden}>
      <Svg width={W} height={H}>
        <Path d={flatPath(W * 0.54, W * 1.16, top(66), H, 34 * k, 3)} fill={K.flatPeach} stroke={K.cut} strokeWidth={edge} />
        <Path d={flatPath(-W * 0.2, W * 0.46, top(40), H, 26 * k, -2)} fill={K.flatWater} stroke={K.cut} strokeWidth={edge} />
        <Path d={flatPath(W * 0.32, W * 0.86, top(24), H, 18 * k, 2)} fill={K.flatMist} stroke={K.cut} strokeWidth={edge} />
        <Path d={`M-10 ${horizonY + 1} C${W * 0.3} ${horizonY - 3} ${W * 0.7} ${horizonY + 3} ${W + 10} ${horizonY - 1} V${H + 10} H-10 Z`}
          fill={K.floor} stroke={K.cut} strokeWidth={edge} />
        <G transform={`translate(${ox} ${oy}) scale(${k})`}>
          <Ellipse cx={100} cy={GROUND + 1.8} rx={scan.room.matU.rx} ry={scan.room.matU.ry} fill={K.matEdge} />
          <Ellipse cx={100} cy={GROUND} rx={scan.room.matU.rx} ry={scan.room.matU.ry} fill={K.mat} stroke={K.cut} strokeWidth={CUT * 0.7} />
        </G>
        <G transform={`translate(${W - (tall ? 16 : 10)} ${horizonY + 9 * k}) scale(${k * 0.86})`}><Kit /></G>
        {stand ? <G transform={`translate(${ox} ${oy}) scale(${k})`}><Stand /></G> : null}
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

/** Short strokes of light over the top of the finished sun, long and short by turns, as if drawn round it by hand. */
const RAYS = Array.from({ length: 13 }, (_, i) => {
  const a = (-168 + i * 13) * (Math.PI / 180);
  const from = 112;
  const to = i % 2 ? 121 : 129;
  return `M${(from * Math.cos(a)).toFixed(1)} ${(from * Math.sin(a)).toFixed(1)} L${(to * Math.cos(a)).toFixed(1)} ${(to * Math.sin(a)).toFixed(1)}`;
});

/**
 * The sun rises one notch with every finished rep, whatever the rep was like: it counts, it never judges.
 * `done` brings it behind the lifter for the finish.
 */
export function Sun({ layout, notch, done, children }: { layout: RoomLayout; notch: number; done?: boolean; children?: ReactNode }) {
  const reduce = useReduceMotion();
  const { sun } = layout;
  const u = Math.min(1, notch / REPS.length);
  // The first rep already lifts it clear of the flats, so its number is readable straight away.
  const lift = notch === 0 ? 0 : scan.room.sun.firstLift + (1 - scan.room.sun.firstLift) * ((notch - 1) / (REPS.length - 1));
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
        <Svg width={400} height={400} viewBox="-200 -200 400 400"><Circle r={done ? 122 : 116} fill={K.sunSoft} opacity={0.75} /></Svg>
        {done ? <Rays /> : null}
        <Svg width={400} height={400} viewBox="-200 -200 400 400" style={StyleSheet.absoluteFill}>
          <Defs>
            <LinearGradient id="scan-sun" x1="0" y1="0" x2="0" y2="1">
              <Stop offset={0} stopColor={K.sun} />
              <Stop offset={0.8} stopColor={K.sunLow} />
            </LinearGradient>
          </Defs>
          <Circle r={100} fill="url(#scan-sun)" stroke={K.cut} strokeWidth={3} />
        </Svg>
      </Reanimated.View>
      {children ? <View style={s.sunNumber}>{children}</View> : null}
    </Reanimated.View>
  );
}

/** The rays push out from behind the disc in one go, a beat after it starts to rise. */
function Rays() {
  const reduce = useReduceMotion();
  const out = useSharedValue(reduce ? 1 : scan.motion.raysFrom);
  useEffect(() => { out.value = reduce ? 1 : withDelay(scan.motion.raysWaitMs, withSpring(1, scan.motion.rays)); }, [out, reduce]);
  const motion = useAnimatedStyle(() => ({ transform: [{ scale: out.value }] }));
  return (
    <Reanimated.View style={[StyleSheet.absoluteFill, motion]}>
      <Svg width={400} height={400} viewBox="-200 -200 400 400">
        {RAYS.map((ray) => <Path key={ray} d={ray} fill="none" stroke={K.sunRay} strokeWidth={scan.line.ray} strokeLinecap="round" />)}
      </Svg>
    </Reanimated.View>
  );
}

/** Something that lands with one overshoot each time `playKey` changes: a rep number, a countdown number. */
export function Bump({ playKey, soft, children }: { playKey: string | number; soft?: boolean; children: ReactNode }) {
  const reduce = useReduceMotion();
  const size = useSharedValue(1);
  useEffect(() => {
    cancelAnimation(size);
    if (reduce) { size.value = 1; return undefined; }
    size.value = soft ? scan.motion.bumpSoft : scan.motion.bumpFrom;
    size.value = withSpring(1, scan.motion.settle);
    return () => cancelAnimation(size);
  }, [playKey, reduce, size, soft]);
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

/** The weight seen end on: a solid paper disc that hangs behind the lifter, so their face and back stay clear. */
export function Plate({ at, glow }: { at: Point; glow?: number }) {
  return (
    <G>
      {glow ? <Circle cx={at[0]} cy={at[1]} r={21 + 6 * glow} fill="none" stroke={K.sun} strokeWidth={4 * glow} /> : null}
      <Circle cx={at[0]} cy={at[1]} r={21} fill={K.iron} stroke={K.cut} strokeWidth={CUT} />
      <Circle cx={at[0]} cy={at[1]} r={15.5} fill="none" stroke={K.ironLight} strokeWidth={CUT} />
      <Circle cx={at[0]} cy={at[1]} r={3.4} fill={K.thread} stroke={K.cut} strokeWidth={CUT} />
    </G>
  );
}

/** The end of the bar, in front of the lifter: the point the thread is tied to. */
export function BarEnd({ at }: { at: Point }) {
  return <Circle cx={at[0]} cy={at[1]} r={3.8} fill={K.thread} stroke={K.cut} strokeWidth={CUT} />;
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
