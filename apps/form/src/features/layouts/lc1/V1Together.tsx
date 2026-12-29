// 1. The same session, together. Names stand under the movement each person is on; your own sets and log stay put below.
// Useful addition: a short session done at the same time, each at home, with no ranking and no camera.
import { useState } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import { nameOf, SLOTS, slotText, TOGETHER, type PersonId } from './data';
import { Figure } from './Figure';
import { Btn, c, Ease, HiddenNote, IconBtn, Mark, Panel, Pick, Screen, T, Undo, useBig, useCalm } from './kit';
import { useStore } from './store';

const PER = 2, ALL = TOGETHER.moves.length * PER;
export function V1() {
  const { s, act, open, visible } = useStore(), calm = useCalm(), big = useBig(), low = useWindowDimensions().height < 740;
  const [phase, setPhase] = useState<'before' | 'doing' | 'after'>('before'), [log, setLog] = useState<readonly number[]>([]), [change, setChange] = useState<number | null>(null), [play, setPlay] = useState(false);
  const n = log.length, at = Math.min(Math.floor(n / PER), TOGETHER.moves.length - 1), move = TOGETHER.moves[at], reps = change ?? move.reps, slot = s.slot ?? 'sat9', others = (SLOTS.find((x) => x.id === slot)?.free ?? []).filter(visible);
  // The others keep their own pace: one a little ahead, one a little behind.
  const placeOf = (p: PersonId) => (p === 'you' ? at : Math.max(0, Math.min(TOGETHER.moves.length - 1, Math.floor((n + (p === 'mei' ? -1 : 1)) / PER))));
  const add = () => { const next = [...log, reps]; setLog(next); setChange(null); setPlay(false); if (next.length === ALL) setPhase('after'); };
  const flags = <><Undo at="people" />{s.hidden.map((h) => <HiddenNote key={h} id={h} />)}</>;
  if (phase === 'before') return (
    <Screen title={`${slotText(slot)}, together`} note={`${TOGETHER.min} minutes, each at home`} pinned={<><Undo at="slot" /><Btn label="Start with them" id="start" onPress={() => setPhase('doing')} /><Btn tone="quiet" label="Another time" id="other-time" onPress={() => open('together')} /></>}>
      {flags}
      <View style={z.here}>{others.map((p) => <View key={p} style={z.person}><Mark id={p} size={low ? 52 : 64} /><T r="strong">{nameOf(p)}</T><T r="small" soft>{p === 'mei' ? 'On the way' : 'Ready'}</T></View>)}<View style={z.person}><Mark id="you" size={low ? 52 : 64} /><T r="strong">You</T><T r="small" soft>Here</T></View></View>
      <Panel style={z.list}><T r="head">{TOGETHER.name}</T>{TOGETHER.moves.map((m) => <View key={m.name} style={z.line}><T r="num" color={c.accent} style={z.count}>{m.reps}</T><View style={z.flex}><T r="strong">{m.name}</T><T r="small" soft>{PER} sets, bodyweight</T></View></View>)}</Panel>
      <T r="small" soft style={z.quiet}>They see which movement you are on. No camera, no numbers.</T>
    </Screen>
  );
  if (phase === 'after') return (
    <Screen title={n === ALL ? 'Done, together' : 'Stopped for today'} note={`${n} of ${ALL} sets`} pinned={<><Undo at="asked" /><Btn label="See the session again" tone="quiet" id="again" onPress={() => { setLog([]); setPhase('before'); }} />{n === ALL ? <Btn tone="bare" icon="undo-2" label="Take back the last set" id="undo-last" onPress={() => { setLog(log.slice(0, -1)); setPhase('doing'); }} /> : <Btn label="Carry on" id="carry-on" onPress={() => setPhase('doing')} />}</>}>
      {flags}
      <View style={z.big}><T r="huge" color={c.accentDown}>{log.reduce((a, b) => a + b, 0)}</T><T r="lead" soft>reps, all bodyweight</T></View>
      <T r="head" style={z.say}>Say something to them</T>
      {others.map((p) => <View key={p} style={z.after}><View style={z.line}><Mark id={p} /><View style={z.flex}><T r="strong">{nameOf(p)}</T><T r="small" soft>{p === 'mei' ? 'On the last movement' : 'Finished too'}</T></View><Btn small tone="quiet" label={s.notes[p] ? 'Sent' : 'Write'} a11y={`Write to ${nameOf(p)}`} disabled={!!s.notes[p]} id={`write-${p}`} onPress={() => open('note', p)} /><IconBtn icon="flag" label={`Report or hide ${nameOf(p)}`} id={`flag-${p}`} onPress={() => open('report', p)} /></View><Undo at={`note-${p}`} /></View>)}
      <T soft style={z.say}>Same time next week?</T>
      <View style={z.wrap}><Pick label="Sat 9:00" face={c.white} on={s.slot === 'sat9'} id="again-sat" onPress={() => act('slot', s.slot === 'sat9' ? 'Not this time' : 'You are in, Sat 9:00', { slot: s.slot === 'sat9' ? null : 'sat9' })} /><Pick label="Other times" face={c.white} on={false} id="again-other" onPress={() => open('together')} /></View><Undo at="slot" />
    </Screen>
  );
  return (
    <Screen title={move.name} note={move.cue} scroll={false} right={<Btn small tone="bare" label="Stop" id="stop" onPress={() => setPhase('after')} />} pinned={(
      <>
        <View style={z.sets}>{Array.from({ length: PER }, (_, i) => { const k = at * PER + i, done = log[k]; return <View key={i} style={[z.set, k === n && z.setNow]}><T r="small" soft>Set {i + 1}</T><T r="strong" color={k === n ? c.accentDown : c.ink}>{done ? `${done} done` : k === n ? 'Now' : 'Next'}</T></View>; })}
          <IconBtn icon="undo-2" label="Take back the last set" id="undo-set" tone="quiet" style={!n && z.off} onPress={() => { if (n) { setLog(log.slice(0, -1)); setChange(null); } }} /></View>
        <View style={z.keys}><IconBtn icon="minus" label="One rep less" id="less" tone="quiet" style={z.key} onPress={() => setChange(Math.max(1, reps - 1))} /><Btn label={`Log ${reps} reps`} id="log" style={z.flex} onPress={add} /><IconBtn icon="plus" label="One rep more" id="more" tone="quiet" style={z.key} onPress={() => setChange(Math.min(30, reps + 1))} /></View>
      </>
    )}>
      {flags}
      <View style={z.stops}>{TOGETHER.moves.map((m, i) => <View key={m.name} style={[z.stop, i === at && z.stopNow]}><T r="tab" color={i === at ? c.accentDown : c.soft} center lines={1}>{m.short}</T>
        <View style={z.names}>{([...others, 'you'] as PersonId[]).filter((p) => placeOf(p) === i).map((p) => <Ease key={p} style={[z.nameTag, p === 'you' && z.youTag]}><T r="smallStrong" most={1.1} color={p === 'you' ? c.onAccent : c.ink}>{nameOf(p)}</T></Ease>)}</View></View>)}</View>
      <View style={[z.stage, big && { minHeight: 300, flexShrink: 0 }]}>
        <Figure move={move.move} at={move.at} play={play} calm={calm} sky={[c.tint, c.tint]} floor={c.tintDeep} view={move.view} label={`3D figure, ${move.name.toLowerCase()}`} />
        <IconBtn icon={play ? 'pause' : 'play'} label={play ? 'Pause the movement' : 'Show the movement'} id="play" style={z.play} onPress={() => setPlay(!play)} />
      </View>
    </Screen>
  );
}
const z = StyleSheet.create({
  flex: { flex: 1, minWidth: 0 }, wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 8 }, off: { opacity: 0.35 }, here: { flexDirection: 'row', justifyContent: 'space-around', paddingTop: 10, paddingBottom: 18 }, person: { alignItems: 'center', gap: 4, minWidth: 90 }, list: { gap: 10 }, line: { flexDirection: 'row', alignItems: 'center', gap: 12 }, count: { minWidth: 56 }, quiet: { marginTop: 14, paddingHorizontal: 6 },
  big: { flexDirection: 'row', alignItems: 'center', gap: 14 }, say: { marginTop: 14, marginBottom: 4 }, after: { paddingVertical: 6 },
  stops: { flexDirection: 'row', gap: 6 }, stop: { flex: 1, minHeight: 124, borderRadius: 22, paddingTop: 10, paddingHorizontal: 4 }, stopNow: { backgroundColor: c.tint }, names: { gap: 3, alignItems: 'center', marginTop: 6 }, nameTag: { borderRadius: 14, paddingHorizontal: 12, paddingVertical: 3, backgroundColor: c.tintDeep }, youTag: { backgroundColor: c.accent },
  stage: { flex: 1, minHeight: 130, borderRadius: 30, overflow: 'hidden', backgroundColor: c.tint, marginTop: 6 }, play: { position: 'absolute', right: 10, bottom: 10, backgroundColor: c.white },
  sets: { flexDirection: 'row', alignItems: 'center', gap: 8 }, set: { flex: 1, borderRadius: 20, paddingVertical: 6, paddingHorizontal: 16, backgroundColor: c.tint }, setNow: { backgroundColor: c.accentTint }, keys: { flexDirection: 'row', gap: 10, alignItems: 'center' }, key: { width: 60, height: 54, borderRadius: 27 },
});
