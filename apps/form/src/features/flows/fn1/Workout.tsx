// The end of a workout: the last movement, the question when sets are left, and the workout someone walked away from.
import { useRef, useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import { moveInfo } from '../../../variants/d/moves';
import { useReduceMotion } from '../../shared/motionProvider';
import type { Act } from './FlowFn1';
import { allLogged, inText, lastEntry, lastSetAt, minutesSoFar, movesDone, nameOf, plural, setsDone, setsPlanned, type State } from './model';
import { Person } from './person/Person';
import { c, ms, s } from './tokens';
import { Body, Button, Rise, Stepper, T, TextButton, useRoomy } from './ui';

export function Workout({ state, act }: { state: State; act: Act }) {
  const e = lastEntry(state), done = allLogged(state), roomy = useRoomy(), still = useReduceMotion(), [rep, setRep] = useState(0), loggedAt = useRef(0);
  const shown = e.sets.find((x) => x.id === state.fixing) ?? (done ? e.sets[e.sets.length - 1] : state.draft), at = state.fixing ? e.sets.findIndex((x) => x.id === state.fixing) + 1 : Math.min(e.sets.length + 1, e.planned);
  const step = (field: 'lb' | 'reps') => (by: number) => { if (done && !state.fixing) act({ type: 'fix-logged', id: e.sets[e.sets.length - 1].id }); act({ type: 'step', field, by }); };
  // The same button logs and then finishes, so a quick second tap on the last set must not end the workout.
  const main = () => {
    if (state.fixing) { act({ type: 'fix-logged', id: null }); return; }
    if (!done) { loggedAt.current = Date.now(); act({ type: 'log' }); return; }
    if (Date.now() - loggedAt.current > ms.guard) act({ type: 'finish' });
  };
  return (
    <View style={s.screen} testID="fn1-workout">
      <View style={s.bar}>
        <TextButton label="Leave" before="chevron-left" color={c.ink} spoken="Leave the workout open" onPress={() => act({ type: 'leave' })} testID="fn1-leave" />
        {done ? null : <TextButton label="Finish early" color={c.ink} end onPress={() => act({ type: 'finish' })} testID="fn1-finish-early" />}
      </View>
      <Body>
      <View style={s.stage}><Person move={e.move} tone="mist" rep={rep} label={`A person set up for a ${inText(e.move)}`} /></View>
      <View style={[s.row, s.between, roomy && s.wrap]}>
        <View style={s.shrink}>
          <T kind="small" color={c.soft}>{`Movement ${state.entries.length} of ${state.entries.length}`}</T>
          <T kind="heading" accessibilityRole="header">{nameOf(e.move)}</T>
          <T color={c.soft}>{moveInfo(e.move).cue}</T>
        </View>
        {still ? null : <TextButton label="Show a rep" end onPress={() => setRep((n) => n + 1)} testID="fn1-rep" />}
      </View>
      <View style={[s.sets, s.gap12]}>
        {Array.from({ length: e.planned }, (_, i) => {
          const x = e.sets[i], on = !!x && x.id === state.fixing, now = !x && i === e.sets.length;
          return (
            <Pressable key={i} disabled={!x} accessibilityRole="button" accessibilityLabel={x ? `Set ${i + 1}, ${x.lb} pounds, ${x.reps} reps. Correct it` : `Set ${i + 1}, ${now ? 'now' : 'to do'}`} accessibilityState={{ selected: on, disabled: !x }}
              onPress={() => act({ type: 'fix-logged', id: x.id })} testID={`fn1-logged-${i + 1}`} style={[s.setTab, now && s.setTabNow, !!x && s.setTabDone, on && s.setTabOn]}>
              <T kind="small" color={on ? c.white : c.soft}>{`Set ${i + 1}`}</T>
              <T kind="name" color={on ? c.white : c.ink} style={s.tabular} numberOfLines={roomy ? 2 : 1}>{x ? `${x.lb} × ${x.reps}` : now ? 'Now' : 'To do'}</T>
            </Pressable>
          );
        })}
      </View>
      <View style={[s.steppers, roomy && s.stack]}>
        <Stepper value={shown.lb} unit="lb" name="weight" by={5} onStep={step('lb')} testID="fn1-lb" />
        <Stepper value={shown.reps} unit="reps" name="reps" onStep={step('reps')} testID="fn1-reps" />
      </View>
      </Body>
      <Button label={state.fixing ? `Set ${at} is right` : done ? 'Finish workout' : `Log set ${at}`} onPress={main} testID="fn1-log" />
      <View style={s.foot} />
    </View>
  );
}

/** Sets are left. Finishing now is a real choice, not a failure, and it says what happens to the day. */
export function Early({ state, act }: { state: State; act: Act }) {
  const left = setsPlanned(state) - setsDone(state), whole = state.entries.filter((e) => !e.sets.length);
  return (
    <View style={s.scrim} accessibilityViewIsModal testID="fn1-early">
      <Pressable accessibilityLabel="Keep going" style={s.scrimTap} onPress={() => act({ type: 'keep-going' })} />
      <Rise style={s.sheet}><ScrollView showsVerticalScrollIndicator={false}>
        <T kind="heading" accessibilityRole="header">Finish here?</T>
        <T style={s.gap8}>{`${setsDone(state)} of ${setsPlanned(state)} sets are done, in ${minutesSoFar(state.entries)} minutes. ${whole.length ? `${whole.map((e) => nameOf(e.move)).join(' and ')} isn’t started.` : `${plural(left, 'set')} of ${inText(lastEntry(state).move)} ${left === 1 ? 'is' : 'are'} left.`}`}</T>
        <T style={s.gap8}>It still counts as one of your two workouts this week.</T>
        <View style={s.gap16}><Button label="Finish here" onPress={() => act({ type: 'finish-anyway' })} testID="fn1-finish-anyway" /></View>
        <View style={[s.foot, s.gap4]}><Button tone="quiet" label="Keep going" onPress={() => act({ type: 'keep-going' })} testID="fn1-keep-going" /></View>
      </ScrollView></Rise>
    </View>
  );
}

/** Someone put the phone away and forgot to finish. The time since the last set is not workout time. */
export function Left({ state, act }: { state: State; act: Act }) {
  const done = allLogged(state);
  return (
    <View style={s.screen} testID="fn1-left">
      <Body>
      <View style={s.fill} />
      <T color={c.soft}>Full body A</T>
      <T kind="title" accessibilityRole="header" style={s.gap4}>Still open.</T>
      <T style={s.gap12}>{`Your last set was at ${lastSetAt(state.entries)}. ${setsDone(state)} of ${setsPlanned(state)} sets and ${movesDone(state).length} of ${state.entries.length} movements are logged.`}</T>
      <T style={s.gap8}>{`Finishing now records ${minutesSoFar(state.entries)} minutes, up to that set.`}</T>
      <View style={s.fill} />
      </Body>
      <Button label={`Finish at ${lastSetAt(state.entries)}`} onPress={() => act({ type: 'finish-anyway' })} testID="fn1-finish-left" />
      <View style={s.foot}><TextButton label={done ? 'Go back to the workout' : 'Go back and keep going'} color={c.ink} onPress={() => act({ type: 'back-to-workout' })} testID="fn1-return" /></View>
    </View>
  );
}
