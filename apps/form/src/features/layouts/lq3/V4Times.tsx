// 4. A line of real clock times runs down the screen. Each exercise takes as much height as it takes minutes, the one you
// are at opens with its cue, and what is done folds away above. The end of the line is a time you can choose.
import { Animated, StyleSheet, View } from 'react-native';
import { Arrive, Big, C, fit, In, k, QUIET, RestLine, Stepper, T, UndoNote, useBox, useGlide, useRoom, Press, Watch, Words, type VersionProps } from './kit';
import { FAR } from './person/look';
import { agoWords, atOf, choicesOf, cueOf, exsOf, LEAST_SETS, leftIn, listWords, MINUTES_PER_SET, MOST_SETS, NAME, plural, planWords, setNow, setsLeft, setsOf, shortWords, timeWords, type Ex, type PlanId } from './plan';

const TIME = 62, EDGE = 18, DOT = 14;

export function V4Times({ state, act }: VersionProps) {
  const room = useRoom(), [box, onBox] = useBox(), on = state.phase === 'on', half = state.phase === 'half', at = atOf(state), left = setsLeft(state), minute = 60_000 * MINUTES_PER_SET;
  // Times are to the nearest five minutes before the start, and follow the clock after it.
  const from = on ? room.now : Math.ceil(room.now / 300_000) * 300_000, finish = Math.round((from + left * minute) / 300_000) * 300_000; let clockAt = from;
  const live = on || half, small = live ? (room.small ? 29 : 46) * Math.min(room.scale, 1.3) : 0, end = room.small ? 58 : 66, room4 = box.h - end, full = room.small && room.scale > 1.15;
  return (
    <View style={[k.fill, s.page, { paddingTop: room.top, paddingBottom: room.bottom }]}>
      <View style={[k.between, s.head]}>
        <View style={k.fill}><T title={!on} size={on ? 19 : room.small ? 26 : 30} weight="700" most={1.25} accessibilityRole="header">{NAME[state.plan]}</T>{on ? null : <T size={17} color={C.soft} most={1.35}>{half ? `You stopped ${agoWords(state.leftAt, room.now)}` : `${plural(left, 'set')}, done by ${timeWords(finish)}`}</T>}</View>
        {on ? <Words label="Stop" onPress={() => act({ type: 'leave', now: Date.now() })} testID="lq3-leave" a11y="Stop here for now" /> : half ? null : <Words label={state.choosing ? 'Keep it' : 'Change it'} onPress={() => act({ type: 'choose', open: !state.choosing })} testID={state.choosing ? 'lq3-keep' : 'lq3-change'} />}
      </View>
      <View style={k.fill} onLayout={onBox}>
        {state.choosing && box.h ? <Ends state={state} act={act} from={from} height={box.h} /> : box.h ? <>
          <View style={[s.line, { height: box.h - end / 2 }]} />
          {state.exs.map((e, i) => {
            const starts = clockAt; clockAt += leftIn(e) * minute; const here = live && i === at, others = state.exs.length - 1;
            const height = live ? (here ? room4 - others * small : small) : full ? room4 / state.exs.length : room4 * e.sets / state.exs.reduce((n, o) => n + o.sets, 0);
            return <Stop key={e.id} e={e} time={leftIn(e) ? (here && on ? 'Now' : timeWords(Math.round(starts / 60_000) * 60_000)) : ''} here={here} height={height} state={state} act={act} width={box.w} />;
          })}
          <View style={[k.row, { height: end }]}>
            <View style={s.time}><T size={17} weight="700" most={1.2} style={k.figures} testID="lq3-finish">{timeWords(finish)}</T></View><View style={s.dotBox}><View style={[s.dot, s.endDot]} /></View>
            <T size={18} weight="600" most={1.15} numberOfLines={1} style={k.fill}>Finished</T>
            {state.phase === 'ready' && state.plan !== 'upper' ? <View style={[k.row, s.fit]}><Words label="Sooner" onPress={() => act({ type: 'fit', sets: left - 1 })} testID="lq3-sooner" a11y="Finish sooner, with one set less" color={left > LEAST_SETS ? undefined : '#8fa39f'} /><Words label="Later" onPress={() => act({ type: 'fit', sets: left + 1 })} testID="lq3-later" a11y="Finish later, with one set more" color={left < MOST_SETS ? undefined : '#8fa39f'} /></View> : null}
          </View>
        </> : null}
      </View>
      <View style={s.foot}>
        <View style={[k.between, s.status]}>{on ? <><RestLine state={state} act={act} /><UndoNote state={state} act={act} about="set" /></> : <UndoNote state={state} act={act} about="plan" />}{half ? <><Words label="Start again" onPress={() => act({ type: 'again' })} testID="lq3-again" /><Words label="Save what I did" onPress={() => act({ type: 'save' })} testID="lq3-save" /></> : null}</View>
        {on ? <View style={s.controls}><Stepper state={state} act={act} field="reps" style={k.fill} /><Stepper state={state} act={act} field="weight" style={k.fill} /></View> : null}
        <Big label={on ? `Log set ${setNow(state.exs[at]) + 1}` : half ? 'Carry on' : 'Start now'} onPress={() => act(on ? { type: 'log', now: Date.now() } : { type: half ? 'carry-on' : 'start' })} testID={on ? 'lq3-log' : half ? 'lq3-carry' : 'lq3-start'} />
      </View>
    </View>
  );
}

