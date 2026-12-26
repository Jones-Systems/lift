// Rest: the ground swells up under you and slowly sinks as the time goes, so the room itself is the timer. The block for
// the set just done lands on the heap, everything jumps a little, and the figure stands on top and breathes.
import { useEffect, useState, type ReactNode } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import Reanimated, { cancelAnimation, Easing, ReduceMotion, useAnimatedStyle, useSharedValue, withSequence, withSpring, withTiming } from 'react-native-reanimated';
import { exercise, setText } from '../session/catalog';
import { moveSets, restSeconds, REST_STEP } from '../session/model';
import { useStage } from '../session/stage';
import { useNow } from '../session/useSession';
import { paintOn } from './figure.tokens';
import { Mover } from './figure';
import type { ScreenProps } from './index';
import { Pop, Shove } from './motion';
import { blockFor, C, M, R, S } from './tokens';
import { BigButton, Squash, Txt } from './ui';
import { Heap, heapPlan, Hop } from './workout-heap';
import { GroundEdge } from './workout-parts';
import { Quiet } from './workout-ready';
import { W } from './workout.tokens';

const T = W.rest;

export function Rest({ state, act }: ScreenProps) {
  const { bottom, compact, large } = useStage();
  const session = state.session!;
  const block = blockFor(session.spot.move);
  const planned = state.plan.moves[session.spot.move];
  const last = session.logged[session.logged.length - 1];
  const sameMove = last?.move === session.spot.move;
  const now = () => Date.now();
  return (
    <View style={t.screen}>
      <Room state={state} act={act} />
      <View style={[t.panel, { paddingBottom: Math.max(bottom, S.x8) + S.x4 }]}>
        <Shove style={t.next} from={60}>
          {large ? null : (
            <View style={[t.peek, compact && t.peekCompact, { backgroundColor: block.fill }]}>
              <Mover exerciseId={planned.exercise} width={T.peekWide - S.x20} height={(compact ? T.peekCompact : T.peek) - S.x12} floor={false} paint={paintOn(block.fill)} />
            </View>
          )}
          <View style={t.nextText} accessible>
            <Txt as="lead" accessibilityRole="header">{sameMove ? `Next, set ${session.spot.set + 1} of ${planned.sets.length}` : `Next, ${exercise(planned.exercise).name.toLowerCase()}`}</Txt>
            <Txt color={C.quiet}>{setText(planned.exercise, session.draft)}</Txt>
          </View>
        </Shove>
        <View style={t.controls}>
          <TimeButton by={-REST_STEP} onPress={() => act({ type: 'rest-by', seconds: -REST_STEP, now: now() })} />
          <View style={t.readyHold}><BigButton testID="t05-rest-done" label="Ready now" onPress={() => act({ type: 'rest-done' })} style={t.ready} /></View>
          <TimeButton by={REST_STEP} onPress={() => act({ type: 'rest-by', seconds: REST_STEP, now: now() })} />
        </View>
        <View style={t.controls}>
          <Quiet testID="t05-rest-back" label="Change last set" onPress={() => { if (last) act({ type: 'jump', spot: { move: last.move, set: last.set } }); }} />
          <Quiet testID="t05-rest-undo" label="Undo" onPress={() => act({ type: 'undo-log' })} />
        </View>
      </View>
    </View>
  );
}

function TimeButton({ by, onPress }: { by: number; onPress: () => void }) {
  return (
    <Squash testID={by > 0 ? 't05-rest-more' : 't05-rest-less'} accessibilityLabel={by > 0 ? `${by} seconds more rest` : `${-by} seconds less rest`} onPress={onPress} style={t.time}>
      <Txt as="lead">{by > 0 ? `+${by}` : `\u2212${-by}`}</Txt>
    </Squash>
  );
}

