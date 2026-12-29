// 9. Two still moments. The second layout on white paper: the movement is shown as its start and its far end, held still,
// and only moves when asked. Controls are one raised piece at each edge. A rest is a calm colour that rises as time passes.
import { useEffect, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { moveOf, REST_SECONDS, WORKOUT } from './data';
import { c, gutter, lift } from './look';
import { b, Btn, ChangeLine, DoneActions, DoneList, Link, MainBtn, MoreRest, Movement, restWords, Rise, Sheet, Stepper, T, Tools, useDone } from './parts';
import { current, minutesLeft, planText, plural, restLeft, setNumber, setsLeft, useApi, inText } from './state';
import { Still } from './Still';

export function V9() {
  const { s, act, now, top, bottom, height, calm } = useApi(), [moving, setMoving] = useState(false), item = current(s), done = useDone(), left = restLeft(s, now), resting = s.phase === 'rest', small = height < 780, cues = moveOf(item.move).cues;
  useEffect(() => { setMoving(false); }, [item.move, s.phase]);
  if (s.phase === 'start') return (
    <View style={[b.fill, { backgroundColor: c.white }]}><ScrollView contentContainerStyle={{ paddingTop: top + 18, paddingBottom: 16 }}>
      <View style={{ paddingHorizontal: gutter }}><T v="title" header>{WORKOUT.name}</T><T color={c.soft}>{`${plural(setsLeft(s), 'set')}${s.away ? ' left' : ''}, about ${minutesLeft(s)} minutes`}</T></View>
      <View style={{ marginTop: 10 }}>{s.items.map((i, k) => <View key={i.key} style={[p.row, k % 2 === 1 && { flexDirection: 'row-reverse' }]}><View style={{ flexDirection: 'row' }}><Still move={i.move} moment="start" style={{ width: small ? 74 : 92, height: small ? 82 : 104, opacity: 0.45 }} /><Still move={i.move} style={{ width: small ? 74 : 92, height: small ? 82 : 104, marginLeft: -26 }} /></View><View style={b.fill}><T v="strong" style={k % 2 === 1 && { textAlign: 'right' }}>{i.name}</T><T v="small" color={c.soft} style={k % 2 === 1 && { textAlign: 'right' }}>{planText(i)}</T></View></View>)}</View>
    </ScrollView><View style={[p.dock, { paddingBottom: bottom + 8 }]}><ChangeLine where={['time']}>{minutesLeft(s) > 20 ? <Link label="Only have 20 minutes?" onPress={() => act({ type: 'fit', minutes: 20 })} /> : null}</ChangeLine><Btn testID="lw3-start" label={s.away ? 'Carry on' : 'Start this workout'} onPress={() => act({ type: 'start', now: Date.now() })} /></View></View>
  );
  if (s.phase === 'done') return <View style={[b.fill, { backgroundColor: c.white }]}><ScrollView contentContainerStyle={{ paddingHorizontal: gutter, paddingTop: top + 18, paddingBottom: 20 }}><T v="title" header>{done.title}</T><T color={c.soft} style={{ marginBottom: 24 }}>{done.line}</T><DoneList /></ScrollView><DoneActions style={[p.dock, { paddingBottom: bottom + 8 }]} /></View>;
  const risen = resting ? height * Math.min(1, 1 - left / REST_SECONDS) : 0;
  return (
    <View style={[b.fill, { backgroundColor: c.white }]}>
      {resting ? <View pointerEvents="none" style={[p.rise, { height: risen }, calm ? null : ({ transitionProperty: 'height', transitionDuration: '500ms', transitionTimingFunction: 'linear' } as object)]} /> : null}
      <View style={[p.head, { paddingTop: top + 6 }]}><View style={b.fill}>{resting ? <Rise id="r" from="none"><View style={b.clock}><T v="title" size={left > 0 ? 54 : 30} testID="lw3-rest">{restWords(left)}</T><MoreRest /></View><T>{setNumber(s) === 1 ? `Rest, then ${inText(item.name)}` : `Rest, then set ${setNumber(s)} of ${item.sets}`}</T></Rise> : <><T v="title" size={30} header>{item.name}</T><T color={c.soft}>{`Set ${setNumber(s)} of ${item.sets}`}</T></>}</View><Tools tone="#ffffff00" /></View>
      <View style={b.fill}>
        {moving ? <Movement tone={c.white} control={false} style={b.fill} /> : <View style={p.pair} accessible accessibilityRole="image" accessibilityLabel={`${item.name}: the start, and halfway`}>
          {(['start', 'far'] as const).map((m) => <View key={m} style={b.fill}><Still move={item.move} moment={m} style={[b.fill, { marginHorizontal: -8 }]} /><T v="small" cap={1.3} color={resting ? c.ink : c.soft} style={b.center}>{m === 'start' ? 'Start' : 'Halfway'}</T></View>)}
        </View>}
      </View>
      <View style={p.between}>
        <View style={p.edge}><Stepper what="reps" dir="col" tone={c.white} size={56} valueSize={31} /></View>
        <View style={p.say}><Rise id={`${item.move}${s.cue}`} from="none"><T v="head" size={small ? 21 : 25} cap={1.2} live style={b.center} testID="lw3-cue">{cues[s.cue]}</T></Rise><Link label="Next cue" testID="lw3-next-cue" style={b.mid} onPress={() => act({ type: 'cue', to: s.cue + 1 })} /></View>
        <View style={p.edge}><Stepper what="weight" dir="col" tone={c.white} size={56} valueSize={31} /></View>
      </View>
      <View style={[p.dock, { paddingBottom: bottom + 8, gap: 6 }]}>
        <ChangeLine where={['log', 'weight', 'movement', 'order', 'time']}><View style={b.row}><Link label="Swap" testID="lw3-swap" onPress={() => act({ type: 'panel', to: 'swap', now })} /><Link label={moving ? 'Hold it still' : 'Show it moving'} testID="lw3-play" onPress={() => setMoving(!moving)} /><Link label={`${setsLeft(s)} left`} testID="lw3-left" onPress={() => act({ type: 'panel', to: 'left', now })} /></View></ChangeLine>
        <MainBtn />
      </View>
      <Sheet tone={c.white} />
    </View>
  );
}
const p = StyleSheet.create({ head: { flexDirection: 'row', alignItems: 'flex-start', paddingHorizontal: gutter, minHeight: 80 }, dock: { paddingHorizontal: gutter }, row: { flexDirection: 'row', alignItems: 'center', gap: 14, paddingHorizontal: gutter }, pair: { flex: 1, flexDirection: 'row', paddingHorizontal: 8 }, between: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 12, gap: 10, marginTop: 10, marginBottom: 6 }, say: { flex: 1, minHeight: 130, justifyContent: 'center' }, edge: { width: 84, alignItems: 'center', paddingVertical: 10, borderRadius: 42, backgroundColor: c.white, boxShadow: lift }, rise: { position: 'absolute', left: 0, right: 0, bottom: 0, backgroundColor: c.rest } });
