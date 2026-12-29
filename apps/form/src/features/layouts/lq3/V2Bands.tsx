// 2. Two bands with the log on the seam between them. Above the line is what to think about now; below it is what comes
// next and what to get ready. Pressing the button on the line lifts the lower band's words into the upper one.
import { StyleSheet, View } from 'react-native';
import { Arrive, Big, C, Choices, DEEP, fit, In, k, PAPER, QUIET, RestLine, Stepper, T, UndoNote, useBox, useRoom, Watch, Words, type VersionProps } from './kit';
import { FAR } from './person/look';
import { agoWords, cueOf, listWords, loadWords, NAME, nextOf, nowOf, planWords, plural, setNow, setsDone, setsLeft, totalWords } from './plan';

export function V2Bands({ state, act }: VersionProps) {
  const room = useRoom(), on = state.phase === 'on', half = state.phase === 'half', x = nowOf(state), set = setNow(x), key = on ? `${x.id}-${set}` : state.phase;
  return (
    <View style={k.fill}>
      <In tone={QUIET}>
        <View style={[s.now, { paddingTop: room.top }]}>
          <View style={[k.between, s.line]}>
            <T size={17} weight="600" color={C.soft} most={1.35} style={k.shrink}>{on ? `${x.name}, set ${set + 1} of ${x.sets}` : half ? `You stopped ${agoWords(state.leftAt, room.now)}` : 'Today'}</T>
            {on ? <Words label="Stop" onPress={() => act({ type: 'leave', now: Date.now() })} testID="lq3-leave" a11y="Stop here for now" /> : state.choosing ? <Words label="Keep it" onPress={() => act({ type: 'choose', open: false })} testID="lq3-keep" /> : half ? null : <Words label="Change it" onPress={() => act({ type: 'choose', open: true })} testID="lq3-change" />}
          </View>
          <Arrive key={`${key}-${state.choosing}-${state.plan}`} y={130} ms={460} style={k.fill}>{on ? <Now state={state} act={act} /> : <Today state={state} act={act} />}</Arrive>
        </View>
      </In>
      <In tone={DEEP}>
        <View style={s.seam}>
          <View style={s.steppers}>{on ? <><Stepper state={state} act={act} field="reps" style={k.fill} /><Stepper state={state} act={act} field="weight" style={k.fill} /></> : <T size={18} most={1.3} style={[k.fill, k.centre]}>{`${half ? 'Next' : 'First'}, ${x.draft.reps} ${x.name.toLowerCase()}s${x.draft.weight ? ` at ${x.draft.weight} lb` : ''}`}</T>}</View>
          {on ? <Big label={`Log set ${set + 1}`} onPress={() => act({ type: 'log', now: Date.now() })} testID="lq3-log" /> : <Big label={half ? 'Carry on' : 'Start workout'} onPress={() => act({ type: half ? 'carry-on' : 'start' })} testID={half ? 'lq3-carry' : 'lq3-start'} />}
        </View>
      </In>
      <In tone={PAPER}><Arrive key={key} y={60} wait={120} style={[k.fill, s.next, { paddingBottom: room.bottom }]}><Next state={state} act={act} /></Arrive></In>
    </View>
  );
}

function Today({ state, act }: VersionProps) {
  const room = useRoom(), half = state.phase === 'half';
  if (state.choosing) return <View style={[k.fill, s.low]}><T title size={room.small ? 28 : 34} most={1.25}>What would suit you today?</T><Choices state={state} act={act} style={s.gap} /></View>;
  const names = listWords(state.exs.map((e, i) => (i ? e.name.toLowerCase() : e.name)));
  return (
    <View style={[k.fill, s.low]}>
      <UndoNote state={state} act={act} about="plan" />
      <T title size={room.small ? 40 : 56} most={1.15} accessibilityRole="header">{NAME[state.plan]}</T>
      <T size={19} weight="600" style={s.gap}>{half ? `${plural(setsDone(state), 'set')} done, ${setsLeft(state)} to go` : totalWords(state)}</T>
      <T size={18} color={C.soft} style={s.small}>{`${names}.`}</T>
    </View>
  );
}

function Now({ state }: VersionProps) {
  const x = nowOf(state), cue = cueOf(x), [box, onBox] = useBox(), size = fit(cue.say, box.w, box.h * 0.36, 54, 26);
  return (
    <View style={k.fill} onLayout={onBox}>
      <Watch move={x.id} rest={FAR[x.id]} greet={!state.restEnds} style={s.person} />
      {box.w ? <View style={s.cue} pointerEvents="none"><T title size={size} most={1.05} accessibilityRole="header" testID="lq3-cue">{cue.say}</T><T size={17} color={C.soft} most={1.35} style={[s.small, s.aside]}>{cue.more}</T></View> : null}
    </View>
  );
}

function Next({ state, act }: VersionProps) {
  const on = state.phase === 'on', x = nowOf(state), next = nextOf(state);
  if (!on) return (
    <View style={[k.fill, s.nextIn]}>
      <T size={16} color={C.soft}>{state.phase === 'half' ? 'Where you were' : 'First'}</T>
      <T size={22} weight="700">{state.phase === 'half' ? `${x.name}, set ${setNow(x) + 1} of ${x.sets}` : x.name}</T>
      <T size={18}>{cueOf(x).say}</T>
      <T size={17} color={C.soft}>{loadWords(x, x.draft.weight)}</T>
      {state.phase === 'half' ? <View style={[k.row, s.pair]}><Words label="Start again" onPress={() => act({ type: 'again' })} testID="lq3-again" /><Words label="Save what I did" onPress={() => act({ type: 'save' })} testID="lq3-save" /></View> : null}
    </View>
  );
  return (
    <View style={[k.fill, s.nextIn]}>
      <View style={[k.between, s.line]}><RestLine state={state} act={act} words="Rest" /><UndoNote state={state} act={act} about="set" /></View>
      {next ? <>
        <T size={16} color={C.soft}>{next.fresh ? 'After this' : `Then set ${next.set + 1}`}</T>
        <T size={next.fresh ? 22 : 24} weight="700">{next.fresh ? next.ex.name : next.ex.cues[next.set % 3].say}</T>
        <T size={17} color={C.soft}>{next.fresh ? `${planWords(next.ex)}. ${loadWords(next.ex)}.` : loadWords(next.ex, next.ex.draft.weight)}</T>
      </> : <T size={20} weight="600">This is the last set.</T>}
    </View>
  );
}

const s = StyleSheet.create({
  now: { flex: 1.25, backgroundColor: C.quiet, paddingHorizontal: 22, overflow: 'hidden' }, line: { minHeight: 44, gap: 10 }, low: { justifyContent: 'flex-end', paddingBottom: 24 }, gap: { marginTop: 14 }, small: { marginTop: 8 },
  person: { position: 'absolute', right: -14, bottom: 0, top: '34%', width: '66%' }, cue: { paddingTop: 2 }, aside: { width: '46%' },
  seam: { backgroundColor: C.ink, paddingHorizontal: 22, paddingVertical: 16, gap: 12 }, steppers: { flexDirection: 'row', gap: 24, alignItems: 'center', height: 58 },
  next: { paddingHorizontal: 22, paddingTop: 8, backgroundColor: C.paper }, nextIn: { justifyContent: 'center', gap: 4 }, pair: { gap: 28, marginTop: 6 },
});
