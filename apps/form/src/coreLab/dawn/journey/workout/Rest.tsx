import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { AccessibilityInfo, ScrollView, StyleSheet, View, useWindowDimensions } from 'react-native';
import Animated, { useAnimatedReaction, useAnimatedStyle, type SharedValue } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';
import { Icon } from '../../../../features/shared/icons';
import { useReduceMotion } from '../../../../features/shared/motionProvider';
import { useAppActive } from '../../../../features/training/useAppActive';
import { LEGACY_REST_SECONDS } from '../../../../features/training/useRestTimer';
import { formatRest } from '../../../../features/training/workoutView';
import { Still } from '../Turnable';
import type { Session } from '../../../contract';
import type { useSession } from '../../../training/useSession';
import { countOf, setLabel } from '../model';
import { Fill, Rise, Tap } from '../motion';
import { Button, Txt, useGround, useGutter, useLarge } from '../ui';
import { Changed, type Note } from './Changed';
import { skippedOf } from './change';
import { breathingIn, lungs, useClock } from './clock';
import { BreathLight } from './Light';
import { brief } from './Tiles';
import { d, w } from './tokens';

type State = ReturnType<typeof useSession>;

function useTimer(rest: State['rest']) {
  return useSyncExternalStore(rest.store.subscribe, rest.store.snapshot, rest.store.snapshot);
}

/** Words that follow the light: in as it rises, out as it sinks. */
function Breath({ clock }: { clock: SharedValue<number> }) {
  const [inward, setInward] = useState(true);
  useAnimatedReaction(() => breathingIn(clock.value), (now, was) => { if (now !== was) scheduleOnRN(setInward, now); });
  const motion = useAnimatedStyle(() => ({ transform: [{ translateY: 3 - 6 * lungs(clock.value) }] }));
  return <Animated.View style={motion}><Txt role="lead" center>{inward ? 'Breathe in' : 'Breathe out'}</Txt></Animated.View>;
}

/** The time left, in figures large enough to read from the floor, over a light that breathes slowly. */
function RestTime({ rest, clock, short }: { rest: State['rest']; clock: SharedValue<number>; short: boolean }) {
  const ground = useGround();
  const large = useLarge();
  const reduced = useReduceMotion();
  const active = useAppActive();
  const timer = useTimer(rest);
  const status = timer?.status ?? 'finished';
  const remainingMs = timer?.remainingMs ?? 0;
  const whole = Math.max(LEGACY_REST_SECONDS, timer?.durationSeconds ?? 0) * 1000;
  const done = status === 'finished';
  const wasDone = useRef(done);
  useEffect(() => {
    if (done && !wasDone.current && active) AccessibilityInfo.announceForAccessibility('Rest complete.');
    wasDone.current = done;
  }, [active, done]);
  const title = done ? 'Rest complete' : status === 'paused' ? 'Rest paused' : 'Rest';
  return (
    <View testID="workout-rest-dial" accessible accessibilityRole="timer" accessibilityLabel={`${title}, ${Math.ceil(remainingMs / 1000)} seconds left`}
      style={[s.time, { minHeight: short || large ? w.rest.least - d.touch : w.rest.least }]}>
      <Txt role={done ? 'huge' : 'lead'} center>{title}</Txt>
      {!done && <Txt role="clock" center style={large || short ? undefined : w.type.rest}>{formatRest(remainingMs)}</Txt>}
      {!done && <Fill there share={Math.min(1, remainingMs / whole)} height={w.rest.bar} color={ground.mark} back={ground.track} style={s.bar} />}
      {done ? <Txt role="lead" tone="muted" center>Ready when you are.</Txt>
        : status === 'paused' ? <Txt role="lead" center>Take the time you need.</Txt>
          : reduced ? <Txt role="lead" center>Breathe slowly and easily.</Txt> : <Breath clock={clock} />}
    </View>
  );
}

function Pill({ label, text, onPress }: { label: string; text: string; onPress(): void }) {
  const ground = useGround();
  return (
    <Tap accessibilityLabel={label} onPress={onPress} style={[s.pill, { backgroundColor: ground.soft }]}>
      <Txt role="strong" center color={ground.onSoft}>{text}</Txt>
    </Tap>
  );
}

