// The round exercise marks and the small set steps that sit between them.
import { useEffect, useRef } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { cancelAnimation, useAnimatedStyle, useSharedValue, withDelay, withSpring } from 'react-native-reanimated';
import { PaperFigure, type FigureMovement } from '../../../features/shared/illustration';
import { PressFeedback } from '../../../features/shared/motionPrimitives';
import { MotionProvider, useReduceMotion } from '../../../features/shared/motionProvider';
import type { Theme } from '../../contract';
import { choiceProps } from '../../groups/choices';
import { useStudioFontScale } from '../../typeScale';
import { Words } from './lettering';
import { loadText, type SharedMove, type SharedSet, type SharedWorkout } from './model';
import { lift } from './motion';
import { workoutArt as art } from './workout.tokens';

const lying: readonly FigureMovement[] = ['bridge', 'press', 'deadbug', 'push', 'plank'];
const folded: readonly FigureMovement[] = ['squat', 'hinge', 'row', 'split'];
/** Upright figures are drawn smaller, so a head is never cut off by the edge of the disc. */
const fit = (movement: FigureMovement) => lying.includes(movement) ? art.mark.lying : folded.includes(movement) ? art.mark.folded : art.mark.upright;

/** A still figure on a disc. It holds the pose that says which exercise it is. */
export function WorkoutDisc({ theme, movement, size, selected }: { theme: Theme; movement: FigureMovement; size: number; selected?: boolean }) {
  const reduced = useReduceMotion();
  const up = useSharedValue(selected ? 1 : 0);
  useEffect(() => {
    up.value = reduced ? Number(!!selected) : withSpring(selected ? 1 : 0, lift);
    return () => cancelAnimation(up);
  }, [reduced, selected, up]);
  const rise = useAnimatedStyle(() => ({ transform: [{ translateY: -2 * up.value }, { scale: 0.94 + 0.06 * up.value }] }));
  const { scale, drop } = fit(movement);
  const figure = size * scale;
  return (
    <Animated.View accessibilityElementsHidden importantForAccessibility="no-hide-descendants" aria-hidden
      style={[{ width: size, height: size, borderRadius: size / 2, borderWidth: art.mark.ring,
        borderColor: selected ? theme.action : art.color.disc, backgroundColor: selected ? art.color.discLit : art.color.disc }, styles.disc, rise]}>
      <MotionProvider reduceMotion>
        <PaperFigure movement={movement} size={figure} decorative style={{ position: 'absolute', left: (size - figure) / 2 - art.mark.ring, top: (size - figure) / 2 - art.mark.ring + drop * size }} />
      </MotionProvider>
    </Animated.View>
  );
}

export function WorkoutMark({ theme, name, movement, selected, onPress, size = art.mark.disc, label = name }: {
  theme: Theme; name: string; movement: FigureMovement; selected: boolean; onPress(): void; size?: number; label?: string;
}) {
  return (
    <PressFeedback accessibilityLabel={label} {...choiceProps('radio', selected, onPress)} style={[styles.mark, { gap: art.mark.gap, minWidth: art.mark.min }]}>
      <WorkoutDisc theme={theme} movement={movement} size={size} selected={selected} />
      <Words theme={theme} role={selected ? 'noteStrong' : 'note'} color={selected ? theme.ink : theme.muted} style={styles.name}>{name}</Words>
    </PressFeedback>
  );
}

export const useStepScale = () => Math.max(1, Math.min(2, useStudioFontScale()));

