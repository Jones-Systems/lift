// The way through the workout, on one level line: a large mark per exercise, and its sets as short steps on the way
// to the next. A finished step fills; a finished exercise gets its tick. Tapping a mark looks at that exercise and
// changes nothing.
import { useEffect, useMemo, useRef, type ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';
import { Icon } from '../../../shared/icons';
import { haptic } from '../../../shared/motion';
import { useReduceMotion } from '../../../shared/motionProvider';
import { useFlowEnv } from '../../kit';
import { PersonStill } from '../body/PersonStill';
import { Target, useLanding } from '../contract';
import { MOVES, targets, type Block } from '../model';
import { flow, voice } from '../tokens';
import { useGlide } from '../turn';
import { hidden, stateOf } from '../ui';
import { workout as w } from './workout.tokens';

const j = w.journey;
type Step = Readonly<{ id: string; left: number; width: number }>;

/** Every set gets the same share of the line, so a longer exercise takes longer to walk. */
function layTrail(blocks: readonly Block[], width: number, mark: number): Readonly<{ marks: readonly number[]; steps: readonly Step[] }> {
  const total = blocks.reduce((sum, block) => sum + block.sets.length, 0);
  const pitch = Math.max(0, width - blocks.length * mark) / Math.max(1, total);
  const marks: number[] = [];
  const steps: Step[] = [];
  let x = 0;
  blocks.forEach((block) => {
    marks.push(x);
    x += mark;
    const room = block.sets.length * pitch;
    const each = (room - j.clear * 2 + j.stepGap) / block.sets.length;
    const wide = Math.min(j.stepMax, Math.max(j.stepMin, each - j.stepGap));
    const start = x + (room - (wide * block.sets.length + j.stepGap * (block.sets.length - 1))) / 2;
    block.sets.forEach((set, index) => steps.push({ id: set.id, left: start + index * (wide + j.stepGap), width: wide }));
    x += room;
  });
  return { marks, steps };
}

/** One set. It fills from its left end when the set is logged. */
function StepMark({ step, middle, done, here }: { step: Step; middle: number; done: boolean; here: boolean }) {
  const reduce = useReduceMotion();
  const fill = useSharedValue(done ? 1 : 0);
  useEffect(() => { const to = done ? 1 : 0; fill.value = reduce ? to : withSpring(to, voice.motion.soft); }, [done, reduce, fill]);
  const filled = useAnimatedStyle(() => ({ transform: [{ translateX: -step.width * (1 - fill.value) }] }));
  const height = here ? j.stepNow : j.step;
  return (
    <View style={[s.step, { left: step.left, width: step.width, height, top: middle - height / 2 }, here && s.stepNow]}>
      <Animated.View style={[s.stepFill, filled]} />
    </View>
  );
}

function Mark({ block, number, now, seen, size, onPress }: { block: Block; number: number; now: boolean; seen: boolean; size: number; onPress: () => void }) {
  const done = block.sets.every((set) => set.done);
  const move = MOVES[block.move];
  const landing = useLanding(done || now);
  const where = done ? 'finished' : now ? 'you are here' : 'coming up';
  return (
    <Pressable testID={`voice-mark-${block.id}`} accessibilityRole="button" accessibilityLabel={`Exercise ${number}, ${move.name}, ${block.sets.length} sets, ${where}`}
      accessibilityHint={now ? undefined : 'Shows this exercise. Your workout stays where it is.'} {...stateOf({ pressed: seen })}
      onPress={() => { haptic('selection'); onPress(); }} style={({ pressed }) => pressed && s.pressed}>
      <Animated.View style={[s.mark, { width: size, height: size }, now ? s.markNow : null, seen && !now ? s.markSeen : null, done && s.markDone, landing]}>
        {done ? <View {...hidden}><Icon name="check" color={w.color.onDone} /></View> : <PersonStill move={block.move} size={size * j.figure} />}
      </Animated.View>
    </Pressable>
  );
}

/** Where a mark stands. The coach can point at a later exercise here; the current one it points at on the stage. */
function Spot({ left, top, about, children }: { left: number; top: number; about: string | null; children: ReactNode }) {
  const glide = useGlide(left);
  return <Animated.View style={[s.at, { left, top }, glide]}>{about ? <Target id={about} radius={w.capsule}>{children}</Target> : children}</Animated.View>;
}

export function Journey({ blocks, currentId, currentSetId, viewing, width, onLook }: {
  blocks: readonly Block[]; currentId: string; currentSetId: string; viewing: string | null; width: number; onLook: (id: string | null) => void;
}) {
  const { compact, height: tall } = useFlowEnv();
  const room = tall < w.shortBelow ? j.roomShort : j.room;
  const mark = compact ? j.markCompact : j.mark;
  const height = mark + room * 2;
  const shape = blocks.map((block) => `${block.id}:${block.sets.length}`).join();
  // The layout depends only on which exercises there are and how many sets each has.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const trail = useMemo(() => layTrail(blocks, width, mark), [shape, width, mark]);
  const sets = blocks.flatMap((block) => block.sets);
  return (
    <View style={{ height }}>
      <View {...hidden} pointerEvents="none" style={StyleSheet.absoluteFill}>
        {sets.map((set, index) => <StepMark key={set.id} middle={height / 2} step={trail.steps[index]} done={set.done} here={set.id === currentSetId} />)}
      </View>
      {blocks.map((block, index) => (
        <Spot key={block.id} left={trail.marks[index]} top={room} about={block.id === currentId ? null : targets.block(block.id)}>
          <Mark block={block} number={index + 1} now={block.id === currentId} seen={(viewing ?? currentId) === block.id} size={mark}
            onPress={() => onLook(block.id === currentId || block.id === viewing ? null : block.id)} />
        </Spot>
      ))}
    </View>
  );
}

const s = StyleSheet.create({
  at: { position: 'absolute' },
  mark: { alignItems: 'center', justifyContent: 'center', borderRadius: w.capsule, borderWidth: j.edge, borderColor: w.color.clear, backgroundColor: w.color.mark, overflow: 'hidden' },
  markNow: { borderColor: w.color.now },
  markSeen: { borderColor: w.color.markSeen },
  markDone: { backgroundColor: w.color.done },
  pressed: { opacity: flow.opacity.pressed },
  step: { position: 'absolute', borderRadius: j.stepRadius, backgroundColor: w.color.track, overflow: 'hidden' },
  stepNow: { backgroundColor: w.color.now },
  stepFill: { ...StyleSheet.absoluteFill, borderRadius: j.stepRadius, backgroundColor: w.color.done },
});
