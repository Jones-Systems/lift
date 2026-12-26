// Paper parts for the plan screens: leaves that unfold, blocks that slide to a new place, and
// small figures on their own patch of light.
import { createContext, memo, useContext, useEffect, useRef, type ReactNode } from 'react';
import { Platform, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import Animated, {
  cancelAnimation, Easing, LinearTransition, useAnimatedStyle, useSharedValue, withDelay, withSpring, withTiming, type SharedValue,
} from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';
import { figureCycleMs, PaperFigure } from '../../../../features/shared/illustration';
import { MotionProvider, useReduceMotion } from '../../../../features/shared/motionProvider';
import { PlannedGrip } from '../../../athlete/PlannedGrip';
import type { Move } from '../../../contract';
import { hop, useReveal } from '../motion';
import { d, light, theme } from '../ui';

const slide = LinearTransition.duration(380).easing(Easing.bezier(0.2, 1.1, 0.3, 1));
const unfold = { stiffness: 170, damping: 19, mass: 0.9 };

/** A block of steady size. When something above it opens or closes, it slides to its new place instead of jumping. */
export function Slab({ children, style, testID }: { children: ReactNode; style?: StyleProp<ViewStyle>; testID?: string }) {
  const reduced = useReduceMotion();
  return <Animated.View testID={testID} layout={reduced ? undefined : slide} style={style}>{children}</Animated.View>;
}
/** Holds slabs and changes size with them. The web stretches a sliding block that resizes, so there only its slabs slide. */
export const Holder = Platform.OS === 'web' ? View : Slab;

type Folds = { open: SharedValue<number>; heights: SharedValue<Record<number, number>> };
const FoldContext = createContext<Folds | null>(null);

/** Opens its leaves like a folded letter. Everything is in place from the first frame; only the paper turns. */
export function Unfold({ children, still }: { children: ReactNode; still?: boolean }) {
  const reduced = useReduceMotion();
  const flat = reduced || !!still;
  const open = useSharedValue(flat ? 1 : 0);
  const heights = useSharedValue<Record<number, number>>({});
  const from = useRef(flat);
  useEffect(() => {
    open.value = from.current || reduced ? 1 : withSpring(1, unfold);
    return () => cancelAnimation(open);
  }, [open, reduced]);
  return <FoldContext.Provider value={{ open, heights }}>{children}</FoldContext.Provider>;
}

/** The table side of an open sheet. It grows with the unfolding paper, so no empty card ever shows. */
export function Backing({ still }: { still?: boolean }) {
  const reduced = useReduceMotion();
  const flat = useRef(reduced || !!still);
  const open = useSharedValue(flat.current ? 1 : 0);
  useEffect(() => {
    open.value = flat.current || reduced ? 1 : withSpring(1, unfold);
    return () => cancelAnimation(open);
  }, [open, reduced]);
  const motion = useAnimatedStyle(() => ({ transform: [{ scaleY: 0.12 + open.value * 0.88 }] }));
  return <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, s.hinge, s.backing, motion]} />;
}

/** One leaf, counted from the top. Odd leaves turn the other way, so the letter opens in a zigzag. */
export function Leaf({ at, children, style }: { at: number; children: ReactNode; style?: StyleProp<ViewStyle> }) {
  const folds = useContext(FoldContext);
  if (!folds) throw Error('A leaf needs a folded sheet around it');
  const { open, heights } = folds;
  const motion = useAnimatedStyle(() => {
    const turn = (1 - open.value) * d.plan.fold;
    const lost = 1 - Math.cos(turn * Math.PI / 180);
    let above = 0;
    for (let i = 0; i < at; i++) above += heights.value[i] ?? 0;
    return { transform: [{ translateY: -above * lost }, { perspective: d.plan.far }, { rotateX: `${at % 2 ? turn : -turn}deg` }] };
  });
  const shade = useAnimatedStyle(() => ({ opacity: Math.max(0, 1 - open.value) }));
  return (
    <Animated.View style={[s.hinge, style, motion]} onLayout={event => {
      const { height } = event.nativeEvent.layout;
      if (heights.value[at] !== height) heights.value = { ...heights.value, [at]: height };
    }}>
      {children}
      <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, s.shade, shade]} />
    </Animated.View>
  );
}

/** Brings itself into view when it opens. */
export function Revealed({ children }: { children: ReactNode }) {
  const ref = useRef<View>(null);
  const reveal = useReveal();
  useEffect(() => {
    const frame = requestAnimationFrame(() => reveal(ref.current));
    return () => cancelAnimationFrame(frame);
  }, [reveal]);
  return <View ref={ref} collapsable={false}>{children}</View>;
}

