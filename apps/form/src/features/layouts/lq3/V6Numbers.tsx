// 6. One cue fills the page. Everything you touch is under your thumb: a row of numbers, where tapping how
// many you did is the log. No stepping and no second button.
import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Arrive, C, Choices, fit, In, k, Press, QUIET, RestLine, Step, T, UndoNote, useBox, useRoom, Watch, Words, type VersionProps } from './kit';
import { FAR } from './person/look';
import { agoWords, cueOf, loadWords, NAME, nowOf, setNow, setsDone, setsLeft, totalWords, weightWords } from './plan';

export function V6Numbers({ state, act }: VersionProps) {
  const room = useRoom(), on = state.phase === 'on', half = state.phase === 'half', x = nowOf(state), set = setNow(x), [see, setSee] = useState(false), mid = room.small ? 88 : 104;
  useEffect(() => setSee(false), [x.id, set, state.phase]);
  return (
    <In tone={QUIET}>
      <View style={[k.fill, s.page, { paddingTop: room.top, paddingBottom: room.bottom }]}>
        <View style={[k.between, s.top]}>
          <T size={17} weight="600" color={C.soft} most={1.35} style={k.shrink}>{on ? `${x.name}, set ${set + 1} of ${x.sets}` : half ? `You stopped ${agoWords(state.leftAt, room.now)}` : totalWords(state)}</T>
          {on ? <Words label={see ? 'Back to the cue' : 'Show me'} onPress={() => setSee(!see)} testID="lq3-see" /> : null}
        </View>
        {on ? <Cue key={`${x.id}-${set}`} state={state} act={act} see={see} /> : <Before state={state} act={act} />}
        <View style={s.thumb}>
          <View style={[k.between, s.status]}>{on ? (state.restEnds || state.undo ? <><RestLine state={state} act={act} /><UndoNote state={state} act={act} about="set" /></> : <T size={17} weight="600" most={1.35} style={[k.fill, k.centre]}>Tap how many you did</T>) : <UndoNote state={state} act={act} about="plan" />}</View>
          <View style={[s.numbers, { height: mid }]}>
            {on ? [-2, -1, 0, 1, 2].map((d) => {
              const n = x.reps + d, size = d === 0 ? mid : Math.abs(d) === 1 ? mid * 0.66 : mid * 0.52;
              return (
                <Press key={d} onPress={() => act({ type: 'log', now: Date.now(), reps: n })} testID={d === 0 ? 'lq3-log' : `lq3-did-${n}`} accessibilityLabel={`I did ${n}. Log set ${set + 1}`} style={[s.number, { width: size, height: size, borderRadius: size / 2 }, d === 0 ? s.planned : s.other]}>
                  <T size={d === 0 ? 46 : Math.abs(d) === 1 ? 30 : 23} weight="700" most={1.15} tight={1.1} color={d === 0 ? C.paper : C.ink} style={k.figures}>{n}</T>
                </Press>
              );
            }) : (
              <Press onPress={() => act({ type: half ? 'carry-on' : 'start' })} testID={half ? 'lq3-carry' : 'lq3-start'} accessibilityLabel={half ? `Carry on with ${x.name}, set ${set + 1}` : 'Start workout'} style={[s.number, s.planned, s.start, { height: mid, borderRadius: mid / 2 }]}>
                <T size={26} weight="700" most={1.2} color={C.paper}>{half ? 'Carry on' : 'Start workout'}</T>
              </Press>
            )}
          </View>
          <View style={[k.between, s.under]}>
            {on ? (
              <>
                <View style={[k.row, s.weight]}>
                  <Step by={-1} name="weight" onStep={(by) => act({ type: 'step', field: 'weight', by })} testID="lq3-weight" size={46} />
                  <View accessible accessibilityLiveRegion="polite" testID="lq3-weight"><T size={18} weight="700" most={1.25}>{x.draft.weight ? weightWords(x, x.draft.weight).replace(' each hand', ' each') : 'Bodyweight'}</T></View>
                  <Step by={1} name="weight" onStep={(by) => act({ type: 'step', field: 'weight', by })} testID="lq3-weight" size={46} />
                </View>
                <Words label="Stop" onPress={() => act({ type: 'leave', now: Date.now() })} testID="lq3-leave" a11y="Stop here for now" />
              </>
            ) : (
              <>
                <Words label={half ? 'Start again' : state.choosing ? 'Keep it as it is' : 'Change it'} onPress={() => act(half ? { type: 'again' } : { type: 'choose', open: !state.choosing })} testID={half ? 'lq3-again' : state.choosing ? 'lq3-keep' : 'lq3-change'} />
                {half ? <Words label="Save what I did" onPress={() => act({ type: 'save' })} testID="lq3-save" /> : null}
              </>
            )}
          </View>
        </View>
      </View>
    </In>
  );
}