function Controls({ rest }: { rest: State['rest'] }) {
  const { status } = rest;
  const done = status === 'finished';
  const paused = status === 'paused';
  return (
    <View style={s.pills}>
      {!done && <Pill label="Subtract 15 seconds" text="−15 s" onPress={() => rest.adjust(-15)} />}
      {!done && <Pill label={paused ? 'Resume rest' : 'Pause rest'} text={paused ? 'Resume' : 'Pause'} onPress={paused ? rest.resume : rest.pause} />}
      <Pill label="Add 15 seconds" text="+15 s" onPress={() => rest.adjust(15)} />
    </View>
  );
}

/** Between two sets: the time in the middle, the set just logged behind you and the next one ahead. */
export function Rest({ state, session, short, note, preview }: {
  state: State; session: Session; short: boolean; note?: Note; preview(moveId: string): void;
}) {
  const ground = useGround();
  const { rest, next, last, draft, unit } = state;
  const large = useLarge();
  const gutter = useGutter();
  const { width } = useWindowDimensions();
  const reduced = useReduceMotion();
  const active = useAppActive();
  const clock = useClock(rest.status === 'running' && active && !reduced);
  const past = session.plan.moves.find(move => move.id === last?.moveId);
  if (!next || !last || !past || !draft) return null;
  const done = rest.status === 'finished';
  const number = session.entries.filter(entry => entry.moveId === last.moveId).length;
  const planned = past.sets + skippedOf(session.plan, past.id);
  const closing = next.move.id !== last.moveId;
  return (
    <View style={s.page}>
      {!reduced && <BreathLight clock={clock} />}
      <ScrollView testID="workout-break" contentContainerStyle={[s.content, { paddingHorizontal: gutter }]} alwaysBounceVertical={false} showsVerticalScrollIndicator={false}>
        <RestTime rest={rest} clock={clock} short={short} />
        <Controls rest={rest} />
        {note && <Changed {...note} />}
        <Rise index={1}>
          <Tap accessibilityLabel={`Next up, ${next.move.name}, set ${next.number} of ${next.move.sets}, ${setLabel(draft, unit)}`}
            accessibilityHint="Shows how to do it" onPress={() => preview(next.move.id)} style={[s.next, { backgroundColor: ground.panel }]}>
            {width >= 340 && !large && <Still move={{ ...next.move, kg: draft.kg }} size={short ? w.rest.stillSmall : w.rest.still} />}
            <View style={s.words}>
              <Txt role="small" tone="muted">{closing ? 'Next exercise' : 'Next set'}</Txt>
              <Txt role="title">{next.move.name}</Txt>
              <Txt>{`Set ${next.number} of ${next.move.sets}, ${brief(draft, unit)}`}</Txt>
            </View>
            <Icon name="chevron-right" size={d.icon.row} color={ground.muted} />
          </Tap>
        </Rise>
        <View accessibilityLiveRegion="polite" style={s.behind}>
          <Icon name="check" size={d.icon.inline} color={ground.accent} />
          <Txt style={s.words}>
            {closing && number === planned ? `${past.name}, ${countOf(number, 'set')} done` : `${closing ? `${past.name}, set` : 'Set'} ${number}, ${brief(last, unit)}`}
          </Txt>
          <Tap accessibilityLabel="Undo" accessibilityHint={`Goes back to set ${number} of ${past.name} and keeps its numbers`} onPress={state.undo} style={s.undo}>
            <Icon name="undo-2" size={d.icon.inline} color={ground.action} />
            <Txt role="strong" tone="action">Undo</Txt>
          </Tap>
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
  content: { flexGrow: 1, gap: d.gap.md, paddingBottom: d.gap.sm },
  time: { flexGrow: 1, alignItems: 'center', justifyContent: 'center', gap: d.gap.md, paddingTop: d.gap.md },
  bar: { alignSelf: 'stretch', marginHorizontal: d.gap.wide },
  pills: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: d.gap.sm, paddingBottom: d.gap.sm },
  pill: { minHeight: d.touch + d.gap.xs, minWidth: d.touch * 2, paddingHorizontal: d.gap.lg, borderRadius: d.round.full, alignItems: 'center', justifyContent: 'center' },
  next: { flexDirection: 'row', alignItems: 'center', gap: d.gap.md, borderRadius: d.round.lg, paddingVertical: d.gap.sm, paddingHorizontal: d.gap.lg },
  words: { flex: 1 },
  behind: { flexDirection: 'row', alignItems: 'center', gap: d.gap.sm, paddingLeft: d.gap.lg },
  undo: { minHeight: d.touch, minWidth: d.touch, flexDirection: 'row', alignItems: 'center', gap: d.gap.xs, paddingHorizontal: d.gap.md },
  dock: { paddingVertical: d.gap.md },
});
