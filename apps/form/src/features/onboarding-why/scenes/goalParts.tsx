// Shared paper parts for the everyday-things pictures: folding groups that can hold moving pieces, and the three
// ways a piece moves here. It rests in a place, runs to a stop, or answers another piece. Nothing loops.
import { useEffect, useMemo, type ReactNode } from 'react';
import { StyleSheet } from 'react-native';
import Reanimated, {
  Easing, useAnimatedProps, useAnimatedReaction, useAnimatedStyle, useSharedValue, withDelay, withSequence, withSpring, withTiming, type SharedValue,
} from 'react-native-reanimated';
import Svg, { Path, type PathProps } from 'react-native-svg';
import { Cut, useUnit, type Pose } from '../kit';
import { move } from '../tokens';

/* ---------------- worklet maths ---------------- */

export const RAD = Math.PI / 180;

/** How far `v` is through the span from `a` to `b`, eased at both ends, 0 to 1. */
export function span(v: number, a: number, b: number): number {
  'worklet';
  const t = Math.min(1, Math.max(0, (v - a) / (b - a)));
  return t * t * (3 - 2 * t);
}
/** The same without easing, for arcs and phases. */
export function part(v: number, a: number, b: number): number {
  'worklet';
  return Math.min(1, Math.max(0, (v - a) / (b - a)));
}
/** Up and back down again while `v` crosses the span. */
export function hop(v: number, a: number, b: number): number {
  'worklet';
  const t = part(v, a, b);
  return Math.sin(Math.PI * t);
}
export function clamp(v: number, low: number, high: number): number {
  'worklet';
  return Math.min(high, Math.max(low, v));
}

/* ---------------- movement ---------------- */

export type Spring = Readonly<{ stiffness: number; damping: number; mass: number }>;
type Places = (p: number) => number;

/**
 * A piece with weight that rests in one of a few places. `place` says which, from the tab, and must step rather
 * than slide; a spring carries the piece there and lets it settle once. `from` is where it stands as the page
 * opens, and `end` is what the tab reads when fully pulled. With reduced motion the piece is simply in its place.
 * `place` and `spring` must be module-level worklets.
 */
export function usePlace(p: SharedValue<number>, reduce: boolean, place: Places, spring: Spring | ((p: number) => Spring), { from, end = 1 }: { from?: number; end?: number } = {}): SharedValue<number> {
  const at = useSharedValue(reduce ? place(end) : from ?? place(0));
  useAnimatedReaction(() => place(p.value), (now, was) => {
    if (now === was) return;
    at.value = reduce ? now : withSpring(now, typeof spring === 'function' ? spring(p.value) : spring);
  }, [reduce, place, spring]);
  return at;
}

/** Runs at an even pace, `ms` for each step, to the stop the tab has reached, and rather quicker on the way back. Poses do their own easing inside a step. */
export function useRun(p: SharedValue<number>, reduce: boolean, stop: Places, ms: number): SharedValue<number> {
  const at = useSharedValue(reduce ? stop(1) : stop(0));
  useAnimatedReaction(() => stop(p.value), (now, was) => {
    if (now === was) return;
    at.value = reduce ? now : withTiming(now, { duration: Math.abs(now - at.value) * ms * (now < at.value ? 0.6 : 1), easing: Easing.linear });
  }, [reduce, stop, ms]);
  return at;
}

/** A small answering movement: each time `place` steps, the piece is carried `by` one way and settles back to 0. */
export function useAnswer(p: SharedValue<number>, reduce: boolean, place: Places, by: number, spring: Spring): SharedValue<number> {
  const at = useSharedValue(0);
  useAnimatedReaction(() => place(p.value), (now, was) => {
    if (reduce || was === null || now === was) return;
    at.value = withSequence(withTiming(now > was ? by : -by, { duration: move.quick }), withSpring(0, spring));
  }, [reduce, place, by, spring]);
  return at;
}

/* ---------------- pieces that hold pieces ---------------- */

/**
 * A group on the 390 × 210 canvas that folds up as one, and can be moved by `pose`. Unlike a Cut its children
 * are views (Parts), so a balance can carry its bags. `origin` is the pivot for `pose` in the group's own units.
 */
export function Rig({ x, y, w, h, order = 0, hinge = 'bottom', still, pose, origin, children }: {
  x: number; y: number; w: number; h: number; order?: number; hinge?: 'bottom' | 'top'; still?: boolean;
  pose?: SharedValue<Pose>; origin?: readonly [number, number]; children: ReactNode;
}) {
  const k = useUnit();
  const up = useSharedValue(still ? 1 : 0);
  useEffect(() => { up.value = still ? 1 : withDelay(order * move.popStep, withSpring(1, move.pop)); }, [still, order, up]);
  const fold = useAnimatedStyle(() => ({ transform: [{ perspective: move.perspective }, { rotateX: `${(1 - up.value) * (hinge === 'top' ? -88 : 88)}deg` }] }));
  const box = useMemo(() => ({ left: x * k, top: y * k, width: w * k, height: h * k, transformOrigin: hinge }), [x, y, w, h, k, hinge]);
  return (
    <Reanimated.View pointerEvents="none" style={[s.at, box, fold]}>
      {pose ? <Posed pose={pose} origin={origin ?? [w / 2, h]}>{children}</Posed> : children}
    </Reanimated.View>
  );
}

