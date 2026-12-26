// Paper parts for the plan screens: leaves that fold and unfold, blocks that slide to a new place,
// and small figures on their own patch of light.
import { createContext, memo, useCallback, useContext, useEffect, useRef, useState, type ReactNode, type RefObject } from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import Animated, {
  cancelAnimation, Easing, LinearTransition, useAnimatedStyle, useSharedValue, withDelay, withSequence, withSpring, withTiming,
} from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';
import { figureCycleMs, PaperFigure } from '../../../../features/shared/illustration';
import { MotionProvider, useReduceMotion } from '../../../../features/shared/motionProvider';
import { PlannedGrip } from '../../../athlete/PlannedGrip';
import type { Move } from '../../../contract';
import { areaOf } from '../model';
import { hop, useReveal } from '../motion';
import { d, light } from '../ui';

/** How long a row takes to its new place, in milliseconds. */
export const slideTime = 460;
const slide = LinearTransition.duration(slideTime).easing(Easing.bezier(0.45, 0.05, 0.2, 1));
const unfold = { stiffness: 170, damping: 22, mass: 0.9 };
/** How long paper takes to fold away, and when an opening sheet lies flat, in milliseconds. */
export const foldTime = 280;
const restTime = 560;

/** A block that slides to its new place when its neighbours come, go or change order. `still` leaves it to the page. */
export function Slab({ children, style, still, testID }: { children: ReactNode; style?: StyleProp<ViewStyle>; still?: boolean; testID?: string }) {
  const reduced = useReduceMotion();
  return <Animated.View testID={testID} layout={reduced || still ? undefined : slide} style={style}>{children}</Animated.View>;
}

/**
 * A letter of leaves that opens and closes. The page below follows the edge of the paper, so nothing overlaps
 * and nothing vanishes at once. `within` is what stays in view while it opens; the sheet itself when left out.
 */
export function useFold(open: boolean, within?: RefObject<View | null>) {
  const flat = useReduceMotion();
  const box = useRef<View>(null);
  const reveal = useReveal();
  const paper = useSharedValue(open ? 1 : 0);
  const tall = useSharedValue(0);
  const heights = useSharedValue<Record<number, number>>({});
  // Its height is known a moment after it is there, and only then does it turn.
  const [laid, lay] = useState(open);
  const [rested, rest] = useState(open);
  useEffect(() => {
    if (!open) rest(false);
    if (!laid) return;
    if (!open) {
      paper.value = flat ? 0 : withTiming(0, { duration: foldTime, easing: Easing.bezier(0.4, 0, 0.4, 1) });
      const timer = setTimeout(() => lay(false), flat ? 0 : foldTime);
      return () => clearTimeout(timer);
    }
    paper.value = flat ? 1 : withSpring(1, unfold);
    const timer = setTimeout(() => rest(true), flat ? 0 : restTime);
    return () => clearTimeout(timer);
  }, [flat, laid, open, paper]);
  useEffect(() => () => cancelAnimation(paper), [paper]);
  const opened = useRef(open);
  useEffect(() => {
    if (open === opened.current) return;
    if (!open || !laid) { opened.current = open && opened.current; return; }
    opened.current = true;
    const until = Date.now() + (flat ? 0 : restTime);
    let frame = 0;
    const look = () => { reveal((within ?? box).current, true); if (Date.now() < until) frame = requestAnimationFrame(look); };
    frame = requestAnimationFrame(look);
    return () => cancelAnimationFrame(frame);
  }, [flat, laid, open, reveal, within]);
  const measured = useCallback((height: number) => {
    tall.value = height;
    if (!laid) requestAnimationFrame(() => lay(true));
  }, [laid, tall]);
  return { open, shown: open || (laid && !flat), rested: open && rested, laid, flat, box, paper, tall, heights, measured };
}
type Folding = ReturnType<typeof useFold>;
const FoldContext = createContext<Folding | null>(null);

export function Fold({ fold, children }: { fold: Folding; children: ReactNode }) {
  const { open, shown, rested, laid, flat, box, paper, tall, measured } = fold;
  const edge = useAnimatedStyle(() => ({ marginBottom: flat ? 0 : (Math.cos((1 - paper.value) * d.plan.fold * Math.PI / 180) - 1) * tall.value }));
  if (!shown) return null;
  return (
    <View ref={box} collapsable={false} aria-hidden={!open || undefined} pointerEvents={open ? 'auto' : 'none'}
      style={[!rested && s.clip, !laid && !flat && s.unmeasured]}>
      <Animated.View style={edge} onLayout={event => measured(event.nativeEvent.layout.height)}>
        <FoldContext.Provider value={fold}>{children}</FoldContext.Provider>
      </Animated.View>
    </View>
  );
}

/** One leaf, counted from the top. Odd leaves turn the other way, so the letter opens in a zigzag. */
export function Leaf({ at, children, style }: { at: number; children: ReactNode; style?: StyleProp<ViewStyle> }) {
  const fold = useContext(FoldContext);
  if (!fold) throw Error('A leaf needs a folded sheet around it');
  const { flat, paper, heights } = fold;
  const motion = useAnimatedStyle(() => {
    const turn = flat ? 0 : (1 - paper.value) * d.plan.fold;
    const lost = 1 - Math.cos(turn * Math.PI / 180);
    let above = 0;
    for (let i = 0; i < at; i++) above += heights.value[i] ?? 0;
    return { transform: [{ translateY: -above * lost }, { perspective: d.plan.far }, { rotateX: `${at % 2 ? turn : -turn}deg` }] };
  });
  const shade = useAnimatedStyle(() => ({ opacity: flat ? 0 : Math.max(0, 1 - paper.value) }));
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

/** Lifts a row a little while it changes places, so the eye can follow it. */
export function Carry({ on, children }: { on?: number; children: ReactNode }) {
  const reduced = useReduceMotion();
  const up = useSharedValue(0);
  useEffect(() => {
    if (!on || reduced) return;
    up.value = withSequence(withTiming(1, { duration: 140 }), withTiming(0, { duration: 340, easing: Easing.inOut(Easing.quad) }));
    return () => cancelAnimation(up);
  }, [on, reduced, up]);
  const motion = useAnimatedStyle(() => ({ transform: [{ scale: 1 + up.value * 0.035 }, { rotate: `${up.value * -0.8}deg` }] }));
  return <Animated.View style={motion}>{children}</Animated.View>;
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

const tones: Readonly<Record<string, number>> = { Legs: 0, 'Chest and arms': 0, Back: 1, Calves: 1, Arms: 1, Hips: 2, Middle: 2, Shoulders: 2 };
/** The cut and colour an exercise keeps wherever it goes, so the eye can follow it when the order changes. */
export const toneOf = (move: Pick<Move, 'id'>) => tones[areaOf(move)] ?? 0;

/** An exercise held at the pose that says what it is, on its own cut patch of light. */
export const Spot = memo(function Spot({ move, size }: { move: Move; size: number }) {
  const [shape, color] = patches[toneOf(move)];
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

const s = StyleSheet.create({
  hinge: { transformOrigin: 'top' },
  spine: { transformOrigin: 'left' },
  clip: { overflow: 'hidden' },
  unmeasured: { height: 0 },
  shade: { backgroundColor: light.shadow },
});
