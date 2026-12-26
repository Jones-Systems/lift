import { tokens as v3 } from '../../../features/shared/editions.tokens';
import { useEffect, useRef } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import Animated, { cancelAnimation, useAnimatedStyle, useSharedValue, withSequence, withSpring, withTiming } from 'react-native-reanimated';
import { Icon } from '../../../features/shared/icons';
import { PressFeedback } from '../../../features/shared/motionPrimitives';
import { useReduceMotion } from '../../../features/shared/motionProvider';
import { loadLabel } from '../../../features/training/model';
import type { Theme } from '../../contract';
import { choiceProps } from '../../groups/choices';
import { Words } from './lettering';
import { crew } from './crew.tokens';
import { logArt as art } from './log.tokens';
import type { Unit } from './model';
import { lift } from './motion';
import { workoutArt } from './workout.tokens';
import { useStepScale } from './WorkoutMarks';

export type LogSet = { id: string; reps: number; kg: number };

function SetStep({ theme, set, index, count, selected, unit, onPress }: {
  theme: Theme; set: LogSet; index: number; count: number; selected: boolean; unit: Unit; onPress(): void;
}) {
  const reduced = useReduceMotion();
  const pop = useSharedValue(1);
  useEffect(() => {
    if (reduced) return;
    pop.value = withSequence(withTiming(selected ? 1.14 : 1, { duration: 90 }), withSpring(1, { ...lift, damping: 11 }));
    return () => cancelAnimation(pop);
  }, [pop, reduced, selected, set.reps]);
  const swell = useAnimatedStyle(() => ({ transform: [{ scale: pop.value }] }));
  const size = art.set.size * useStepScale();
  const load = set.kg > 0 ? loadLabel(set.kg, unit) : 'bodyweight';
  return (
    <PressFeedback accessibilityLabel={`Set ${index + 1} of ${count}. ${set.reps} reps, ${load}`} {...choiceProps('radio', selected, onPress)} style={styles.slot}>
      <Animated.View style={[styles.ball, { width: size, height: size, borderRadius: size / 2, backgroundColor: selected ? workoutArt.color.step : crew.color.sand, borderColor: selected ? theme.action : crew.color.sandDeep }, swell]}>
        <Words theme={theme} role="strong" style={styles.reps}>{set.reps}</Words>
      </Animated.View>
      <Words theme={theme} role="note" color={selected ? theme.ink : theme.muted}>{set.kg > 0 ? load : `Set ${index + 1}`}</Words>
    </PressFeedback>
  );
}

/** Sets go sideways. The one that is lit is the one the steppers change. */
export function LogSets({ theme, sets, selected, unit, select, add, remove }: {
  theme: Theme; sets: readonly LogSet[]; selected: number; unit: Unit; select(index: number): void; add(): void; remove(): void;
}) {
  const lane = useRef<ScrollView>(null);
  const large = useStepScale() > 1.2;
  useEffect(() => { lane.current?.scrollTo({ x: Math.max(0, (selected - 1) * art.set.slot), animated: true }); }, [selected, sets.length]);
  return (
    <View style={[styles.setRow, large && styles.setStack]}>
      <ScrollView ref={lane} horizontal showsHorizontalScrollIndicator={false} style={styles.lane} contentContainerStyle={styles.sets}
        accessibilityRole="radiogroup" accessibilityLabel="Sets">
        {sets.map((set, i) => (
          <SetStep key={set.id} theme={theme} set={set} index={i} count={sets.length} selected={i === selected} unit={unit} onPress={() => select(i)} />
        ))}
      </ScrollView>
      <View style={[styles.sets, large && styles.apart]}>
        <PressFeedback accessibilityLabel="Add a set" onPress={add} style={styles.slot}>
          <View style={[styles.ball, styles.add, { borderColor: theme.action }]}><Icon name="plus" size={24} color={theme.action} /></View>
          <Words theme={theme} role="note" color={theme.action}>Add</Words>
        </PressFeedback>
        {sets.length > 1 && (
          <PressFeedback accessibilityLabel={`Remove set ${selected + 1}`} onPress={remove} style={styles.slot}>
            <View style={[styles.ball, styles.none]}><Icon name="trash-2" size={21} color={theme.muted} /></View>
            <Words theme={theme} role="note" color={theme.muted}>Remove</Words>
          </PressFeedback>
        )}
      </View>
    </View>
  );
}

/** The value on top, then one wide minus and one wide plus. The value comes up when it grows and down when it shrinks. */
export function LogStepper({ theme, name, value, amount, less, more }: {
  theme: Theme; name: 'reps' | 'weight';
  /** What it reads, such as "8 reps" or "bodyweight". */
  value: string; amount: number; less?(): void; more(): void;
}) {
  const reduced = useReduceMotion();
  const from = useSharedValue(0);
  const last = useRef(amount);
  useEffect(() => {
    const change = Math.sign(amount - last.current);
    last.current = amount;
    if (!change || reduced) return;
    from.value = change * 16;
    from.value = withSpring(0, lift);
    return () => cancelAnimation(from);
  }, [amount, from, reduced]);
  const roll = useAnimatedStyle(() => ({ transform: [{ translateY: from.value }] }));
  const half = (label: string, icon: 'minus' | 'plus', press?: () => void) => (
    <PressFeedback accessibilityLabel={label} onPress={press} disabled={!press} style={[styles.half, { backgroundColor: press ? theme.soft : crew.color.sand }]}>
      <Icon name={icon} size={26} color={press ? theme.action : theme.line} />
    </PressFeedback>
  );
  return (
    <View style={styles.stepper}>
      <View accessible accessibilityLiveRegion="polite" aria-live="polite" accessibilityLabel={value} style={styles.value}>
        <Animated.View style={roll}><Words theme={theme} role="strong" style={styles.big}>{value}</Words></Animated.View>
      </View>
      <View style={styles.halves}>{half(name === 'reps' ? 'Fewer reps' : 'Less weight', 'minus', less)}{half(`More ${name}`, 'plus', more)}</View>
    </View>
  );
}

const styles = StyleSheet.create({
  lane: { flexGrow: 0, flexShrink: 1 },
  setRow: { flexDirection: 'row', alignItems: 'flex-start' },
  setStack: { flexDirection: 'column', gap: art.close },
  apart: { gap: art.set.room * 2 },
  none: { borderColor: v3.color.transparent, backgroundColor: crew.color.sand },
  sets: { flexDirection: 'row', paddingTop: art.set.room },
  slot: { minWidth: art.set.slot, alignItems: 'center', gap: art.close },
  ball: { width: art.set.size, height: art.set.size, borderRadius: art.set.size / 2, borderWidth: art.set.ring, alignItems: 'center', justifyContent: 'center' },
  add: { borderStyle: 'dashed' },
  reps: { fontSize: art.set.number, lineHeight: art.set.lead },
  stepper: { flexGrow: 1, flexBasis: art.stepper.basis, gap: art.close },
  value: { overflow: 'hidden', alignItems: 'center' },
  big: { fontSize: art.stepper.value, lineHeight: art.stepper.valueLead },
  halves: { flexDirection: 'row', gap: art.close, borderRadius: art.stepper.radius, overflow: 'hidden' },
  half: { flex: 1, minHeight: art.stepper.button, alignItems: 'center', justifyContent: 'center' },
});
