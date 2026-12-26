// The moment a set is logged: the tick rises from the button, sends out one ring of light, and flies to its place on the road.
// It never takes a touch, and under Reduce Motion the road's own tick says it calmly instead.
import { useEffect, useRef, useState } from 'react';
import { View } from 'react-native';
import Reanimated, { Easing, useAnimatedStyle, useSharedValue, withDelay, withSequence, withTiming, type SharedValue } from 'react-native-reanimated';
import { EXERCISES } from '../t09t10core/data';
import { useStage } from '../t09t10core/stage';
import { logKey, sessionCounts, type Session } from '../t09t10core/store';
import { Icon, Txt } from './kit';
import { c, sp } from './kit.tokens';
import type { Layout } from './WorkoutFit';
import { LAND_MS, roadFor } from './WorkoutRail';
import { w, ws } from './Workout.tokens';

type Moment = { id: number; words: string; x: number; y: number };
export function Cheer({ session, layout }: { session: Session; layout: Layout }) {
  const { reduce } = useStage();
  const { beat, last } = session;
  const seen = useRef(beat);
  const count = useRef(sessionCounts(session).done);
  const [moment, setMoment] = useState<Moment | null>(null);
  useEffect(() => {
    if (beat === seen.current || !last) return undefined;
    seen.current = beat;
    const { done, total } = sessionCounts(session);
    const again = done === count.current;
    count.current = done;
    if (reduce) return undefined;
    const entry = session.items[last.ex];
    const whole = entry.sets.every((_, index) => logKey(entry, index) in session.log);
    const words = again ? 'Saved' : done === total ? 'All sets done' : whole ? `${EXERCISES[entry.exerciseId].short} done` : `Set ${last.set + 1} done`;
    const road = roadFor(session, layout.compact);
    const step = road.steps.find((item) => item.ex === last.ex && item.set === last.set) ?? road.steps[0];
    const x = Math.max(w.step / 2, Math.min(layout.width - w.step / 2, step.x - road.centre(session.ex, session.set, layout.width)));
    setMoment({ id: beat, words, x, y: layout.sceneTop - layout.railHeight + step.y });
    const timer = setTimeout(() => setMoment(null), LAND_MS + 60);
    return () => clearTimeout(timer);
    // Only a new log starts a cheer; moving about afterwards must not restart it.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [beat]);
  return moment ? <Burst key={moment.id} moment={moment} layout={layout} /> : null;
}

const BEAMS = Array.from({ length: 12 }, (_, index) => index * 30);
function Burst({ moment, layout }: { moment: Moment; layout: Layout }) {
  const { width, height, compact } = layout;
  const from = height - layout.actionBottom - layout.actionHeight / 2;
  // High in the sky, so the time and the next move below stay readable while it plays.
  const peak = compact ? 0.72 : 1;
  const mid = layout.sceneTop + (w.cheer / 2) * peak + (compact ? 0 : sp.s28);
  const x = useSharedValue(width / 2);
  const y = useSharedValue(from);
  const scale = useSharedValue(0.25);
  const burst = useSharedValue(0);
  const words = useSharedValue(0);
  useEffect(() => {
    const jump = { duration: 330, easing: Easing.out(Easing.back(1.1)) };
    const fly = { duration: 270, easing: Easing.inOut(Easing.cubic) };
    const hold = LAND_MS - jump.duration - fly.duration;
    y.value = withSequence(withTiming(mid, jump), withDelay(hold, withTiming(moment.y, fly)));
    x.value = withDelay(jump.duration + hold, withTiming(moment.x, fly));
    scale.value = withSequence(withTiming(peak, jump), withDelay(hold, withTiming(w.step / w.cheer, fly)));
    burst.value = withDelay(150, withTiming(1, { duration: 560, easing: Easing.out(Easing.cubic) }));
    words.value = withSequence(withDelay(90, withTiming(1, { duration: 260, easing: Easing.out(Easing.cubic) })), withDelay(hold - 60, withTiming(0, { duration: 140 })));
  }, [moment, mid, peak, x, y, scale, burst, words]);
  const disc = useAnimatedStyle(() => ({ transform: [{ translateX: x.value }, { translateY: y.value }, { scale: scale.value }] }));
  const ring = useAnimatedStyle(() => ({ opacity: burst.value > 0.02 ? 1 - burst.value : 0, transform: [{ scale: 1 + burst.value * 0.7 }] }));
  const text = useAnimatedStyle(() => ({ transform: [{ translateY: mid + w.cheer * 0.62 }, { scale: words.value }] }));
  return (
    <View pointerEvents="none" style={ws.cover} accessibilityElementsHidden importantForAccessibility="no-hide-descendants" aria-hidden testID="t09-cheer">
      <Reanimated.View style={[ws.cheer, disc]}>
        <Reanimated.View style={[ws.cheerRing, ring]} />
        {BEAMS.map((turn) => <Beam key={turn} turn={turn} burst={burst} />)}
        <View style={ws.cheerDisc}><Icon name="check" size={w.cheer * 0.62} color={c.white} /></View>
      </Reanimated.View>
      {compact ? null : <Reanimated.View style={[ws.cheerWords, text]}><View style={ws.cheerPill}><Txt role="title" align="center">{moment.words}</Txt></View></Reanimated.View>}
    </View>
  );
}
/** A fine line of light that runs outward and fades. */
function Beam({ turn, burst }: { turn: number; burst: SharedValue<number> }) {
  const far = turn % 60 === 0 ? 0.62 : 0.5;
  const move = useAnimatedStyle(() => ({ opacity: burst.value > 0.02 ? 1 - burst.value * burst.value : 0, transform: [{ rotate: `${turn}deg` }, { translateY: -w.cheer * (0.4 + burst.value * far) }, { scaleY: 0.4 + burst.value * 0.6 }] }));
  return <Reanimated.View style={[ws.cheerBeam, move]} />;
}
