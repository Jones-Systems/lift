// 10. Answers as levels. Version 4 without a ruler: every answer is a tone that rises to its own height and fills the screen
// below it. A higher seat stands higher. Large lettering, no panels.
import { useState } from 'react';
import { Animated, Pressable, StyleSheet, View } from 'react-native';
import { inCommon, MEASURES, nameOf, near, type PersonId } from './data';
import { Btn, c, Ease, HiddenNote, IconBtn, Pick, Screen, SkinProvider, T, Undo, useBig, useGlide, type Skin } from './kit';
import { useStore } from './store';
import { MeasureKeys, useMeasure, type MeasureState } from './V4Ruler';

const TONES = ['#e6eef5', '#d6e3ed', '#c5d6e4', '#b5cadb'];
const levels: Skin = { page: c.white, panel: c.white, track: c.tint, ink: c.ink, soft: '#3f5568', barLine: false };
const CLOSED = 62, OPEN = 172;
function Level({ m, who, value, text, load, top, tone, on }: { m: MeasureState; who: PersonId; value: number; text: string; load: string; top: number; tone: string; on: boolean }) {
  const y = useGlide(top, 280), { s, open, act } = useStore(), you = who === 'you';
  return (
    <Animated.View style={[z.level, { top: y, backgroundColor: you ? c.accentTint : tone }]}>
      <Pressable testID={`level-${who}`} accessibilityRole="button" accessibilityState={{ expanded: on }} accessibilityLabel={`${nameOf(who)}, ${value} ${m.q.unit}`} onPress={() => m.setWho(who)} style={z.top}>
        <T r={on ? 'num' : 'title'} color={you ? c.accentDown : c.ink} most={1.2}>{value}</T><T r="strong" most={1.4} style={z.flex}>{m.q.unit}</T><T r="strong" most={1.4}>{you ? 'You' : `${nameOf(who)}, ${near(who).age}`}</T>
      </Pressable>
      {on && !you ? <Ease style={z.more}><T><T r="strong">{load}. </T>{text}</T>
        <View style={z.acts}><Btn small tone="quiet" label={s.notes[who] ? 'Thanked' : 'Thank'} a11y={`Thank ${nameOf(who)}`} disabled={!!s.notes[who]} id="thank" onPress={() => act(`note-${who}`, 'Sent', { notes: { ...s.notes, [who]: 'That helped me, thank you' } })} />{m.last?.where === `note-${who}` ? <Undo at={`note-${who}`} style={z.flex} /> : <><T r="small" soft style={z.flex}>{inCommon(who).length} of 4 in common</T><IconBtn icon="flag" label={`Report or hide ${nameOf(who)}`} id={`flag-${who}`} onPress={() => open('report', who)} /></>}</View></Ease> : null}
    </Animated.View>
  );
}
export function V10() {
  const m = useMeasure(), { q } = m, big = useBig(), [high, setHigh] = useState(0), H = high || 420, open = big ? 330 : OPEN, closed = big ? 84 : CLOSED, value = m.draft ?? m.mine;
  const rows = [...m.answers.map((a) => ({ who: a.by, value: a.value, text: a.text, load: a.load })), ...(value === undefined || value === null ? [] : [{ who: 'you' as PersonId, value, text: '', load: '' }])].sort((a, b) => b.value - a.value);
  // Each level stands at its value, moved only as far as the words above and below it need.
  const need = rows.map((r) => (r.who === m.who && r.who !== 'you' ? open : closed)), tops: number[] = [];
  rows.forEach((r, i) => { const want = 36 + (1 - (r.value - q.min) / (q.max - q.min)) * (H - closed - 36); tops[i] = i ? Math.max(want, tops[i - 1] + need[i - 1]) : want; });
  for (let i = rows.length - 1, floor = H; i >= 0; i -= 1) { tops[i] = Math.max(0, Math.min(tops[i], floor - need[i])); floor = tops[i]; }
  return (
    <SkinProvider value={levels}>
      <Screen title={q.ask} scroll={false} pad={false} pinned={<MeasureKeys m={m} />}>
        <View style={z.tabs}>{MEASURES.map((x) => <Pick key={x.id} label={x.short} on={x.id === q.id} id={`q-${x.id}`} onPress={() => m.setQ(x.id)} />)}</View>
        <View style={z.pad}><Undo at="people" />{m.s.hidden.map((h) => <HiddenNote key={h} id={h} />)}</View>
        <View style={[z.field, big && { minHeight: 760, flexShrink: 0 }]} onLayout={(e) => setHigh(e.nativeEvent.layout.height)}><T r="small" soft style={z.up}>{q.high} stands higher</T>{rows.map((r, i) => <Level key={r.who} m={m} {...r} top={tops[i]} tone={TONES[i] ?? TONES[3]} on={r.who === m.who} />)}</View>
      </Screen>
    </SkinProvider>
  );
}
const z = StyleSheet.create({
  flex: { flex: 1, minWidth: 0 }, pad: { paddingHorizontal: 20 }, tabs: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, paddingHorizontal: 20, paddingBottom: 6 }, field: { flex: 1, minHeight: 240, overflow: 'hidden' },
  level: { position: 'absolute', left: 0, right: 0, height: 1200, borderTopLeftRadius: 30, borderTopRightRadius: 30 }, up: { paddingHorizontal: 24, paddingTop: 4 }, top: { flexDirection: 'row', alignItems: 'baseline', gap: 8, paddingHorizontal: 24, paddingTop: 10, minHeight: 56 }, more: { paddingHorizontal: 24, gap: 6 }, acts: { flexDirection: 'row', alignItems: 'center', gap: 10 },
});
