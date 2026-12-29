import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { cancelAnimation, useAnimatedStyle, useSharedValue, withDelay, withTiming } from 'react-native-reanimated';
import { Icon } from '../../../features/shared/icons';
import { p } from '../deep';
import { laneFor } from '../kit';
import type { PaceMove, PacePlan } from '../model';
import { run, useStill } from '../motion';
import type { Skip } from './useSession';
import { w } from './workout.tokens';

const t = w.track;
/** Exercises done lying down draw only in the lower part of their square. */
export const lying = (move: Pick<PaceMove, 'movement'>) => ['bridge', 'press', 'deadbug', 'push', 'plank'].includes(move.movement);

/** One set: a short thin line that fills from its start when the set is logged. The coming one is brighter than the rest. */
function Step({ width, state, fill }: { width: number; state: 'done' | 'now' | 'later'; fill: string }) {
  const still = useStill();
  const goal = state === 'done' ? 1 : 0;
  const filled = useSharedValue(goal);
  useEffect(() => {
    filled.value = withTiming(goal, run(still ? 0 : w.time.fill));
    return () => cancelAnimation(filled);
  }, [filled, goal, still]);
  const motion = useAnimatedStyle(() => ({ transform: [{ translateX: (filled.value - 1) * (width + 1) }] }));
  return (
    <View style={[s.step, { width, backgroundColor: state === 'now' ? p.theme.ink : t.later }]}>
      <Animated.View style={[StyleSheet.absoluteFill, s.filled, { backgroundColor: fill }, motion]} />
    </View>
  );
}

/** One exercise: an open ring until it starts, a dot in the ring while it is on, a tick when its sets are done, and a dash when it was skipped. */
function Mark({ size, state, fill }: { size: number; state: 'done' | 'now' | 'later' | 'skipped'; fill: string }) {
  const still = useStill();
  const goal = state === 'done' ? 1 : 0;
  const tick = useSharedValue(goal);
  useEffect(() => {
    // The tick waits for the line before it to fill.
    tick.value = still ? goal : withDelay(goal ? w.time.fill * 0.7 : 0, withTiming(goal, run(320)));
    return () => cancelAnimation(tick);
  }, [goal, still, tick]);
  const motion = useAnimatedStyle(() => ({ opacity: tick.value, transform: [{ scale: 0.7 + 0.3 * tick.value }] }));
  const round = { width: size, height: size, borderRadius: size / 2 };
  return (
    <View style={[s.mark, round, { borderColor: state === 'later' || state === 'skipped' ? t.later : fill }]}>
      {state === 'now' && <View style={[s.dot, { width: size * 0.4, height: size * 0.4, backgroundColor: fill }]} />}
      {state === 'skipped' && <View style={[s.dash, { width: size * 0.45 }]} />}
      <Animated.View style={[s.tick, round, { backgroundColor: fill }, motion]}><Icon name="check" size={Math.round(size * 0.7)} color={p.theme.onAction} /></Animated.View>
    </View>
  );
}

/**
 * The whole workout on one line: a mark for each exercise and a short step for each of its sets. It stays in place while
 * the parts of the workout change below it, so a logged set is seen to move it on.
 */
export function Track({ plan, done, skipped, width, short }: { plan: PacePlan; done: number; skipped: readonly Skip[]; width: number; short: boolean }) {
  const { moves, total } = plan;
  const room = width - t.edge * 2;
  // An exercise that was skipped before it began has left the plan. Its mark stays where it stood.
  const gone = (at: number) => skipped.filter(skip => !skip.part && skip.at === at).map(skip => <Mark key={`skipped-${skip.id}`} size={mark} fill={t.later} state="skipped" />);
  const marks = moves.length + skipped.filter(skip => !skip.part).length;
  const each = (size: number, gap: number) => (room - marks * size - gap * (total + marks - 1)) / Math.max(1, total);
  // Long workouts share the same width with smaller marks.
  const tight = each(t.mark, t.gap) < t.least;
  const [mark, gap] = tight ? [t.tightMark, t.tightGap] : [t.mark, t.gap];
  const step = Math.max(2, each(mark, gap));
  let slot = 0;
  const words = `${done} of ${total} sets done${skipped.map(({ name }) => `, ${name.toLowerCase()} skipped`).join('')}`;
  return (
    <View accessible accessibilityRole="progressbar" accessibilityLabel="Sets done" accessibilityValue={{ min: 0, now: done, max: total, text: words }}
      aria-valuemin={0} aria-valuenow={done} aria-valuemax={total} aria-valuetext={words} style={[s.track, { height: short ? t.low : t.high, gap }]} testID="workout-track">
      {moves.flatMap((move, index) => {
        const first = slot; slot += move.targets.length;
        const { fill } = laneFor(move, p.color);
        const cut = skipped.some(skip => skip.part && skip.id === move.id);
        return [
          ...gone(index),
          <Mark key={move.id} size={mark} fill={fill} state={cut && done >= slot ? 'skipped' : done >= slot ? 'done' : done >= first ? 'now' : 'later'} />,
          ...move.targets.map((_, i) => <Step key={`${move.id}-${i}`} width={step} fill={fill} state={first + i < done ? 'done' : first + i === done ? 'now' : 'later'} />),
        ];
      })}
      {gone(moves.length)}
    </View>
  );
}

const s = StyleSheet.create({
  track: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: t.edge },
  step: { height: t.line, borderRadius: t.line, overflow: 'hidden' },
  filled: { borderRadius: t.line },
  mark: { alignItems: 'center', justifyContent: 'center', borderWidth: t.ring },
  dot: { borderRadius: p.radius.pill },
  dash: { height: t.ring, borderRadius: t.ring, backgroundColor: p.theme.muted },
  tick: { position: 'absolute', alignItems: 'center', justifyContent: 'center' },
});
