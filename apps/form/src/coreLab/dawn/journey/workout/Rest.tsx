import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { AccessibilityInfo, ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import Animated, { cancelAnimation, useAnimatedReaction, useAnimatedStyle, useSharedValue, withTiming, type SharedValue } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';
import { tokens as v3 } from '../../../../features/shared/editions.tokens';
import { Icon } from '../../../../features/shared/icons';
import { PaperFigure } from '../../../../features/shared/illustration';
import { useReduceMotion } from '../../../../features/shared/motionProvider';
import { useAppActive } from '../../../../features/training/useAppActive';
import { LEGACY_REST_SECONDS } from '../../../../features/training/useRestTimer';
import { formatRest } from '../../../../features/training/workoutView';
import { PlannedGrip } from '../../../athlete/PlannedGrip';
import type { Entry, Move, Session } from '../../../contract';
import type { useSession } from '../../../training/useSession';
import { countOf, setLabel } from '../model';
import { Rise, Tap } from '../motion';
import { Button, Sun, theme, Txt, useGutter, useLarge } from '../ui';
import { between, glide, useFrom, type Carry, type From, type Spot } from './carry';
import { raysOf, skippedOf } from './change';
import { breathingIn, lungs, useClock } from './clock';
import { Changed, type Note } from './Changed';
import { Shore, type RestTime } from './Shore';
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
  const motion = useAnimatedStyle(() => ({ transform: [{ translateY: 2 - 6 * lungs(clock.value) }] }));
  return <Animated.View style={motion}><Txt role="lead" center>{inward ? 'Breathe in' : 'Breathe out'}</Txt></Animated.View>;
}

