// 2. Reps left, weight right. The movement fills the screen from top to bottom, and each hand has its own control beside it.
import { ScrollView, StyleSheet, View } from 'react-native';
import { moveOf, WORKOUT } from './data';
import { c, gutter } from './look';
import { b, Btn, ChangeLine, DoneActions, DoneList, Link, MainBtn, MoreRest, Movement, restWords, Rise, Sheet, Stepper, T, Tools, useDone } from './parts';
import { current, minutesLeft, planText, plural, restLeft, setNumber, setsLeft, useApi, inText, listText } from './state';
import { Still } from './Still';

export function V2() {
  const { s, act, now, top, bottom, width, height, large } = useApi(), item = current(s), done = useDone(), small = height < 780, left = restLeft(s, now), resting = s.phase === 'rest';
  if (s.phase === 'start') { const card = width - 92; return (
    <View style={[b.fill, { backgroundColor: c.mist, paddingTop: top + 10 }]}>
      <View style={{ paddingHorizontal: gutter }}><T v="title" header>{WORKOUT.name}</T><T color={c.soft}>{s.away ? `${plural(setsLeft(s), 'set')} left, about ${minutesLeft(s)} minutes` : `${plural(s.items.length, 'movement')}, about ${minutesLeft(s)} minutes`}</T><T style={{ marginTop: 10 }}>{listText(s.items)}</T></View>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} snapToInterval={card} decelerationRate="fast" style={b.fill} contentContainerStyle={{ paddingHorizontal: gutter }} accessibilityLabel="Movements, in order">
        {s.items.map((i, k) => <View key={i.key} style={{ width: card, paddingRight: 20, paddingVertical: 12 }}><Still move={i.move} style={b.fill} label={i.name} /><T v="head" size={24} style={{ marginTop: 6 }}>{`${k + 1}. ${i.name}`}</T><T color={c.soft}>{planText(i)}</T></View>)}
      </ScrollView>
      <View style={[p.dock, { paddingBottom: bottom + 8 }]}><ChangeLine where={['time']}>{minutesLeft(s) > 20 ? <Link label="Only have 20 minutes?" onPress={() => act({ type: 'fit', minutes: 20 })} /> : null}</ChangeLine><Btn testID="lw3-start" label={s.away ? 'Carry on' : 'Start this workout'} onPress={() => act({ type: 'start', now: Date.now() })} /></View>
    </View>
  ); }
  if (s.phase === 'done') return (
    <View style={[b.fill, { backgroundColor: c.mist }]}><ScrollView contentContainerStyle={{ paddingTop: top + 16, paddingHorizontal: gutter, paddingBottom: 20 }}><T v="title" header>{done.title}</T><T color={c.soft} style={{ marginBottom: 24 }}>{done.line}</T><DoneList /></ScrollView><DoneActions style={[p.dock, { paddingBottom: bottom + 8 }]} /></View>
  );
  return (
    <View style={[b.fill, { backgroundColor: c.mist }]}>
      <View style={StyleSheet.absoluteFill}><Movement tone={c.mist} control={false} style={{ position: 'absolute', left: small ? 30 : 0, right: small ? 30 : 0, top: top + 62, bottom: bottom + (large ? 284 : small ? 200 : 232) }} zoom={0.9} /></View>
      <View style={[p.head, { paddingTop: top + 6 }]} pointerEvents="box-none">
        <View style={b.fill} pointerEvents="none">{resting ? <Rise id="r" from="none"><T v="strong" color={c.soft}>{setNumber(s) === 1 ? `Rest, then ${inText(item.name)}` : `Rest, then set ${setNumber(s)} of ${item.sets}`}</T><View style={b.clock}><T v="title" size={left > 0 ? 46 : 28} testID="lw3-rest">{restWords(left)}</T><MoreRest tone="#ffffffc7" /></View></Rise> : <><T v="title" size={29} header>{item.name}</T><T color={c.soft}>{`Set ${setNumber(s)} of ${item.sets}`}</T></>}</View><Tools tone="#ffffffc7" />
      </View>
      <View style={[p.rail, { left: 10, bottom: bottom + (large ? 248 : 196) }]}><Stepper what="reps" dir="col" tone={c.white} size={58} valueSize={34} /></View>
      <View style={[p.rail, { right: 10, bottom: bottom + (large ? 248 : 196) }]}><Stepper what="weight" dir="col" tone={c.white} size={58} valueSize={34} /></View>
      <View style={b.fill} pointerEvents="none" />
      <View style={[p.dock, { paddingBottom: bottom + 8 }]}>
        <T v="strong" cap={1.6} live style={[b.center, { minHeight: 26 }]} testID="lw3-cue">{moveOf(item.move).cues[s.cue]}</T>
        <ChangeLine where={['log', 'weight', 'movement', 'order', 'time']}><View style={b.row}><Link label="Swap" testID="lw3-swap" onPress={() => act({ type: 'panel', to: 'swap', now })} /><Link label="Next cue" testID="lw3-next-cue" onPress={() => act({ type: 'cue', to: s.cue + 1 })} /><Link label={`${plural(setsLeft(s), 'set')} left`} testID="lw3-left" onPress={() => act({ type: 'panel', to: 'left', now })} /></View></ChangeLine>
        <MainBtn />
      </View>
      <Sheet />
    </View>
  );
}
const p = StyleSheet.create({ head: { flexDirection: 'row', alignItems: 'flex-start', paddingHorizontal: gutter, minHeight: 80 }, dock: { paddingHorizontal: gutter, gap: 6 }, rail: { position: 'absolute', width: 92, alignItems: 'center' } });