/** Every way today could go, at the time it would be over. */
function Ends({ state, act, from, height }: VersionProps & { from: number; height: number }) {
  const at = (sets: number) => Math.round((from + sets * 60_000 * MINUTES_PER_SET) / 300_000) * 300_000, now = setsLeft(state);
  const ends = [{ id: 'keep', sets: now, say: 'As it is now', more: plural(now, 'set'), do: () => act({ type: 'choose', open: false }) }, ...choicesOf(state).filter((c) => c.pick !== 'tomorrow').map((c) => { const exs = exsOf(c.pick as PlanId); return { id: `pick-${c.pick}`, sets: setsOf(exs), say: c.say, more: listWords(exs.map((e, i) => (i ? e.name.toLowerCase() : e.name))), do: () => act({ type: 'pick', pick: c.pick }) }; })].sort((a, b) => a.sets - b.sets);
  const row = (id: string, time: string, say: string, more: string, press: () => void, tall: number, dot: object) => (
    <Press key={id} onPress={press} testID={`lq3-${id}`} accessibilityLabel={`${say}. ${more}`} style={[s.stop, { height: tall }]}>
      <View style={s.time}><T size={17} weight="700" most={1.2} color={C.green} style={k.figures}>{time}</T></View><View style={s.dotBox}><View style={[s.dot, s.dotDown, dot]} /></View>
      <View style={k.fill}><T size={21} weight="600" most={1.3}>{say}</T><T size={17} color={C.soft} most={1.3} tight={1.25}>{more}</T></View>
    </Press>
  );
  return (
    <Arrive style={k.fill} y={0} x={24} key="ends">
      <View style={[s.line, { height: height - 60 }]} />
      <View style={[k.row, s.fromRow]}><View style={s.time}><T size={17} color={C.soft} most={1.2} style={k.figures}>{timeWords(from)}</T></View><View style={s.dotBox}><View style={s.dot} /></View><T size={17} color={C.soft} most={1.3}>Start</T></View>
      <View style={{ height: height * 0.1 }} />
      {ends.map((e) => row(e.id, timeWords(at(e.sets)), e.say, e.more, e.do, height * 0.205, s.hereDot))}
      {row('pick-tomorrow', 'Later', 'Do it tomorrow', 'It keeps its place in your plan', () => act({ type: 'pick', pick: 'tomorrow' }), 70, s.endDot)}
    </Arrive>
  );
}

