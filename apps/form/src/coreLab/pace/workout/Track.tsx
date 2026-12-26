import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { cancelAnimation, useAnimatedStyle, useSharedValue, withDelay, withTiming } from 'react-native-reanimated';
import Svg, { Circle, Path } from 'react-native-svg';
import { Icon } from '../../../features/shared/icons';
import { PaperFigure } from '../../../features/shared/illustration';
import { MotionProvider } from '../../../features/shared/motionProvider';
import { PlannedGrip } from '../../athlete/PlannedGrip';
import { laneFor, p } from '../kit';
import type { PaceMove, PacePlan } from '../model';
import { Lane, run, useStill } from '../motion';
import { w } from './workout.tokens';

const t = w.track;
/** Exercises done lying down draw only in the lower part of their square. */
export const lying = (move: Pick<PaceMove, 'movement'>) => ['bridge', 'press', 'deadbug', 'push', 'plank'].includes(move.movement);

/** The one pose that says what an exercise is. It holds still, so the moving athlete on the page keeps the eye. */
export function KeyPose({ movement, size }: { movement: PaceMove['movement']; size: number }) {
  return <MotionProvider reduceMotion><PaperFigure decorative movement={movement} size={size} state="demo" /></MotionProvider>;
}

/** An exercise as a round picture of its athlete. */
export function MoveMark({ move, size }: { move: PaceMove; size: number }) {
  return (
    <View style={[s.picture, { width: size, height: size, borderRadius: size / 2, backgroundColor: laneFor(move).bed }]}>
      <PlannedGrip move={move}>
        <View style={{ marginBottom: lying(move) ? size * 0.2 : size * 0.02 }}><KeyPose movement={move.movement} size={size * 0.92} /></View>
      </PlannedGrip>
    </View>
  );
}

/** An exercise on the lane: hollow until it starts, solid while it is on, and ticked when all its sets are done. */
function Mark({ x, y, size, state, fill, deep }: { x: number; y: number; size: number; state: 'done' | 'now' | 'later'; fill: string; deep: string }) {
  const still = useStill();
  const goal = state === 'done' ? 1 : 0;
  const tick = useSharedValue(goal);
  useEffect(() => {
    // The tick waits for the lane to run through it.
    tick.value = still ? goal : withDelay(goal ? 380 : 0, withTiming(goal, run(240)));
    return () => cancelAnimation(tick);
  }, [goal, still, tick]);
  const motion = useAnimatedStyle(() => ({ opacity: tick.value }));
  return (
    <View style={[s.mark, { left: x - size / 2, top: y - size / 2, width: size, height: size, borderRadius: size / 2, borderColor: deep, backgroundColor: state === 'later' ? p.theme.paper : fill }]}>
      <Animated.View style={motion}><Icon name="check" size={Math.round(size * 0.6)} color={p.theme.ink} /></Animated.View>
    </View>
  );
}

/**
 * The whole workout as one smooth lane that fills: a large mark for each exercise and a small step for each of its
 * sets. It stays in place while the parts of the workout change below it, so a logged set is seen to move it on.
 */
export function Track({ plan, done, width, short }: { plan: PacePlan; done: number; width: number; short: boolean }) {
  const high = short ? t.low : t.high;
  const y = high / 2;
  const room = width - t.edge * 2;
  const { moves, total } = plan;
  // Long workouts share the same width with slightly smaller marks.
  const size = (room - moves.length * t.mark) / Math.max(1, total) < t.dot * 1.5 ? t.tightMark : t.mark;
  const step = Math.max(3, (room - moves.length * size) / Math.max(1, total + 0.5));
  const dot = Math.max(t.least, Math.min(t.dot, step * 0.66));
  let x: number = t.edge; let slot = 0;
  const stretch = moves.map(move => {
    const from = x + size / 2;
    const first = slot; const left = x + size;
    const dots = move.targets.map((_, i) => ({ x: left + step * (i + 0.5), at: first + i }));
    x = left + step * move.targets.length; slot += move.targets.length;
    const count = Math.max(0, Math.min(move.targets.length, done - first));
    const state: 'done' | 'now' | 'later' = count >= move.targets.length ? 'done' : done >= first ? 'now' : 'later';
    return { move, from, dots, count, state, lane: laneFor(move) };
  });
  const end = width - t.edge;
  return (
    <View accessible accessibilityRole="progressbar" accessibilityLabel="Sets done" accessibilityValue={{ min: 0, now: done, max: total }}
      aria-valuemin={0} aria-valuenow={done} aria-valuemax={total} style={{ width, height: high }} testID="workout-track">
      <Svg width={width} height={high} style={StyleSheet.absoluteFill} pointerEvents="none">
        <Path d={`M${t.edge + size / 2} ${y}H${end - t.lane / 2}`} stroke={p.theme.line} strokeWidth={t.lane} strokeLinecap="round" />
        {stretch.map(({ move, from, dots, count, state, lane }, i) => {
          // Each stretch runs to the next exercise, and the last one to the end of the lane. The end that is still moving is round.
          const next = stretch[i + 1];
          const to = next?.from ?? end - t.lane / 2;
          const share = count === 0 ? 0 : state === 'done' ? 1 : (dots[count - 1].x + dot * 0.4 - from) / (to - from);
          return <Lane key={move.id} d={`M${from} ${y}H${to}`} length={to - from} width={t.lane} cap={next && state === 'done' ? 'butt' : 'round'} color={lane.fill} share={share} duration={560} />;
        })}
        {stretch.flatMap(({ move, dots, lane }) => dots.map(one => (
          <Circle key={`${move.id}-${one.at}`} cx={one.x} cy={y} r={(dot - t.line) / 2} strokeWidth={t.line}
            stroke={lane.deep} fill={one.at < done ? lane.deep : one.at === done ? lane.fill : p.theme.paper} />
        )))}
      </Svg>
      {stretch.map(({ move, from, state, lane }) => <Mark key={move.id} x={from} y={y} size={size} state={state} fill={lane.fill} deep={lane.deep} />)}
    </View>
  );
}

const s = StyleSheet.create({
  picture: { flexShrink: 0, alignItems: 'center', justifyContent: 'flex-end', overflow: 'hidden' },
  mark: { position: 'absolute', alignItems: 'center', justifyContent: 'center', borderWidth: t.line },
});
