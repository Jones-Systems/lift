// The way through the workout: one big round mark per exercise, with its sets as stepping stones on a winding
// path to the next. Finished stones and marks fill in with a hop. Tapping a mark looks at that exercise and
// changes nothing.
import { useEffect, useMemo, useRef, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSequence, withSpring, withTiming } from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';
import { Icon } from '../../../shared/icons';
import { springConfig, timingConfig } from '../../../shared/motion';
import { PressFeedback } from '../../../shared/motionPrimitives';
import { useReduceMotion } from '../../../shared/motionProvider';
import { useFlowEnv } from '../../kit';
import { MOVES, type Block } from '../model';
import { HeldFigure } from './workoutFigure';
import { workout as w } from './workout.tokens';

const hidden = { accessibilityElementsHidden: true, importantForAccessibility: 'no-hide-descendants' as const, pointerEvents: 'none' as const };

type Point = readonly [number, number];
type Stone = Readonly<{ id: string; at: Point; size: number }>;
type Trail = Readonly<{ centers: readonly Point[]; stones: readonly Stone[]; path: string; walked: (done: number) => string }>;

const line = (points: readonly Point[]) => points.map(([x, y], index) => `${index ? 'L' : 'M'}${x.toFixed(1)} ${y.toFixed(1)}`).join(' ');

/** Lays the marks out by how many sets follow each, then walks the curve between them to place the stones. */
function layTrail(blocks: readonly Block[], width: number, mark: number, height: number, arc: number, clear: number, least: number): Trail {
  const j = w.journey;
  const total = blocks.reduce((sum, block) => sum + block.sets.length, 0);
  const pitch = Math.max(0, width - blocks.length * mark) / Math.max(1, total);
  const middle = height / 2;
  const centers: Point[] = [];
  let x = 0;
  blocks.forEach((block, index) => {
    centers.push([x + mark / 2, middle + (index % 2 ? j.offset : -j.offset)]);
    x += mark + block.sets.length * pitch;
  });
  const samples: Point[] = [];
  const stones: Stone[] = [];
  const reach: number[] = [];
  blocks.forEach((block, index) => {
    const from = centers[index];
    const last = index === blocks.length - 1;
    // The last stones trail off level with their mark instead of arriving at another one.
    const to: Point = last ? [width - j.step, from[1] + (index % 2 ? j.tail : -j.tail)] : centers[index + 1];
    const side = index % 2 ? 1 : -1;
    const lean = (to[0] - from[0]) * 0.32;
    const high = arc * Math.min(1, (to[0] - from[0]) / j.arcPer);
    const a: Point = [from[0] + lean, from[1] + side * high];
    const b: Point = [to[0] - lean, to[1] + side * high];
    const curve: Point[] = Array.from({ length: j.samples + 1 }, (_unused, step) => {
      const p = step / j.samples;
      const q = 1 - p;
      return [0, 1].map((axis) => q * q * q * from[axis] + 3 * q * q * p * a[axis] + 3 * q * p * p * b[axis] + p * p * p * to[axis]) as unknown as Point;
    });
    const far = (point: Point, center: Point) => Math.hypot(point[0] - center[0], point[1] - center[1]) > mark / 2 + clear;
    const open = curve.filter((point) => far(point, from) && (last || far(point, to)));
    const lengths = [0];
    for (let step = 1; step < open.length; step += 1) lengths.push(lengths[step - 1] + Math.hypot(open[step][0] - open[step - 1][0], open[step][1] - open[step - 1][1]));
    const long = lengths[lengths.length - 1] ?? 0;
    const spacing = long / block.sets.length;
    const size = Math.max(least, Math.min(j.step, spacing - j.stepGap));
    block.sets.forEach((set, step) => {
      const at = lengths.findIndex((length) => length >= (step + 0.5) * spacing);
      const point = open[at < 0 ? open.length - 1 : at] ?? to;
      stones.push({ id: set.id, at: point, size });
      reach.push(samples.length + curve.indexOf(point));
    });
    samples.push(...curve);
  });
  return { centers, stones, path: line(samples), walked: (done) => (done > 0 ? line(samples.slice(0, reach[Math.min(done, reach.length) - 1] + 1)) : '') };
}

/** Hops once each time `on` becomes true; never on arrival. */
function Pop({ on, scale = 1, style, children }: { on: boolean; scale?: number; style?: object; children?: ReactNode }) {
  const reduce = useReduceMotion();
  const size = useSharedValue(scale);
  const was = useRef(on);
  useEffect(() => {
    if (on && !was.current && !reduce) size.value = withSequence(withTiming(scale * w.motion.stepPop, timingConfig(110, false)), withSpring(scale, w.motion.hop));
    else size.value = reduce ? scale : withSpring(scale, w.motion.turn);
    was.current = on;
  }, [on, scale, reduce, size]);
  const popped = useAnimatedStyle(() => ({ transform: [{ scale: size.value }] }));
  return <Animated.View style={[style, popped]}>{children}</Animated.View>;
}

