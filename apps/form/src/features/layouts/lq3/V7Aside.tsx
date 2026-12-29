// 7. The phone leans against something. Once you start, the screen lies on its side: the cue is large enough to read from
// the mat, the person stands in the middle and the log is a tall button at the edge. One tap stands it up again.
import { useEffect, useState } from 'react';
import { Animated, StyleSheet, View } from 'react-native';
import { Arrive, Big, C, Choices, fit, In, k, Press, QUIET, Stepper, T, UndoNote, useGlide, useRoom, Watch, Words, type VersionProps } from './kit';
import { FAR, SIDE } from './person/look';
import { agoWords, clock, cueOf, loadWords, NAME, nowOf, planWords, restLeft, setNow, setsDone, setsLeft, shortWords, totalWords } from './plan';

export function V7Aside({ state, act }: VersionProps) {
  const room = useRoom(), [upright, setUpright] = useState(false), on = state.phase === 'on', wide = room.w > room.h, lying = on && !upright && !wide, turn = useGlide(lying ? 1 : 0, 520);
  useEffect(() => { if (!on) setUpright(false); }, [on]);
  if (!on) return <Before state={state} act={act} />;
  if (wide) return <SetView state={state} act={act} w={room.w} h={room.h} lying onTurn={null} />;
  if (upright) return <SetView state={state} act={act} w={room.w} h={room.h} lying={false} onTurn={() => setUpright(false)} />;
  // The same screen a quarter turn round, so a phone locked upright still works when it leans on its side.
  const place = { width: room.h, height: room.w, left: (room.w - room.h) / 2, top: (room.h - room.w) / 2, opacity: turn.interpolate({ inputRange: [0, 0.4, 1], outputRange: [0, 1, 1] }) };
  const rotate = turn.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '90deg'] }), scale = turn.interpolate({ inputRange: [0, 1], outputRange: [0.8, 1] });
  return (
    <Animated.View style={[s.over, place, { transform: [{ rotate }, { scale }] }]}>
      <SetView state={state} act={act} w={room.h} h={room.w} lying onTurn={() => setUpright(true)} />
    </Animated.View>
  );
}

function SetView({ state, act, w, h, lying, onTurn }: VersionProps & { w: number; h: number; lying: boolean; onTurn: (() => void) | null }) {
  const room = useRoom(), x = nowOf(state), set = setNow(x), cue = cueOf(x), rest = restLeft(state, room.now), pad = lying ? 26 : 20, short = lying && w < 760;
  const side = lying ? (short ? 178 : 204) : w - pad * 2, main = lying ? w - side - pad * 2 - 14 : w - pad * 2, cueW = lying ? main * 0.6 : main, cueH = lying ? h - (room.scale > 1.15 ? 186 : 150) : h * 0.24, size = fit(cue.say, cueW, cueH, lying ? 88 : 60, 30, 1);
  return (
    <In tone={QUIET}>
      <View style={[lying ? s.lying : s.stood, { width: w, height: h, paddingHorizontal: pad, paddingTop: lying ? 14 : room.top, paddingBottom: lying ? 14 : room.bottom }]}>
        <View style={lying ? { width: main } : k.fill}>
          <View style={[k.row, s.line]}>
            <T size={18} weight="600" color={C.soft} most={1.3}>{`${x.name}, set ${set + 1} of ${x.sets}`}</T>
            {onTurn ? <Words label={lying ? 'Stand it up' : 'Lay it down'} onPress={onTurn} testID="lq3-turn" /> : null}
            <Words label="Stop" onPress={() => act({ type: 'leave', now: Date.now() })} testID="lq3-leave" a11y="Stop here for now" />
          </View>
          <View style={k.fill}>
            <Watch move={x.id} rest={FAR[x.id]} greet={!rest} view={lying ? SIDE[x.id] : undefined} style={lying ? [s.person, { left: main * 0.56 }] : s.personStood} hide />
            <View pointerEvents="none">
              <Arrive key={`${x.id}-${set}`} x={lying ? 40 : 0} y={lying ? 0 : 20} style={{ width: cueW }}><T title size={size} tight={1} most={1} accessibilityRole="header" testID="lq3-cue">{cue.say}</T>{short ? null : <T size={20} color={C.soft} most={1.2} style={s.more}>{cue.more}</T>}</Arrive>
            </View>
          </View>
          <View style={[k.row, s.line]}>
            {rest ? (
              <>
                <View accessible accessibilityRole="timer" accessibilityLabel={`Rest, ${clock(rest)} left`} style={k.pair}><T size={18} color={C.soft} most={1.3}>Rest</T><T size={30} weight="700" most={1.2} style={k.figures}>{clock(rest)}</T></View>
                <Words label="Skip" onPress={() => act({ type: 'rest-over' })} testID="lq3-skip" a11y="Skip the rest" />
              </>
            ) : <T size={17} color={C.soft} most={1.3}>{loadWords(x, x.draft.weight)}</T>}
            <UndoNote state={state} act={act} about="set" short={!lying || short} />
          </View>
        </View>
        <View style={lying ? [s.edge, { width: side }] : s.foot}>
          <View style={lying ? s.column : s.pairRow}><Stepper state={state} act={act} field="reps" style={lying ? null : k.fill} /><Stepper state={state} act={act} field="weight" style={lying ? null : k.fill} /></View>
          <Press onPress={() => act({ type: 'log', now: Date.now() })} testID="lq3-log" accessibilityLabel={`Log set ${set + 1}`} style={[s.log, lying ? k.fill : s.logStood]}><T size={lying ? 30 : 20} weight="700" most={1.2} color={C.paper}>{`Log set ${set + 1}`}</T></Press>
        </View>
      </View>
    </In>
  );
}

