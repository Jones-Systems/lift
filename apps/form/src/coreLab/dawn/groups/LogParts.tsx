import { tokens as v3 } from '../../../features/shared/editions.tokens';
import { useEffect, useRef, type ReactNode } from 'react';
import { StyleSheet, View, type ScrollView } from 'react-native';
import Animated, { cancelAnimation, useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';
import { Icon } from '../../../features/shared/icons';
import { PressFeedback } from '../../../features/shared/motionPrimitives';
import { useReduceMotion } from '../../../features/shared/motionProvider';
import { loadLabel } from '../../../features/training/model';
import type { Theme } from '../../contract';
import { Print } from '../../groups/art';
import { choiceProps } from '../../groups/choices';
import { Words } from './lettering';
import { crew } from './crew.tokens';
import { logArt as art } from './log.tokens';
import type { Room, Unit } from './model';
import { lift, Rise } from './motion';
import { readersLine } from './ShareAudience';
import { ShareToggle } from './ShareParts';
import { shareArt, workoutArt } from './workout.tokens';
import { WorkoutLane } from './WorkoutLane';
import { useStepScale } from './WorkoutMarks';

export type LogSet = { id: string; reps: number; kg: number };

function SetStep({ theme, set, index, count, selected, unit, onPress }: {
  theme: Theme; set: LogSet; index: number; count: number; selected: boolean; unit: Unit; onPress(): void;
}) {
  const reduced = useReduceMotion();
  const up = useSharedValue(1);
  const last = useRef(set.reps);
  useEffect(() => {
    if (last.current === set.reps) return;
    last.current = set.reps;
    if (reduced) return;
    up.value = 0;
    up.value = withSpring(1, lift);
    return () => cancelAnimation(up);
  }, [reduced, set.reps, up]);
  const roll = useAnimatedStyle(() => ({ transform: [{ translateY: (1 - up.value) * 12 }] }));
  const size = art.set.size * useStepScale();
  const load = set.kg > 0 ? loadLabel(set.kg, unit) : 'bodyweight';
  return (
    <PressFeedback accessibilityLabel={`Set ${index + 1} of ${count}. ${set.reps} reps, ${load}`} {...choiceProps('radio', selected, onPress)} style={styles.slot}>
      <View style={[styles.ball, { width: size, height: size, borderRadius: size / 2, backgroundColor: selected ? workoutArt.color.step : crew.color.sand, borderColor: selected ? theme.action : crew.color.sandDeep }]}>
        <Animated.View style={roll}><Words theme={theme} role="strong" style={styles.reps}>{set.reps}</Words></Animated.View>
      </View>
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
      <WorkoutLane ref={lane} color={theme.paper} style={styles.lane} contentContainerStyle={[styles.sets, large && styles.apart]}
        accessibilityRole="radiogroup" accessibilityLabel="Sets">
        {sets.map((set, i) => (
          <SetStep key={set.id} theme={theme} set={set} index={i} count={sets.length} selected={i === selected} unit={unit} onPress={() => select(i)} />
        ))}
      </WorkoutLane>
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
export function LogStepper({ theme, wide, name, value, amount, less, more }: {
  theme: Theme; name: 'reps' | 'weight';
  /** Takes a whole row, for large text. */
  wide: boolean;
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
    <View style={[styles.stepper, wide && styles.whole]}>
      <View accessible accessibilityLiveRegion="polite" aria-live="polite" accessibilityLabel={value} style={styles.value}>
        <Animated.View style={roll}><Words theme={theme} role="strong" style={styles.big}>{value}</Words></Animated.View>
      </View>
      <View style={styles.halves}>{half(name === 'reps' ? 'Fewer reps' : 'Less weight', 'minus', less)}{half(`More ${name}`, 'plus', more)}</View>
    </View>
  );
}

/** What happens to it: always kept for the person, and, only if they say so, also posted in the crew. */
export function LogPost({ theme, room, on, change, children }: {
  theme: Theme; room?: Room; on: boolean; change(on: boolean): void; children: ReactNode;
}) {
  return (
    <View style={styles.after}>
      <View style={styles.kept}>
        <Icon name="check" size={21} color={theme.action} />
        <Words theme={theme} style={styles.shrink}>It’s always saved to your own history.</Words>
      </View>
      {room && <ShareToggle theme={theme} label={`Also post in ${room.group.title}`} detail={readersLine([room])} spoken={`Also post in ${room.group.title}`} on={on} change={change}
        art={<View style={styles.land}><Print theme={theme} art={room.group.art} size={shareArt.orb} /></View>} />}
      {room && on && <Rise distance={30}><View style={styles.after}>{children}</View></Rise>}
    </View>
  );
}

const styles = StyleSheet.create({
  after: { gap: art.gap },
  shrink: { flexShrink: 1, minWidth: 0 },
  kept: { flexDirection: 'row', alignItems: 'center', gap: art.gap },
  land: { width: shareArt.orb, height: shareArt.orb, borderRadius: shareArt.orb / 2, overflow: 'hidden' },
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
  whole: { flexBasis: art.stepper.whole },
  value: { overflow: 'hidden', alignItems: 'center' },
  big: { fontSize: art.stepper.value, lineHeight: art.stepper.valueLead },
  halves: { flexDirection: 'row', gap: art.close, borderRadius: art.stepper.radius, overflow: 'hidden' },
  half: { flex: 1, minHeight: art.stepper.button, alignItems: 'center', justifyContent: 'center' },
});
