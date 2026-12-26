// The way through the workout, on one level line: a large mark per exercise, and its sets as short steps on the way
// to the next. A finished step thickens and turns green; a finished exercise gets its tick. Tapping a mark looks at that exercise
// and changes nothing.
import { useEffect, useMemo, useRef } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSequence, withSpring, withTiming } from 'react-native-reanimated';
import { Icon } from '../../../shared/icons';
import { springConfig, timingConfig } from '../../../shared/motion';
import { PressFeedback } from '../../../shared/motionPrimitives';
import { useReduceMotion } from '../../../shared/motionProvider';
import { useFlowEnv } from '../../kit';
import { MOVES, type Block } from '../model';
import { HeldFigure } from './workoutFigure';
import { workout as w } from './workout.tokens';

const hidden = { accessibilityElementsHidden: true, importantForAccessibility: 'no-hide-descendants' as const, pointerEvents: 'none' as const };

type Step = Readonly<{ id: string; left: number; width: number }>;

/** Every set gets the same share of the line, so a longer exercise takes longer to walk. */
function layTrail(blocks: readonly Block[], width: number, mark: number, clear: number, gap: number): Readonly<{ marks: readonly number[]; steps: readonly Step[] }> {
  const j = w.journey;
  const total = blocks.reduce((sum, block) => sum + block.sets.length, 0);
  const pitch = Math.max(0, width - blocks.length * mark) / Math.max(1, total);
  const marks: number[] = [];
  const steps: Step[] = [];
  let x = 0;
  blocks.forEach((block) => {
    marks.push(x);
    x += mark;
    const room = block.sets.length * pitch;
    // The same air on both sides of the steps; the last ones run out at the edge of the page.
    const each = (room - clear * 2 + gap) / block.sets.length;
    const wide = Math.min(j.stepMax, Math.max(j.stepMin, each - gap));
    const start = x + (room - (wide * block.sets.length + gap * (block.sets.length - 1))) / 2;
    block.sets.forEach((set, index) => steps.push({ id: set.id, left: start + index * (wide + gap), width: wide }));
    x += room;
  });
  return { marks, steps };
}

function StepMark({ step, middle, done, here }: { step: Step; middle: number; done: boolean; here: boolean }) {
  const reduce = useReduceMotion();
  const j = w.journey;
  const tall = useSharedValue(1);
  const was = useRef(done);
  useEffect(() => {
    if (done && !was.current && !reduce) tall.value = withSequence(withTiming(w.motion.stepIn, timingConfig(120, false)), withSpring(1, w.motion.settle));
    was.current = done;
  }, [done, reduce, tall]);
  const filled = useAnimatedStyle(() => ({ transform: [{ scaleY: tall.value }] }));
  const height = here ? j.stepNow : done ? j.stepDone : j.step;
  return <Animated.View style={[s.step, { left: step.left, width: step.width, height, top: middle - height / 2 }, done ? s.stepDone : here ? s.stepNow : null, filled]} />;
}

function Mark({ block, number, now, seen, size, onPress }: { block: Block; number: number; now: boolean; seen: boolean; size: number; onPress: () => void }) {
  const reduce = useReduceMotion();
  const done = block.sets.every((set) => set.done);
  const move = MOVES[block.move];
  const target = now ? w.journey.nowScale : 1;
  const grow = useSharedValue(target);
  useEffect(() => { grow.value = withSpring(target, reduce ? springConfig('smooth', true) : w.motion.settle); }, [target, reduce, grow]);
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
  const { compact, height: tall } = useFlowEnv();
  const j = w.journey;
  const mark = compact ? j.markCompact : j.mark;
  const clear = compact ? j.clearCompact : j.clear;
  const gap = compact ? j.stepGapCompact : j.stepGap;
  const height = mark * j.nowScale + (tall < w.shortBelow ? j.roomShort : j.room) * 2;
  const shape = blocks.map((block) => `${block.id}:${block.sets.length}`).join();
  // The layout depends only on which exercises there are and how many sets each has.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const trail = useMemo(() => layTrail(blocks, width, mark, clear, gap), [shape, width, mark, clear, gap]);
  const sets = blocks.flatMap((block) => block.sets);
  return (
    <View style={{ height }}>
      <View {...hidden} style={StyleSheet.absoluteFill}>
        {sets.map((set, index) => <StepMark key={set.id} middle={height / 2} step={trail.steps[index]} done={set.done} here={set.id === currentSetId} />)}
      </View>
      {blocks.map((block, index) => (
        <View key={block.id} style={[s.at, { left: trail.marks[index], top: (height - mark) / 2 }]}>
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
  step: { position: 'absolute', borderRadius: w.journey.stepRadius, backgroundColor: w.color.stepNext },
  stepDone: { backgroundColor: w.color.stepDone },
  stepNow: { backgroundColor: w.color.stepNow, borderColor: w.color.stepNowEdge, borderWidth: w.journey.nowEdge },
});