function Cue({ state, see }: VersionProps & { see: boolean }) {
  const room = useRoom(), x = nowOf(state), cue = cueOf(x), [box, onBox] = useBox(), size = fit(cue.say, box.w, box.h - 110, 76, 34, 1);
  return (
    <View style={k.fill} onLayout={onBox}>
      {see ? (
        <Arrive key="see" style={k.fill} y={0}><T size={21} weight="600">{cue.say}</T><Watch move={x.id} rest={FAR[x.id]} greet style={[k.fill, s.person]} hide /></Arrive>
      ) : box.w ? (
        <Arrive key="say" style={[k.fill, s.middle]} y={40} ms={420}><T title size={size} tight={1} most={1} accessibilityRole="header" testID="lq3-cue">{cue.say}</T><T size={20} color={C.soft} style={s.more}>{cue.more}</T></Arrive>
      ) : null}
      {see || room.small ? null : <T size={17} color={C.soft} most={1.35}>{loadWords(x, x.draft.weight)}</T>}
    </View>
  );
}

function Before({ state, act }: VersionProps) {
  const room = useRoom(), half = state.phase === 'half';
  if (state.choosing) return <Arrive key="choose" style={[k.fill, s.low]} y={30}><T title size={room.small ? 30 : 38} most={1.15}>What would suit you today?</T><Choices state={state} act={act} style={s.list} /></Arrive>;
  return (
    <Arrive key={state.plan + state.phase} style={[k.fill, s.middle]} y={20}>
      <T title size={room.small ? 42 : 58} most={1.1} tight={1} accessibilityRole="header">{NAME[state.plan]}</T>
      <View style={s.list}>
        {state.exs.map((e) => {
          const did = e.logged.length;
          return (
            <View key={e.id} style={s.item}>
              <T size={room.small ? 19 : 23} weight="600" color={did >= e.sets ? C.soft : C.ink} most={1.35} style={k.shrink}>{e.name}</T>
              <T size={17} color={C.soft} most={1.35}>{did >= e.sets ? 'done' : did ? `${did} of ${e.sets} done` : `${e.sets} × ${e.reps}`}</T>
            </View>
          );
        })}
      </View>
      {half ? <T size={18} color={C.soft} style={s.more}>{`${setsDone(state)} sets done, ${setsLeft(state)} to go`}</T> : null}
    </Arrive>
  );
}

const s = StyleSheet.create({
  page: { backgroundColor: C.quiet, paddingHorizontal: 22 }, top: { minHeight: 44, gap: 10 }, middle: { justifyContent: 'center' }, low: { justifyContent: 'flex-end', paddingBottom: 6 }, more: { marginTop: 16, maxWidth: 300 }, person: { marginHorizontal: -22 },
  list: { marginTop: 22, gap: 9 }, item: { flexDirection: 'row', alignItems: 'baseline', gap: 10 },
  thumb: { gap: 6 }, status: { minHeight: 46 }, numbers: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginHorizontal: -8 }, number: { alignItems: 'center', justifyContent: 'center' }, planned: { backgroundColor: C.green }, other: { backgroundColor: C.paper }, start: { flex: 1, marginHorizontal: 8 },
  under: { minHeight: 56 }, weight: { gap: 12 },
});