function Before({ state, act }: VersionProps) {
  const room = useRoom(), half = state.phase === 'half', x = nowOf(state), figure = !room.small && room.scale < 1.2, full = room.small && room.scale > 1.15;
  return (
    <View style={[k.fill, s.before, { paddingTop: room.top, paddingBottom: room.bottom }]}>
      <View style={[k.between, s.line]}>
        <T size={17} weight="600" color={C.soft} most={1.35}>{half ? `You stopped ${agoWords(state.leftAt, room.now)}` : 'Today'}</T>
        {half ? <Words label="Start again" onPress={() => act({ type: 'again' })} testID="lq3-again" /> : <Words label={state.choosing ? 'Keep it' : 'Change it'} onPress={() => act({ type: 'choose', open: !state.choosing })} testID={state.choosing ? 'lq3-keep' : 'lq3-change'} />}
      </View>
      <T title size={room.small ? 36 : 46} most={1.15} accessibilityRole="header">{NAME[state.plan]}</T>
      <T size={18} color={C.soft} style={s.small}>{half ? `${setsDone(state)} sets done, ${setsLeft(state)} to go. Next is ${x.name.toLowerCase()}, set ${setNow(x) + 1}.` : totalWords(state)}</T>
      <UndoNote state={state} act={act} about="plan" />
      <View style={[k.fill, s.middle]}>
        {state.choosing || !figure ? null : <Watch move={x.id} rest={0} style={s.beside} hide />}
        {state.choosing ? <Choices state={state} act={act} /> : state.exs.map((e, i) => (
          <View key={e.id} style={full ? s.oneLine : i ? s.item : null}>
            <T size={i || full ? 19 : 25} most={full ? 1.15 : 1.5} weight="700" color={e.logged.length >= e.sets ? C.soft : C.ink}>{e.name}</T>
            <T size={17} color={C.soft} style={figure ? s.narrow : null}>{e.logged.length ? `${e.logged.length} of ${e.sets} sets done` : !figure && !full ? planWords(e) : shortWords(e)}</T>
          </View>
        ))}
      </View>
      <View style={[k.row, s.lean]}><View style={s.phone} /><T size={17} color={C.soft} most={1.3} style={k.shrink}>{full ? 'Lean your phone on its side.' : 'Lean your phone on its side. The cue will be large enough to read from the mat.'}</T></View>
      <Big label={half ? 'Carry on' : 'Start workout'} onPress={() => act({ type: half ? 'carry-on' : 'start' })} testID={half ? 'lq3-carry' : 'lq3-start'} />
      {half ? <Words label="Save what I did" onPress={() => act({ type: 'save' })} testID="lq3-save" /> : null}
    </View>
  );
}

const s = StyleSheet.create({
  over: { position: 'absolute' }, lying: { flexDirection: 'row', gap: 14, backgroundColor: C.quiet }, stood: { backgroundColor: C.quiet }, line: { minHeight: 46, gap: 20 }, more: { marginTop: 10 }, person: { position: 'absolute', top: -20, bottom: -30, right: -10 }, personStood: { position: 'absolute', left: 0, right: 0, bottom: 0, top: '34%' },
  edge: { gap: 12 }, column: { gap: 6 }, foot: { gap: 10 }, pairRow: { flexDirection: 'row', gap: 22 }, log: { backgroundColor: C.green, borderRadius: 34, alignItems: 'center', justifyContent: 'center' }, logStood: { minHeight: 58, borderRadius: 29 },
  beside: { position: 'absolute', top: 0, bottom: 0, right: -30, width: '66%' }, narrow: { maxWidth: 170 }, before: { paddingHorizontal: 22, backgroundColor: C.paper }, small: { marginTop: 8 }, middle: { justifyContent: 'center' }, item: { marginTop: 16 }, oneLine: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', gap: 10, marginTop: 8 }, lean: { gap: 16, marginBottom: 16 }, phone: { width: 52, height: 27, borderRadius: 7, borderWidth: 2.5, borderColor: C.green, transform: [{ rotate: '-8deg' }] },
});
