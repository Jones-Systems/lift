// Resting. The phone is red and holds a field of white dots, one for each second left. The field breathes, slowly, and
// so can you; every second the furthest dot goes, until only the ones by the number remain.
import { memo, useEffect, useMemo, useRef, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import Reanimated, { cancelAnimation, Easing, ReduceMotion, useAnimatedStyle, useSharedValue, withDelay, withRepeat, withTiming, type SharedValue } from 'react-native-reanimated';
import { exercise, setText } from '../session/catalog';
import { restSeconds, type Session } from '../session/model';
import { useStage } from '../session/stage';
import { useNow } from '../session/useSession';
import { Mover } from './figure';
import { FIGURE } from './figure.tokens';
import type { ScreenProps } from './index';
import { Align } from './motion';
import { C, G, R, SIZE } from './tokens';
import { Button, Tap, Txt } from './ui';
import { WorkoutBar } from './workout-bar';
import { Track, useTrackRoom } from './workout-track';
import { BREATH, W } from './workout.tokens';

const F = W.rest;
const PRAISE = ['Nice work.', 'Lovely.', 'That is a good one.', 'Strong.', 'Smooth.'] as const;

export function Rest({ state, act }: ScreenProps) {
  const session = state.session!;
  const { bottom, compact, fontScale } = useStage();
  const { gutter } = useTrackRoom();
  const big = fontScale > W.bigText;
  const done = session.logged[session.logged.length - 1];
  const move = state.plan.moves[session.spot.move];
  const info = exercise(move.exercise);
  const same = done?.move === session.spot.move;
  const peek = compact ? F.peekSmall : F.peek;
  return (
    <View style={s.fill}>
      <WorkoutBar session={session} act={act} tone="red" />
      <Track moves={state.plan.moves} session={session} act={act} tone="red" />
      <ScrollView style={s.fill} contentContainerStyle={s.page} showsVerticalScrollIndicator={false}>
        {done ? (
          <View style={[s.did, { paddingHorizontal: gutter }]}>
            <Txt as="body" color={C.white} style={s.fill}>{`${PRAISE[session.beat % PRAISE.length]} ${setText(done.exercise, done)}.`}</Txt>
            <Tap accessibilityLabel="Go back and change the set you just did" onPress={() => act({ type: 'jump', spot: { move: done.move, set: done.set } })} style={s.change}>
              <Txt as="strong" color={C.white}>Change</Txt>
            </Tap>
          </View>
        ) : null}
        <RestClock session={session} act={act} big={big} />
        <View style={[s.next, { paddingLeft: gutter, paddingRight: gutter / 2 }, big && s.nextBig]}>
          <View style={big ? undefined : s.fill} accessible>
            <Txt as="small" color={C.onRedQuiet}>{same ? 'Next, the same again' : 'Next, a new one'}</Txt>
            <Txt as="heading" color={C.white} accessibilityRole="header">{info.name}</Txt>
            <Txt as="body" color={C.white}>{`Set ${session.spot.set + 1} of ${move.sets.length}, ${setText(move.exercise, session.draft)}`}</Txt>
          </View>
          <View style={s.peek}><Mover exerciseId={move.exercise} width={peek * F.peekWide} height={peek} paint={FIGURE.onRed} trace={false} /></View>
        </View>
      </ScrollView>
      <View style={[s.footer, { paddingHorizontal: gutter, paddingBottom: bottom + (compact ? G.m2 : G.m3) }]}>
        <Button tone="white" label="Ready now" onPress={() => act({ type: 'rest-done' })} style={s.ready} />
      </View>
    </View>
  );
}

function RestClock({ session, act, big }: { session: Session; act: ScreenProps['act']; big: boolean }) {
  const { compact } = useStage();
  const { gutter } = useTrackRoom();
  const left = Math.ceil(restSeconds(session, useNow(session.runningFrom !== null, 200)));
  const number = compact || big ? F.numberSmall : F.number;
  const more = (seconds: number) => act({ type: 'rest-by', seconds, now: Date.now() });
  return (
    <>
      <RestField left={left} total={Math.min(F.most, Math.max(left, Math.ceil(session.restTotal)))} />
      <View style={[s.clock, { paddingHorizontal: gutter }, big && s.clockBig]}>
        <Txt as="numeral" color={C.white} accessibilityRole="timer" accessibilityLabel={`${left} seconds of rest left`} style={number}>{left}</Txt>
        <View style={s.side}>
          <Breath />
          <View style={s.quarters}>
            <Quarter label="−15" spoken="Rest 15 seconds less" onPress={() => more(-15)} />
            <Quarter label="+15" spoken="Rest 15 seconds more" onPress={() => more(15)} />
          </View>
        </View>
      </View>
    </>
  );
}

function Quarter({ label, spoken, onPress }: { label: string; spoken: string; onPress: () => void }) {
  const { compact, fontScale } = useStage();
  const size = (compact ? F.quarterSmall : F.quarter) * Math.max(1, Math.min(fontScale, 1.5));
  return <Tap accessibilityLabel={spoken} onPress={onPress} style={[s.quarter, { width: size, height: size }]}><Txt as="strong" color={C.white}>{label}</Txt></Tap>;
}

/** The words keep time with the field: half a breath each way. */
function Breath() {
  const { reduceMotion } = useStage();
  const [out, setOut] = useState(false);
  useEffect(() => {
    if (reduceMotion) return undefined;
    const id = setInterval(() => setOut((was) => !was), BREATH / 2);
    return () => clearInterval(id);
  }, [reduceMotion]);
  if (reduceMotion) return <Txt as="heading" color={C.white}>Breathe easy</Txt>;
  return <Align key={String(out)} y={out ? -G.m2 : G.m2}><Txt as="heading" color={C.white}>{out ? 'Breathe out' : 'Breathe in'}</Txt></Align>;
}

/** Dots stand on a lattice counted from the corner by the number. The ones furthest from it go first. */
function RestField({ left, total }: { left: number; total: number }) {
  const { width, reduceMotion } = useStage();
  const [tall, setTall] = useState(0);
  const breath = useSharedValue(0);
  useEffect(() => {
    if (reduceMotion) return undefined;
    breath.value = withRepeat(withTiming(1, { duration: BREATH, easing: Easing.linear, reduceMotion: ReduceMotion.Never }), -1, false);
    return () => cancelAnimation(breath);
  }, [breath, reduceMotion]);
  const rows = Math.ceil(total / F.columns);
  const ranks = useMemo(() => {
    const order = Array.from({ length: total }, (_, index) => ({ index, away: Math.hypot(index % F.columns, Math.floor(index / F.columns)) })).sort((a, b) => a.away - b.away || a.index - b.index);
    const rank: number[] = [];
    order.forEach(({ index }, place) => { rank[index] = place; });
    return rank;
  }, [total]);
  const before = useRef(left);
  const last = before.current;
  useEffect(() => { before.current = left; }, [left]);
  const pitch = Math.min(width / F.columns, tall / rows);
  const inset = (width - pitch * F.columns) / 2;
  return (
    <View style={s.field} onLayout={(event) => setTall(event.nativeEvent.layout.height)} pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants" aria-hidden>
      {tall > 0 ? ranks.map((rank, index) => {
        const column = index % F.columns;
        const row = Math.floor(index / F.columns);
        const on = rank < left;
        const turned = on !== rank < last;
        return <Second key={index} x={inset + column * pitch} y={tall - (row + 1) * pitch} pitch={pitch} on={on} wait={turned ? Math.abs(rank - last) : 0} lag={Math.hypot(column, row) * F.lag} breath={breath} still={reduceMotion} />;
      }) : null}
    </View>
  );
}

const Second = memo(function Second({ x, y, pitch, on, wait, lag, breath, still }: { x: number; y: number; pitch: number; on: boolean; wait: number; lag: number; breath: SharedValue<number>; still: boolean }) {
  const life = useSharedValue(on ? 1 : 0);
  // Read only when `on` changes. The dot at the front goes at once; the others follow in turn when 15 seconds change.
  const turn = useRef(wait);
  turn.current = wait;
  useEffect(() => {
    const to = on ? 1 : 0;
    life.value = still ? to : withDelay(Math.max(0, turn.current - 1) * F.step, withTiming(to, { duration: F.shrink, easing: Easing.bezier(...swellPoints), reduceMotion: ReduceMotion.Never }));
  }, [on, still, life]);
  const size = pitch * F.dotShare;
  const motion = useAnimatedStyle(() => {
    const swell = still ? 0.6 : (1 - Math.cos(breath.value * Math.PI * 2 - lag)) / 2;
    const alive = F.shallow + (1 - F.shallow) * swell;
    return { opacity: 0.5 + Math.min(1, Math.max(0, life.value)) * 0.5, transform: [{ scale: F.spent + (alive - F.spent) * life.value }] };
  });
  return <Reanimated.View style={[s.second, { left: x + (pitch - size) / 2, top: y + (pitch - size) / 2, width: size, height: size }, motion]} />;
});
const swellPoints = [0.34, 1.4, 0.5, 1] as const;

const s = StyleSheet.create({
  fill: { flex: 1 },
  page: { flexGrow: 1 },
  did: { flexDirection: 'row', alignItems: 'center', gap: G.m3, minHeight: SIZE.target },
  change: { minHeight: SIZE.target, justifyContent: 'center', borderRadius: R.full, backgroundColor: C.redDeep, paddingHorizontal: G.m5 },
  field: { flex: 1, minHeight: F.leastField, marginVertical: G.m3 },
  second: { position: 'absolute', borderRadius: R.full, backgroundColor: C.white },
  clock: { flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between', gap: G.m3 },
  clockBig: { flexWrap: 'wrap' },
  side: { alignItems: 'flex-start', gap: G.m2 },
  quarters: { flexDirection: 'row', gap: G.m3 },
  quarter: { borderRadius: R.full, backgroundColor: C.redDeep, alignItems: 'center', justifyContent: 'center' },
  next: { flexDirection: 'row', alignItems: 'flex-end', gap: G.m3, paddingTop: G.m4 },
  nextBig: { flexDirection: 'column', alignItems: 'flex-start' },
  footer: { paddingTop: G.m3 },
  peek: { overflow: 'hidden' },
  ready: { minHeight: W.log },
});