function Stop({ e, time, here, height, width, state, act }: VersionProps & { e: Ex; time: string; here: boolean; height: number; width: number }) {
  const room = useRoom(), [place, onPlace] = useBox(), h = useGlide(height, 460), on = state.phase === 'on', live = on || state.phase === 'half', done = !leftIn(e), set = setNow(e), cue = cueOf(e), inner = width - TIME - 62, size = fit(cue.say, inner, height * 0.27, 42, 23, 1.1);
  return (
    <Animated.View style={[s.stop, { height: h }]}>
      <View style={s.time}><T size={17} weight={here ? '700' : '400'} color={here ? C.green : C.soft} most={1.2} style={[k.figures, s.timeText]}>{time}</T></View>
      <View style={s.dotBox}><View style={[s.dot, here && s.hereDot, done && s.doneDot, s.dotDown]} /></View>
      {here ? (
        <View style={[s.open, k.fill]}><In tone={QUIET}>
          <View style={[k.between, s.sets]}>
            <T size={17} weight="700" most={1.25} numberOfLines={1} style={k.shrink}>{e.name}</T>
            <View style={[k.row, s.pills]} accessible accessibilityLabel={`Set ${set + 1} of ${e.sets}`}>{Array.from({ length: e.sets }, (_, i) => <View key={i} style={[s.pill, e.logged[i] && s.pillDone, i === set && !done && s.pillNow]}><T size={16} weight="700" most={1.15} color={e.logged[i] ? C.paper : C.ink}>{e.logged[i] ? `${e.logged[i].reps}` : `${i + 1}`}</T></View>)}</View>
          </View>
          <Arrive key={`${e.id}-${set}-${state.phase}`} y={18} style={k.fill}>
            <T title={on} weight="700" size={size} most={1.05} tight={1.1} accessibilityRole="header" testID="lq3-cue">{cue.say}</T>
            <T size={17} color={C.soft} most={1.3} style={s.more}>{cue.more}</T>
            <View style={k.fill} onLayout={onPlace}>{place.h > 56 ? <Watch move={e.id} rest={FAR[e.id]} greet={on && !state.restEnds} style={[k.fill, s.person]} beside={room.small} /> : null}</View>
          </Arrive>
        </In></View>
      ) : (
        <View style={[k.fill, live ? s.closed : null]}>
          <T size={live ? 17 : 21} weight="600" color={done ? C.soft : C.ink} most={1.3} numberOfLines={1}>{e.name}</T>
          <T size={live ? 16 : 17} color={C.soft} most={1.3} numberOfLines={live ? 1 : 2}>{done ? e.logged.map((l) => l.reps).join(', ') : live ? plural(e.sets, 'set') : room.small && room.scale > 1.15 ? shortWords(e) : planWords(e)}</T>
          {!live && height > 118 ? <T size={17} color={C.soft} most={1.3} style={s.more}>{e.cues[0].say}</T> : null}
        </View>
      )}
    </Animated.View>
  );
}

const s = StyleSheet.create({
  page: { backgroundColor: C.paper, paddingHorizontal: EDGE }, head: { minHeight: 52, gap: 10, marginBottom: 12 }, fromRow: { minHeight: 30 },
  line: { position: 'absolute', left: TIME + DOT / 2 - 1, top: 10, width: 2, backgroundColor: C.deep }, stop: { flexDirection: 'row', overflow: 'hidden' }, time: { width: TIME }, timeText: { marginTop: 1 },
  dotBox: { width: DOT + 14 }, dot: { width: DOT, height: DOT, borderRadius: DOT / 2, backgroundColor: C.paper, borderWidth: 3, borderColor: C.pale }, dotDown: { marginTop: 5 }, hereDot: { backgroundColor: C.green, borderColor: C.green }, doneDot: { backgroundColor: C.green, borderColor: C.green }, endDot: { backgroundColor: C.ink, borderColor: C.ink },
  closed: { flexDirection: 'row', justifyContent: 'space-between' }, open: { backgroundColor: C.quiet, borderRadius: 24, paddingHorizontal: 16, paddingTop: 10, marginBottom: 10, overflow: 'hidden' }, sets: { minHeight: 40, gap: 8, marginBottom: 6 }, pills: { gap: 5 }, pill: { minWidth: 32, height: 32, borderRadius: 16, alignItems: 'center', justifyContent: 'center' }, pillDone: { backgroundColor: C.green }, pillNow: { backgroundColor: C.paper },
  more: { marginTop: 4 }, person: { marginHorizontal: -16 }, fit: { gap: 14 },
  foot: { paddingTop: 4 }, status: { minHeight: 46 }, controls: { flexDirection: 'row', gap: 22, marginBottom: 10 },
});
