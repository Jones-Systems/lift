// 1. One cue at a time. The cue is the largest thing on the screen; the movement waits small beside it and can grow.
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { WORKOUT } from './data';
import { c, gutter } from './look';
import { b, Btn, ChangeLine, DoneActions, DoneList, IconBtn, Link, MainBtn, Movement, restWords, Rise, Sheet, Stepper, T, Tools, useDone } from './parts';
import { current, minutesLeft, planText, plural, restLeft, setNumber, setsLeft, useApi, inText } from './state';
import { moveOf } from './data';

export function V1() {
  const { s, act, now, top, bottom, large, height } = useApi(), [grown, setGrown] = useState(false), item = current(s), cues = moveOf(item.move).cues, done = useDone(), small = height < 780;
  if (s.phase === 'start') return (
    <View style={b.fill}>
      <ScrollView contentContainerStyle={[p.start, { paddingTop: top + 18 }]}>
        <T v="title" header>{WORKOUT.name}</T>
        <T color={c.soft} style={{ marginTop: 6 }}>{s.away ? `You stopped part way. ${plural(setsLeft(s), 'set')} left, about ${minutesLeft(s)} minutes.` : `About ${minutesLeft(s)} minutes, ${plural(s.items.length, 'movement')}.`}</T>
        <View style={{ marginTop: small ? 18 : 34, gap: small ? 12 : 20 }}>{s.items.map((i, k) => <Rise key={i.key} id={k}><T v="head" size={24}>{i.name}</T><T color={c.soft}>{planText(i)}</T></Rise>)}</View>
        <ChangeLine where={['time']} style={{ marginTop: 14 }}>{minutesLeft(s) > 20 ? <Link label="Only have 20 minutes?" onPress={() => act({ type: 'fit', minutes: 20 })} /> : null}</ChangeLine>
      </ScrollView>
      <View style={[p.dock, { paddingBottom: bottom + 10 }]}><Btn testID="lw3-start" label={s.away ? 'Carry on' : 'Start this workout'} onPress={() => act({ type: 'start', now: Date.now() })} /></View>
    </View>
  );
  if (s.phase === 'done') return (
    <View style={b.fill}><ScrollView contentContainerStyle={[p.start, { paddingTop: top + 18 }]}><T v="hero" header>{done.title}</T><T style={{ marginTop: 10, marginBottom: 26 }} color={c.soft}>{done.line}</T><DoneList /></ScrollView><View style={[p.dock, { paddingBottom: bottom + 10 }]}><DoneActions /></View></View>
  );
  const resting = s.phase === 'rest', left = restLeft(s, now);
  return (
    <View style={b.fill}>
      <View style={[p.head, { paddingTop: top + 4 }]}>
        <View style={b.fill}><T v="strong" header>{item.name}</T><T v="small" color={c.soft}>{`Set ${setNumber(s)} of ${item.sets}`}</T></View><Tools />
      </View>
      <View style={b.fill}>
        {grown && !resting ? (
          <View style={b.fill}><Movement style={b.fill} tone={c.paper} corner="left" /><View style={p.caption}><T v="strong" style={b.center}>{cues[s.cue]}</T></View><IconBtn icon="x" label="Make the movement small" testID="lw3-shrink" tone={c.wash} onPress={() => setGrown(false)} style={p.shrink} /></View>
        ) : (
          <ScrollView contentContainerStyle={p.words}>
            {resting ? <Rise id="rest"><T v="strong" color={c.soft}>Rest</T><T v="hero" size={left > 0 ? 84 : 44} testID="lw3-rest">{restWords(left)}</T><T style={{ marginTop: 8 }}>{setNumber(s) === 1 ? `Next is ${inText(item.name)}.` : `Then set ${setNumber(s)} of ${item.sets}.`}</T>{left > 0 ? <Link label="30 seconds more" icon="plus" onPress={() => act({ type: 'more-rest', now: Date.now() })} /> : null}</Rise>
              : <Rise id={`${item.move}${s.cue}`} from="right"><T v="hero" size={large ? 42 : small ? 40 : 60} live testID="lw3-cue">{cues[s.cue]}</T></Rise>}
          </ScrollView>
        )}
        {resting ? null : (
          <View style={p.under}>
            <View style={p.turn}><IconBtn icon="chevron-left" label="Cue before" onPress={() => act({ type: 'cue', to: s.cue - 1 })} /><IconBtn icon="chevron-right" label="Next cue" testID="lw3-next-cue" onPress={() => act({ type: 'cue', to: s.cue + 1 })} /><T v="small" cap={1.3} color={c.soft}>{`Cue ${s.cue + 1} of 3`}</T></View>
            {grown ? null : <Pressable accessibilityRole="button" accessibilityLabel="Make the movement larger" testID="lw3-grow" onPress={() => setGrown(true)} style={p.window}><View pointerEvents="none" style={b.fill}><Movement style={b.fill} control={false} tone={c.mist} /></View></Pressable>}
          </View>
        )}
      </View>
      <View style={[p.dock, { paddingBottom: bottom + 6 }]}>
        <ChangeLine where={['log', 'weight', 'movement', 'order', 'time']}><View style={b.row}><Link label="Swap" onPress={() => act({ type: 'panel', to: 'swap', now })} testID="lw3-swap" /><Link label={`${plural(setsLeft(s), 'set')} left`} onPress={() => act({ type: 'panel', to: 'left', now })} testID="lw3-left" /></View></ChangeLine>
        <View style={[p.pair, large && { gap: 16 }]}><Stepper what="reps" style={b.fill} size={48} /><Stepper what="weight" style={b.fill} size={48} /></View>
        <MainBtn />
      </View>
      <Sheet />
    </View>
  );
}
const p = StyleSheet.create({
  start: { paddingHorizontal: gutter, paddingBottom: 24 }, dock: { paddingHorizontal: gutter, paddingTop: 6, gap: 10 }, head: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: gutter },
  words: { flexGrow: 1, justifyContent: 'center', paddingHorizontal: gutter, paddingVertical: 12 }, under: { flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between', paddingHorizontal: gutter, minHeight: 56 }, turn: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  window: { width: 148, height: 148, borderRadius: 40, overflow: 'hidden' }, caption: { paddingHorizontal: gutter, paddingVertical: 8, alignItems: 'center' }, shrink: { position: 'absolute', top: 8, right: 20 }, pair: { flexDirection: 'row', gap: 16 },
});