/** The rest itself: the time left, told by a sun that climbs back over the water. */
function RestDial({ rest, entries, total, landing, closing, from, carry, least }: {
  rest: State['rest']; entries: readonly Entry[]; total: number; landing?: number; closing: boolean; from?: From; carry: Carry; least: number;
}) {
  const window = useWindowDimensions();
  const large = useLarge();
  const reduced = useReduceMotion();
  const active = useAppActive();
  const timer = useTimer(rest);
  const [box, setBox] = useState(carry.boxes.rest ?? { width: window.width, height: least, top: 0 });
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
  const low = height < 330;
  const close = height < 380;
  const horizon = Math.round(height * (large ? 0.72 : low ? 0.43 : close ? 0.47 : 0.55));
  const words = (
    <>
      <Txt role={done ? 'big' : 'strong'} center>{title}</Txt>
      {!done && <Text style={[large || low ? d.type.huge : d.type.clock, s.clock]}>{formatRest(remainingMs)}</Text>}
      {done ? <Txt role="lead" center>Ready when you are.</Txt>
        : status === 'paused' ? <Txt role="lead" center>Take the time you need.</Txt>
          : reduced ? <Txt role="lead" center>Breathe slowly and easily.</Txt> : <Breath clock={clock} />}
    </>
  );
  return (
    <View testID="workout-rest-dial" accessible accessibilityRole="timer" accessibilityLabel={`${title}, ${Math.ceil(remainingMs / 1000)} seconds left`}
      style={[s.dial, large && s.still]}>
      <View style={[s.scene, { minHeight: least }]} onLayout={({ nativeEvent: { layout } }) => {
        if (!layout.width || !layout.height || (layout.width === box.width && layout.height === box.height)) return;
        carry.boxes.rest = { width: layout.width, height: layout.height, top: 0 };
        setBox(carry.boxes.rest);
      }}>
        <Shore width={box.width} height={height} horizon={horizon} clock={clock} time={time.current} entries={entries} total={total} landing={landing}
          closing={closing} from={from} carry={carry} clear={close || large} />
        {!large && <View pointerEvents="none" style={[s.words, { top: horizon + (low ? d.gap.xs : d.gap.md), paddingBottom: w.rest.pill / 2 + d.gap.xs }]}>{words}</View>}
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
  const large = useLarge();
  const { width } = useWindowDimensions();
  const done = status === 'finished';
  const paused = status === 'paused';
  // Large words need a line of their own on a small phone, so the times stay side by side.
  const hold = !done && <Pill label={paused ? 'Resume rest' : 'Pause rest'} text={large ? paused ? 'Resume' : 'Pause' : paused ? 'Resume rest' : 'Pause rest'}
    onPress={paused ? rest.resume : rest.pause} wide />;
  const alone = large && width < 360;
  return (
    <View style={[s.pills, large && s.pillsLarge]}>
      {alone && !done && <View style={s.alone}>{hold}</View>}
      {!done && <Pill label="Subtract 15 seconds" text="−15s" onPress={() => rest.adjust(-15)} />}
      {!alone && hold}
      <Pill label="Add 15 seconds" text="+15s" onPress={() => rest.adjust(15)} />
    </View>
  );
}

/** The figure leaves the set: over to the next set's card, or on out of the picture when its exercise is done. */
function Leaving({ from, to, move, gone }: { from: Spot; to?: Omit<Spot, 'moveId'>; move: Move; gone(): void }) {
  const at = useSharedValue(0);
  const ready = !!to;
  useEffect(() => {
    if (!ready) return;
    at.value = withTiming(1, { duration: 780, easing: glide }, finished => { if (finished) scheduleOnRN(gone); });
    return () => cancelAnimation(at);
    // The figure sets off once. A new place on the way only bends its path.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [at, ready]);
  const target = to ?? from;
  // She steps aside first and down after, so she does not stand in front of the time.
  const motion = useAnimatedStyle(() => ({
    transform: [
      { translateX: between(0, target.x - from.x, 1 - (1 - at.value) ** 2) }, { translateY: between(0, target.y - from.y, at.value) },
      { scale: between(1, target.size / from.size, at.value) },
    ],
  }));
  return (
    <Animated.View pointerEvents="none" style={[s.leaving, { left: from.x - from.size / 2, top: from.y - from.size / 2 }, motion]}>
      <PlannedGrip move={move}><PaperFigure movement={move.movement} size={from.size} decorative /></PlannedGrip>
    </Animated.View>
  );
}

/** Between two sets: rest in the middle, the set just logged behind you and the next one ahead. */
export function Rest({ state, session, landing, short, note, carry, preview }: {
  state: State; session: Session; landing?: number; short: boolean; note?: Note; carry: Carry; preview(moveId: string): void;
}) {
  const { rest, next, last, draft, unit } = state;
  const large = useLarge();
  const gutter = useGutter();
  const { width } = useWindowDimensions();
  const from = useFrom('rest', carry);
  const figure = short ? w.rest.figureSmall : w.rest.figure;
  const past = session.plan.moves.find(move => move.id === last?.moveId);
  const closing = !!next && next.move.id !== last?.moveId;
  const [leaving, leave] = useState(from?.figure && landing !== undefined && from.figure.moveId === past?.id ? from.figure : undefined);
  const [row, setRow] = useState<number>();
  const [ahead, setAhead] = useState<{ y: number; height: number }>();
  // The next set's figure stands in the lower right corner of its card.
  const spot = row === undefined || !ahead ? undefined
    : { x: width - gutter + d.gap.md - figure / 2, y: row + ahead.y + ahead.height + d.gap.xs - figure / 2, size: figure };
  useEffect(() => { if (next && spot) carry.figure = { moveId: next.move.id, ...spot }; });
  if (!next || !last || !past || !draft) return null;
  const done = rest.status === 'finished';
  const number = session.entries.filter(entry => entry.moveId === last.moveId).length;
  const planned = past.sets + skippedOf(session.plan, past.id);
  return (
    <View style={s.page}>
      <ScrollView testID="workout-break" contentContainerStyle={s.content} alwaysBounceVertical={false} showsVerticalScrollIndicator={false}>
        <RestDial rest={rest} entries={session.entries} total={raysOf(session.plan)} landing={landing} closing={closing} from={from} carry={carry} least={short && large ? w.rest.leastLarge : w.rest.least} />
        <Controls rest={rest} />
        {note && <View style={[s.note, { paddingHorizontal: gutter }]}><Changed {...note} /></View>}
        <View style={[s.pair, { paddingHorizontal: gutter }, large && s.stack]} onLayout={({ nativeEvent }) => setRow(nativeEvent.layout.y)}>
          <Rise index={0} tilt={-1} style={large ? undefined : s.past}>
            <View accessibilityLiveRegion="polite" style={[s.card, s.behind, short && s.shortCard]}>
              <View style={s.logged}>
                {closing && <Sun size={26} level={number / planned} check={number === planned} />}
                <Txt role="strong" style={s.shrink}>{closing ? past.name : `Set ${number}`}</Txt>
                {!closing && <Icon name="check" size={19} color={theme.action} />}
              </View>
              <Txt role="small">{!closing ? brief(last, unit) : number === planned ? `${countOf(number, 'set')} done` : `${number} of ${countOf(planned, 'set')}`}</Txt>
              <Tap accessibilityLabel="Undo" accessibilityHint={`Goes back to set ${number} of ${past.name} and keeps its numbers`} onPress={state.undo} style={s.undo}>
                <Icon name="undo-2" size={19} color={theme.action} />
                <Txt role="strong" tone="action">Undo</Txt>
              </Tap>
            </View>
          </Rise>
          <View style={large ? undefined : s.ahead} onLayout={({ nativeEvent: { layout } }) => setAhead({ y: layout.y, height: layout.height })}>
            <Rise index={1}>
              <Tap accessibilityLabel={`Next up, ${next.move.name}, set ${next.number} of ${next.move.sets}, ${setLabel(draft, unit)}`}
                accessibilityHint="Shows how to do it" onPress={() => preview(next.move.id)} style={[s.card, s.coming, short && s.shortCard]}>
                {(closing || !leaving) && (
                  <View pointerEvents="none" style={s.figure}>
                    <PlannedGrip move={{ ...next.move, kg: draft.kg }}><PaperFigure movement={next.move.movement} size={figure} decorative /></PlannedGrip>
                  </View>
                )}
                <Txt role="small" tone="muted">Next up</Txt>
                <Txt role="strong" style={!short && s.name}>{next.move.name}</Txt>
                <Txt role="small">{`Set ${next.number} of ${next.move.sets}`}</Txt>
                <Txt role="small">{brief(draft, unit)}</Txt>
              </Tap>
            </Rise>
          </View>
        </View>
        {leaving && <Leaving from={leaving} to={closing ? { ...leaving, x: width + leaving.size / 2 } : spot} move={past} gone={() => leave(undefined)} />}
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
  // Large words stand on their own ground below the water, so the controls keep clear of them.
  pillsLarge: { marginTop: 0, paddingTop: d.gap.sm },
  alone: { width: '100%', alignItems: 'center' },
  pillWide: { minWidth: w.rest.pillWide },
  note: { paddingTop: d.gap.sm },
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
  leaving: { position: 'absolute' },
  figure: { position: 'absolute', right: -d.gap.md, bottom: -d.gap.xs },
  dock: { paddingVertical: d.gap.md },
});
