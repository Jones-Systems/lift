// The foot of the screen. Reps, weight and Log stay exactly here whichever exercise is open and whether or not a rest is running.
import { useContext } from 'react';
import { StyleSheet, View } from 'react-native';
import { clock, itemOf, leftOf, plural, setsDone, setsLeft, type Action, type State } from './model';
import { BIG, BigButton, C, s, Scale, Stepper, T, TextButton } from './skin';

export function Dock({ state, act, left, small, bottom }: { state: State; act: (a: Action) => void; left: number; small: boolean; bottom: number }) {
  const big = useContext(Scale) > BIG, foot = [d.dock, { paddingBottom: Math.max(small ? 10 : 18, bottom), paddingTop: small ? 4 : 8 }], x = itemOf(state, state.open), remaining = setsLeft(state), done = setsDone(state);
  if (state.phase === 'plan') return <View style={[foot, d.one]}><BigButton label="Start workout" onPress={() => act({ type: 'start' })} testID="wk5-start" /></View>;
  if (state.phase === 'saved') return <View style={[foot, d.one]}><BigButton quiet label="Open it again" onPress={() => act({ type: 'reopen' })} testID="wk5-reopen" /></View>;
  if (state.asking) return (
    <View style={foot} testID="wk5-ask">
      <View style={d.ask}><T size={18} weight="600" most={1.5}>{done ? `Finish with ${plural(remaining, 'set')} left?` : 'Nothing is logged yet. Stop here?'}</T></View>
      <BigButton label={done ? `Save the ${plural(done, 'set')} I did` : 'Leave without saving'} onPress={() => act({ type: done ? 'save' : 'leave' })} testID="wk5-save" />
      <BigButton quiet label="Keep going" onPress={() => act({ type: 'keep-going' })} testID="wk5-keep" style={small ? d.second : d.secondTall} />
    </View>
  );
  if (!x) return <View style={[foot, d.one]}><BigButton label="Save workout" onPress={() => act({ type: 'save' })} testID="wk5-save" /></View>;

  const editing = state.editing !== null, draft = state.editDraft ?? x.draft, set = x.logged.length + 1, spent = !leftOf(x);
  const share = state.rest ? left / state.rest.seconds : 0;
  return (
    <View style={foot} testID="wk5-dock">
      {left ? <View style={d.rail} accessibilityElementsHidden importantForAccessibility="no-hide-descendants"><View style={[d.fill, { width: `${share * 100}%` }]} /></View> : null}
      <View style={d.top}>
        {editing ? <>
          <T size={17} weight="600" most={1.4} style={s.fill} numberOfLines={1}>{big ? `Set ${state.editing! + 1}` : `Changing set ${state.editing! + 1}`}</T>
          <TextButton label="Remove" color={C.softOnPaper} onPress={() => act({ type: 'edit-remove' })} testID="wk5-remove" a11y={`Remove set ${state.editing! + 1}`} style={d.side} />
          <TextButton label="Cancel" color={C.green} onPress={() => act({ type: 'edit-cancel' })} testID="wk5-cancel" />
        </> : left ? <>
          <View style={[s.fill, d.rest]} accessible accessibilityRole="timer" accessibilityLabel={`Rest, ${clock(left)} left`} testID="wk5-rest"><T size={30} weight="700" most={1.25} style={s.figures}>{clock(left)}</T><T size={17} most={1.4} color={C.softOnPaper}>rest</T></View>
          <TextButton label="+30 s" color={C.green} onPress={() => act({ type: 'rest-more' })} testID="wk5-more-rest" a11y="Rest 30 seconds longer" style={d.side} />
          <TextButton label="Skip" color={C.green} onPress={() => act({ type: 'rest-end' })} testID="wk5-skip" a11y="Skip the rest" />
        </> : <T size={17} weight="600" most={1.4} numberOfLines={1} testID="wk5-now">{spent ? `${x.name}, all ${plural(x.logged.length, 'set')} done` : `${x.name}, set ${set} of ${x.sets}`}</T>}
      </View>
      <View style={[d.steppers, { marginBottom: small ? 8 : 14 }]}>
        <Stepper value={`${draft.reps}`} unit={x.eachSide ? 'each side' : 'reps'} name="reps" onStep={(by) => act({ type: 'step', field: 'reps', by })} testID="wk5-reps" />
        <Stepper value={draft.kg ? `${draft.kg}` : 'bodyweight'} unit={draft.kg ? (x.pair ? 'kg each' : 'kg') : undefined} name="weight" onStep={(by) => act({ type: 'step', field: 'kg', by })} testID="wk5-kg" />
      </View>
      {editing ? <BigButton label={`Save set ${state.editing! + 1}`} onPress={() => act({ type: 'edit-save' })} testID="wk5-save-set" />
        : <BigButton quiet={spent} label={spent ? 'Log one more set' : `Log set ${set}`} onPress={() => act({ type: 'log', now: Date.now() })} testID="wk5-log" />}
    </View>
  );
}

const d = StyleSheet.create({
  dock: { backgroundColor: C.paper, paddingHorizontal: 20, borderTopLeftRadius: 24, borderTopRightRadius: 24, overflow: 'hidden' }, one: { paddingTop: 16 },
  rail: { position: 'absolute', top: 0, left: 0, right: 0, height: 4, backgroundColor: C.quiet }, fill: { height: 4, backgroundColor: C.green },
  top: { minHeight: 46, flexDirection: 'row', alignItems: 'center' }, ask: { minHeight: 46, justifyContent: 'center' }, side: { marginRight: 18 }, rest: { flexDirection: 'row', alignItems: 'baseline', gap: 8 },
  steppers: { flexDirection: 'row', gap: 16 }, second: { marginTop: 8 }, secondTall: { marginTop: 14 },
});
