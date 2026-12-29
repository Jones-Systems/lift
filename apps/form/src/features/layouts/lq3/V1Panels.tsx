// 1. Tall panels stand side by side. Before the start each one is an exercise; after it, each one is a set with its own
// cue. One is open, the rest are slivers. Logging folds the open one shut and the next cue unfolds beside it.
import { useState } from 'react';
import { Animated, StyleSheet, View } from 'react-native';
import { Arrive, Big, C, Choices, fit, In, k, PAPER, Press, QUIET, RestLine, Stepper, T, UndoNote, useBox, useGlide, useRoom, Watch, Words, type VersionProps } from './kit';
import { FAR } from './person/look';
import { agoWords, cueOf, loadWords, NAME, nowOf, planWords, plural, setNow, setsDone, setsLeft, totalWords, type Ex } from './plan';

const GAP = 6, SLIVER = 50, EDGE = 14;

export function V1Panels({ state, act }: VersionProps) {
  const room = useRoom(), [box, onBox] = useBox(), [peek, setPeek] = useState(0);
  const on = state.phase === 'on', half = state.phase === 'half', x = nowOf(state), set = setNow(x), n = on ? x.sets : state.exs.length, open = on ? set : half ? state.exs.indexOf(x) : Math.min(peek, n - 1);
  const wide = box.w - (n - 1) * (SLIVER + GAP);
  const title = on ? x.name : NAME[state.plan], under = on ? `Set ${set + 1} of ${x.sets}` : half ? `${setsDone(state)} sets done, ${setsLeft(state)} to go. You stopped ${agoWords(state.leftAt, room.now)}.` : totalWords(state);
  return (
    <View style={[k.fill, s.page, { paddingTop: room.top, paddingBottom: room.bottom }]}>
      <View style={[k.between, s.head]}>
        <Arrive key={title} style={k.fill} y={8}><T title={!on} size={on ? 24 : room.small ? 28 : 32} weight="700" most={1.3} accessibilityRole="header">{title}</T><T size={17} color={C.soft} most={1.35}>{under}</T></Arrive>
        {on ? <Words label="Stop" onPress={() => act({ type: 'leave', now: Date.now() })} testID="lq3-leave" a11y="Stop here for now" /> : null}
      </View>
      <View style={[k.fill, s.panels]} onLayout={onBox}>
        {box.w && state.choosing ? <Arrive style={[k.fill, s.choosing]} x={30} y={0}><T size={20} weight="700">What would suit you today?</T><Choices state={state} act={act} /></Arrive> : null}
        {box.w && !state.choosing ? Array.from({ length: n }, (_, i) => {
          const e = on ? x : state.exs[i];
          return <Panel key={on ? `${x.id}-${i}` : e.id} e={e} set={on ? i : null} open={i === open} width={i === open ? wide : SLIVER} wide={wide} height={box.h} order={i} state={state} act={act} onOpen={() => setPeek(i)} />;
        }) : null}
      </View>
      <View style={s.foot}>
        <View style={s.status}>
          {on ? <><RestLine state={state} act={act} /><UndoNote state={state} act={act} about="plan" /></> : state.choosing ? <Words label="Keep it as it is" onPress={() => act({ type: 'choose', open: false })} testID="lq3-keep" />
            : <><Words label={half ? 'Start again' : 'Change it'} onPress={() => act(half ? { type: 'again' } : { type: 'choose', open: true })} testID={half ? 'lq3-again' : 'lq3-change'} /><UndoNote state={state} act={act} about="plan" />{half ? <Words label="Save what I did" onPress={() => act({ type: 'save' })} testID="lq3-save" /> : null}</>}
        </View>
        {on ? <View style={s.steppers}><Stepper state={state} act={act} field="reps" style={k.fill} /><Stepper state={state} act={act} field="weight" style={k.fill} /></View> : <View style={[s.steppers, s.before]}>{state.choosing ? null : <T size={17} color={C.soft} style={k.centre}>{half ? `Next: ${x.name.toLowerCase()}, set ${set + 1} of ${x.sets}` : `First, ${loadWords(state.exs[0]).replace(/^./, (c) => c.toLowerCase())}`}</T>}</View>}
        {on ? <Big label={`Log set ${set + 1}`} onPress={() => act({ type: 'log', now: Date.now() })} testID="lq3-log" /> : <Big label={half ? 'Carry on' : 'Start workout'} onPress={() => act({ type: half ? 'carry-on' : 'start' })} testID={half ? 'lq3-carry' : 'lq3-start'} />}
      </View>
    </View>
  );
}

