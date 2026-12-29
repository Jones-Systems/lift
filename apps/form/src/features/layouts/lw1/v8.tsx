// 8. Design version of the numbers layout: porcelain. White on white, soft daylight, slim lettering, and a pale unmarked figure
// standing beside the numbers for as long as the set lasts. Buttons are long capsules pressed into the page.
import { useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { useLarge, CoachButton, Effort, Enter, Finish, Line, ListButton, Main, MoreRest, Movement, PauseButton, RestClock, s0, Sets, Stepper, SwapButton, T, Tap, Undo, useApi, useFlow } from './kit';
import { minutesLeft, target, TITLE, totalSets } from './model';
import { steel, useTheme, type Theme } from './theme';
import { Plates } from './v1';
import { radius, size, space, tone } from './tokens';

const soft = '0 1px 1px rgba(40,62,80,0.05), 0 14px 36px rgba(40,62,80,0.10)';
export const porcelain: Theme = {
  ...steel, id: 'porcelain', page: '#fcfdfe', rest: '#f3f7fa', surface: '#ffffff', sunken: '#f1f5f8', tint: '#e9f0f5', line: '#e0e8ee', ink: '#24333f', soft: '#566878', accent: '#386a8e',
  title: 'SchibstedGrotesk_500Medium', number: 'SchibstedGrotesk_400Regular', radius: 34, shadow: soft, stepper: 'capsule',
  look: { ...steel.look, sky: ['#fcfdfe', '#fcfdfe'], mat: '#e6edf2', matEdge: '#d5dfe7', top: tone.topPorcelain, trim: '#f4f7f9', shorts: '#9aabb8', shoe: '#b9c6d0', plate: '#a9bac6', plateInner: '#dce5eb' },
};

export function V8() {
  const { s, act, top, bottom, height } = useApi(), th = useTheme(), { it, cues, main, resting } = useFlow(), [cue, setCue] = useState(0), tight = useLarge(), small = height < 720 || tight, page = [st.page, { paddingTop: top, paddingBottom: bottom }], n = cue % cues.length;
  if (s.phase === 'done' || s.phase === 'saved') return <View style={page}><Finish /></View>;
  if (s.phase === 'start') return (
    <View style={page}>
      <View style={[s0.row8, st.hero, small && st.heroSmall]}><Movement controls="none" marks={false} style={st.half} /><View style={s0.fill}><T size={34} kind="title" accessibilityRole="header">{TITLE}</T><T size={56} kind="number">{minutesLeft(s)}</T><T size={17} color={th.soft}>{`minutes, ${totalSets(s)} sets`}</T></View></View>
      <ScrollView style={s0.fill} showsVerticalScrollIndicator={false}>{s.items.map((x, i) => <Line key={x.id} i={i} />)}</ScrollView>
      <Main label="Start workout" testID="lw1-start" onPress={() => act({ type: 'start', now: Date.now() })} />
    </View>
  );
  return (
    <View style={page}>
      <View style={s0.between}><PauseButton fill={th.sunken} /><View style={s0.row8}><ListButton fill={th.sunken} /><SwapButton fill={th.sunken} /><CoachButton fill={th.sunken} /></View></View>
      <View><T size={30} kind="title" accessibilityRole="header">{it.name}</T>{tight && height < 720 ? null : <T size={16} color={th.soft} style={s0.tab}>{`Set ${s.set} of ${it.sets} · ${target(it)}`}</T>}</View>
      <View style={st.body}>
        <Movement controls="foot" marks={false} style={st.half} bottom={small ? 44 : 50} />
        <View style={st.numbers}><Stepper field="reps" size={tight && height < 720 ? 46 : small ? 60 : 88} stacked /><Stepper field="kg" size={tight && height < 720 ? 46 : small ? 52 : 76} stacked /></View>
      </View>
      <View style={[st.words, small && st.wordsSmall, tight && (height < 720 ? st.wordsShort : st.wordsLarge), { backgroundColor: th.surface, borderRadius: th.radius, boxShadow: th.shadow }]}>
        {resting ? <Enter key="rest" style={st.rest}><RestClock size={small ? 40 : 52} /><MoreRest /></Enter>
          : <Tap label={`Cue ${n + 1}: ${cues[n]}. Tap for the next`} onPress={() => setCue(n + 1)} testID="lw1-cue" style={st.cue}><T size={small ? 19 : 22} kind="title" style={s0.fill}>{cues[n]}</T><View style={s0.row4}>{cues.map((c, i) => <View key={c} style={[st.dot, { backgroundColor: i === n ? th.accent : th.line }]} />)}</View></Tap>}
      </View>
      {small ? null : <View style={st.fixed}>{resting ? <Effort /> : <Sets compact />}</View>}
      <Undo quiet={<Plates />} />
      <Main label={main.label} icon={main.icon} onPress={main.press} />
    </View>
  );
}
const st = StyleSheet.create({
  page: { flex: 1, paddingHorizontal: space.s22, gap: space.s10 }, hero: { height: size.s300 }, heroSmall: { height: size.s210 }, half: { flex: 1, alignSelf: 'stretch', marginLeft: -space.s14 }, body: { flex: 1, flexDirection: 'row', gap: space.s6, minHeight: size.s200 }, numbers: { width: size.s158, justifyContent: 'space-evenly', gap: space.s2 },
  fixed: { height: size.s76, justifyContent: 'center' }, words: { height: size.s92 }, wordsSmall: { height: size.s78 }, wordsShort: { height: size.s108 }, wordsLarge: { height: size.s128 }, rest: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: space.s22, paddingVertical: space.s8 }, cue: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: space.s14, paddingHorizontal: space.s22, paddingVertical: space.s12 }, dot: { width: size.s8, height: size.s8, borderRadius: radius.s4 },
});
