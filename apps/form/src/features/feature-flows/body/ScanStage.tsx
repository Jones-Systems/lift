// The camera's picture: a quiet morning room with the paper lifter in it, edge to edge. The still parts (wall, one low
// panel, floor, stand) are drawn once and have no edges of their own, so the white cut edge belongs to the person.
// The low sun is only light: it rises once, at the finish. Only the figure's own layer is redrawn while something moves.
import { memo, type ReactNode, useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Reanimated, { Easing, useAnimatedStyle, useSharedValue, withDelay, withTiming } from 'react-native-reanimated';
import Svg, { Circle, Defs, Ellipse, G, LinearGradient, Path, RadialGradient, Stop } from 'react-native-svg';
import { useReduceMotion } from '../../shared/motionProvider';
import { GradientFill } from '../kit';
import { PaperLifter } from './PaperLifter';
import { ANKLE, RACKED_BAR } from './scanModel';
import type { RoomLayout } from './scanLayout';
import { scan } from './scan.tokens';
import { REVIEW_FLOOR_Y, type Point } from './reviewModel';

const K = scan.color;
const M = scan.motion;
const CUT = scan.line.cut;
const GROUND = REVIEW_FLOOR_Y;
const hidden = { accessibilityElementsHidden: true, importantForAccessibility: 'no-hide-descendants' as const };
const SLOW_OUT = Easing.bezier(0.22, 0.6, 0.2, 1);

/** A low wall panel with one soft shoulder, in points. */
export function panelPath(x1: number, x2: number, top: number, floor: number, shoulder: number): string {
  return `M${x1} ${floor} V${top + 2} C${x1 + (x2 - x1) * 0.5} ${top - 2} ${x2 - shoulder * 2} ${top} ${x2 - shoulder} ${top} Q${x2} ${top} ${x2} ${top + shoulder} V${floor} Z`;
}

/** The squat stand the bar rests on, from the side: a post, its hook and its foot. In rig units, beside the lifter's spot. */
export const Stand = memo(function Stand() {
  const x = ANKLE[0] + 37;
  const hook = RACKED_BAR[1];
  return (
    <G>
      <Path d={`M${x - 28} ${GROUND + 1.5} L${x - 25} ${GROUND - 4} L${x + 24} ${GROUND - 4} L${x + 27} ${GROUND + 1.5} Z`} fill={K.rackDeep} />
      <Path d={`M${x - 4} ${hook - 28} L${x + 4} ${hook - 28} L${x + 4} ${GROUND - 3} L${x - 4} ${GROUND - 3} Z`} fill={K.rack} />
      <Path d={`M${x - 3} ${hook + 2.6} L${x - 33} ${hook + 2.6} L${x - 33} ${hook - 7} L${x - 37.5} ${hook - 7} L${x - 37.5} ${hook + 8.2} L${x - 3} ${hook + 8.2} Z`} fill={K.rackDeep} />
    </G>
  );
});

/** Everything behind the figure that never moves, in front of the sun. */
const Ground = memo(function Ground({ layout }: { layout: RoomLayout }) {
  const { width: W, height: H, k, ox, oy, horizonY } = layout;
  const P = scan.room.panel;
  const mat = scan.room.matU;
  return (
    <View style={StyleSheet.absoluteFill} {...hidden}>
      <Svg width={W} height={H}>
        <Path d={panelPath(-8, W * P.to, horizonY - P.upU * k, horizonY + 4, P.shoulderU * k)} fill={K.panel} />
        <Path d={`M-10 ${horizonY} H${W + 10} V${H + 10} H-10 Z`} fill={K.floor} />
        <G transform={`translate(${ox} ${oy}) scale(${k})`}>
          <Ellipse cx={mat.atU} cy={GROUND + 0.5} rx={mat.rx} ry={mat.ry} fill={K.mat} />
          <Stand />
        </G>
      </Svg>
    </View>
  );
});

/** A plain low sun behind the panel. `up` lifts it once; it never bounces and carries nothing. */
function Sun({ layout, up }: { layout: RoomLayout; up: boolean }) {
  const reduce = useReduceMotion();
  const { x, lowY, highY, r } = layout.sun;
  const target = (up ? highY : lowY) - r;
  const y = useSharedValue(target);
  useEffect(() => { y.value = reduce ? target : withTiming(target, { duration: M.sunMs, easing: SLOW_OUT }); }, [reduce, target, y]);
  const place = useAnimatedStyle(() => ({ transform: [{ translateY: y.value }] }));
  return (
    <Reanimated.View style={[s.sun, { left: x - r }, place]} {...hidden}>
      <Svg width={r * 2} height={r * 2} viewBox="-50 -50 100 100">
        <Defs>
          <LinearGradient id="scan-sun" x1="0" y1="0" x2="0" y2="1">
            <Stop offset={0} stopColor={K.sun} />
            <Stop offset={0.9} stopColor={K.sunLow} />
          </LinearGradient>
        </Defs>
        <Circle r={50} fill="url(#scan-sun)" />
      </Svg>
    </Reanimated.View>
  );
}

/** Warm light that opens out from the sun over the wall as the set's line is completed, and goes again if the film does. */
function Light({ layout, on }: { layout: RoomLayout; on: boolean }) {
  const reduce = useReduceMotion();
  const spread = useSharedValue(on && reduce ? 1 : 0);
  useEffect(() => {
    const to = on ? 1 : 0;
    spread.value = reduce ? to : withDelay(on ? M.printMs * 0.42 : 0, withTiming(to, { duration: on ? M.lightMs : M.fadeMs, easing: SLOW_OUT }));
  }, [on, reduce, spread]);
  const size = layout.height * 1.5;
  const open = useAnimatedStyle(() => ({ opacity: spread.value, transform: [{ scale: 0.35 + 0.65 * spread.value }] }));
  return (
    <Reanimated.View style={[s.light, { width: size, height: size, left: layout.sun.x - size / 2, top: layout.sun.highY - size / 2 }, open]} {...hidden}>
      <Svg width={size} height={size} viewBox="-50 -50 100 100">
        <Defs>
          <RadialGradient id="scan-light" cx="0" cy="0" r="50" gradientUnits="userSpaceOnUse">
            <Stop offset={0} stopColor={K.light} stopOpacity={scan.opacity.light} />
            <Stop offset={0.45} stopColor={K.lightLow} stopOpacity={scan.opacity.light * 1.5} />
            <Stop offset={1} stopColor={K.lightLow} stopOpacity={0} />
          </RadialGradient>
        </Defs>
        <Circle r={50} fill="url(#scan-light)" />
      </Svg>
    </Reanimated.View>
  );
}

/** The room, behind every step from "step into view" to the finish. */
export const Room = memo(function Room({ layout, risen = false }: { layout: RoomLayout; risen?: boolean }) {
  return (
    <>
      <GradientFill stops={scan.gradient.wall} />
      <Light layout={layout} on={risen} />
      <Sun layout={layout} up={risen} />
      <Ground layout={layout} />
    </>
  );
});

/** The weight seen end on. It hangs behind the lifter, so their face and back stay clear. */
export function Plate({ at }: { at: Point }) {
  return (
    <G>
      <Circle cx={at[0]} cy={at[1]} r={21} fill={K.iron} />
      <Circle cx={at[0]} cy={at[1]} r={15.5} fill="none" stroke={K.ironLight} strokeWidth={CUT} />
      <Circle cx={at[0]} cy={at[1]} r={3.4} fill={K.thread} stroke={K.cut} strokeWidth={CUT * 0.7} />
    </G>
  );
}

/** The end of the bar, in front of the lifter: the point the thread is tied to. */
export function BarEnd({ at }: { at: Point }) {
  return <Circle cx={at[0]} cy={at[1]} r={3.8} fill={K.thread} stroke={K.cut} strokeWidth={CUT} />;
}

/** The height of the camera above the floor, for a lifter who stands nearer to it than their spot. */
const EYE = 132;
/**
 * One frame of the lifter, in rig units over the room. `near` is how much closer to the phone they stand than their
 * spot: 1 is on the spot, more is larger and lower in the picture. Without `solved` only the scene's own marks are drawn.
 */
export function LifterLayer({ layout, solved, near = 1, behind, front, label }: {
  layout: RoomLayout; solved: readonly number[] | null; near?: number; behind?: ReactNode; front?: ReactNode; label: string;
}) {
  return (
    <View style={s.layer} accessible accessibilityRole="image" accessibilityLabel={label}>
      <Svg width={layout.width} height={layout.height}>
        <G transform={`translate(${layout.ox} ${layout.oy}) scale(${layout.k})`}>
          {behind ?? null}
          {solved ? <G transform={`translate(${ANKLE[0]} ${GROUND - EYE}) scale(${near}) translate(${-ANKLE[0]} ${EYE - GROUND})`}><PaperLifter solved={solved} /></G> : null}
          {front ?? null}
        </G>
      </Svg>
    </View>
  );
}

/** The rounded outline that is drawn around the lifter: four soft corners in one line, in rig units. */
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
  sun: { position: 'absolute', top: 0, pointerEvents: 'none' },
  light: { position: 'absolute', pointerEvents: 'none' },
});