function Mark({ block, number, now, seen, size, onPress }: { block: Block; number: number; now: boolean; seen: boolean; size: number; onPress: () => void }) {
  const { compact } = useFlowEnv();
  const reduce = useReduceMotion();
  const done = block.sets.every((set) => set.done);
  const move = MOVES[block.move];
  const target = now ? (compact ? w.journey.nowScaleCompact : w.journey.nowScale) : 1;
  const grow = useSharedValue(target);
  useEffect(() => { grow.value = withSpring(target, reduce ? springConfig('smooth', true) : w.motion.hop); }, [target, reduce, grow]);
  const grown = useAnimatedStyle(() => ({ transform: [{ scale: grow.value }] }));
  const where = done ? 'finished' : now ? 'you are here' : 'coming up';
  return (
    <PressFeedback testID={`voice-mark-${block.id}`} accessibilityLabel={`Exercise ${number}, ${move.name}, ${block.sets.length} sets, ${where}`}
      accessibilityHint={now ? undefined : 'Shows this exercise. Your workout stays where it is.'} accessibilityState={{ selected: seen }} onPress={onPress} haptic="selection">
      <Animated.View style={[s.mark, { width: size, height: size }, done ? s.markDone : now ? s.markNow : s.markNext, seen && s.markSeen, grown]}>
        <View style={s.inside}>{done ? <Icon name="check" color={w.color.onStamp} /> : <HeldFigure movement={move.movement} size={size * w.journey.figure} />}</View>
      </Animated.View>
    </PressFeedback>
  );
}

export function Journey({ blocks, currentId, currentSetId, viewing, width, onLook }: {
  blocks: readonly Block[]; currentId: string; currentSetId: string; viewing: string | null; width: number; onLook: (id: string | null) => void;
}) {
  const { compact, large, height: tall } = useFlowEnv();
  const j = w.journey;
  const short = tall < w.shortBelow;
  const mark = compact ? j.markCompact : j.mark;
  const height = short ? j.heightShort : compact || large ? j.heightCompact : j.height;
  const arc = short ? j.arcShort : compact || large ? j.arcCompact : j.arc;
  const clear = compact ? j.clearCompact : j.clear;
  const least = compact ? j.stepMinCompact : j.stepMin;
  const shape = blocks.map((block) => `${block.id}:${block.sets.length}`).join();
  // The layout depends only on which exercises there are and how many sets each has.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const trail = useMemo(() => layTrail(blocks, width, mark, height, arc, clear, least), [shape, width, mark, height, arc, clear, least]);
  const all = blocks.flatMap((block) => block.sets.map((set) => ({ set, block })));
  const done = all.filter(({ set }) => set.done).length;
  return (
    <View style={{ height }}>
      <Svg width={width} height={height} style={StyleSheet.absoluteFill} {...hidden}>
        <Path d={trail.path} stroke={w.color.path} strokeWidth={j.stroke} strokeLinecap="round" fill="none" />
        {done ? <Path d={trail.walked(done)} stroke={w.color.pathDone} strokeWidth={j.stroke} strokeLinecap="round" fill="none" /> : null}
      </Svg>
      {all.map(({ set, block }, index) => {
        const stone = trail.stones[index];
        const here = set.id === currentSetId;
        const size = stone.size;
        return (
          <View key={set.id} {...hidden} style={[s.at, { left: stone.at[0] - size / 2, top: stone.at[1] - size / 2 }]}>
            <Pop on={set.done} scale={here ? j.stepNow : block.id === currentId || set.done ? 1 : j.stepRest}
              style={[{ width: size, height: size }, s.stone, set.done ? s.stoneDone : here ? s.stoneNow : null]} />
          </View>
        );
      })}
      {blocks.map((block, index) => (
        <View key={block.id} style={[s.at, { left: trail.centers[index][0] - mark / 2, top: trail.centers[index][1] - mark / 2 }]}>
          <Mark block={block} number={index + 1} now={block.id === currentId} seen={(viewing ?? currentId) === block.id} size={mark}
            onPress={() => onLook(block.id === currentId ? null : block.id)} />
        </View>
      ))}
    </View>
  );
}

const s = StyleSheet.create({
  at: { position: 'absolute' },
  mark: { alignItems: 'center', justifyContent: 'center', borderRadius: w.capsule, borderWidth: w.journey.edge, boxShadow: w.shadow.round },
  inside: { ...StyleSheet.absoluteFill, borderRadius: w.capsule, overflow: 'hidden', alignItems: 'center', justifyContent: 'center' },
  markDone: { backgroundColor: w.color.markDone, borderColor: w.color.markDone },
  markNow: { backgroundColor: w.color.markNow, borderColor: w.color.markNow },
  markNext: { backgroundColor: w.color.markNext, borderColor: w.color.markEdge },
  markSeen: { borderColor: w.color.markSeen, borderWidth: w.journey.nowEdge },
  stone: { borderRadius: w.capsule, backgroundColor: w.color.stepNext, borderColor: w.color.stepEdge, borderWidth: w.journey.edge },
  stoneDone: { backgroundColor: w.color.stepDone, borderColor: w.color.stepDone },
  stoneNow: { backgroundColor: w.color.stepNow, borderColor: w.color.stepNowEdge, borderWidth: w.journey.nowEdge },
});
