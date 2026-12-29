// The three quiet screens at the edge of the flow. They are the same in every version, in that version's own colours.
import { StyleSheet, View } from 'react-native';
import { Arrive, Big, k, T, useRoom, useTone, Words, type VersionProps } from './kit';
import { listWords, NAME, plural, setsDone, tomorrow } from './plan';

export function Ending({ state, act }: VersionProps) {
  const room = useRoom(), tone = useTone(), done = setsDone(state), did = state.exs.filter((x) => x.logged.length), names = listWords(did.map((x, i) => (i ? x.name.toLowerCase() : x.name)));
  const [title, more] = state.phase === 'moved' ? [`See you ${tomorrow(room.now)}`, `${NAME[state.plan]} is waiting there, exactly as it was.`]
    : state.phase === 'saved' ? ['Saved', `${plural(done, 'set')} today. ${names}.`] : [`All ${done} sets done`, `${names}. That is the whole workout.`];
  return (
    <View style={[k.fill, s.page, { backgroundColor: tone.bg, paddingTop: room.top + 12, paddingBottom: room.bottom }]} testID={`lq3-${state.phase}`}>
      <Arrive key={state.phase} style={s.words}><T title size={room.small ? 40 : 50} accessibilityRole="header">{title}</T><T size={20} color={tone.soft} style={s.more}>{more}</T></Arrive>
      {state.phase === 'done' ? <Big label="Save workout" onPress={() => act({ type: 'save' })} testID="lq3-save" /> : null}
      {state.phase === 'moved' ? <Big quiet label="Do it today after all" onPress={() => act({ type: 'today' })} testID="lq3-today" /> : null}
      <View style={s.under}>{state.undo ? <Words label={state.phase === 'done' ? 'Undo the last set' : 'Undo'} onPress={() => act({ type: 'undo' })} testID="lq3-undo" /> : null}</View>
    </View>
  );
}
const s = StyleSheet.create({ page: { paddingHorizontal: 24 }, words: { flex: 1, justifyContent: 'center' }, more: { marginTop: 14, maxWidth: 320 }, under: { minHeight: 52, justifyContent: 'center' } });
