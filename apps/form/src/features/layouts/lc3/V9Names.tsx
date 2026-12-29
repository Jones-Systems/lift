// 9. Layout 5 as lettering. No marks and no field: the names are the map, larger and darker the more you share, left for
// morning people and right for evening people. Opening someone turns the whole screen one calm green-grey.
import { useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import Reanimated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { easeOut, t } from '../../../variants/a/theme';
import { PEOPLE, SHARED, YOU, type PersonId, type Trait } from './data';
import { Talk, useHello, WriteHello } from './hello';
import { useApi } from './state';
import { c, ms, st, z } from './tokens';
import { Btn, Chip, Enter, Mover, PrivacyButton, Screen, Txt, useRoomy, useShort } from './ui';
import { alike } from './V5Map';

const ORDER: readonly PersonId[] = ['ray', 'devi', 'tom', 'ines', 'paul', 'joan', 'marian'];
const SIDE = { morning: 'flex-start', midday: 'center', evening: 'flex-end' } as const;
export default function Names() {
  const { d, calm } = useApi(), [counts, setCounts] = useState<readonly Trait[]>(['knees', 'sixties', 'mornings', 'home']), [who, setWho] = useState<PersonId | null>(null), [box, setBox] = useState(0), roomy = useRoomy();
  const people = ORDER.filter((id) => !d.hidden.includes(id)), score = (id: PersonId) => alike(id, counts).length, sorted = [...people].sort((a, b) => score(a) - score(b)), row = box / Math.max(1, people.length), most = Math.max(...people.map(score));
  if (who && !d.hidden.includes(who)) return <Opened id={who} counts={counts} onClose={() => setWho(null)} />;
  return (
    <Screen>
      <View style={[st.gutter, st.between, st.pb8]}><Txt role="body" style={[st.soft, st.shrink]}>The larger the name, the more you share</Txt><PrivacyButton /></View>
      <View style={[st.fill, s.field]} testID="lc3-names" onLayout={(e) => setBox(e.nativeEvent.layout.height)}>
        {box ? people.map((id) => { const n = score(id), at = sorted.indexOf(id), first = at === sorted.length - 1 && n === most && n > 0; return <Name key={id} id={id} y={at * row} high={row} share={counts.length ? n / counts.length : 0} n={n} of={counts.length} first={first} plain={roomy} calm={calm} onPress={() => setWho(id)} />; }) : null}
      </View>
      <View style={[st.between, st.gutter]}><Txt role="body" style={st.soft}>Mornings</Txt><Txt role="body" style={st.soft}>Evenings</Txt></View>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={s.counts} contentContainerStyle={s.countsIn}>{YOU.map((x) => <Chip key={x} role="checkbox" label={SHARED[x]} on={counts.includes(x)} onPress={() => setCounts(counts.includes(x) ? counts.filter((y) => y !== x) : [...counts, x])} testID={`lc3-count-${x}`} />)}</ScrollView>
    </Screen>
  );
}
function Name({ id, y, high, share, n, of, first, plain, calm, onPress }: { id: PersonId; y: number; high: number; share: number; n: number; of: number; first: boolean; plain: boolean; calm: boolean; onPress: () => void }) {
  const at = useSharedValue(y); useEffect(() => { at.value = calm ? y : withTiming(y, { duration: ms.move, easing: easeOut }); }, [y, calm, at]);
  const moving = useAnimatedStyle(() => ({ transform: [{ translateY: at.value }] })), size = Math.min(high * z.nameFit, z.nameLeast + (z.nameMost - z.nameLeast) * share);
  return (
    <Reanimated.View style={[s.name, { height: high }, moving]}>
      <Pressable testID={`lc3-spot-${id}`} accessibilityRole="button" accessibilityLabel={`${PEOPLE[id].name}, ${PEOPLE[id].age}. Shares ${n} of ${of}`} onPress={onPress} style={({ pressed }) => [s.tap, { alignSelf: SIDE[PEOPLE[id].when] }, pressed && st.pressed]}>
        <Txt role={first ? 'display' : 'bodyStrong'} maxFontSizeMultiplier={1} numberOfLines={1} style={[plain ? null : { fontSize: size, lineHeight: size * z.nameLead }, share < 0.5 && st.soft]}>{PEOPLE[id].name}</Txt>
      </Pressable>
    </Reanimated.View>
  );
}
function Opened({ id, counts, onClose }: { id: PersonId; counts: readonly Trait[]; onClose: () => void }) {
  const p = PEOPLE[id], { sent } = useHello(id), { height } = useApi(), [writing, setWriting] = useState(false), roomy = useRoomy(), short = useShort(), same = alike(id, counts);
  return (
    <Screen tone={c.sage} tabs={false}>
      <View style={[st.gutter, st.between]}><Chip role="button" label="All names" tone={c.paper} onPress={onClose} testID="lc3-map-back" /><PrivacyButton tone={c.paper} /></View>
      <ScrollView style={st.fill} contentContainerStyle={[st.g16, st.pt16, st.pb16]} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}><Enter style={st.g16}>
        <View style={st.gutter}><Txt role="stat" accessibilityRole="header">{p.name}</Txt><Txt role="body">{same.length ? same.map((x) => SHARED[x]).join(' · ') : 'Nothing you chose, and still good company'}</Txt></View>
        <View style={st.gutter}>{writing ? <WriteHello id={id} tone={c.paper} onDone={() => setWriting(false)} onCancel={() => setWriting(false)} /> : sent ? <Talk id={id} tone={c.paper} onAgain={() => setWriting(true)} /> : <Txt role="body" style={{ fontSize: z.lead, lineHeight: z.leadHigh }}>{p.says}</Txt>}</View>
        {writing || sent || roomy || short ? null : <Mover move={p.move} ground="sage" style={{ height: height * z.stage }} />}
      </Enter></ScrollView>
      {writing || sent ? null : <View style={[st.gutter, st.pb8]}><Btn label={`Say hello to ${p.name}`} onPress={() => setWriting(true)} testID="lc3-hello" /></View>}
    </Screen>
  );
}
const g = t.space;
const s = StyleSheet.create({
  field: { marginHorizontal: z.gutter, marginVertical: g.s8 }, name: { position: 'absolute', left: 0, right: 0, top: 0, justifyContent: 'center' }, tap: { minHeight: z.target, minWidth: z.markBig, justifyContent: 'center' },
  counts: { flexGrow: 0, flexShrink: 0 }, countsIn: { gap: g.s8, paddingHorizontal: z.gutter, paddingVertical: g.s8 },
});
