// 4. Answers on a ruler. Every answer stands at its real value; the panel beside it says how and why. You place your own.
// Useful addition: questions whose answers are numbers, so three answers can be compared at a glance.
import { useState } from 'react';
import { Animated, Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';
import { AUDIENCES, inCommon, MEASURES, nameOf, near, type Measure, type PersonId } from './data';
import { Btn, c, Ease, HiddenNote, IconBtn, Pick, Row, Screen, T, Undo, useBig, useGlide } from './kit';
import { useStore } from './store';

/** The question, the chosen answer and your own value, shared by both ruler versions. */
export function useMeasure() {
  const store = useStore(), [qid, setQid] = useState<Measure['id']>('seat'), q = MEASURES.find((m) => m.id === qid)!, [who, setWho] = useState<PersonId>('ruth'), [draft, setDraft] = useState<number | null>(null);
  const mine = store.s.mine[qid], answers = q.answers.filter((a) => store.visible(a.by)), chosen = answers.find((a) => a.by === who) ?? (who === 'you' ? null : answers[0]);
  const step = (d: number) => setDraft((v) => Math.max(q.min, Math.min(q.max, (v ?? mine ?? q.start) + d * q.step)));
  return { ...store, q, setQ: (id: Measure['id']) => { setQid(id); setDraft(null); setWho('ruth'); }, who: chosen ? chosen.by : who, setWho: (p: PersonId) => { setWho(p); }, answers, chosen, mine, draft, step, start: () => { setDraft(mine ?? q.start); setWho('you'); }, cancel: () => { setDraft(null); setWho('ruth'); },
    save: () => { if (draft === null) return; store.act('mine', `Added: ${draft} ${q.unit}`, { mine: { ...store.s.mine, [qid]: draft } }); setDraft(null); setWho('you'); } };
}
export type MeasureState = ReturnType<typeof useMeasure>;
/** The bottom controls: add your value with two buttons, then post it. */
export function MeasureKeys({ m }: { m: MeasureState }) {
  return m.draft === null
    ? <><Undo at="mine" /><Undo at="asked" /><Row><Btn tone="quiet" icon="message-square" label="Ask" id="ask" onPress={() => m.open('ask')} /><Btn label={m.mine === undefined ? 'Add mine' : 'Change mine'} id="add-mine" style={z.flex} onPress={m.start} /></Row></>
    : <><View style={z.seen}><T r="small" soft style={z.flex}>Seen by: {AUDIENCES[m.s.audience].toLowerCase()}</T><Btn small tone="bare" label="Cancel" id="cancel-mine" onPress={m.cancel} /></View><View style={z.keys}><IconBtn icon="minus" label={`Less, ${m.draft - m.q.step} ${m.q.unit}`} id="less" tone="quiet" style={z.key} onPress={() => m.step(-1)} /><Btn label={`Post ${m.draft} ${m.q.unit}`} id="post-mine" style={z.flex} onPress={m.save} /><IconBtn icon="plus" label={`More, ${m.draft + m.q.step} ${m.q.unit}`} id="more" tone="quiet" style={z.key} onPress={() => m.step(1)} /></View></>;
}
export function Answered({ m }: { m: MeasureState }) {
  const a = m.chosen, same = a ? inCommon(a.by) : [];
  if (!a) return <View style={z.gap}><T r="small" soft>You</T><T r="num">{m.draft ?? m.mine} {m.q.unit}</T><T>{m.draft === null ? 'Your answer stands with the others.' : 'Move it with the two buttons below.'}</T></View>;
  return (
    <Ease key={a.by + m.q.id} style={z.gap}>
      <T r="strong">{nameOf(a.by)}, {near(a.by).age}</T><T r="num">{a.value} {m.q.unit}</T><T r="strong" color={c.accent}>{a.load}</T><T>{a.text}</T>
      <T r="small" soft>{same.length} of 4 in common with you</T>
      <View style={z.acts}><Btn small tone="quiet" label={m.s.notes[a.by] ? 'Thanked' : 'Thank'} a11y={`Thank ${nameOf(a.by)}`} disabled={!!m.s.notes[a.by]} id="thank" onPress={() => m.act(`note-${a.by}`, 'Sent', { notes: { ...m.s.notes, [a.by]: 'That helped me, thank you' } })} /><IconBtn icon="flag" label={`Report or hide ${nameOf(a.by)}`} id={`flag-${a.by}`} onPress={() => m.open('report', a.by)} /></View><Undo at={`note-${a.by}`} style={z.stack} />
    </Ease>
  );
}
function Pin({ y, label, on, you, onPress, id }: { y: number; label: string; on: boolean; you?: boolean; onPress: () => void; id: string }) {
  const top = useGlide(y);
  return <Animated.View style={[z.pin, { top }]}><Pressable testID={id} accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ selected: on }} onPress={onPress} style={[z.pill, on && z.pillOn, you && !on && z.pillYou]}><T r="smallStrong" color={on ? c.onAccent : c.ink} most={1.2} lines={1}>{label}</T></Pressable></Animated.View>;
}
/** Keeps every name readable: neighbours move apart just enough, and stay in order. */
function place(items: { who: PersonId; y: number }[], end: number): Partial<Record<PersonId, number>> {
  const sorted = [...items].sort((a, b) => a.y - b.y), gap = Math.min(47, end / Math.max(1, sorted.length - 1));
  for (let pass = 0; pass < 60; pass += 1) {
    for (let i = 1; i < sorted.length; i += 1) { const over = gap - (sorted[i].y - sorted[i - 1].y); if (over > 0) { sorted[i].y += over / 2; sorted[i - 1].y -= over / 2; } }
    for (const p of sorted) p.y = Math.min(end, Math.max(0, p.y));
  }
  return Object.fromEntries(sorted.map((p) => [p.who, p.y]));
}
export function V4() {
  const m = useMeasure(), { q } = m, small = useWindowDimensions().height < 740, big = useBig(), [high, setHigh] = useState(0), H = high || 320, y = (v: number) => (1 - (v - q.min) / (q.max - q.min)) * (H - 52), you = m.draft ?? m.mine, pins = place([...m.answers.map((a) => ({ who: a.by, y: y(a.value) })), ...(you === undefined || you === null ? [] : [{ who: 'you' as PersonId, y: y(you) }])], H - 52);
  return (
    <Screen title="Compare notes" note="Every answer on one scale" scroll={false} pinned={<MeasureKeys m={m} />}>
      <View style={z.tabs}>{MEASURES.map((x) => <Pick key={x.id} label={x.short} on={x.id === q.id} id={`q-${x.id}`} onPress={() => m.setQ(x.id)} />)}</View>
      <T r="head" style={z.ask}>{q.ask}</T>
      <Undo at="people" />{m.s.hidden.map((h) => <HiddenNote key={h} id={h} />)}
      <View style={[z.split, big && z.splitBig, small && { gap: 12 }]}>
        <View style={[z.ruler, big && { minHeight: 360, flexShrink: 0, width: '100%' }]}>
          <T r="small" soft>{q.high}</T>
          <View style={z.scale} onLayout={(e) => setHigh(e.nativeEvent.layout.height)}>
            <View style={z.rail} />{Array.from({ length: Math.floor((q.max - q.min) / (q.step * 2)) + 1 }, (_, i) => q.min + i * q.step * 2).map((v) => <View key={v} style={[z.tick, { top: y(v) + 25 }]} />)}
            {m.answers.map((a) => <Pin key={a.by} id={`pin-${a.by}`} y={pins[a.by] ?? 0} label={`${nameOf(a.by)} ${a.value}`} on={m.who === a.by} onPress={() => m.setWho(a.by)} />)}
            {you !== undefined && you !== null ? <Pin id="pin-you" y={pins.you ?? 0} you label={`You ${you}`} on={m.who === 'you'} onPress={() => m.setWho('you')} /> : null}
          </View>
          <T r="small" soft>{q.low}</T>
        </View>
        <View style={[z.side, !big && z.flex]}><Answered m={m} /></View>
      </View>
    </Screen>
  );
}
const z = StyleSheet.create({
  seen: { flexDirection: 'row', alignItems: 'center' }, flex: { flex: 1, minWidth: 0 }, gap: { gap: 6 }, acts: { flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 4 }, stack: { flexWrap: 'wrap' }, tabs: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 }, ask: { marginTop: 12, marginBottom: 8 }, keys: { flexDirection: 'row', alignItems: 'center', gap: 10 }, key: { width: 60, height: 54, borderRadius: 27 },
  split: { flex: 1, flexDirection: 'row', gap: 18, minHeight: 250 }, splitBig: { flexDirection: 'column', flexGrow: 0, flexShrink: 0, flexBasis: 'auto' }, side: { justifyContent: 'center' }, ruler: { width: 160, backgroundColor: c.tint, borderRadius: 28, paddingVertical: 12, paddingHorizontal: 14 },
  scale: { flex: 1, marginVertical: 4 }, rail: { position: 'absolute', left: 6, top: 20, bottom: 20, width: 6, borderRadius: 3, backgroundColor: c.tintDeep }, tick: { position: 'absolute', left: 4, width: 10, height: 3, borderRadius: 2, backgroundColor: c.steel },
  pin: { position: 'absolute', left: 18, right: 0, height: 52, justifyContent: 'center' }, pill: { minHeight: 44, borderRadius: 22, paddingHorizontal: 14, justifyContent: 'center', alignSelf: 'flex-start', backgroundColor: c.white }, pillOn: { backgroundColor: c.accent }, pillYou: { backgroundColor: c.accentTint },
});
