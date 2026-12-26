import { useEffect, useRef } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { cancelAnimation, useAnimatedStyle, useSharedValue, withDelay, withSequence, withSpring, withTiming } from 'react-native-reanimated';
import Svg, { Circle, Path, Rect } from 'react-native-svg';
import { Icon } from '../../../features/shared/icons';
import { PaperFigure } from '../../../features/shared/illustration';
import { MotionProvider } from '../../../features/shared/motionProvider';
import { PlannedGrip } from '../../athlete/PlannedGrip';
import { laneOf, p } from '../kit';
import type { PaceMove, PacePlan } from '../model';
import { Lane, run, stride, useStill } from '../motion';
import { w } from './workout.tokens';

const t = w.track;
/** Exercises done lying down draw only in the lower part of their square. */
export const lying = (move: Pick<PaceMove, 'movement'>) => ['bridge', 'press', 'deadbug', 'push', 'plank'].includes(move.movement);

/** The one pose that says what an exercise is. It holds still, so the moving athlete on the page keeps the eye. */
export function KeyPose({ movement, size }: { movement: PaceMove['movement']; size: number }) {
  return <MotionProvider reduceMotion><PaperFigure decorative movement={movement} size={size} state="demo" /></MotionProvider>;
}

/** An exercise as a round mark: its athlete, or a tick once every set is done. */
export function MoveMark({ move, index, size, done, plain }: {
  move: PaceMove; index: number; size: number; done?: boolean;
  /** White, for a mark that sits on its own lane. */ plain?: boolean;
}) {
  const lane = laneOf(index);
  const figure = size * 0.92;
  return (
    <View style={[s.mark, { width: size, height: size, borderRadius: size / 2, backgroundColor: done ? lane.fill : plain ? p.color.chalk : lane.bed }, done && s.ticked]}>
      {done ? <Icon name="check" size={Math.round(size * 0.5)} color={p.theme.ink} /> : (
        <PlannedGrip move={move}>
          <View style={{ marginBottom: lying(move) ? size * 0.2 : size * 0.02 }}><KeyPose movement={move.movement} size={figure} /></View>
        </PlannedGrip>
      )}
    </View>
  );
}

function Stop({ x, y, size, state, children }: { x: number; y: number; size: number; state: 'done' | 'now' | 'later'; children: React.ReactNode }) {
  const still = useStill();
  const goal = state === 'now' ? t.now : t.later;
  const scale = useSharedValue<number>(goal);
  useEffect(() => { scale.value = still ? goal : withSpring(goal, stride); return () => cancelAnimation(scale); }, [goal, scale, still]);
  const motion = useAnimatedStyle(() => ({ transform: [{ scale: scale.value }] }));
  return <Animated.View style={[s.stop, { left: x - size / 2, top: y - size / 2 }, motion]}>{children}</Animated.View>;
}

/** The runner. It hops along the curve to the coming set, higher when it has an exercise mark to clear. */
function Bead({ x, mid, width, color }: { x: number; mid: number; width: number; color: string }) {
  const still = useStill();
  const from = useSharedValue(x);
  const to = useSharedValue(x);
  const hop = useSharedValue(1);
  const last = useRef({ x, width });
  useEffect(() => {
    const moved = last.current.x !== x && last.current.width === width;
    from.value = moved ? last.current.x : x;
    to.value = x;
    last.current = { x, width };
    if (!moved || still) { hop.value = 1; return; }
    hop.value = 0;
    hop.value = withDelay(140, withTiming(1, run(560)));
  }, [from, hop, still, to, width, x]);
  const wave = t.wave;
  const half = t.bead / 2;
  const motion = useAnimatedStyle(() => {
    const at = from.value + (to.value - from.value) * hop.value;
    const lift = Math.sin(Math.PI * hop.value) * (16 + Math.min(18, Math.abs(to.value - from.value) * 0.2));
    return { transform: [
      { translateX: at - half }, { translateY: mid - Math.sin(at / width * Math.PI * 2) * wave - half - lift },
      { scaleY: 1 + Math.sin(Math.PI * hop.value) * 0.16 },
    ] };
  });
  return <Animated.View style={[s.bead, { backgroundColor: color }, motion]} />;
}

/** The flag by the finish line waves once when the last set is logged. */
function Finish({ x, y, reached }: { x: number; y: number; reached: boolean }) {
  const still = useStill();
  const wave = useSharedValue(0);
  const was = useRef(reached);
  useEffect(() => {
    if (reached && !was.current && !still) wave.value = withDelay(520, withSequence(withTiming(-14, run(160)), withTiming(12, run(200)), withSpring(0, stride)));
    was.current = reached;
  }, [reached, still, wave]);
  const motion = useAnimatedStyle(() => ({ transform: [{ rotate: `${wave.value}deg` }] }));
  return (
    <Animated.View style={[s.finish, { left: x - t.finish / 2, top: y - t.finish }, motion]}>
      <Svg width={t.finish} height={t.finish} viewBox="0 0 26 26">
        <Path d="M6 25V3" stroke={p.theme.ink} strokeWidth={2.6} strokeLinecap="round" />
        <Path d="M7 4Q12 1.5 16 4T25 4V13Q20 16 16 13.5T7 14Z" fill={reached ? p.color.sun : p.theme.card} stroke={p.theme.ink} strokeWidth={1.6} strokeLinejoin="round" />
      </Svg>
    </Animated.View>
  );
}