/** The open area above the panel. Everything that stands on the ground rides on it: up when time is added, down as it passes. */
function Room({ state, act }: ScreenProps) {
  const { width, height, compact, large } = useStage();
  const session = state.session!;
  const block = blockFor(session.spot.move);
  const [room, setRoom] = useState({ width, height: height * 0.5 });
  const figure = Math.min(T.figureMax, room.height * T.figure);
  const heap = heapPlan(moveSets(state.plan), { width: width * T.heapWidth, height: room.height * T.heapHeight, size: T.heapSize });
  const sunk = Math.max(figure + T.clear, room.height - heap.height * T.heapSunk - T.clear);
  const high = Math.min(sunk, figure + T.clear);
  const left = useLeft(state);
  const ride = useAnimatedStyle(() => ({ transform: [{ translateY: sunk - (sunk - high) * left.value }] }));
  return (
    <ScrollView style={t.room} contentContainerStyle={t.roomBody} scrollEnabled={large} onLayout={({ nativeEvent: { layout } }) => setRoom({ width: layout.width, height: layout.height })}>
      <View style={[StyleSheet.absoluteFill, t.clip]} pointerEvents="box-none">
        <Reanimated.View style={[t.ride, ride]} pointerEvents="box-none">
          <Breathe>
            <View style={{ position: 'absolute', right: T.figureRight, top: -figure + figure * T.footing }}>
              <Hop when delay={T.thudAt}><Mover exerciseId={state.plan.moves[session.spot.move].exercise} mode="rest" width={figure * T.figureWide} height={figure} paint={paintOn(block.fill)} floor={false} label="Your figure is resting and breathing" /></Hop>
            </View>
            <GroundEdge />
            <View style={{ height: room.height, backgroundColor: C.page }} />
            <View style={{ position: 'absolute', left: T.heapLeft, top: heap.height * (T.heapSunk - 1) }}><Heap logged={session.logged} plan={heap} fresh /></View>
          </Breathe>
        </Reanimated.View>
      </View>
      <View pointerEvents="none" style={t.count}><Seconds state={state} act={act} color={block.on} /></View>
    </ScrollView>
  );
}

/** The part of the rest that is left, from 1 to 0, as something the screen can ride on. */
function useLeft(state: ScreenProps['state']) {
  const { reduceMotion } = useStage();
  const session = state.session!;
  const { restEndsAt, restTotal } = session;
  const left = useSharedValue(reduceMotion ? 1 : T.enter);
  useEffect(() => {
    const seconds = restSeconds(session, Date.now());
    const part = Math.min(1, seconds / restTotal);
    // With reduced motion the ground stays still; the number alone says how long is left.
    if (reduceMotion) { left.value = 1; return undefined; }
    left.value = withSequence(withSpring(part, M.heavySpring), withTiming(0, { duration: seconds * 1000, easing: Easing.linear, reduceMotion: ReduceMotion.Never }));
    return () => cancelAnimation(left);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- only a new end time moves the ground
  }, [restEndsAt, restTotal, reduceMotion]);
  return left;
}

/** The ground rises and falls a little with each breath, in time with the figure. */
function Breathe({ children }: { children: ReactNode }) {
  const { reduceMotion } = useStage();
  return (
    <Reanimated.View pointerEvents="box-none" style={!reduceMotion && {
      animationName: { from: { transform: [{ translateY: 0 }] }, to: { transform: [{ translateY: -T.breathe }] } },
      animationDuration: T.breathMs, animationDirection: 'alternate', animationIterationCount: 'infinite', animationTimingFunction: 'ease-in-out',
    }}>{children}</Reanimated.View>
  );
}

function Seconds({ state, color }: ScreenProps & { color: string }) {
  const session = state.session!;
  const now = useNow(true, 200);
  const seconds = Math.ceil(restSeconds(session, now));
  const almost = seconds <= T.lastSeconds;
  return (
    <View accessible accessibilityRole="timer" accessibilityLabel={`Rest, ${seconds} seconds left`}>
      <Pop key={almost ? seconds : 'steady'} when={almost}><Txt as="colossal" color={color}>{seconds}</Txt></Pop>
      <Txt as="strong" color={color}>{almost ? 'Here we go' : 'seconds to breathe'}</Txt>
    </View>
  );
}

const t = StyleSheet.create({
  screen: { flex: 1 },
  room: { flex: 1 },
  roomBody: { flexGrow: 1 },
  clip: { overflow: 'hidden' },
  ride: { position: 'absolute', left: 0, right: 0, top: 0 },
  count: { paddingHorizontal: S.gutter },
  panel: { backgroundColor: C.page, paddingHorizontal: S.gutter, gap: S.x10 },
  next: { flexDirection: 'row', alignItems: 'center', gap: S.x12 },
  nextText: { flex: 1 },
  peek: { width: T.peekWide, height: T.peek, borderRadius: R.full, alignItems: 'center', justifyContent: 'center' },
  peekCompact: { height: T.peekCompact },
  controls: { flexDirection: 'row', gap: S.x8 },
  readyHold: { flex: 1 },
  ready: { minHeight: T.side },
  time: { width: T.side, minHeight: T.side, borderRadius: R.full, backgroundColor: C.dune, alignItems: 'center', justifyContent: 'center' },
});