/** Turns a new page over where the old one was. */
export function PageTurn({ children, on }: { children: ReactNode; on: boolean }) {
  const reduced = useReduceMotion();
  const turned = useSharedValue(on && !reduced ? 0 : 1);
  useEffect(() => {
    turned.value = reduced ? 1 : withSpring(1, unfold);
    return () => cancelAnimation(turned);
  }, [reduced, turned]);
  const motion = useAnimatedStyle(() => ({
    transform: [{ perspective: d.plan.far }, { rotateY: `${(1 - turned.value) * -d.plan.turn}deg` }],
  }));
  return <Animated.View style={[s.spine, motion]}>{children}</Animated.View>;
}

/** Hops once whenever its value changes, so a new number is noticed. */
export function Hop({ on, children, style }: { on: string | number; children: ReactNode; style?: StyleProp<ViewStyle> }) {
  const reduced = useReduceMotion();
  const y = useSharedValue(0);
  const last = useRef(on);
  useEffect(() => {
    if (last.current === on) return;
    last.current = on;
    if (!reduced) { y.value = 1; y.value = withSpring(0, hop); }
  }, [on, reduced, y]);
  useEffect(() => () => cancelAnimation(y), [y]);
  const motion = useAnimatedStyle(() => ({ transform: [{ translateY: -y.value * d.gap.sm }] }));
  return <Animated.View style={[style, motion]}>{children}</Animated.View>;
}

const patches = [
  ['M8 58C2 30 24 6 54 8C84 8 100 30 94 60C90 84 70 94 46 92C24 92 12 80 8 58Z', light.butter],
  ['M12 34C22 10 50 2 74 14C96 26 98 58 86 76C72 96 36 96 18 80C4 68 4 52 12 34Z', light.peach],
  ['M6 46C8 20 34 4 62 10C88 16 100 42 92 66C84 90 56 98 32 90C12 84 4 68 6 46Z', light.sky],
] as const;

/** A movement held at the pose that says what it is, on its own cut patch of light. */
export const Spot = memo(function Spot({ move, size, patch = 0 }: { move: Move; size: number; patch?: number }) {
  const [shape, color] = patches[patch % patches.length];
  return (
    <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={{ width: size, height: size }}>
      <Svg style={StyleSheet.absoluteFill} width="100%" height="100%" viewBox="0 0 100 100"><Path d={shape} fill={color} /></Svg>
      <Pose move={move} size={size} />
    </View>
  );
});

export const Pose = memo(function Pose({ move, size }: { move: Move; size: number }) {
  return (
    <MotionProvider reduceMotion>
      <PlannedGrip move={move}><PaperFigure movement={move.movement} size={size} decorative /></PlannedGrip>
    </MotionProvider>
  );
});

/** A figure that does one slow repetition when it arrives, then stands and waits. */
export function OneRep({ move, size }: { move: Move; size: number }) {
  const reduced = useReduceMotion();
  const rep = useSharedValue(0);
  useEffect(() => {
    if (reduced) return;
    rep.value = 0;
    rep.value = withDelay(420, withTiming(1, { duration: figureCycleMs(move.movement), easing: Easing.linear }));
    return () => cancelAnimation(rep);
  }, [move.movement, reduced, rep]);
  return <PlannedGrip move={move}><PaperFigure movement={move.movement} size={size} state="demo" progress={rep} decorative /></PlannedGrip>;
}

/** Rises over the bottom edge to say what just changed, and offers the way back. */
export function useSlipRise() {
  const reduced = useReduceMotion();
  const up = useSharedValue(reduced ? 1 : 0);
  useEffect(() => {
    up.value = reduced ? 1 : withTiming(1, { duration: 320, easing: Easing.bezier(0.2, 1.2, 0.3, 1) });
    return () => cancelAnimation(up);
  }, [reduced, up]);
  return useAnimatedStyle(() => ({ transform: [{ translateY: (1 - up.value) * d.touch * 2 }, { rotate: `${(1 - up.value) * -2}deg` }] }));
}

const sheetCorners = { borderTopLeftRadius: d.round.xl, borderTopRightRadius: d.round.lg, borderBottomLeftRadius: d.round.lg, borderBottomRightRadius: d.round.xl };
const s = StyleSheet.create({
  hinge: { transformOrigin: 'top' },
  spine: { transformOrigin: 'left' },
  backing: { ...sheetCorners, backgroundColor: theme.card, shadowColor: light.shadow, shadowOpacity: d.solid, shadowRadius: d.gap.lg, shadowOffset: { width: 0, height: d.gap.xs } },
  shade: { backgroundColor: light.shadow },
});
