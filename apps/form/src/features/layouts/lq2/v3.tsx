// 3. One hand. Everything you touch stands in one rail along the side your thumb is on, and the cue and the movement have the
// rest of the screen. Feature: choose the hand that holds the phone, and the rail changes sides.
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Arrive, Btn, Mover, st, Txt, Undo, Upper, useFlow, useLook, useRest } from './kit';
import { cueOf, loadText, logsOf, moveOf, movesOf, planLine } from './model';
import { EndPage, Stop, useOpening, Ways } from './parts';

const STANDING = { zoom: 1.12, shift: -0.06 }, LYING = { zoom: 0.96 };
export function V3() {
  const { s, act, room } = useFlow(), look = useLook(), rest = useRest(), opening = useOpening(), [left, setLeft] = useState(false);
  if (s.screen === 'done' || s.screen === 'later') return <EndPage />;
  const m = moveOf(s), cue = cueOf(s), work = s.screen === 'work', logs = logsOf(s, m.id), wide = room.big ? 128 : 104, resume = s.screen === 'resume';
  const small = (id: string, sign: string, label: string, press: () => void) => (
    <Pressable key={id} testID={`lq2-${id}`} accessibilityRole="button" accessibilityLabel={label} onPress={press} style={({ pressed }) => [v.step, pressed && st.pressed]}><Txt size="heading" face="text" color={look.deep}>{sign}</Txt></Pressable>
  );
  const number = (what: 'reps' | 'weight', value: string, name: string, type: 'reps' | 'load', fixed = false) => (
    <View style={[v.number, { backgroundColor: look.tint, borderRadius: look.round }]}>
      {fixed ? null : small(`${what}-more`, '+', `More ${what}`, () => act({ type, by: 1 }))}
      <Txt testID={`lq2-${what}`} size={fixed ? 'small' : 'heading'} face={fixed ? 'strong' : 'serif'} style={st.centre}>{value}</Txt>{fixed ? null : <Txt size="small" soft style={st.centre}>{name}</Txt>}
      {fixed ? null : small(`${what}-less`, '−', `Less ${what}`, () => act({ type, by: -1 }))}
    </View>
  );
  return (
    <View style={[st.fill, { flexDirection: left ? 'row-reverse' : 'row', paddingTop: room.top + (room.low ? 4 : 14), paddingBottom: room.bottom, paddingLeft: left ? 14 : room.side, paddingRight: left ? room.side : 14, gap: 14 }]}>
      <View style={st.fill}>
        <Upper>
          <Txt size={work ? 'lead' : room.low ? 'title' : 'display'} face={work ? 'serifStrong' : 'serif'} header>{work ? m.name : opening.title}</Txt>
          <Txt size="small" soft>{work ? (rest ? `You have rested ${rest}` : `Set ${s.at.set + 1} of ${m.sets}`) : opening.time}</Txt>
          <Undo small />
          {s.choosing ? <Ways style={v.space} /> : work || resume ? (
            <>
              {resume ? <Txt size="lead" soft style={v.space}>{opening.line}</Txt> : null}
              <Arrive id={`${cue.id}${s.at.set}`} style={v.space}><Txt testID="lq2-cue" size={room.low ? 'title' : 'display'}>{cue.lead}</Txt>{room.low ? null : <Txt size="body" soft style={v.near}>{cue.more}</Txt>}</Arrive>
              <View style={st.fill}>{room.big ? null : <Mover camera={m.id === 'push-up' ? LYING : STANDING} style={v.person} />}</View>
            </>
          ) : <View style={v.list}>{movesOf(s).map((one) => <View key={one.id}><Txt size="heading">{one.name}</Txt><Txt size="small" soft>{planLine(one)}</Txt></View>)}</View>}
        </Upper>
        <View style={v.foot}><Btn testID="lq2-hand" kind="plain" label={left ? 'Use right hand' : 'Use left hand'} onPress={() => setLeft(!left)} style={v.hand} />{work ? <Stop /> : null}</View>
      </View>
      <View style={[v.rail, { width: wide }]}>
        {work ? (
          <>
            <View style={v.sets}>{Array.from({ length: m.sets }, (_, i) => { const log = logs.find((l) => l.set === i); return <Txt key={i} size="small" face={i === s.at.set ? 'strong' : 'text'} soft={i !== s.at.set} style={st.centre}>{log ? `Set ${i + 1}: ${log.reps}` : `Set ${i + 1}`}</Txt>; })}</View>
            {number('weight', s.draft.load === null ? 'body\nweight' : String(s.draft.load), m.inEachHand ? 'lb each' : 'lb', 'load', s.draft.load === null)}
            {number('reps', String(s.draft.reps), 'reps', 'reps')}
          </>
        ) : <Btn testID="lq2-else" kind="quiet" label={s.choosing ? 'Keep this' : resume ? 'Start again' : 'Change'} onPress={() => act(resume ? { type: 'again' } : { type: 'choose', open: !s.choosing })} style={v.other} />}
        <Pressable testID={work ? 'lq2-log' : 'lq2-begin'} accessibilityRole="button" accessibilityLabel={work ? `Log set ${s.at.set + 1}: ${s.draft.reps} reps, ${loadText(m, s.draft.load)}` : resume ? `Continue with set ${s.at.set + 1}` : 'Begin'} onPress={() => act(work ? { type: 'log', now: Date.now() } : { type: 'begin' })}
          style={({ pressed }) => [v.main, { height: room.low ? 150 : 210, backgroundColor: look.deep, borderRadius: look.round }, pressed && st.pressed]}>
          <Txt size="heading" face="serifStrong" color={look.onDeep} style={st.centre}>{work ? `Log\nset ${s.at.set + 1}` : resume ? `Go on\nset ${s.at.set + 1}` : 'Begin'}</Txt>
        </Pressable>
      </View>
    </View>
  );
}
const v = StyleSheet.create({
  space: { marginTop: 16 }, near: { marginTop: 8 }, person: { position: 'absolute', top: 0, bottom: 0, left: -40, right: -30 }, list: { flex: 1, justifyContent: 'space-evenly', maxHeight: 420, marginTop: 14 }, foot: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', minHeight: 48 }, hand: { paddingLeft: 0 },
  rail: { gap: 10, justifyContent: 'flex-end' }, sets: { flex: 1, gap: 6, paddingTop: 4 }, number: { minHeight: 96, alignItems: 'center', justifyContent: 'center', paddingVertical: 4 }, step: { minWidth: 96, minHeight: 46, alignItems: 'center', justifyContent: 'center' }, other: { minHeight: 96, paddingHorizontal: 8 }, main: { alignItems: 'center', justifyContent: 'center' },
});
