import { useEffect, useRef, useState } from 'react';
import { ScrollView, StyleSheet, View, useWindowDimensions } from 'react-native';
import Animated, { cancelAnimation, useAnimatedStyle, useSharedValue, withSequence, withTiming } from 'react-native-reanimated';
import { Icon } from '../../../features/shared/icons';
import { useReduceMotion } from '../../../features/shared/motionProvider';
import type { Entry, Plan } from '../../contract';
import { useStudioFontScale } from '../../typeScale';
import { countOf } from './model';
import { Fill, lift, Tap } from './motion';
import { d, Txt, useGround } from './ui';
import { skippedOf } from './workout/change';

export type SetPathProps = {
  plan: Plan; entries: readonly Entry[];
  /** Tapping an exercise's mark. Without it the marks are a picture only. */
  onMove?(moveId: string): void;
  compact?: boolean;
};

/** The whole workout in one line: a numbered mark for each exercise, then one short bar for each of its sets. */
export function SetPath({ plan, entries, onMove, compact }: SetPathProps) {
  const ground = useGround();
  const scale = Math.min(1.4, useStudioFontScale());
  const small = compact || useWindowDimensions().height < 640;
  const size = Math.round((small ? d.track.markSmall : d.track.mark) * scale);
  const [width, setWidth] = useState(0);
  const doneOf = (id: string) => entries.filter(entry => entry.moveId === id).length;
  const waiting = plan.moves.findIndex(move => doneOf(move.id) < move.sets);
  const now = waiting < 0 ? plan.moves.length - 1 : waiting;
  // With many exercises only the current one shows its sets, so nothing touches or is cut off.
  const folded = plan.moves.length > d.track.open;
  const steps = plan.moves.reduce((sum, move, i) => sum + (folded && i !== now ? 0 : move.sets), 0);
  const least = plan.moves.length * (size + d.gap.sm) + steps * (d.track.barLeast + d.gap.xs);
  const wide = width > 0 && least > width;
  const scroll = useRef<ScrollView>(null);
  useEffect(() => { if (wide) scroll.current?.scrollTo({ x: Math.max(0, now * (size + d.gap.sm) - width / 2), animated: false }); }, [now, size, wide, width]);

  const art = (
    <View style={[s.line, wide ? { width: least } : s.full, { minHeight: onMove ? d.track.tall : size }]}>
      {/* The bars and marks are one picture to a screen reader. The buttons above them name each exercise. */}
      <View accessible accessibilityRole="progressbar" accessibilityLabel="Confirmed sets" pointerEvents="none"
        accessibilityValue={{ min: 0, now: entries.length, max: plan.total }} style={StyleSheet.absoluteFill} />
      {plan.moves.map((move, i) => {
        const done = doneOf(move.id);
        const bars = folded && i !== now ? 0 : move.sets;
        const part = (
          <>
            <Mark number={i + 1} size={size} current={i === now && waiting >= 0} done={done >= move.sets} />
            {Array.from({ length: bars }, (_, set) => (
              <Fill key={set} share={set < done ? 1 : 0} height={d.track.bar} color={ground.mark}
                back={i === now && set === done ? ground.muted : ground.track} style={s.bar} />
            ))}
          </>
        );
        const grow = [s.part, { flexGrow: size / d.track.barMost + bars, minHeight: onMove ? d.track.tall : size }];
        return onMove ? (
          <Tap key={move.id} onPress={() => onMove(move.id)} style={grow} accessibilityHint="Shows how to do it and every set"
            accessibilityLabel={`Exercise ${i + 1}, ${move.name}, ${done} of ${countOf(move.sets + skippedOf(plan, move.id), 'set')} done`}>{part}</Tap>
        ) : <View key={move.id} style={grow}>{part}</View>;
      })}
    </View>
  );
  return (
    <View style={s.full} onLayout={({ nativeEvent }) => { if (nativeEvent.layout.width) setWidth(nativeEvent.layout.width); }}>
      {wide ? <ScrollView ref={scroll} horizontal showsHorizontalScrollIndicator={false}>{art}</ScrollView> : art}
    </View>
  );
}

/** One exercise. It fills when it becomes the current one, and gives a short nudge as its last set is logged. */
function Mark({ number, size, current, done }: { number: number; size: number; current: boolean; done: boolean }) {
  const ground = useGround();
  const reduced = useReduceMotion();
  const scale = useSharedValue(1);
  const was = useRef(done);
  useEffect(() => {
    if (done && !was.current && !reduced) scale.value = withSequence(withTiming(1.16, { duration: 140 }), withTiming(1, { duration: 320, easing: lift }));
    was.current = done;
    return () => cancelAnimation(scale);
  }, [done, reduced, scale]);
  const motion = useAnimatedStyle(() => ({ transform: [{ scale: scale.value }] }));
  return (
    <Animated.View style={[s.mark, { width: size, height: size, borderRadius: size / 2, backgroundColor: done ? ground.mark : current ? ground.ink : ground.track }, motion]}>
      {done ? <Icon name="check" size={size * 0.62} color={ground.onMark} />
        : <Txt role="strong" center color={current ? (ground.name === 'deep' ? ground.onAction : ground.onMark) : ground.ink}>{number}</Txt>}
    </Animated.View>
  );
}

const s = StyleSheet.create({
  full: { alignSelf: 'stretch' },
  line: { flexDirection: 'row', alignItems: 'center', gap: d.gap.sm },
  part: { flexShrink: 1, flexBasis: 0, flexDirection: 'row', alignItems: 'center', gap: d.gap.xs },
  mark: { flexShrink: 0, alignItems: 'center', justifyContent: 'center' },
  bar: { flexGrow: 1, flexShrink: 1, flexBasis: 0, minWidth: d.track.barLeast, maxWidth: d.track.barMost * 2 },
});
