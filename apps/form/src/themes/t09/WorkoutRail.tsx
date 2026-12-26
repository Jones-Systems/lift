// The road through the workout. A big round mark for every exercise with its sets as small steps after it. Nothing on the
// road changes place: the exercise you are on, and its steps, simply come closer.
import { useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import Reanimated, { useAnimatedProps, useAnimatedStyle, useSharedValue, withDelay, withSequence, withSpring, withTiming } from 'react-native-reanimated';
import { EXERCISES } from '../t09t10core/data';
import { smooth } from '../t09t10core/curve';
import { useStage } from '../t09t10core/stage';
import { logKey, plural, type Session } from '../t09t10core/store';
import { Tick, Txt, useCloser } from './kit';
import { areaTone, c, k, sp, spring09 } from './kit.tokens';
import { StillFigure } from './WorkoutParts';
import { w, ws } from './Workout.tokens';

const MotionPath = Reanimated.createAnimatedComponent(Path);
const ROAD_START = 54;
const FAR = { mark: 0.74, step: 0.46 } as const;
/** How long the tick takes to fly up and land; its step fills at that moment. */
export const LAND_MS = 880;

type Place = { ex: number; set: number; x: number; y: number };
export type Road = { marks: { x: number; y: number }[]; steps: Place[]; width: number; centre: (ex: number, set: number, view: number) => number };
/** Every mark and step has a fixed place, so jumping about never reshuffles the road. */
export function roadFor(session: Session, compact: boolean): Road {
  const marks: { x: number; y: number }[] = [];
  const steps: Place[] = [];
  const high = compact ? w.railCompact : w.railTall;
  const wave = compact ? 1.5 : 5;
  let x = ROAD_START;
  let count = 0;
  const lift = () => { count += 1; return high / 2 + Math.sin(count * 0.9) * wave; };
  session.items.forEach((entry, ex) => {
    marks.push({ x, y: lift() });
    x += w.markSlot / 2 + w.stepSlot / 2 - sp.s4;
    entry.sets.forEach((_, set) => { steps.push({ ex, set, x, y: lift() }); x += w.stepSlot; });
    x += w.markSlot / 2 - w.stepSlot / 2 + sp.s4;
  });
  const width = x - w.markSlot + ROAD_START;
  const centre = (ex: number, set: number, view: number) => {
    const own = steps.filter((step) => step.ex === ex);
    const from = marks[ex].x - w.markSlot / 2;
    const to = own[own.length - 1].x + w.stepSlot / 2;
    const middle = to - from <= view ? (from + to) / 2 : own[set].x;
    return Math.max(0, Math.min(width - view, middle - view / 2));
  };
  return { marks, steps, width, centre };
}

export function Rail({ session, height, onGo }: { session: Session; height: number; onGo: (ex: number, set: number) => void }) {
  const { width, compact, reduce } = useStage();
  const { items, ex, set, log } = session;
  const shape = items.map((entry) => entry.sets.length).join('.');
  // eslint-disable-next-line react-hooks/exhaustive-deps -- the road depends only on how many sets each exercise has
  const road = useMemo(() => roadFor(session, compact), [shape, compact]);
  const curve = useMemo(() => {
    const points = [...road.marks.map((mark) => [mark.x, mark.y] as const), ...road.steps.map((step) => [step.x, step.y] as const)].sort((a, b) => a[0] - b[0]);
    return smooth(points, 0.9);
  }, [road]);
  const here = road.steps.find((step) => step.ex === ex && step.set === set) ?? road.steps[0];
  const first = road.marks[0].x;
  const share = (here.x - first) / (curve.samples[curve.samples.length - 1][0] - first || 1);
  const scroller = useRef<ScrollView>(null);
  const target = road.centre(ex, set, width);
  const [start] = useState(target);
  const moved = useRef(false);
  useEffect(() => {
    scroller.current?.scrollTo({ x: target, y: 0, animated: moved.current && !reduce });
    moved.current = true;
  }, [target, reduce]);
  const walked = useSharedValue(share);
  useEffect(() => { walked.value = reduce ? share : withSpring(share, spring09.settle); }, [share, reduce, walked]);
  const trail = useAnimatedProps(() => ({ strokeDashoffset: curve.length * (1 - Math.min(1, walked.value)) }));
  return (
    <View style={{ height }} accessibilityLabel="Your workout, step by step">
      <ScrollView ref={scroller} horizontal showsHorizontalScrollIndicator={false} contentOffset={{ x: start, y: 0 }}>
        <View style={{ width: road.width, height }}>
          <Svg width={road.width} height={height} style={k.absolute} pointerEvents="none">
            <Path d={curve.d} fill="none" stroke={c.white} strokeWidth={w.trail} strokeLinecap="round" />
            <MotionPath animatedProps={trail} d={curve.d} fill="none" stroke={c.blue} strokeWidth={w.trail} strokeLinecap="round" strokeDasharray={[curve.length, curve.length + 40]} />
          </Svg>
          {items.map((entry, index) => {
            const done = entry.sets.filter((_, at) => logKey(entry, at) in log).length;
            const open = entry.sets.findIndex((_, at) => !(logKey(entry, at) in log));
            return <Mark key={entry.key} exerciseId={entry.exerciseId} place={road.marks[index]} size={compact ? w.markCompact : w.mark} height={height} now={index === ex} done={done} total={entry.sets.length}
              label={`${EXERCISES[entry.exerciseId].name}, exercise ${index + 1} of ${items.length}. ${done} of ${plural(entry.sets.length, 'set')} done`} onPress={() => onGo(index, open < 0 ? 0 : open)} />;
          })}
          {road.steps.map((step) => (
            <Step key={`${items[step.ex].key}:${step.set}`} place={step} height={height} near={step.ex === ex} now={step.ex === ex && step.set === set} done={logKey(items[step.ex], step.set) in log} onPress={() => onGo(step.ex, step.set)} />
          ))}
        </View>
      </ScrollView>
    </View>
  );
}

function Mark({ exerciseId, place, size, height, now, done, total, label, onPress }: {
  exerciseId: string; place: { x: number; y: number }; size: number; height: number; now: boolean; done: number; total: number; label: string; onPress: () => void;
}) {
  const { reduce } = useStage();
  const near = useCloser(now);
  const hop = useSharedValue(0);
  const count = useRef(done);
  const all = done === total;
  const [was] = useState(all);
  useEffect(() => {
    if (done > count.current && !reduce) hop.value = withDelay(LAND_MS, withSequence(withTiming(-9, { duration: 120 }), withSpring(0, spring09.closer)));
    count.current = done;
  }, [done, reduce, hop]);
  const move = useAnimatedStyle(() => ({ transform: [{ translateY: hop.value }, { scale: FAR.mark + (1 - FAR.mark) * near.value }] }));
  const ring = useAnimatedStyle(() => ({ opacity: near.value > 0.5 ? 1 : 0 }));
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ selected: now }} aria-current={now ? 'step' : undefined}
      style={[ws.railMark, { left: place.x - w.markSlot / 2, top: 0, width: w.markSlot, height }]}>
      <Reanimated.View style={[{ width: size, height: size, top: place.y - height / 2 }, k.center, move]}>
        <View style={[ws.railFace, { width: size, height: size, borderRadius: size / 2, backgroundColor: areaTone[EXERCISES[exerciseId].area].shape, borderWidth: sp.s2, borderColor: c.white }]}>
          <StillFigure exerciseId={exerciseId} size={size * 0.76} />
        </View>
        <View style={k.absolute}><Tick size={size} on={all} delay={reduce || was ? 0 : LAND_MS + 160} /></View>
        <Reanimated.View style={[ws.railRing, { width: size + sp.s4, height: size + sp.s4, borderRadius: size }, ring]} />
      </Reanimated.View>
    </Pressable>
  );
}