function Posed({ pose, origin, children }: { pose: SharedValue<Pose>; origin: readonly [number, number]; children: ReactNode }) {
  const k = useUnit();
  const style = usePose(pose, k);
  return <Reanimated.View style={[s.fill, { transformOrigin: `${origin[0] * k}px ${origin[1] * k}px` }, style]}>{children}</Reanimated.View>;
}

function usePose(pose: SharedValue<Pose>, k: number) {
  return useAnimatedStyle(() => {
    const now = pose.value;
    return {
      opacity: now.o ?? 1,
      transform: [
        { translateX: (now.x ?? 0) * k }, { translateY: (now.y ?? 0) * k }, { rotate: `${now.r ?? 0}deg` },
        { scaleX: now.sx ?? now.s ?? 1 }, { scaleY: now.sy ?? now.s ?? 1 },
      ],
    };
  }, [pose, k]);
}

/** One piece of paper inside a Rig (or another Part's parent), moved by `pose` around `origin`. */
export function Part({ x = 0, y = 0, w, h, pose, origin, children }: {
  x?: number; y?: number; w: number; h: number; pose?: SharedValue<Pose>; origin?: readonly [number, number]; children: ReactNode;
}) {
  const k = useUnit();
  const box = useMemo(() => ({ left: x * k, top: y * k, width: w * k, height: h * k }), [x, y, w, h, k]);
  const paper = <Svg width={w * k} height={h * k} viewBox={`0 0 ${w} ${h}`} style={s.visible}>{children}</Svg>;
  return <Reanimated.View pointerEvents="none" style={[s.at, box]}>{pose ? <Posed pose={pose} origin={origin ?? [w / 2, h]}>{paper}</Posed> : paper}</Reanimated.View>;
}

const MovingPath = Reanimated.createAnimatedComponent(Path);
/** A cord drawn from two moving ends, so its thickness never stretches. `line` gives the path in the parent's units. */
export function Cord({ line, ...paper }: { line: SharedValue<string> } & Pick<PathProps, 'stroke' | 'strokeWidth' | 'strokeDasharray'>) {
  const animatedProps = useAnimatedProps(() => ({ d: line.value }), [line]);
  return <Part w={390} h={210}><MovingPath animatedProps={animatedProps} fill="none" strokeLinecap="round" {...paper} /></Part>;
}

/** A hole in the paper: whatever moves behind it is only seen through it. */
export function Hole({ x, y, w, h, children }: { x: number; y: number; w: number; h: number; children: ReactNode }) {
  const k = useUnit();
  const box = useMemo(() => ({ left: x * k, top: y * k, width: w * k, height: h * k }), [x, y, w, h, k]);
  return <Reanimated.View pointerEvents="none" style={[s.at, s.hole, box]}>{children}</Reanimated.View>;
}

/* ---------------- materials ---------------- */

/** Quieter materials than the page palette: linen, brass, oak and glazed clay. */
export const tone = {
  linen: '#f1e7d2', linenShade: '#d8cbb0', brass: '#bf9d61', brassDeep: '#896d3e', brassPale: '#e1ca97', oak: '#b69066', oakDeep: '#836243', oakPale: '#d4b48e',
  clay: '#efe8da', clayShade: '#cfc5b1', celadon: '#a9c4b5', celadonDeep: '#81a192', slate: '#4b6670', terracotta: '#a9694e',
} as const;

/** Backgrounds run this wide, so no edge shows even when large text makes the picture small. */
export const WIDE = { x: -280, w: 950 } as const;

/** Boarded panelling with a rail, for the indoor pictures. `y` is the top of the rail. */
export function Panelling({ y, fill, line, rail }: { y: number; fill: string; line: string; rail: string }) {
  return (
    <Cut x={WIDE.x} y={y} w={WIDE.w} h={230 - y} order={0}>
      <Path d={`M0 0H${WIDE.w}V${230 - y}H0Z`} fill={fill} />
      <Path d={Array.from({ length: 34 }, (_, i) => `M${i * 28 + 12} 9V${230 - y}`).join('')} stroke={line} strokeWidth={1.6} />
      <Path d={`M0 0H${WIDE.w}V6H0Z`} fill={rail} /><Path d={`M0 6H${WIDE.w}V8.4H0Z`} fill={line} />
    </Cut>
  );
}

/** Floorboards in front of a wall. `y` is where the wall meets the floor. */
export function Boards({ y, fill, line, edge }: { y: number; fill: string; line: string; edge: string }) {
  return (
    <Cut x={WIDE.x} y={y} w={WIDE.w} h={234 - y} order={0}>
      <Path d={`M0 0H${WIDE.w}V${234 - y}H0Z`} fill={fill} /><Path d={`M0 0H${WIDE.w}V2.6H0Z`} fill={edge} />
      <Path d={`${Array.from({ length: 16 }, (_, i) => `M${i * 64} 3L${i * 64 - 22} ${234 - y}`).join('')}`} stroke={line} strokeWidth={1.4} />
    </Cut>
  );
}

const s = StyleSheet.create({
  at: { position: 'absolute' },
  fill: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0 },
  hole: { overflow: 'hidden' },
  visible: { overflow: 'visible' },
});
