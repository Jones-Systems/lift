import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Pressable, ScrollView, StyleSheet, View, useWindowDimensions } from 'react-native';
import Animated, { cancelAnimation, useAnimatedStyle, useSharedValue, withSequence, withTiming } from 'react-native-reanimated';
import { useReduceMotion } from '../../../../features/shared/motionProvider';
import type { Move } from '../../../contract';
import { Icon } from '../../../../features/shared/icons';
import { Fill, Tap } from '../motion';
import { face } from '../tokens';
import { Txt, useGround, useGutter } from '../ui';
import { d, w } from './tokens';

/** The short steps of an exercise, with the person's own main cue first. */
export function stepsOf(move: Move, main?: string) {
  const cues = move.cues?.length ? move.cues : [move.cue];
  return main && cues.includes(main) ? [main, ...cues.filter(cue => cue !== main)] : [...cues];
}

/** Every step at once, for a page with room to read them. */
export function StepList({ steps, on }: { steps: readonly string[]; on?: number }) {
  return (
    <View style={s.list}>
      {steps.map((step, i) => (
        <View key={step} style={s.step}>
          <Txt tone="accent" style={s.number}>{i + 1}</Txt>
          <Txt tone={on === undefined || on === i ? 'ink' : 'muted'} style={s.words}>{step}</Txt>
        </View>
      ))}
    </View>
  );
}

/**
 * How to do it, one step at a time, sideways. While the person is moving it goes on to the next step by itself,
 * until a finger takes over. A tap shows the next step.
 */
export function Cues({ steps, moving, beat = 0, children }: {
  steps: readonly string[]; moving: boolean; /** How many repeats the person has begun. The next step comes with a new one. */ beat?: number;
  /** Stands at the end of the line below the step. */ children?: ReactNode;
}) {
  const ground = useGround();
  const reduced = useReduceMotion();
  const gutter = useGutter();
  const { width: page, height } = useWindowDimensions();
  const role = height < 700 ? 'body' : 'lead';
  const [width, setWidth] = useState(page);
  const [at, go] = useState(0);
  const held = useRef(false);
  const list = useRef<ScrollView>(null);
  useEffect(() => { if (beat && !held.current) go(old => (old + 1) % steps.length); }, [beat, steps.length]);
  // Without a live person there is no repeat to follow, so time moves the steps on.
  useEffect(() => {
    if (!moving || reduced || held.current || steps.length < 2) return;
    const timer = setInterval(() => { if (!held.current) go(old => (old + 1) % steps.length); }, w.cue.alone);
    return () => clearInterval(timer);
  }, [beat, moving, reduced, steps.length]);
  // By itself the step changes in place, with a short fade. Only a finger moves the words sideways.
  const seen = useSharedValue(1);
  const shown = useAnimatedStyle(() => ({ opacity: seen.value }));
  const was = useRef(at);
  useEffect(() => {
    if (held.current) return;
    const same = was.current === at;
    was.current = at;
    if (reduced || same) { list.current?.scrollTo({ x: at * width, animated: false }); return; }
    seen.value = withSequence(withTiming(0, { duration: w.cue.fade }), withTiming(1, { duration: w.cue.fade * 1.5 }));
    const timer = setTimeout(() => { if (!held.current) list.current?.scrollTo({ x: at * width, animated: false }); }, w.cue.fade);
    return () => { clearTimeout(timer); cancelAnimation(seen); seen.value = 1; };
  }, [at, reduced, seen, width]);
  const byHand = () => { held.current = true; };
  const forward = (from: number) => {
    byHand();
    const to = (from + 1) % steps.length;
    go(to);
    list.current?.scrollTo({ x: to * width, animated: !reduced });
  };
  return (
    <View onLayout={({ nativeEvent }) => { if (nativeEvent.layout.width) setWidth(nativeEvent.layout.width); }} accessibilityLabel="How to do it" role="group">
      <Animated.View style={shown}><ScrollView ref={list} horizontal pagingEnabled showsHorizontalScrollIndicator={false} scrollEventThrottle={32}
        onTouchStart={byHand} onScrollBeginDrag={byHand}
        onScroll={({ nativeEvent }) => { if (held.current) go(Math.min(steps.length - 1, Math.max(0, Math.round(nativeEvent.contentOffset.x / width)))); }}>
        {steps.map((cue, i) => steps.length > 1 ? (
          <Tap key={cue} accessibilityLabel={`Step ${i + 1} of ${steps.length}. ${cue}`} accessibilityHint="Shows the next step" hitSlop={d.gap.sm} onPress={() => forward(i)}
            style={[s.cue, { width, paddingHorizontal: gutter }]}>
            <Txt role={role}>{cue}</Txt>
          </Tap>
        ) : <View key={cue} style={[s.cue, { width, paddingHorizontal: gutter }]}><Txt role={role}>{cue}</Txt></View>)}
      </ScrollView></Animated.View>
      <View style={[s.under, { paddingHorizontal: gutter }]}>
      {steps.length > 1 && (
        <Pressable onPress={() => forward(at)} accessible={false} focusable={false} aria-hidden accessibilityElementsHidden importantForAccessibility="no-hide-descendants"
          style={s.dots}>
          {steps.map((cue, i) => <Fill key={cue} share={i === at ? 1 : 0} height={d.gap.xs - 1} color={ground.ink} back={ground.track} style={s.dot} />)}
          <Icon name="chevron-right" size={d.icon.inline} color={ground.ink} />
        </Pressable>
      )}
      {children}
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  list: { gap: d.gap.sm },
  step: { flexDirection: 'row', gap: d.gap.md },
  number: { fontFamily: face.strong, minWidth: d.gap.lg },
  words: { flex: 1 },
  // A step is a full touch high. The line of dashes sits in its lower part, so nothing moves down for it.
  cue: { paddingTop: d.gap.xs, paddingBottom: d.gap.xl },
  under: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: d.touch, marginTop: -d.gap.xl },
  dots: { flexGrow: 1, flexDirection: 'row', alignItems: 'center', gap: d.gap.xs, minHeight: d.touch },
  dot: { width: d.gap.xl },
});