/**
 * The whole workout as one length of track: a large mark for each exercise and a small step for each of its
 * sets. It stays in place while the parts of the workout change below it, so a logged set is seen to move forward.
 */
export function Track({ plan, done, width, short }: { plan: PacePlan; done: number; width: number; short: boolean }) {
  const high = short ? t.low : t.high;
  const mid = high / 2 + p.space.xs;
  const y = (x: number) => mid - Math.sin(x / width * Math.PI * 2) * t.wave;
  const room = width - t.edge * 2 - t.finish;
  // Many exercises or sets share the same width with slightly smaller marks.
  const size = (room - plan.moves.length * t.mark) / Math.max(1, plan.total) < t.dot * 1.6 ? t.tightMark : t.mark;
  // The current mark is drawn larger, so each mark keeps a little clear track on both sides.
  const clear = size === t.mark ? t.clear : 1;
  const step = Math.max(3, (room - plan.moves.length * (size + clear * 2)) / Math.max(1, plan.total));
  const line = (from: number, to: number) => {
    let d = `M${from} ${y(from)}`;
    let length = 0;
    const parts = Math.max(1, Math.ceil((to - from) / 6));
    for (let i = 1; i <= parts; i++) {
      const a = from + (to - from) * (i - 1) / parts; const b = from + (to - from) * i / parts;
      d += `L${b} ${y(b)}`;
      length += Math.hypot(b - a, y(b) - y(a));
    }
    return { d, length };
  };
  let x: number = t.edge; let slot = 0;
  const stretch = plan.moves.map((move, index) => {
    const mark = x + size / 2;
    const start = x + size + clear;
    const steps = move.targets.map((_, i) => ({ x: start + step * (i + 0.5), at: slot + i }));
    const count = Math.max(0, Math.min(move.targets.length, done - slot));
    const from = mark; const to = start + step * move.targets.length + clear;
    const state: 'done' | 'now' | 'later' = count >= move.targets.length ? 'done' : done >= slot ? 'now' : 'later';
    x = to; slot += move.targets.length;
    // Fill up to the middle of the last step logged, or right through a finished exercise.
    const share = count === 0 ? 0 : state === 'done' ? 1 : (size / 2 + clear + step * count) / (to - from);
    return { move, index, mark, steps, share, state, ...line(from, to) };
  });
  const goal = width - t.edge - t.finish / 2;
  const here = stretch.flatMap(part => part.steps)[done]?.x ?? goal;
  const lane = laneOf(Math.max(0, stretch.findIndex(part => part.state === 'now')));
  const dot = Math.min(t.dot, step * 0.62);
  return (
    <View accessible accessibilityRole="progressbar" accessibilityLabel="Sets done" accessibilityValue={{ min: 0, now: done, max: plan.total }}
      aria-valuemin={0} aria-valuenow={done} aria-valuemax={plan.total}
      style={{ width, height: high + p.space.s }} testID="workout-track">
      <Svg width={width} height={high + p.space.s} style={StyleSheet.absoluteFill} pointerEvents="none">
        <Path d={line(-t.lane, width + t.lane).d} fill="none" stroke={p.theme.line} strokeWidth={t.lane} />
        {stretch.map(part => {
          const tone = laneOf(part.index);
          return <Lane key={part.move.id} d={part.d} length={part.length} width={t.lane} cap="butt" color={tone.fill} bed={tone.bed} share={part.share} duration={620} delay={60} />;
        })}
        {stretch.flatMap(part => part.steps.map(one => (
          <Circle key={`${part.move.id}-${one.at}`} cx={one.x} cy={y(one.x)} r={dot / 2} fill={one.at < done ? laneOf(part.index).deep : p.theme.card} />
        )))}
        {[0, 1, 2, 3].map(i => <Rect key={i} x={goal - t.finish / 2 - 6 + (i % 2) * 3.5} y={y(goal - t.finish / 2) - t.lane / 2 + i * t.lane / 4} width={3.5} height={t.lane / 4} fill={p.theme.ink} />)}
      </Svg>
      {stretch.map(part => (
        <Stop key={part.move.id} x={part.mark} y={y(part.mark)} size={size} state={part.state}>
          <View style={part.state === 'now' && { borderRadius: size, borderWidth: t.ring, margin: -t.ring, borderColor: laneOf(part.index).fill }}>
            <MoveMark move={part.move} index={part.index} size={size} done={part.state === 'done'} />
          </View>
        </Stop>
      ))}
      <Finish x={goal} y={y(goal) + t.lane / 2} reached={done >= plan.total} />
      <Bead x={here} mid={mid} width={width} color={done >= plan.total ? p.theme.action : lane.deep} />
    </View>
  );
}

const s = StyleSheet.create({
  mark: { alignItems: 'center', justifyContent: 'flex-end', overflow: 'hidden' },
  ticked: { justifyContent: 'center' },
  stop: { position: 'absolute' },
  bead: { position: 'absolute', left: 0, top: 0, width: t.bead, height: t.bead, borderRadius: t.bead, borderWidth: t.ring, borderColor: p.theme.card },
  finish: { position: 'absolute', transformOrigin: 'left bottom' },
});
