import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { AccessibilityInfo, ScrollView, StyleSheet, View, useWindowDimensions } from 'react-native';
import Animated, { useAnimatedReaction, useAnimatedStyle, type SharedValue } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';
import { Icon } from '../../../../features/shared/icons';
import { useReduceMotion } from '../../../../features/shared/motionProvider';
import { useAppActive } from '../../../../features/training/useAppActive';
import { LEGACY_REST_SECONDS } from '../../../../features/training/useRestTimer';
import { formatRest } from '../../../../features/training/workoutView';
import { BodyCredit } from '../Turnable';
import type { Session } from '../../../contract';
import type { useSession } from '../../../training/useSession';
import { countOf, setLabel } from '../model';
import { Fill, Rise, Tap } from '../motion';
import { Button, IconButton, Txt, useGround, useGutter, useLarge } from '../ui';
import { Changed, type Note } from './Changed';
import { skippedOf } from './change';
import { breathingIn, lungs, useClock } from './clock';
import { stepsOf } from './Cues';
import { BreathLight } from './Light';
import { Stage, useDemo } from './Stage';
import { brief, SetTiles } from './Tiles';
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
      style={[s.time, { minHeight: short || large ? w.rest.leastSmall : w.rest.least }]}>
      {(!(short || large) || status !== 'running') && <Txt role={done ? 'huge' : 'lead'} center>{title}</Txt>}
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

/**
 * Between two sets. The time is at the top, the person shows what comes next, and the sets keep the place they had
 * while logging. The arrows step back to the set just done and forward to the next one.
 */
export function Rest({ state, session, short, note, covered, main, preview }: {
  state: State; session: Session; short: boolean; note?: Note; covered: boolean;
  /** The person's own main cue for the next exercise. */
  main?: string; preview(moveId: string): void;
}) {
  const ground = useGround();
  const { rest, next, last, draft, unit } = state;
  const large = useLarge();
  const gutter = useGutter();
  const { height } = useWindowDimensions();
  const reduced = useReduceMotion();
  const active = useAppActive();
  const demo = useDemo(!covered);
  const [behind, look] = useState(false);
  const clock = useClock(rest.status === 'running' && active && !reduced);
  const past = session.plan.moves.find(move => move.id === last?.moveId);
  if (!next || !last || !past || !draft) return null;
  const done = rest.status === 'finished';
  const number = session.entries.filter(entry => entry.moveId === last.moveId).length;
  const planned = past.sets + skippedOf(session.plan, past.id);
  const closing = next.move.id !== last.moveId;
  const move = behind ? past : next.move;
  const tiny = height < w.tiny;
  const lean = short || large;
  const seen = behind ? { set: number, of: past.sets, value: last, head: 'Just done' } : { set: next.number, of: next.move.sets, value: draft, head: closing ? 'Next exercise' : 'Next set' };
  return (
    <View style={s.page}>
      {!reduced && <BreathLight clock={clock} />}
      <ScrollView testID="workout-break" contentContainerStyle={[s.content, lean && s.contentShort]} alwaysBounceVertical={false} showsVerticalScrollIndicator={false}>
        <Rise distance={d.gap.xs}><RestTime rest={rest} clock={clock} short={short} /></Rise>
        <Controls rest={rest} />
        <View style={[s.step, { paddingHorizontal: gutter }]}>
          <IconButton label="Set just done" icon="chevron-left" onPress={() => look(true)} disabled={behind} />
          <Tap accessibilityLabel={`${behind ? 'Just done' : 'Next up'}, ${move.name}, set ${seen.set} of ${seen.of}, ${setLabel(seen.value, unit)}`}
            accessibilityHint="Shows how to do it" onPress={() => preview(move.id)} style={s.words}>
            <Txt role="small" tone="muted" center>{lean ? `${seen.head}, ${seen.set} of ${seen.of}` : seen.head}</Txt>
            <Txt role="title" center>{move.name}</Txt>
            {!lean && <Txt center>{`Set ${seen.set} of ${seen.of}, ${brief(seen.value, unit)}`}</Txt>}
          </Tap>
          <IconButton label="Next set" icon="chevron-right" onPress={() => look(false)} disabled={!behind} />
        </View>
        {!tiny && !(short && large) && <Stage move={move} kg={seen.value.kg} playing={demo} style={[s.stage, { minHeight: short ? w.rest.personSmall : w.rest.person }]} />}
        {!short && !large && <Txt tone="muted" center style={{ paddingHorizontal: gutter }}>{stepsOf(move, behind ? undefined : main)[0]}</Txt>}
        <View style={[s.panel, { paddingHorizontal: gutter }]}>
          <SetTiles key={move.id} move={move} entries={session.entries} unit={unit} draft={behind ? undefined : draft}
            just={!closing || behind ? number - 1 : undefined} on={behind ? number - 1 : undefined} />
          {note ? <Changed {...note} /> : (
            <View accessibilityLiveRegion="polite" style={s.behind}>
              <Txt role="small" style={s.words}>
                {closing && number === planned ? `${past.name}, ${countOf(number, 'set')} done` : `${closing ? `${past.name}, set` : 'Set'} ${number} logged, ${brief(last, unit)}`}
              </Txt>
              <Tap accessibilityLabel="Undo" accessibilityHint={`Goes back to set ${number} of ${past.name} and keeps its numbers`} onPress={state.undo} style={s.undo}>
                <Icon name="undo-2" size={d.icon.inline} color={ground.action} />
                <Txt role="strong" tone="action">Undo</Txt>
              </Tap>
            </View>
          )}
        </View>
        <BodyCredit />
      </ScrollView>
      <View testID="workout-actions" style={[s.dock, short && s.dockShort, { paddingHorizontal: gutter }]}>
        <Button label={done ? 'Start next set' : 'Skip rest'} kind={done ? 'main' : 'soft'} onPress={state.skipRest} testID="workout-next" />
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  page: { flex: 1, minHeight: 0 },
  content: { flexGrow: 1, gap: d.gap.sm },
  contentShort: { gap: d.gap.xs },
  time: { alignItems: 'center', justifyContent: 'center', gap: d.gap.xs },
  bar: { alignSelf: 'stretch', marginHorizontal: d.gap.wide + d.gap.page, marginBottom: d.gap.xs },
  pills: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: d.gap.sm },
  pill: { minHeight: d.touch, minWidth: w.rest.pill, paddingHorizontal: d.gap.md, borderRadius: d.round.full, alignItems: 'center', justifyContent: 'center' },
  step: { flexDirection: 'row', alignItems: 'center', gap: d.gap.sm, paddingTop: d.gap.sm },
  stage: { flexGrow: 1 },
  words: { flex: 1, minHeight: d.touch },
  panel: { gap: d.gap.xs },
  behind: { flexDirection: 'row', alignItems: 'center', gap: d.gap.sm, minHeight: d.gap.xl },
  // As while logging, the link keeps a full touch height without making its line taller.
  undo: { minHeight: d.touch, marginVertical: -d.gap.md, minWidth: d.touch, flexDirection: 'row', alignItems: 'center', gap: d.gap.xs, paddingHorizontal: d.gap.xs },
  dock: { paddingVertical: d.gap.md },
  dockShort: { paddingVertical: d.gap.sm },
});
