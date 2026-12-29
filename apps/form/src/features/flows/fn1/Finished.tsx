// The moment after the last set: one full-screen colour, the movement that changed most, and the one true thing to say.
import { View } from 'react-native';
import { useReduceMotion } from '../../shared/motionProvider';
import type { Act } from './FlowFn1';
import { movesDone, nameOf, opened, PER_WEEK, PLAN_NAME, recognise, setsDone, shortened, weekCount, type State } from './model';
import { Person } from './person/Person';
import { c, s } from './tokens';
import { Button, Rise, T, TextButton } from './ui';

export function Finished({ state, act }: { state: State; act: Act }) {
  const session = opened(state), said = recognise(session, state.sessions), still = useReduceMotion(), short = shortened(session);
  return (
    <View style={s.screen} testID="fn1-done">
      <View style={s.bar}><TextButton label="Not finished yet" before="chevron-left" color={c.onDeep} spoken="Not finished yet. Go back to the workout" onPress={() => act({ type: 'back-to-workout' })} testID="fn1-not-finished" /></View>
      <View style={s.person}><Person move={said.move} tone="deep" rep={still ? 0 : 1} label={`A person doing one ${nameOf(said.move).toLowerCase()}`} /></View>
      <Rise style={s.words}>
        <T color={c.onDeepSoft}>{`${PLAN_NAME[session.plan]}, finished`}</T>
        <T kind="title" color={c.onDeep} accessibilityRole="header" testID="fn1-said">{said.title}</T>
        <T color={c.onDeep}>{said.detail}</T>
        {said.also ? <T color={c.onDeep}>{said.also}</T> : null}
        <T color={c.onDeepSoft}>{`${short ? `${movesDone(session).length} movements` : `${setsDone(session)} sets`} in ${session.minutes} minutes. Workout ${weekCount(state.sessions, session)} of ${PER_WEEK} this week.`}</T>
      </Rise>
      <View style={[s.foot, s.gap8]}><Button tone="light" label="See what changed" onPress={() => act({ type: 'see-changes' })} testID="fn1-see" /></View>
    </View>
  );
}
