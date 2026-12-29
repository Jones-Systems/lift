// Before, between and after the sets: the workout by name with what is in it, and what was saved at the end.
import { Pressable, View } from 'react-native';
import { doneAll, doneIn, EXERCISES, exerciseAt, load, nextUp, setNow, setsAll, told, WORKOUT, type Action, type State } from './model';
import { s } from './styles.tokens';
import { c } from './tokens';
import { Icon, Main, T, Words } from './ui';

/** The whole workout. It asks before it starts, and it is also where you come back to after an interruption. */
export function ListScreen({ st, act }: { st: State; act: (a: Action) => void }) {
  const all = setsAll(st), done = doneAll(st), here = setNow(st), next = here < 0 ? nextUp(st) : st.at, name = next < 0 ? '' : exerciseAt(next).name;
  return (
    <>
      <View style={s.top}>
        <T role="big" face="title" accessibilityRole="header">{WORKOUT.name}</T>
        <T role="lead" color={c.soft}>{st.started ? `${done} of ${all} sets done` : `${EXERCISES.length} exercises, about ${WORKOUT.minutes} minutes`}</T>
      </View>
      <View style={[s.list, s.grow]}>
        {EXERCISES.map((e, i) => {
          const sets = st.sets[i], some = doneIn(st, i), side = st.side[e.id];
          const line = some ? told(sets) : `${sets.length} sets of ${e.plan.reps}, ${load(e.plan)}`;
          const words = (
            <View style={s.shrink}>
              <T role="cueTight" face="strong">{e.name}</T>
              <T color={c.soft}>{some && some < sets.length ? `${line} so far` : line}</T>
              {side ? <T role="small" color={c.soft}>{side === 'cues' ? 'Opens on the cues' : 'Opens on the movement'}</T> : null}
            </View>
          );
          return st.started ? (
            <Pressable key={e.id} testID={`wk2-open-${e.id}`} accessibilityRole="button" accessibilityLabel={`${e.name}, ${some} of ${sets.length} sets done. Go to it`} onPress={() => act({ type: 'open', at: i })} style={({ pressed }) => [s.item, pressed && s.itemDown]}>
              {words}{some === sets.length ? <Icon name="check" color={c.green} /> : <Icon name="on" color={c.soft} />}
            </Pressable>
          ) : <View key={e.id} style={s.item}>{words}</View>;
        })}
      </View>
      <View style={s.foot}>
        {!st.started ? <Main testID="wk2-start" onPress={() => act({ type: 'start' })}>Start workout</Main>
          : next < 0 ? <Main testID="wk2-finish-all" onPress={() => act({ type: 'finish' })}>Finish workout</Main>
          : <Main testID="wk2-carry-on" onPress={() => act({ type: 'open', at: next })}>{next === st.at ? `Carry on: ${name}, set ${here + 1}` : `Carry on: ${name}`}</Main>}
        {st.started && next >= 0 && done > 0 ? <View style={s.center}><Words testID="wk2-finish-here" color={c.soft} onPress={() => act({ type: 'finish' })}>Finish here</Words></View> : null}
      </View>
    </>
  );
}

export function DoneScreen({ st, act }: { st: State; act: (a: Action) => void }) {
  const all = setsAll(st), done = doneAll(st);
  return (
    <>
      <View style={s.top}>
        <T role="big" face="title" color={c.cuesText} accessibilityRole="header">{done < all ? 'Saved as far as you got' : 'Workout done'}</T>
        <T role="lead" color={c.cuesSoft}>{done < all ? `${done} of ${all} sets, ${WORKOUT.name}` : `All ${all} sets saved, ${WORKOUT.name}`}</T>
      </View>
      <View style={[s.list, s.grow]}>
        {EXERCISES.map((e, i) => (
          <View key={e.id}>
            <T role="cueTight" face="strong" color={c.cuesText}>{e.name}</T>
            <T color={c.cuesSoft}>{told(st.sets[i])}</T>
            <T role="small" color={c.cuesSoft}>{`Next time it opens on the ${st.side[e.id] === 'cues' ? 'cues' : 'movement'}`}</T>
          </View>
        ))}
      </View>
      <View style={s.foot}>
        <Main testID="wk2-close" light onPress={() => act({ type: 'close' })}>Close</Main>
        <View style={s.center}><Words testID="wk2-reopen" color={c.cuesText} onPress={() => act({ type: 'reopen' })}>Go back and change something</Words></View>
      </View>
    </>
  );
}
