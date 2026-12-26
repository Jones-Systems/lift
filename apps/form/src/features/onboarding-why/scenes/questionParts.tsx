// Paper mechanics shared by the question pictures: a piece that several things can move at once, a path that
// bends, a flap that opens, and a spring that follows something else so weight has a little after-swing.
import { useEffect, useRef, type ReactNode } from 'react';
import { StyleSheet } from 'react-native';
import Reanimated, {
  useAnimatedProps, useAnimatedReaction, useAnimatedStyle, useSharedValue, withDelay, withSpring, withTiming, type SharedValue,
} from 'react-native-reanimated';
import Svg, { Path, type PathProps } from 'react-native-svg';
import { useBook, useUnit, type Pose } from '../kit';
import { move } from '../tokens';

export type Inputs = readonly SharedValue<number>[];
export type Hinge = 'bottom' | 'top' | 'left' | 'right' | 'none';

/** How far p has got through the part from `a` to `b`, 0 to 1. */
export function part(p: number, a: number, b: number): number {
  'worklet';
  return Math.min(1, Math.max(0, (p - a) / (b - a)));
}
/** Soft start, soft stop. */
export function soft(t: number): number {
  'worklet';
  return t * t * (3 - 2 * t);
}
/** Arrives and slows, the way a pushed thing does. */
export function glide(t: number): number {
  'worklet';
  return 1 - (1 - t) * (1 - t) * (1 - t);
}
export function mix(a: number, b: number, t: number): number {
  'worklet';
  return a + (b - a) * t;
}

/** Follows another value on a spring, so a heavy thing arrives late and settles. Instant under reduced motion. */
export function useFollow(source: SharedValue<number>, stiffness: number, damping: number): SharedValue<number> {
  const { reduce } = useBook();
  const v = useSharedValue(0);
  useAnimatedReaction(() => source.value, (now, before) => {
    v.value = reduce || before === null ? now : withSpring(now, { stiffness, damping, mass: 1 });
  }, [reduce, stiffness, damping]);
  return v;
}

/** Moves to a number and stops there without swinging past it, for piles and sizes. Instant under reduced motion. */
export function useSettle(target: number): SharedValue<number> {
  const { reduce } = useBook();
  const v = useSharedValue(target);
  useEffect(() => { v.value = reduce ? target : withSpring(target, { stiffness: 170, damping: 26, mass: 1 }); }, [target, reduce, v]);
  return v;
}

/**
 * A cut-paper piece like the kit's Cut, for two things Cut leaves out: several values can move it (`inputs`,
 * handed to `drive` in order), and it can fold away and back up again when an answer changes (`on`).
 */
export function Piece({ x, y, w, h, order = 0, hinge = 'bottom', on = true, inputs, drive, origin, children }: {
  x: number; y: number; w: number; h: number; order?: number; hinge?: Hinge; on?: boolean;
  inputs?: Inputs; drive?: (v: number[]) => Pose; origin?: readonly [number, number]; children: ReactNode;
}) {
  const k = useUnit();
  const { reduce } = useBook();
  const still = reduce || (hinge === 'none' && on);
  const up = useSharedValue(still && on ? 1 : 0);
  const first = useRef(true);
  useEffect(() => {
    const wait = first.current ? order * move.popStep : 0;
    first.current = false;
    if (still) { up.value = on ? 1 : 0; return; }
    up.value = on ? withDelay(wait, withSpring(1, move.pop)) : withTiming(0, { duration: move.quick });
  }, [still, on, order, up]);
  const upright = hinge === 'left' || hinge === 'right';
  const fold = useAnimatedStyle(() => {
    const angle = (1 - up.value) * (hinge === 'top' || hinge === 'right' ? -88 : 88);
    return { opacity: up.value < 0.02 ? 0 : 1, transform: [{ perspective: move.perspective }, upright ? { rotateY: `${angle}deg` } : { rotateX: `${angle}deg` }] };
  });
  const art = <Svg width={w * k} height={h * k} viewBox={`0 0 ${w} ${h}`} style={s.visible}>{children}</Svg>;
  return (
    <Reanimated.View pointerEvents="none" style={[s.cut, { left: x * k, top: y * k, width: w * k, height: h * k, transformOrigin: hinge === 'none' ? 'center' : hinge }, fold]}>
      {drive && inputs ? <Moved inputs={inputs} drive={drive} origin={origin ? [origin[0] * k, origin[1] * k] : [(w * k) / 2, h * k]} k={k}>{art}</Moved> : art}
    </Reanimated.View>
  );
}

