// 8. Cues on soft light. The first layout, treated as light: no frames, a page that fades from paper into blue-grey, light
// lettering, a body that stands large in the same light, and a frosted panel for the log. Resting fills the screen.
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View, type ViewStyle } from 'react-native';
import { moveOf, WORKOUT } from './data';
import { c, font, gutter } from './look';
import { b, Btn, ChangeLine, DoneActions, DoneList, Link, MainBtn, MoreRest, Movement, restWords, Rise, Sheet, Stepper, T, Tools, useDone } from './parts';
import { current, minutesLeft, planText, plural, restLeft, setNumber, setsLeft, useApi, inText } from './state';

const light = { backgroundImage: `linear-gradient(180deg, ${c.paper} 0%, ${c.mist} 24%, ${c.mist} 100%)` } as unknown as ViewStyle;
const frost = { backgroundColor: '#ffffffb3', backdropFilter: 'blur(22px)' } as unknown as ViewStyle;
const thin = { fontFamily: font.regular, letterSpacing: -0.8 } as const;

export function V8() {
  const { s, act, now, top, bottom, height, large } = useApi(), [wide, setWide] = useState(false), item = current(s), cues = moveOf(item.move).cues, done = useDone(), left = restLeft(s, now), resting = s.phase === 'rest', small = height < 780;
  if (s.phase === 'start' || s.phase === 'done') { const end = s.phase === 'done'; return (
    <View style={[b.fill, { backgroundColor: c.mist }, light]}>
      <ScrollView contentContainerStyle={{ paddingHorizontal: gutter, paddingTop: top + 22, paddingBottom: 20 }}>
        <T v="title" size={small ? 40 : 48} header style={thin}>{end ? done.title : WORKOUT.name}</T><T style={{ marginTop: 10 }}>{end ? done.line : `${s.away ? `${plural(setsLeft(s), 'set')} left, about` : 'About'} ${minutesLeft(s)} minutes`}</T>
        <View style={[p.panel, frost, { marginTop: small ? 18 : 34 }]}>{end ? <DoneList /> : s.items.map((i, k) => <View key={i.key} style={{ marginTop: k ? (small ? 10 : 18) : 0 }}><T v="strong" size={20}>{i.name}</T><T v="small" color={c.soft}>{planText(i)}</T></View>)}</View>
      </ScrollView>
      <View style={[p.dock, { paddingBottom: bottom + 10 }]}>{end ? <DoneActions /> : <><ChangeLine where={['time']}>{minutesLeft(s) > 20 ? <Link label="Only have 20 minutes?" onPress={() => act({ type: 'fit', minutes: 20 })} /> : null}</ChangeLine><Btn testID="lw3-start" label={s.away ? 'Carry on' : 'Start this workout'} onPress={() => act({ type: 'start', now: Date.now() })} /></>}</View>
    </View>
  ); }
  const tone = resting ? c.rest : c.mist;
  return (
    <View style={[b.fill, { backgroundColor: tone }, resting ? null : light]}>
      <View style={[p.head, { paddingTop: top + 4 }]}><View style={b.fill}><T v="strong" header>{item.name}</T><T v="small">{`Set ${setNumber(s)} of ${item.sets}`}</T></View><Tools tone="#ffffff9e" /></View>
      <View style={b.fill}>
        <View style={{ position: 'absolute', left: wide ? 0 : 40, right: wide ? 0 : -60, bottom: 0, top: wide ? 0 : small ? 92 : 128 }}><Movement tone={tone} control={false} style={b.fill} zoom={wide ? 1 : 1.08} /></View>
        <View pointerEvents="box-none" style={{ paddingHorizontal: gutter, paddingTop: small ? 6 : 14 }}>
          {resting ? <Rise id="r" from="none"><View style={b.clock}><T v="title" size={left > 0 ? 88 : 42} cap={1} style={thin} testID="lw3-rest">{restWords(left)}</T><MoreRest tone="#ffffff9e" /></View><T v="strong">{setNumber(s) === 1 ? `Rest, then ${inText(item.name)}` : `Rest, then set ${setNumber(s)}`}</T></Rise>
            : <Pressable testID="lw3-next-cue" accessibilityRole="button" accessibilityHint="Shows the next cue" onPress={() => act({ type: 'cue', to: s.cue + 1 })}><Rise id={`${item.move}${s.cue}`} from="right"><T v="title" size={wide ? 24 : small ? 36 : 43} style={thin} live testID="lw3-cue">{cues[s.cue]}</T></Rise></Pressable>}
        </View>
      </View>
      <View style={[p.log, frost, { marginBottom: bottom + 4 }]}>
        <ChangeLine where={['log', 'weight', 'movement', 'order', 'time']}><View style={b.row}><Link label="Swap" testID="lw3-swap" onPress={() => act({ type: 'panel', to: 'swap', now })} /><Link label={wide ? 'Larger words' : 'Larger movement'} testID="lw3-grow" onPress={() => setWide(!wide)} />{large ? null : <Link label={`${setsLeft(s)} left`} testID="lw3-left" onPress={() => act({ type: 'panel', to: 'left', now })} />}</View></ChangeLine>
        <View style={p.pair}><Stepper what="reps" style={b.fill} size={48} tone={c.white} /><Stepper what="weight" style={b.fill} size={48} tone={c.white} /></View><MainBtn />
      </View>
      <Sheet tone="#f4f8f8" />
    </View>
  );
}
const p = StyleSheet.create({ head: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: gutter }, dock: { paddingHorizontal: gutter, gap: 4 }, panel: { borderRadius: 30, padding: 24 }, log: { marginHorizontal: 10, borderRadius: 34, paddingHorizontal: 16, paddingBottom: 14, paddingTop: 4, gap: 10 }, pair: { flexDirection: 'row', gap: 16 } });
