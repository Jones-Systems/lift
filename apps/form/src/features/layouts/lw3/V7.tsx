// 7. Prop the phone up. One thing at a time, in type you can read from a few steps back. The whole screen is the button.
// Something extra: a view made for a phone that stands on the floor or a shelf while you lift.
import { useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { moveOf, WORKOUT } from './data';
import { c, gutter } from './look';
import { b, Btn, ChangeLine, DoneActions, DoneList, Link, Movement, restWords, Rise, Sheet, Stepper, T, Tools, useDone } from './parts';
import { current, minutesLeft, plural, restLeft, setNumber, setsLeft, useApi, weightText, inText } from './state';

export function V7() {
  const { s, act, now, top, bottom, height, width, large } = useApi(), [counting, setCounting] = useState(false), item = current(s), done = useDone(), left = restLeft(s, now), small = height < 780, n = setNumber(s);
  useEffect(() => { setCounting(false); }, [item.key, item.move, s.phase]);
  if (s.phase === 'start') return (
    <View style={b.fill}><ScrollView contentContainerStyle={{ flexGrow: 1, paddingHorizontal: gutter, paddingTop: top + 18 }}>
      <T v="hero" size={small ? 42 : 52} header>{WORKOUT.name}</T><T v="head" style={{ marginTop: 12 }}>{s.away ? `${plural(setsLeft(s), 'set')} left, about ${minutesLeft(s)} minutes` : `About ${minutesLeft(s)} minutes`}</T>
      <T style={{ marginTop: 18 }} size={20}>{s.items.map((i, k) => `${k === 0 ? i.name : inText(i.name)}, ${plural(i.sets, 'set')}`).join('. Then ')}.</T>
      <View style={{ flex: 1, minHeight: 130 }}><Movement tone={c.paper} control={false} style={b.fill} /></View>
      <T color={c.soft} style={b.center}>Stand the phone where you can see it.</T>
    </ScrollView><View style={[p.dock, { paddingBottom: bottom + 8 }]}><ChangeLine where={['time']}>{minutesLeft(s) > 20 ? <Link style={b.mid} label="Only have 20 minutes?" onPress={() => act({ type: 'fit', minutes: 20 })} /> : null}</ChangeLine><Btn testID="lw3-start" label={s.away ? 'Carry on' : 'Start this workout'} onPress={() => act({ type: 'start', now: Date.now() })} /></View></View>
  );
  if (s.phase === 'done') return <View style={b.fill}><ScrollView contentContainerStyle={{ paddingHorizontal: gutter, paddingTop: top + 18, paddingBottom: 20 }}><T v="hero" header>{done.title}</T><T v="head" style={{ marginTop: 10, marginBottom: 26 }}>{done.line}</T><DoneList /></ScrollView><DoneActions style={[p.dock, { paddingBottom: bottom + 8 }]} /></View>;
  const corner = <View style={[p.corner, { top: top + 4 }]}><Tools tone="#ffffffb8" /></View>;
  if (s.phase === 'rest') return (
    <View style={[b.fill, { backgroundColor: c.rest }]}>
      <Pressable testID="lw3-main" accessibilityRole="button" accessibilityLabel={n === 1 ? `Start ${inText(item.name)}` : `Start set ${n}`} onPress={() => act({ type: 'next' })} style={[p.full, { paddingTop: top + 74 }]}>
        <T v="head" size={26}>Rest</T><T v="hero" size={left > 0 ? (small ? 118 : 146) : 64} cap={1} testID="lw3-rest" style={{ letterSpacing: -3 }}>{restWords(left)}</T>
        <T v="head" size={26} style={{ marginTop: 14 }}>{n === 1 ? `Then ${inText(item.name)}` : `Then set ${n} of ${item.sets}`}</T><T size={22}>{`${item.reps} reps, ${weightText(item, s.draft.weight)}`}</T>
        <View style={b.fill} /><T v="strong">Tap anywhere when you’re ready</T>
      </Pressable>
      <View style={[p.dock, { paddingBottom: bottom + 8, paddingTop: 10 }]}><ChangeLine where={['log', 'order', 'movement', 'weight', 'time']}><Link color={c.ink} label="30 seconds more" icon="plus" onPress={() => act({ type: 'more-rest', now: Date.now() })} /></ChangeLine></View>
      {corner}<Sheet />
    </View>
  );
  if (counting) { const choices = [-2, -1, 0, 1, 2].map((d) => s.draft.reps + d).filter((r) => r > 0); return (
    <View style={b.fill}>
      <View style={{ paddingHorizontal: gutter, paddingTop: top + 74, flex: 1 }}>
        <Rise id="count"><T v="title" size={small ? 34 : 40} header>How many reps?</T></Rise>
        <ScrollView contentContainerStyle={{ flexGrow: 1, justifyContent: 'center', gap: small ? 0 : 8, alignItems: 'flex-start' }}>{choices.map((r) => <Pressable key={r} testID={`lw3-count-${r}`} accessibilityRole="button" accessibilityLabel={`Log ${r} reps`} onPress={() => act({ type: 'log-as', log: { ...s.draft, reps: r }, now: Date.now() })} style={({ pressed }) => [p.count, pressed && b.faded]}><T v="value" size={r === item.reps ? 60 : 38} cap={1.1} color={r === item.reps ? c.green : c.ink}>{r}</T>{r === item.reps ? <T color={c.soft}>as planned</T> : null}</Pressable>)}</ScrollView>
      </View>
      <View style={[p.dock, { paddingBottom: bottom + 8, gap: 10 }]}><T v="strong" color={c.soft}>With this weight</T><Stepper what="weight" size={56} /><Link label="Back to the set" icon="chevron-left" onPress={() => setCounting(false)} testID="lw3-back" /></View>
      {corner}<Sheet />
    </View>
  ); }
  return (
    <View style={b.fill}>
      <View style={[p.full, { paddingTop: top + 66 }]}>
        <Pressable testID="lw3-main" accessibilityRole="button" accessibilityLabel={`Set ${n} of ${inText(item.name)} is done`} onPress={() => setCounting(true)} style={StyleSheet.absoluteFill} />
        <View pointerEvents="none"><T v="hero" size={large ? 42 : item.name.length > 12 ? (small ? 42 : 48) : 56} header>{item.name}</T><T v="head" size={26} cap={1.4} style={{ marginTop: 8 }}>{`${s.draft.reps} reps, ${weightText(item, s.draft.weight)}`}</T><T size={22} color={c.soft}>{`Set ${n} of ${item.sets}`}</T></View>
        <View pointerEvents="none" style={[b.fill, { marginHorizontal: -gutter, width }]}><Movement tone={c.paper} control={false} style={b.fill} /></View>
        <View pointerEvents="none" style={{ gap: 8 }}><T v="head" size={small ? 24 : 28} cap={1.3} live testID="lw3-cue">{moveOf(item.move).cues[s.cue]}</T><T v="strong" cap={1.4} color={c.green}>Tap anywhere when the set is done</T></View>
      </View>
      <View style={[p.dock, { paddingBottom: bottom + 6 }]}><ChangeLine where={['log', 'weight', 'movement', 'order', 'time']}><View style={b.row}><Link label="Swap" testID="lw3-swap" onPress={() => act({ type: 'panel', to: 'swap', now })} /><Link label="Next cue" testID="lw3-next-cue" onPress={() => act({ type: 'cue', to: s.cue + 1 })} /><Link label="What’s left" testID="lw3-left" onPress={() => act({ type: 'panel', to: 'left', now })} /></View></ChangeLine></View>
      {corner}<Sheet />
    </View>
  );
}
const p = StyleSheet.create({ dock: { paddingHorizontal: gutter }, full: { flex: 1, paddingHorizontal: gutter }, corner: { position: 'absolute', right: 20 }, count: { minHeight: 62, minWidth: 200, flexDirection: 'row', alignItems: 'baseline', gap: 14 } });