function Moved({ inputs, drive, origin, k, children }: { inputs: Inputs; drive: (v: number[]) => Pose; origin: readonly [number, number]; k: number; children: ReactNode }) {
  const style = useAnimatedStyle(() => {
    const pose = drive(inputs.map((input) => input.value));
    return {
      opacity: pose.o ?? 1,
      transform: [
        { translateX: (pose.x ?? 0) * k }, { translateY: (pose.y ?? 0) * k }, { rotate: `${pose.r ?? 0}deg` },
        { scaleX: pose.sx ?? pose.s ?? 1 }, { scaleY: pose.sy ?? pose.s ?? 1 },
      ],
    };
  });
  return <Reanimated.View style={[s.fill, { transformOrigin: `${origin[0]}px ${origin[1]}px` }, style]}>{children}</Reanimated.View>;
}

const MovingPath = Reanimated.createAnimatedComponent(Path);
/** A path whose shape is worked out from the inputs: a shelf that gives, a rope that goes slack. */
export function LivePath({ inputs, d, ...props }: Omit<PathProps, 'd'> & { inputs: Inputs; d: (v: number[]) => string }) {
  const animatedProps = useAnimatedProps(() => ({ d: d(inputs.map((input) => input.value)) }));
  return <MovingPath {...props} animatedProps={animatedProps} />;
}

/** A paper flap on a hinge. `open` runs 0 (shut) to 1 (`angle` degrees); past halfway its plain back shows. */
export function Flap({ x, y, w, h, side, angle = 150, order = 0, inputs, open, front, back }: {
  x: number; y: number; w: number; h: number; side: 'left' | 'right' | 'top'; angle?: number; order?: number;
  inputs: Inputs; open: (v: number[]) => number; front: ReactNode; back: ReactNode;
}) {
  const k = useUnit();
  const { reduce } = useBook();
  const up = useSharedValue(reduce ? 1 : 0);
  useEffect(() => { up.value = reduce ? 1 : withDelay(order * move.popStep, withSpring(1, move.pop)); }, [reduce, order, up]);
  const sign = side === 'right' ? 1 : side === 'top' ? 1 : -1;
  const turn = useAnimatedStyle(() => {
    const a = open(inputs.map((input) => input.value)) * angle * sign;
    return { transform: [{ perspective: 900 }, side === 'top' ? { rotateX: `${a}deg` } : { rotateY: `${a}deg` }] };
  });
  const rise = useAnimatedStyle(() => ({ transform: [{ perspective: move.perspective }, { rotateX: `${(1 - up.value) * 88}deg` }] }));
  const showFront = useAnimatedStyle(() => ({ opacity: open(inputs.map((input) => input.value)) * angle < 90 ? 1 : 0 }));
  const showBack = useAnimatedStyle(() => ({ opacity: open(inputs.map((input) => input.value)) * angle < 90 ? 0 : 1 }));
  const box = { width: w * k, height: h * k };
  const view = `0 0 ${w} ${h}`;
  return (
    <Reanimated.View pointerEvents="none" style={[s.cut, box, { left: x * k, top: y * k, transformOrigin: 'bottom' }, rise]}>
      <Reanimated.View style={[s.fill, { transformOrigin: side }, turn]}>
        <Reanimated.View style={[s.fill, showBack]}><Svg {...box} viewBox={view} style={s.visible}>{back}</Svg></Reanimated.View>
        <Reanimated.View style={[s.fill, showFront]}><Svg {...box} viewBox={view} style={s.visible}>{front}</Svg></Reanimated.View>
      </Reanimated.View>
    </Reanimated.View>
  );
}

const s = StyleSheet.create({
  cut: { position: 'absolute' },
  fill: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0 },
  visible: { overflow: 'visible' },
});
