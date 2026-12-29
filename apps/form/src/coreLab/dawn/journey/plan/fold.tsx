// How the plan screens move: a row opens from under the line that was tapped, blocks slide to a new place, and a
// changed number or row is tinted for a moment where it changed.
import { useCallback, useEffect, useRef, useState, type ReactNode, type RefObject } from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import Animated, { cancelAnimation, Easing, LinearTransition, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { useReduceMotion } from '../../../../features/shared/motionProvider';
import { useReveal } from '../motion';
import { d, useGround } from '../ui';
import { p } from './tokens';

const slide = LinearTransition.duration(p.time.slide).easing(Easing.bezier(0.45, 0.05, 0.2, 1));

/** A block that slides to its new place when its neighbours come, go or change order. `still` leaves it to the page. */
export function Slab({ children, style, still, testID }: { children: ReactNode; style?: StyleProp<ViewStyle>; still?: boolean; testID?: string }) {
  const reduced = useReduceMotion();
  return <Animated.View testID={testID} layout={reduced || still ? undefined : slide} style={style}>{children}</Animated.View>;
}

/** The same view with a little room over it. A row taller than the screen then stops with its own title clear of the top edge. */
const roomAbove = (view: View | null) => view && {
  measureInWindow: (then: (x: number, y: number, width: number, height: number) => void) =>
    view.measureInWindow((x, y, width, height) => then(x, y - p.above, width, height && height + p.above)),
} as View;

/**
 * Something that opens and closes in place. The page below follows its lower edge, so nothing overlaps and nothing
 * vanishes at once. `within` is what stays in view while it opens; the opened part itself when left out.
 */
export function useFold(open: boolean, within?: RefObject<View | null>) {
  const flat = useReduceMotion();
  const box = useRef<View>(null);
  const reveal = useReveal();
  const part = useSharedValue(open ? 1 : 0);
  const tall = useSharedValue(0);
  // Its height is known a moment after it is there, and only then does it open.
  const [laid, lay] = useState(open);
  const [rested, rest] = useState(open);
  useEffect(() => {
    if (!open) rest(false);
    if (!laid && !flat) return;
    if (!open) {
      part.value = flat ? 0 : withTiming(0, { duration: p.time.close, easing: Easing.bezier(0.4, 0, 0.3, 1) });
      const timer = setTimeout(() => lay(false), flat ? 0 : p.time.close);
      return () => clearTimeout(timer);
    }
    part.value = flat ? 1 : withTiming(1, { duration: p.time.open, easing: Easing.bezier(0.35, 0.05, 0.2, 1) });
    if (flat) { rest(true); return; }
    const timer = setTimeout(() => rest(true), p.time.open);
    return () => clearTimeout(timer);
  }, [flat, laid, open, part]);
  useEffect(() => () => cancelAnimation(part), [part]);
  const opened = useRef(open);
  useEffect(() => {
    if (open === opened.current) return;
    if (!open || (!laid && !flat)) { opened.current = open && opened.current; return; }
    opened.current = true;
    const until = Date.now() + (flat ? 0 : p.time.open);
    let frame = 0;
    const look = () => { reveal(roomAbove((within ?? box).current), true); if (Date.now() < until) frame = requestAnimationFrame(look); };
    frame = requestAnimationFrame(look);
    // A phone that was busy may still have a little of the way to go once the row has its full height.
    const last = setTimeout(() => reveal(roomAbove((within ?? box).current)), (flat ? 0 : p.time.open) + p.time.settle);
    return () => { cancelAnimationFrame(frame); clearTimeout(last); };
  }, [flat, laid, open, reveal, within]);
  const measured = useCallback((height: number) => {
    tall.value = height;
    if (!laid) requestAnimationFrame(() => lay(true));
  }, [laid, tall]);
  return { open, shown: open || (laid && !flat), rested: open && rested, laid, flat, box, part, measured, tall };
}

export function Fold({ fold, children }: { fold: ReturnType<typeof useFold>; children: ReactNode }) {
  const { open, shown, rested, laid, flat, box, part, tall, measured } = fold;
  const edge = useAnimatedStyle(() => ({ marginBottom: flat ? 0 : (part.value - 1) * tall.value }));
  if (!shown) return null;
  return (
    <View ref={box} collapsable={false} aria-hidden={!open || undefined} pointerEvents={open ? 'auto' : 'none'}
      style={[!rested && s.clip, !laid && !flat && s.unmeasured]}>
      <Animated.View style={edge} onLayout={event => measured(event.nativeEvent.layout.height)}>{children}</Animated.View>
    </View>
  );
}

/** Tints what it holds for a moment whenever `on` changes, so the eye finds what is new. `arriving` tints it from the start. */
export function Mark({ on, arriving, children, style }: { on?: string | number; arriving?: boolean; children: ReactNode; style?: StyleProp<ViewStyle> }) {
  const ground = useGround();
  const reduced = useReduceMotion();
  const tint = useSharedValue(0);
  const last = useRef(arriving ? undefined : on);
  useEffect(() => {
    if (last.current === on) return;
    last.current = on;
    if (reduced || on === undefined) return;
    tint.value = 1;
    tint.value = withTiming(0, { duration: p.time.tint, easing: Easing.in(Easing.quad) });
    return () => cancelAnimation(tint);
  }, [on, reduced, tint]);
  const motion = useAnimatedStyle(() => ({ opacity: tint.value }));
  return (
    <View style={style}>
      <Animated.View pointerEvents="none" style={[s.tint, { backgroundColor: ground.panelOn }, motion]} />
      {children}
    </View>
  );
}

const s = StyleSheet.create({
  clip: { overflow: 'hidden' },
  unmeasured: { height: 0 },
  tint: { position: 'absolute', top: 0, bottom: 0, left: -d.gap.sm, right: -d.gap.sm, borderRadius: d.round.sm },
});