function Panel({ e, set, open, width, wide, height, order, state, act, onOpen }: VersionProps & { e: Ex; /** Null before the start, when a panel is a whole exercise. */ set: number | null; open: boolean; width: number; wide: number; height: number; order: number; onOpen: () => void }) {
  const room = useRoom(), w = useGlide(width, 420), log = set === null ? undefined : e.logged[set], done = !!log || (set === null && !e.logged.length ? false : set === null && e.logged.length >= e.sets), cue = cueOf(e, set ?? setNow(e));
  const inner = wide - 36, resting = !!state.restEnds, cueH = height * (room.small ? 0.42 : 0.36), size = fit(cue.say, inner, cueH, 44, 24), undo = state.undo?.about === 'set' && set !== null && set === e.logged.length - 1;
  const name = set === null ? e.name : `Set ${set + 1}`, tone = open ? QUIET : PAPER;
  return (
    <Animated.View style={[s.panel, { width: w, backgroundColor: open ? C.quiet : done ? C.green : C.mist, marginTop: open ? 0 : 14 + order * 5, marginBottom: open ? 0 : 14 }]}>
      <In tone={tone}>
        {open ? (
          <Arrive style={[k.fill, { width: wide }]} y={0} x={18} wait={90}>
            <View style={s.words}>
              {set === null ? <><T size={22} weight="700" most={1.35}>{e.name}</T><T size={17} color={C.soft} most={1.35}>{planWords(e)}</T><T size={19} weight="600" style={s.gap}>{cue.say}</T></>
                : <><T title size={size} most={1.1} accessibilityRole="header" testID="lq3-cue">{cue.say}</T><T size={17} color={C.soft} most={1.35} style={s.gap}>{cue.more}</T></>}
            </View>
            <Watch move={e.id} rest={set === null ? 0 : FAR[e.id]} greet={set !== null && !resting} style={k.fill} />
          </Arrive>
        ) : (
          <>
            <Press onPress={onOpen} disabled={set !== null} accessibilityLabel={log ? `Set ${set! + 1} done, ${log.reps} reps` : `${name}, ${set === null ? planWords(e) : 'to do'}`} style={s.sliver} testID={`lq3-panel-${order + 1}`}>
              <View style={[s.side, { width: height - 150 }]}><T size={18} weight="600" most={1.25} numberOfLines={1} color={done ? C.paper : C.ink}>{log ? `${name}, ${log.reps}${log.weight ? ` at ${log.weight} lb` : ' reps'}` : name}</T></View>
            </Press>
            {undo ? <View style={s.undo}><In tone={{ ...PAPER, link: C.paper }}><UndoNote state={state} act={act} about="set" short /></In></View> : null}
          </>
        )}
      </In>
    </Animated.View>
  );
}

const s = StyleSheet.create({
  page: { paddingHorizontal: EDGE, backgroundColor: C.paper }, head: { gap: 12, paddingHorizontal: 6, minHeight: 60, marginBottom: 10 }, panels: { flexDirection: 'row', gap: GAP }, choosing: { justifyContent: 'center', paddingHorizontal: 10, gap: 14 },
  panel: { borderRadius: 26, overflow: 'hidden' }, words: { padding: 18, paddingBottom: 0 }, gap: { marginTop: 8 },
  sliver: { flex: 1, alignItems: 'center', justifyContent: 'center' }, side: { transform: [{ rotate: '-90deg' }], alignItems: 'center' }, undo: { position: 'absolute', bottom: 8, left: 0, right: 0, alignItems: 'center' },
  foot: { paddingTop: 6, paddingHorizontal: 6 }, status: { minHeight: 46, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }, steppers: { flexDirection: 'row', gap: 22, height: 60, alignItems: 'center', marginBottom: 10 }, before: { justifyContent: 'center' },
});
