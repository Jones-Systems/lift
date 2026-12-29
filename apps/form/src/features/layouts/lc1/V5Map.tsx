// 5. A map of people like you. Age runs across, years of training run up, so nearness means something.
// Useful addition: filters that thin the map to the few people worth writing to.
import { useState } from 'react';
import { Animated, Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';
import { GROUP, inCommon, NEAR, near, STORIES, type Near, type NearId, type StoryId } from './data';
import { Btn, c, Ease, HiddenNote, IconBtn, Pick, Screen, T, Undo, useBig, useGlide } from './kit';
import { useStore } from './store';

const TESTS: { id: string; label: string; ok: (p: Near) => boolean }[] = [{ id: 'knees', label: 'Knees', ok: (p) => p.joint === 'Knees' }, { id: 'days', label: '3 days', ok: (p) => p.days === 3 }, { id: 'home', label: 'At home', ok: (p) => p.place === 'Home' }];
const AGE = [54, 74] as const, YEARS = [0, 10] as const;
function Dot({ p, x, y, on, fits, onPress }: { p: Near; x: number; y: number; on: boolean; fits: boolean; onPress: () => void }) {
  const shown = useGlide(fits ? 1 : 0.28, 200), you = p.id === 'you';
  return <Animated.View style={[z.dot, { left: x - 38, top: y - 23, opacity: shown }]}><Pressable testID={`dot-${p.id}`} disabled={!fits} accessibilityRole="button" accessibilityLabel={`${p.name}, ${p.age}, ${p.years} years of training`} accessibilityState={{ selected: on, disabled: !fits }} onPress={onPress} style={[z.pill, you && z.you, on && z.on]}><T r="smallStrong" most={1.1} lines={1} color={on ? c.onAccent : you ? c.accentDown : c.ink}>{p.name}</T></Pressable></Animated.View>;
}
/** Moves names that would cover each other apart, as little as it takes, and keeps them on the map. */
function apart(at: { x: number; y: number }[], w: number, h: number) {
  const out = at.map((p) => ({ ...p })), W = 74, H = 47;
  for (let pass = 0; pass < 80; pass += 1) {
    for (let i = 0; i < out.length; i += 1) for (let j = i + 1; j < out.length; j += 1) {
      const a = out[i], b = out[j], dx = b.x - a.x, dy = b.y - a.y, ox = W - Math.abs(dx), oy = H - Math.abs(dy); if (ox <= 0 || oy <= 0) continue;
      if (ox < oy) { const m = (dx < 0 ? -1 : 1) * ox / 2; a.x -= m; b.x += m; } else { const m = (dy < 0 ? -1 : 1) * oy / 2; a.y -= m; b.y += m; }
    }
    for (const p of out) { p.x = Math.min(w - 40, Math.max(40, p.x)); p.y = Math.min(h - 52, Math.max(28, p.y)); }
  }
  return out;
}
export function V5() {
  const { s, act, open, visible } = useStore(), [on, setOn] = useState<readonly string[]>([]), [id, setId] = useState<NearId>('ruth'), [box, setBox] = useState({ w: 0, h: 0 }), big = useBig(), low = useWindowDimensions().height < 740;
  const people = NEAR.filter((p) => visible(p.id)), fits = (p: Near) => p.id === 'you' || TESTS.every((t) => !on.includes(t.id) || t.ok(p)), found = people.filter((p) => p.id !== 'you' && fits(p)), pick = near(visible(id) && (id === 'you' || fits(near(id))) ? id : found[0]?.id ?? 'you');
  const x = (n: number) => 44 + ((n - AGE[0]) / (AGE[1] - AGE[0])) * (box.w - 88), y = (n: number) => box.h - 52 - ((n - YEARS[0]) / (YEARS[1] - YEARS[0])) * (box.h - 80), spots = apart(people.map((p) => ({ x: x(p.age), y: y(p.years) })), box.w, box.h), member = (GROUP.people as readonly NearId[]).includes(pick.id), same = inCommon(pick.id), story = pick.id in STORIES ? STORIES[pick.id as StoryId] : null, said = s.hellos.includes(pick.id);
  return (
    <Screen title="People like you" note={`${found.length} ${found.length === 1 ? 'fits' : 'fit'}. Up: more years training`} scroll={false}>
      <View style={z.filters}>{TESTS.map((t) => <Pick key={t.id} label={t.label} on={on.includes(t.id)} id={`filter-${t.id}`} onPress={() => setOn(on.includes(t.id) ? on.filter((f) => f !== t.id) : [...on, t.id])} />)}</View>
      <Undo at="people" />{s.hidden.map((h) => <HiddenNote key={h} id={h} />)}
      <View style={[z.map, big && { minHeight: 420, flexShrink: 0 }]} onLayout={(e) => setBox({ w: e.nativeEvent.layout.width, h: e.nativeEvent.layout.height })}>
        <T r="small" soft style={z.left} most={1.2}>Age 54</T><T r="small" soft style={z.right} most={1.2}>74</T>
        {box.w ? <><View style={[z.near, { left: x(56), width: x(66) - x(56), top: y(6), height: y(0) - y(6) + 20 }]} />{people.map((p, n) => <Dot key={p.id} p={p} x={spots[n].x} y={spots[n].y} on={p.id === pick.id} fits={fits(p)} onPress={() => setId(p.id)} />)}</> : null}
      </View>
      <View style={z.panel}><Ease key={pick.id}>
        <View style={z.top}><View style={z.flex}><T r="head">{pick.name}, {pick.age}</T><T r="small" soft>{pick.years} {pick.years === 1 ? 'year' : 'years'} training, {pick.days} days a week</T></View>{pick.id === 'you' ? null : <IconBtn icon="flag" label={`Report or hide ${pick.name}`} id="flag" onPress={() => open('report', pick.id)} />}</View>
        <T r="smallStrong" color={c.accent}>{pick.id === 'you' ? 'You are here' : same.length ? `Same: ${same.join(', ').toLowerCase()}` : 'Little in common so far'}</T>
        {story && (!low || big) ? <T style={z.story} lines={big ? undefined : 2}>{story.line}</T> : null}
      </Ease>
        <Undo at={`note-${pick.id}`} /><Undo at={`hello-${pick.id}`} /><Undo at="asked" />
        <View style={z.row}>{pick.id === 'you' ? <Btn label="Ask people like me" id="ask" style={z.flex} onPress={() => open('ask')} /> : <>
          <Btn label={member ? `Write to ${pick.name}` : said ? 'Hello sent' : 'Say hello'} disabled={!member && said} id="hello" style={z.wide} onPress={() => (member ? open('note', pick.id) : act(`hello-${pick.id}`, `Hello sent to ${pick.name}`, { hellos: [...s.hellos, pick.id] }))} />
          <Btn tone="quiet" label="Ask" id="ask" style={z.flex} onPress={() => open('ask')} /></>}</View>
      </View>
    </Screen>
  );
}
const z = StyleSheet.create({
  flex: { flex: 1, minWidth: 0 }, wide: { flex: 2, minWidth: 0 }, row: { flexDirection: 'row', gap: 10, marginTop: 10 }, filters: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 10 }, map: { flex: 1, minHeight: 200, borderRadius: 28, backgroundColor: c.tint, overflow: 'hidden' }, near: { position: 'absolute', borderRadius: 44, backgroundColor: c.white, opacity: 0.7 },
  left: { position: 'absolute', left: 16, bottom: 8 }, right: { position: 'absolute', right: 16, bottom: 8 }, dot: { position: 'absolute', width: 76, height: 46, alignItems: 'center', justifyContent: 'center' }, pill: { minHeight: 44, minWidth: 56, borderRadius: 22, paddingHorizontal: 11, alignItems: 'center', justifyContent: 'center', backgroundColor: c.tintDeep }, you: { backgroundColor: c.accentTint, borderWidth: 2, borderColor: c.accent }, on: { backgroundColor: c.accent },
  panel: { paddingTop: 14, paddingBottom: 12 }, top: { flexDirection: 'row' }, story: { marginTop: 4 },
});