function Step({ theme, reps, open, index }: { theme: Theme; reps: number; open: boolean; index: number }) {
  const reduced = useReduceMotion();
  const grow = useSharedValue(open ? 1 : 0);
  useEffect(() => {
    grow.value = reduced ? Number(open) : open ? withDelay(index * 45, withSpring(1, lift)) : withSpring(0, { ...lift, damping: 26 });
    return () => cancelAnimation(grow);
  }, [grow, index, open, reduced]);
  // Larger text makes a larger step, never a clipped number.
  const scale = useStepScale();
  const { dot, dotSlot } = art.step;
  const size = art.step.size * scale;
  const slot = art.step.slot * scale;
  const room = useAnimatedStyle(() => ({ width: Math.max(dotSlot, dotSlot + (slot - dotSlot) * grow.value) }));
  const ball = useAnimatedStyle(() => ({ transform: [{ scale: Math.max(dot, dot + (size - dot) * grow.value) / size }] }));
  const words = useAnimatedStyle(() => ({ opacity: grow.value }));
  return (
    <Animated.View style={[styles.slot, { height: size }, room]}>
      <Animated.View style={[styles.ball, { width: size, height: size, borderRadius: size / 2, backgroundColor: open ? art.color.step : art.color.dot }, ball]}>
        <Animated.View style={words}><Words theme={theme} role="noteStrong">{reps}</Words></Animated.View>
      </Animated.View>
    </Animated.View>
  );
}

/** Words that come up over their line when they change, such as a weight that was just turned on. */
function Load({ theme, value }: { theme: Theme; value: string }) {
  const reduced = useReduceMotion();
  const up = useSharedValue(1);
  const last = useRef(value);
  useEffect(() => {
    if (last.current === value) return;
    last.current = value;
    if (reduced) return;
    up.value = 0;
    up.value = withSpring(1, { ...lift, damping: 12 });
    return () => cancelAnimation(up);
  }, [reduced, up, value]);
  const rise = useAnimatedStyle(() => ({ transform: [{ translateY: (1 - up.value) * 14 }, { scale: 1.25 - 0.25 * up.value }] }));
  return <Animated.View style={rise}><Words theme={theme} role="note" color={theme.muted} style={styles.load}>{value}</Words></Animated.View>;
}

export const spokenSets = (workout: SharedWorkout, move: SharedMove) =>
  `${move.name}. ${move.sets.length} ${move.sets.length === 1 ? 'set' : 'sets'}: ${move.sets.map(set =>
    `${set.reps} ${set.reps === 1 ? 'rep' : 'reps'}`).join(', ')}, ${[...new Set(move.sets.map(set => loadText(workout, move, set)))].join(', ')}`;

/** Dots while its exercise rests. Selected, each dot swells into a step with its reps, and its weight below. */
export function WorkoutSteps({ theme, workout, move, open, wrap = false, beside = false }: {
  theme: Theme; workout: SharedWorkout; move: SharedMove; open: boolean; wrap?: boolean;
  /** Sits beside a round mark, so its words share a line with the mark's name. */
  beside?: boolean;
}) {
  const loads = move.sets.map((set: SharedSet) => loadText(workout, move, set));
  const inset = Math.max(0, (art.mark.disc - art.step.size * useStepScale()) / 2);
  const same = new Set(loads).size === 1;
  return (
    <View accessible={open} accessibilityLabel={open ? spokenSets(workout, move) : undefined}
      accessibilityElementsHidden={!open} importantForAccessibility={open ? 'yes' : 'no-hide-descendants'} aria-hidden={!open}
      style={[styles.steps, { gap: beside ? inset + art.mark.gap : art.mark.gap, paddingTop: beside ? inset : 0 }]}>
      <View style={[styles.row, wrap && styles.wrap]}>
        {move.sets.map((set, i) => open && !same ? (
          <View key={i} style={[styles.each, { gap: beside ? inset + art.mark.gap : art.mark.gap }]}><Step theme={theme} reps={set.reps} open index={i} /><Load theme={theme} value={loads[i]} /></View>
        ) : <Step key={i} theme={theme} reps={set.reps} open={open} index={i} />)}
      </View>
      {open && same && <Load theme={theme} value={loads[0]} />}
    </View>
  );
}

const styles = StyleSheet.create({
  disc: { overflow: 'hidden' },
  mark: { alignItems: 'center' },
  name: { textAlign: 'center' },
  slot: { alignItems: 'center', justifyContent: 'center' },
  ball: { alignItems: 'center', justifyContent: 'center' },
  steps: { alignItems: 'flex-start' },
  row: { flexDirection: 'row', alignItems: 'flex-start' },
  wrap: { flexWrap: 'wrap' },
  each: { alignItems: 'center', minWidth: art.step.slot, paddingHorizontal: art.step.gap / 2 },
  load: { paddingHorizontal: art.mark.gap },
});