/** The tick that flew here: already full size when it touches down, it squashes the step a little and settles. */
function Landing({ size, on }: { size: number; on: boolean }) {
  const near = useSharedValue(0);
  useEffect(() => { near.value = on ? withDelay(LAND_MS - 40, withSequence(withTiming(1.35, { duration: 1 }), withSpring(1, spring09.closer))) : withTiming(0, { duration: 90 }); }, [on, near]);
  const move = useAnimatedStyle(() => ({ transform: [{ scale: near.value }] }));
  return <Reanimated.View style={move}><Tick size={size} /></Reanimated.View>;
}

function Step({ place, height, near, now, done, onPress }: { place: Place; height: number; near: boolean; now: boolean; done: boolean; onPress: () => void }) {
  const { reduce } = useStage();
  const close = useCloser(near);
  const here = useCloser(now);
  const [was] = useState(done);
  const move = useAnimatedStyle(() => ({ transform: [{ scale: FAR.step + (1 - FAR.step) * close.value + here.value * 0.12 }] }));
  const size = w.step;
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={`Set ${place.set + 1}, ${done ? 'logged' : now ? 'now' : 'to do'}`} accessibilityState={{ selected: now }}
      aria-hidden={!near} focusable={near} style={[ws.railMark, { left: place.x - w.stepSlot / 2, top: 0, width: w.stepSlot, height }]}>
      <Reanimated.View style={[{ width: size, height: size, top: place.y - height / 2 }, k.center, move]}>
        <View style={[ws.railFace, { width: size, height: size, borderRadius: size / 2, backgroundColor: now ? c.blue : c.white }]}>
          {near ? <Txt role="strong" color={now ? c.white : c.ink} style={{ fontSize: sp.s20, lineHeight: sp.s24 }}>{place.set + 1}</Txt> : null}
        </View>
        <View style={k.absolute}>{was || reduce ? <Tick size={size} on={done} /> : <Landing size={size} on={done} />}</View>
        {now && done ? <View style={[ws.railRing, { width: size + sp.s6, height: size + sp.s6, borderRadius: size }]} /> : null}
      </Reanimated.View>
    </Pressable>
  );
}
