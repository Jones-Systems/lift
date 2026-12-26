import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { AccessibilityInfo, ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import Animated, { useAnimatedReaction, useAnimatedStyle, type SharedValue } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';
import { tokens as v3 } from '../../../../features/shared/editions.tokens';
import { Icon } from '../../../../features/shared/icons';
import { PaperFigure } from '../../../../features/shared/illustration';
import { useReduceMotion } from '../../../../features/shared/motionProvider';
import { useAppActive } from '../../../../features/training/useAppActive';
import { LEGACY_REST_SECONDS } from '../../../../features/training/useRestTimer';
import { formatRest } from '../../../../features/training/workoutView';
import { PlannedGrip } from '../../../athlete/PlannedGrip';
import type { Entry, Session } from '../../../contract';
import type { useSession } from '../../../training/useSession';
import { setLabel } from '../model';
import { Rise, Tap } from '../motion';
import { Button, theme, Txt, useGutter, useLarge } from '../ui';
import { useClock } from './paper';
import { breathingIn, lungs, Shore, type RestTime } from './Shore';
import { brief } from './Tiles';
import { d, light, w } from './tokens';

type State = ReturnType<typeof useSession>;

function useTimer(rest: State['rest']) {
  return useSyncExternalStore(rest.store.subscribe, rest.store.snapshot, rest.store.snapshot);
}

/** Words that ride the swell: in as it rises, out as it falls. */
function Breath({ clock }: { clock: SharedValue<number> }) {
  const [inward, setInward] = useState(true);
  useAnimatedReaction(() => breathingIn(clock.value), (now, was) => { if (now !== was) scheduleOnRN(setInward, now); });
  const motion = useAnimatedStyle(() => ({ transform: [{ translateY: 5 - 12 * lungs(clock.value) }] }));
  return <Animated.View style={motion}><Txt role="lead" center>{inward ? 'Breathe in' : 'Breathe out'}</Txt></Animated.View>;
}

/** The rest itself: the time left, told by a sun that climbs back over the water. */
function RestDial({ rest, entries, total, landing, least }: {
  rest: State['rest']; entries: readonly Entry[]; total: number; landing?: number; least: number;
}) {
  const window = useWindowDimensions();
  const large = useLarge();
  const reduced = useReduceMotion();
  const active = useAppActive();
  const timer = useTimer(rest);
  const [box, setBox] = useState({ width: window.width, height: least });
  const status = timer?.status ?? 'finished';
  const clock = useClock(status !== 'paused' && active && !reduced);
  const time = useRef<RestTime>({ epoch: -1, status, remainingMs: 0, durationMs: 1 });
  // The climb follows starts, pauses and changed times. Ticks in between only turn the numbers,
  // except under reduced motion, where the sun is set to its height every five seconds.
  const remainingMs = timer?.remainingMs ?? 0;
  const tick = reduced ? Math.ceil(remainingMs / 5000) * 5000 : 0;
  if (time.current.epoch !== rest.epoch || time.current.status !== status || (reduced && time.current.remainingMs !== tick)) {
    time.current = { epoch: rest.epoch, status, remainingMs: reduced ? tick : remainingMs, durationMs: Math.max(LEGACY_REST_SECONDS, timer?.durationSeconds ?? 0) * 1000 };
  }
  const done = status === 'finished';
  const wasDone = useRef(done);
  useEffect(() => {
    if (done && !wasDone.current && active) AccessibilityInfo.announceForAccessibility('Rest complete.');
    wasDone.current = done;
  }, [active, done]);
  const title = done ? 'Rest complete' : status === 'paused' ? 'Rest paused' : 'Rest';
  const height = Math.max(box.height, least);
  // The time is written on the water, so a low scene keeps more of it. Large text stands below, and the sky gets the room.
  const horizon = Math.round(height * (large ? 0.72 : height < 330 ? 0.43 : 0.55));
  const words = (
    <>
      <Txt role={done ? 'big' : 'strong'} center>{title}</Txt>
      {!done && <Text style={[large || height < 330 ? d.type.huge : d.type.clock, s.clock]}>{formatRest(remainingMs)}</Text>}
      {done ? <Txt role="lead" center>Ready when you are.</Txt>
        : status === 'paused' ? <Txt role="lead" center>No hurry at all.</Txt>
          : reduced ? <Txt role="lead" center>Breathe slowly and easily.</Txt> : <Breath clock={clock} />}
    </>
  );
  return (
    <View testID="workout-rest-dial" accessible accessibilityRole="timer" accessibilityLabel={`${title}, ${Math.ceil(remainingMs / 1000)} seconds left`}
      style={[s.dial, large && s.still]}>
      <View style={[s.scene, { minHeight: least }]} onLayout={({ nativeEvent: { layout } }) => {
        if (layout.width && layout.height && (layout.width !== box.width || layout.height !== box.height)) setBox({ width: layout.width, height: layout.height });
      }}>
        <Shore width={box.width} height={height} horizon={horizon} clock={clock} time={time.current} entries={entries} total={total} landing={landing} />
        {!large && <View pointerEvents="none" style={[s.words, { top: horizon + d.gap.md, paddingBottom: w.rest.pill / 2 }]}>{words}</View>}
      </View>
      {large && <View style={s.below}>{words}</View>}
    </View>
  );
}

function Pill({ label, text, onPress, wide }: { label: string; text: string; onPress(): void; wide?: boolean }) {
  return (
    <Tap accessibilityLabel={label} onPress={onPress} style={[s.pill, wide && s.pillWide]}>
      <Txt role="strong" center>{text}</Txt>
    </Tap>
  );
}

function Controls({ rest }: { rest: State['rest'] }) {
  const { status } = rest;
  const done = status === 'finished';
  return (
    <View style={s.pills}>
      {!done && <Pill label="Subtract 15 seconds" text="−15s" onPress={() => rest.adjust(-15)} />}
      {!done && (status === 'paused' ? <Pill label="Resume rest" text="Resume rest" onPress={rest.resume} wide /> : <Pill label="Pause rest" text="Pause rest" onPress={rest.pause} wide />)}
      <Pill label="Add 15 seconds" text="+15s" onPress={() => rest.adjust(15)} />
    </View>
  );
}

/** Between two sets: rest in the middle, the set just logged behind you and the next one ahead. */
export function Rest({ state, session, landing, short, preview }: {
  state: State; session: Session; landing?: number; short: boolean; preview(moveId: string): void;
}) {
  const { rest, next, last, unit } = state;
  const large = useLarge();
  const gutter = useGutter();
  if (!next || !last) return null;
  const done = rest.status === 'finished';
  const past = session.plan.moves.find(move => move.id === last.moveId);
  const number = session.entries.filter(entry => entry.moveId === last.moveId).length;
  return (
    <View style={s.page}>
      <ScrollView testID="workout-break" contentContainerStyle={s.content} alwaysBounceVertical={false} showsVerticalScrollIndicator={false}>
        <RestDial rest={rest} entries={session.entries} total={session.plan.total} landing={landing} least={w.rest.least} />
        <Controls rest={rest} />
        <View style={[s.pair, { paddingHorizontal: gutter }, large && s.stack]}>
          <Rise index={0} tilt={-1} style={large ? undefined : s.past}>
            <View accessibilityLiveRegion="polite" style={[s.card, s.behind, short && s.shortCard]}>
              <View style={s.logged}>
                <Txt role="strong" style={s.shrink}>{`Set ${number}`}</Txt>
                <Icon name="check" size={19} color={theme.action} />
              </View>
              <Txt role="small">{brief(last, unit)}</Txt>
              <Tap accessibilityLabel="Undo" accessibilityHint={`Goes back to set ${number} of ${past?.name} and keeps its numbers`} onPress={state.undo} style={s.undo}>
                <Icon name="undo-2" size={19} color={theme.action} />
                <Txt role="strong" tone="action">Undo</Txt>
              </Tap>
            </View>
          </Rise>
          <Rise index={1} style={large ? undefined : s.ahead}>
            <Tap accessibilityLabel={`Next up, ${next.move.name}, set ${next.number} of ${next.move.sets}, ${setLabel(next.draft, unit)}`}
              accessibilityHint="Shows how to do it" onPress={() => preview(next.move.id)} style={[s.card, s.coming, short && s.shortCard]}>
              <View pointerEvents="none" style={s.figure}>
                <PlannedGrip move={next.move}><PaperFigure movement={next.move.movement} size={short ? w.rest.figureSmall : w.rest.figure} decorative /></PlannedGrip>
              </View>
              <Txt role="small" tone="muted">Next up</Txt>
              <Txt role="strong" style={!short && s.name}>{next.move.name}</Txt>
              <Txt role="small">{`Set ${next.number} of ${next.move.sets}`}</Txt>
              <Txt role="small">{brief(next.draft, unit)}</Txt>
            </Tap>
          </Rise>
        </View>
      </ScrollView>
      <View testID="workout-actions" style={[s.dock, { paddingHorizontal: gutter }]}>
        <Button label={done ? 'Start next set' : 'Skip rest'} kind={done ? 'main' : 'soft'} onPress={state.skipRest} testID="workout-next" />
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  page: { flex: 1, minHeight: 0 },
  content: { flexGrow: 1 },
  dial: { flexGrow: 1, flexShrink: 1 },
  still: { flexShrink: 0 },
  scene: { flexGrow: 1 },
  words: { position: 'absolute', left: 0, right: 0, bottom: 0, alignItems: 'center', justifyContent: 'center', paddingHorizontal: d.gap.lg },
  below: { alignItems: 'center', padding: d.gap.lg, backgroundColor: light.foam },
  clock: { fontFamily: theme.bold, color: theme.ink, fontVariant: ['tabular-nums'], textAlign: 'center' },
  pills: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: d.gap.sm, marginTop: -w.rest.pill / 2, paddingHorizontal: d.gap.sm },
  pill: { minHeight: w.rest.pill, minWidth: w.rest.pill + d.gap.xl, paddingHorizontal: d.gap.md, borderRadius: d.round.lg, backgroundColor: theme.card, alignItems: 'center', justifyContent: 'center',
    shadowColor: light.shadow, shadowOpacity: d.solid, shadowRadius: d.gap.md, shadowOffset: { width: 0, height: d.gap.xs } as const, elevation: d.gap.hair },
  pillWide: { minWidth: w.rest.pillWide },
  pair: { flexDirection: 'row', gap: d.gap.md, paddingTop: d.gap.md },
  stack: { flexDirection: 'column' },
  past: { flexGrow: 4, flexShrink: 1, flexBasis: 0 },
  ahead: { flexGrow: 6, flexShrink: 1, flexBasis: 0 },
  card: { padding: d.gap.md, overflow: 'hidden' },
  shortCard: { paddingVertical: d.gap.sm },
  behind: { ...d.cut.b, backgroundColor: light.butter },
  coming: { ...d.cut.a, backgroundColor: theme.card, borderWidth: v3.stroke.outline, borderColor: light.sun },
  logged: { flexDirection: 'row', alignItems: 'center', gap: d.gap.xs },
  shrink: { flexShrink: 1 },
  undo: { minHeight: v3.size.touchMinimum, flexDirection: 'row', alignItems: 'center', gap: d.gap.xs, marginBottom: -d.gap.xs },
  name: { paddingRight: d.gap.xxl },
  figure: { position: 'absolute', right: -d.gap.md, bottom: -d.gap.xs },
  dock: { paddingVertical: d.gap.md },
});
