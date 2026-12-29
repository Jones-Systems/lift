// 7. On its side. After one question the phone lies sideways against a wall or a bench, with the person on the left and the
// cue in very large letters on the right. Feature: read it from the floor, a few steps away, and turn it for either side.
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Arrive, Btn, LoadStepper, Mover, RepsStepper, st, Txt, Undo, useFlow, useLook, useRest } from './kit';
import { cueOf, logsOf, moveOf } from './model';
import { EndPage, StartBar, Stop, useOpening, Ways } from './parts';

export function V7() {
  const { s, act, room } = useFlow(), look = useLook(), rest = useRest(), opening = useOpening(), [side, setSide] = useState<90 | -90>(90);
  if (s.screen === 'done' || s.screen === 'later') return <EndPage />;
  const m = moveOf(s), cue = cueOf(s), done = logsOf(s, m.id);
  if (s.screen !== 'work') {
    return (
      <View style={[st.fill, { paddingTop: room.top + (room.low ? 6 : 18), paddingBottom: room.bottom, paddingHorizontal: room.side }]}>
        <Txt size="body" soft>{opening.time}</Txt>
        <Txt size="display" header style={v.space}>{opening.title}</Txt>
        <Txt size="lead" soft style={v.space}>{opening.line}</Txt>
        <Undo small />
        {s.choosing ? <Ways style={v.ways} /> : (
          <View style={v.prop}>
            {/* The phone on its side, drawn as plainly as it will stand. */}
            {room.big ? null : <View style={[v.phone, { borderColor: look.deep, backgroundColor: look.tint }]}><Mover quiet at={0} style={v.phoneMan} /><View style={v.phoneWords}><Txt size="heading" face="serifStrong" color={look.deep}>{cue.short}</Txt></View></View>}
            <Txt size="body">Stand your phone on its side where you can see it. The cues are large enough to read from a few steps away.</Txt>
          </View>
        )}
        <StartBar begin={s.screen === 'open' ? 'Begin, on its side' : undefined} />
      </View>
    );
  }
  // A phone that is already sideways needs no turning.
  const upright = room.h >= room.w, W = upright ? room.h : room.w, H = upright ? room.w : room.h, ends = upright ? Math.max(room.top, 26) : 26;
  return (
    <View testID="lq2-side" style={[v.turned, { width: W, height: H, left: (room.w - W) / 2, top: (room.h - H) / 2, transform: upright ? [{ rotate: `${side}deg` }] : [], paddingLeft: ends, paddingRight: ends, backgroundColor: look.room }]}>
      <View style={v.halves}>
        <View style={v.left}>
          {room.big ? null : <Mover style={StyleSheet.absoluteFill} />}
          <View style={v.name}><Txt size="lead" face="serifStrong" header>{m.name}</Txt><Txt size="small" soft>{`Set ${s.at.set + 1} of ${m.sets}${done.length ? `. Done: ${done.map((l) => l.reps).join(', ')}` : ''}`}</Txt></View>
        </View>
        <View style={v.right}>
          <View style={v.tools}><View style={st.fill}>{s.note ? <Undo small /> : <Txt size="small" soft>{rest ? `Rested ${rest}` : ''}</Txt>}</View>{upright ? <Btn testID="lq2-turn" kind="plain" label="Turn it over" onPress={() => setSide(side === 90 ? -90 : 90)} /> : null}<Stop /></View>
          <Arrive id={`${cue.id}${s.at.set}`} style={v.cue} slow><Txt testID="lq2-cue" size={room.low || room.big ? 'display' : 'poster'} color={look.deep}>{cue.short}</Txt></Arrive>
        </View>
      </View>
      <View style={v.bar}><RepsStepper style={v.dial} /><LoadStepper style={v.dial} /><Btn testID="lq2-log" label={`Log set ${s.at.set + 1}`} onPress={() => act({ type: 'log', now: Date.now() })} style={v.log} /></View>
    </View>
  );
}
const v = StyleSheet.create({
  space: { marginTop: 8 }, ways: { marginTop: 18, flex: 1 }, prop: { flex: 1, justifyContent: 'center', gap: 22 }, phone: { width: '100%', maxWidth: 330, alignSelf: 'center', aspectRatio: 2.05, borderWidth: 3, borderRadius: 24, flexDirection: 'row', alignItems: 'center', overflow: 'hidden' }, phoneMan: { flex: 0.8, alignSelf: 'stretch' }, phoneWords: { flex: 1, paddingRight: 14 },
  turned: { position: 'absolute', paddingTop: 16, paddingBottom: 16 }, halves: { flex: 1, flexDirection: 'row' }, left: { flex: 0.78 }, name: { position: 'absolute', left: 0, top: 4 }, right: { flex: 1 }, tools: { flexDirection: 'row', alignItems: 'center', minHeight: 48 }, cue: { flex: 1, justifyContent: 'center' }, bar: { flexDirection: 'row', gap: 12, marginTop: 10 }, dial: { flex: 1 }, log: { flex: 1.3, minHeight: 58 },
});
