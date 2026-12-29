// 5. Read, then lift. Two full screens take turns. The paper one is for reading the cue and seeing the movement. The other is
// for the set itself: one calm tone, four words at most, readable from the floor, and the log under the thumb.
import { useMemo } from 'react';
import { StyleSheet, View } from 'react-native';
import type { Camera } from './figure/figureProps';
import { Arrive, Btn, Calm, LoadStepper, LookProvider, Mover, RepsStepper, Sets, st, Txt, Undo, Upper, useFlow, useLook, useRest } from './kit';
import { cueOf, moveOf, movesOf, planLine, type Cue } from './model';
import { EndPage, StartBar, Stop, useOpening, Ways } from './parts';

/** `cameraFor` lets a design look closer at the part of the body the cue is about. */
export function ReadThenLift({ cameraFor, sheet }: { cameraFor?: (cue: Cue) => Camera; /** The picture fills the screen and the words lie on a sheet of paper over it. */ sheet?: boolean }) {
  const { s, act, room } = useFlow(), look = useLook(), rest = useRest(), opening = useOpening(), m = moveOf(s), cue = cueOf(s), camera = useMemo(() => cameraFor?.(cue), [cameraFor, cue]);
  if (s.screen === 'done' || s.screen === 'later') return <EndPage />;
  const pad = { paddingTop: room.top + (room.low ? 6 : 18), paddingBottom: room.bottom, paddingHorizontal: room.side };
  if (s.screen !== 'work') {
    return (
      <View style={[st.fill, pad]}>
        <Upper>
        <Txt size="body" soft>{opening.time}</Txt>
        <Txt size={room.low || room.big ? 'display' : 'poster'} header style={v.space}>{opening.title}</Txt>
        {s.screen === 'resume' ? <Txt size="lead" soft style={v.space}>{opening.line}</Txt> : null}
        <Undo small />
        <View style={v.low}>{s.choosing ? <Ways /> : s.screen === 'resume' ? <View><Txt size="small" face="strong" soft>Your next cue</Txt><Txt size="cue" style={v.near}>{cue.lead}</Txt></View> : movesOf(s).map((one) => <View key={one.id} style={v.item}><Txt size="heading">{one.name}</Txt><Txt size="small" soft>{planLine(one)}</Txt></View>)}</View>
        </Upper>
        <StartBar style={v.space} begin={s.screen === 'open' ? 'Begin' : undefined} />
      </View>
    );
  }
  if (s.lifting) {
    return (
      <Calm><View style={[st.fill, pad, { backgroundColor: look.calm }]}>
        <View style={v.top}><Txt size="body" soft style={st.fill}>{`${m.name}, set ${s.at.set + 1} of ${m.sets}`}</Txt><Btn testID="lq2-read" kind="plain" label="Read again" onPress={() => act({ type: 'read' })} style={v.back} /></View>
        <View style={v.middle}><Txt testID="lq2-cue" size={room.low || room.big ? 'display' : 'poster'} header>{cue.short}</Txt></View>
        <View style={v.pad}>
          <View style={room.big ? v.pad : st.row}><RepsStepper tall style={room.big ? null : st.fill} /><LoadStepper tall style={room.big ? null : st.fill} /></View>
          <Btn testID="lq2-log" tall label={`Log set ${s.at.set + 1}`} onPress={() => act({ type: 'log', now: Date.now() })} />
        </View>
      </View></Calm>
    );
  }
  const words = (
    <>
      <Arrive id={`${cue.id}${s.at.set}`} slow>
        <Txt testID="lq2-cue" size={room.low ? 'cue' : 'title'} face="serifStrong">{cue.lead}</Txt>
        <Txt size="body" soft style={v.near}>{s.at.set === 0 ? m.setup : cue.more}</Txt>
      </Arrive>
      <Sets style={v.sets} />
    </>
  );
  const ready = <Btn testID="lq2-lift" tall label={`I am ready for set ${s.at.set + 1}`} note={s.at.set === 0 ? planLine(m) : undefined} onPress={() => act({ type: 'lift' })} />;
  const top = <View style={v.top}><View style={st.fill}><Txt size="lead" face="serifStrong" header>{m.name}</Txt>{rest ? <Txt size="small" soft>{`You have rested ${rest}`}</Txt> : null}</View><Stop /></View>;
  if (sheet) {
    return (
      <Calm><View style={[st.fill, { backgroundColor: look.calm }]}>
        <View style={[v.over, { paddingTop: pad.paddingTop, paddingHorizontal: room.side }]}>{top}<Undo small /></View>
        <View style={st.fill}>{room.big ? null : <Mover camera={camera} style={StyleSheet.absoluteFill} />}</View>
        <LookProvider value={look}><View style={[v.sheet, { backgroundColor: look.room, paddingHorizontal: room.side, paddingBottom: room.bottom }, room.big && v.sheetBig]}>{room.big ? <Upper>{words}</Upper> : words}{ready}</View></LookProvider>
      </View></Calm>
    );
  }
  return (
    <View style={[st.fill, pad]}>
      <Upper>
        {top}<Undo small />
        <View style={st.fill}>{room.big ? null : <Mover camera={camera ?? BIG} style={StyleSheet.absoluteFill} />}</View>
        {words}
      </Upper>
      {ready}
    </View>
  );
}
const BIG: Camera = { zoom: 1.2 };
export function V5() { return <ReadThenLift />; }

const v = StyleSheet.create({
  over: { position: 'absolute', left: 0, right: 0, top: 0, zIndex: 1 }, sheetBig: { flex: 4 }, sheet: { borderTopLeftRadius: 28, borderTopRightRadius: 28, paddingTop: 24 },
  item: { paddingVertical: 8 }, space: { marginTop: 12 }, near: { marginTop: 6 }, low: { flex: 1, justifyContent: 'flex-end', paddingBottom: 18 }, top: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 44 }, back: { marginRight: -8 }, middle: { flex: 1, justifyContent: 'center' }, pad: { gap: 12 }, sets: { marginTop: 18, marginBottom: 16 },
});
