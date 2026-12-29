// 10. Design version of the stage layout: instrument. The figure stands in clear light with its working muscles in the one accent, and
// two fine scales run up the edges of the screen, reps on the left and weight on the right. Slim lettering, frosted panels.
import { useMemo, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import { useLarge, CoachButton, Enter, Finish, Line, ListButton, Main, MoreRest, Movement, muscles, PauseButton, Round, s0, Sets, SwapButton, T, Tap, Undo, useApi, useFlow } from './kit';
import { clock, minutesLeft, target, TITLE, totalSets } from './model';
import { steel, useTheme, type Theme } from './theme';
import { at, radius, size, space, tone } from './tokens';

export const instrument: Theme = {
  ...steel, id: 'instrument', page: '#e9f0f5', surface: '#ffffff', sunken: '#e4ecf2', tint: '#d7e4ee', accent: '#1d5f94', soft: '#465b6d', title: 'BarlowSemiCondensed600', number: 'BarlowSemiCondensed600', radius: 22, button: 29,
  look: { ...steel.look, sky: ['#f7fafc', '#dde8f0'], mat: '#c9d7e2', matEdge: '#aabdcb', top: tone.topInstrument, trim: '#dfe7ed', shorts: '#4b5f71', main: ['#8dbbe0', '#3b86c0', '#0f5f9f'], help: ['#c5dcec', '#9dc1da', '#78a5c4'] },
};
const TICK = 13;
/** A fine upright scale. Slide it, or use the plus and minus at its ends. The number beside the pointer is the one that counts. */
function Scale({ field, high, side }: { field: 'reps' | 'kg'; high: number; side: 'left' | 'right' }) {
  const { s, act } = useApi(), th = useTheme(), it = s.items[s.at], value = field === 'reps' ? s.reps : s.kg, step = field === 'reps' ? 1 : it.step, half = Math.floor((high / 2 - 34) / TICK), align = side === 'left' ? 'flex-start' as const : 'flex-end' as const;
  const slide = useMemo(() => { let from = 0; return Gesture.Pan().runOnJS(true).activeOffsetY([-6, 6]).onBegin(() => { from = 0; }).onUpdate((e) => { const n = Math.round(e.translationY / TICK); if (n !== from) { act({ type: field, by: n - from }); from = n; } }); }, [act, field]);
  if (value === null) return <View style={[st.scale, { alignItems: align, justifyContent: 'center' }]}><T size={18} kind="strong">Bodyweight</T></View>;
  const floor = field === 'reps' ? 0 : it.bar ? 20 : 0;
  return (
    <View style={[st.scale, { alignItems: align }]}>
      <Round icon="plus" size={48} color={th.accent} label={field === 'reps' ? 'More reps' : 'More weight'} testID={`lw1-${field}-more`} onPress={() => act({ type: field, by: 1 })} />
      <GestureDetector gesture={slide}><View style={[st.ticks, { height: high - 112, alignItems: align }]} accessibilityRole="adjustable" accessibilityLabel={field === 'reps' ? 'Reps' : 'Weight in kilos'} accessibilityValue={{ text: String(value) }}>
        <View style={{ alignItems: align }}>{Array.from({ length: half }, (_, i) => half - i).map((k) => <View key={k} style={st.tick}><View style={{ width: Math.round((value + k * step) / step) % 5 === 0 ? 22 : 12, height: size.s2, borderRadius: radius.s1, backgroundColor: th.ink, opacity: 0.36 * (1 - k / (half + 1)) + 0.06 }} /></View>)}</View>
        <View style={[st.value, side === 'right' && st.valueRight]}><View style={[st.pointer, { backgroundColor: th.accent }]} /><View style={st.plate}><T size={48} kind="number" testID={`lw1-${field}`} style={side === 'right' && st.end}>{value}</T><T size={16} color={th.soft} style={[st.unit, side === 'right' && st.end]}>{field === 'reps' ? 'reps' : it.each ? 'kg each' : 'kg'}</T></View></View>
        <View style={{ alignItems: align }}>{Array.from({ length: half }, (_, i) => i + 1).map((k) => <View key={k} style={st.tick}><View style={{ width: Math.round((value - k * step) / step) % 5 === 0 ? 22 : 12, height: size.s2, borderRadius: radius.s1, backgroundColor: th.ink, opacity: value - k * step < floor ? 0 : 0.36 * (1 - k / (half + 1)) + 0.06 }} /></View>)}</View>
      </View></GestureDetector>
      <Round icon="minus" size={48} color={th.accent} label={field === 'reps' ? 'Fewer reps' : 'Less weight'} testID={`lw1-${field}-less`} onPress={() => act({ type: field, by: -1 })} />
    </View>
  );
}

export function V10() {
  const { s, act, top, bottom, height } = useApi(), th = useTheme(), { it, cues, main, resting, left } = useFlow(), [cue, setCue] = useState(0), large = useLarge(), small = height < 720 || large, n = cue % cues.length;
  if (s.phase === 'done' || s.phase === 'saved') return <View style={[s0.fill, st.pad, { paddingTop: top, paddingBottom: bottom }]}><Finish /></View>;
  if (s.phase === 'start') return (
    <View style={s0.fill}>
      <Movement style={StyleSheet.absoluteFill} controls="none" top={top + 60} bottom={height * (small ? 0.63 : 0.56)} />
      <View style={[st.title, { top: top + 6 }]}><T size={40} kind="title" accessibilityRole="header">{TITLE}</T><T size={17} color={th.soft} style={s0.tab}>{`${totalSets(s)} sets   ${minutesLeft(s)} min`}</T></View>
      <View style={[st.low, st.frost, { bottom, height: height * (small ? 0.62 : 0.55) - bottom }]}><ScrollView style={s0.fill} showsVerticalScrollIndicator={false}>{s.items.map((x, i) => <Line key={x.id} i={i} />)}</ScrollView><Main label="Start workout" testID="lw1-start" onPress={() => act({ type: 'start', now: Date.now() })} /></View>
    </View>
  );
  const foot = large ? 312 : small ? 236 : 262, head = top + (small ? 56 : 118), high = height - head - foot - bottom - 6;
  return (
    <View style={s0.fill}>
      <Movement style={StyleSheet.absoluteFill} controls="none" top={head} bottom={foot + bottom + 4} near={0.6} />
      <View style={[st.bar, { top }]}><PauseButton /><View style={s0.row8}><ListButton /><SwapButton /><CoachButton /></View></View>
      {small ? null : <View style={[st.title, { top: top + 54 }]} pointerEvents="none"><T size={30} kind="title">{it.name}</T><T size={16} color={th.soft} numberOfLines={1}>{muscles(it)}</T></View>}
      <View style={[st.scales, { top: head, height: high }]} pointerEvents="box-none"><Scale field="reps" high={high} side="left" /><Scale field="kg" high={high} side="right" /></View>
      <View style={[st.low, st.frost, { bottom, height: foot }]}>
        <View style={s0.between}><T size={small ? 19 : 17} kind="strong" style={[s0.tab, s0.shrink]} accessibilityRole="header">{`${small ? `${it.name}, set` : 'Set'} ${s.set} of ${it.sets}`}</T>{small ? null : <T size={16} color={th.soft} style={s0.tab}>{target(it)}</T>}</View>
        <View style={st.say}>{resting ? <Enter key="rest" style={s0.between}><T size={48} kind="number" testID="lw1-rest">{left ? clock(left) : 'Ready'}</T><MoreRest /></Enter> : <Tap label={`Cue ${n + 1}: ${cues[n]}. Tap for the next`} testID="lw1-cue" onPress={() => setCue(n + 1)} style={st.cue}><T size={small ? 18 : 21} kind="strong">{cues[n]}</T></Tap>}</View>
        <Undo quiet={<Sets compact />} />
        <Main label={main.label} icon={main.icon} onPress={main.press} />
      </View>
    </View>
  );
}
const st = StyleSheet.create({
  pad: { paddingHorizontal: space.s20 }, bar: { position: 'absolute', left: at.s16, right: at.s16, flexDirection: 'row', justifyContent: 'space-between' }, title: { position: 'absolute', left: at.s20, right: at.s20 }, low: { position: 'absolute', left: at.s12, right: at.s12, borderRadius: radius.s34, padding: space.s16, gap: space.s8, justifyContent: 'space-between' },
  frost: { backgroundColor: tone.glass84, boxShadow: '0 10px 34px rgba(28,45,59,0.12)' }, say: { minHeight: size.s56, justifyContent: 'center' }, cue: { justifyContent: 'center' }, scales: { position: 'absolute', left: at.s14, right: at.s14, flexDirection: 'row', justifyContent: 'space-between' },
  scale: { justifyContent: 'space-between' }, ticks: { justifyContent: 'center', overflow: 'hidden', minWidth: size.s96 }, tick: { height: TICK, justifyContent: 'center' }, value: { flexDirection: 'row', alignItems: 'center', gap: space.s8 }, valueRight: { flexDirection: 'row-reverse' }, pointer: { width: size.s22, height: size.s4, borderRadius: radius.s2 }, plate: { backgroundColor: tone.glass82, borderRadius: radius.s20, paddingHorizontal: space.s12, paddingTop: space.s2, paddingBottom: space.s6 }, unit: { marginTop: -space.s4 }, end: { textAlign: 'right' },
});
