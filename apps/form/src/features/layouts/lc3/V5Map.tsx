// 5. A map. You stand at the foot of it; whoever has more in common with you stands closer. Left is morning, right is
// evening. New here: you choose what counts as being alike, and people move as you change your mind.
import { useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import Reanimated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { easeOut, t } from '../../../variants/a/theme';
import { PEOPLE, SHARED, YOU, type PersonId, type Trait } from './data';
import { Talk, useHello, WriteHello } from './hello';
import { useApi } from './state';
import { c, ms, st, z } from './tokens';
import { Btn, Chip, Enter, Flow, Mark, PrivacyButton, Round, Screen, Txt, useRoomy } from './ui';

/** Morning people on the left, evening people on the right, each in a lane of their own so that names never meet. */
const LANES: readonly PersonId[] = ['marian', 'ines', 'joan', 'devi', 'tom', 'ray', 'paul'];
export const alike = (id: PersonId, counts: readonly Trait[]) => PEOPLE[id].traits.filter((x) => counts.includes(x));
export default function PeopleMap() {
  const { d, calm } = useApi(), [counts, setCounts] = useState<readonly Trait[]>(['knees', 'sixties', 'mornings', 'home']), [who, setWho] = useState<PersonId | null>(null), [writing, setWriting] = useState(false), [box, setBox] = useState({ w: 0, h: 0 }), roomy = useRoomy();
  const people = LANES.filter((id) => !d.hidden.includes(id)), close = people.filter((id) => counts.length > 0 && alike(id, counts).length === counts.length).length, best = Math.max(0, ...people.map((id) => alike(id, counts).length));
  return (
    <Screen tone={c.mist} tabTone={c.paper}>
      <View style={[st.gutter, st.between]}><View style={st.shrink}><Txt role="sectionTitle" accessibilityRole="header">Who’s most like you</Txt><Txt role="body" style={st.soft}>{counts.length === 0 ? 'Choose what counts below' : close ? `${close === 1 ? 'One shares' : `${close} share`} all you chose` : `The closest shares ${best} of ${counts.length}`}</Txt></View><PrivacyButton tone={c.white} /></View>
      <Flow>
      <View style={[s.map, roomy && s.mapRoomy]} testID="lc3-map" onLayout={(e) => setBox({ w: e.nativeEvent.layout.width, h: e.nativeEvent.layout.height })}>
        {roomy ? null : <><Txt role="meta" style={[s.left, st.soft]}>Mornings</Txt><Txt role="meta" style={[s.right, st.soft]}>Evenings</Txt></>}
        {box.w ? people.map((id) => { const n = alike(id, counts).length, room = box.h - z.markBig - z.mark - t.space.s32; return <Spot key={id} id={id} on={who === id} calm={calm} wide={box.w / LANES.length} x={LANES.indexOf(id) * box.w / LANES.length} y={t.space.s8 + room * (counts.length ? n / counts.length : 0)} n={n} of={counts.length} onPress={() => { setWho(who === id ? null : id); setWriting(false); }} />; }) : null}
        <View style={s.you}><Mark who="you" size={z.mark} /></View>
      </View>
      <View style={[s.desk, writing ? s.deskTall : null, roomy && s.deskOpen]}>
        <ScrollView keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false} contentContainerStyle={s.deskIn}>
          {who && !d.hidden.includes(who) ? <Near key={who} id={who} counts={counts} writing={writing} setWriting={setWriting} close={() => { setWho(null); setWriting(false); }} /> : (
            <Enter style={st.g12}><Txt role="bodyStrong">What counts for you?</Txt>
              <View style={st.wrap}>{YOU.map((x) => <Chip key={x} role="checkbox" label={SHARED[x]} on={counts.includes(x)} onPress={() => setCounts(counts.includes(x) ? counts.filter((y) => y !== x) : [...counts, x])} testID={`lc3-count-${x}`} />)}</View>
              <Txt role="body" style={st.soft}>Closer to you means more in common. Tap someone to read their words.</Txt></Enter>
          )}
        </ScrollView>
      </View>
      </Flow>
    </Screen>
  );
}
function Spot({ id, x, y, wide, n, of, on, calm, onPress }: { id: PersonId; x: number; y: number; wide: number; n: number; of: number; on: boolean; calm: boolean; onPress: () => void }) {
  const at = useSharedValue(y); useEffect(() => { at.value = calm ? y : withTiming(y, { duration: ms.move, easing: easeOut }); }, [y, calm, at]);
  const moving = useAnimatedStyle(() => ({ transform: [{ translateY: at.value }] }));
  return (
    <Reanimated.View style={[s.spot, { left: x, width: wide }, moving]}>
      <Pressable testID={`lc3-spot-${id}`} accessibilityRole="button" accessibilityState={{ selected: on }} accessibilityLabel={`${PEOPLE[id].name}, ${PEOPLE[id].age}. Shares ${n} of ${of}`} onPress={onPress} style={({ pressed }) => [s.tap, pressed && st.pressed]}>
        <View style={on ? s.ring : s.noRing}><Mark who={id} tone={c.white} size={z.mark} /></View><Txt role="meta" maxFontSizeMultiplier={1} numberOfLines={1} style={s.name}>{PEOPLE[id].name}</Txt>
      </Pressable>
    </Reanimated.View>
  );
}
function Near({ id, counts, writing, setWriting, close }: { id: PersonId; counts: readonly Trait[]; writing: boolean; setWriting: (w: boolean) => void; close: () => void }) {
  const p = PEOPLE[id], { sent } = useHello(id), same = alike(id, counts).map((x) => SHARED[x]);
  return (
    <Enter style={st.g12}>
      <View style={st.between}><View style={st.shrink}><Txt role="button">{`${p.name}, ${p.age}`}</Txt><Txt role="body" style={st.soft}>{same.length ? same.join(' · ') : 'Nothing you chose, and still good company'}</Txt></View><Round icon="x" label="Back to the map" onPress={close} testID="lc3-map-back" /></View>
      {sent && !writing ? <Talk id={id} onAgain={() => setWriting(true)} /> : writing ? <WriteHello id={id} onDone={() => setWriting(false)} onCancel={() => setWriting(false)} /> : <><Txt role="body">{`“${p.says}”`}</Txt><Btn label={`Say hello to ${p.name}`} onPress={() => setWriting(true)} testID="lc3-hello" /></>}
    </Enter>
  );
}
const g = t.space;
const s = StyleSheet.create({
  mapRoomy: { flexGrow: 0, flexShrink: 0, flexBasis: 'auto', height: z.mapRoomy }, deskOpen: { height: 'auto' }, map: { flex: 1, marginHorizontal: g.s12 }, left: { position: 'absolute', left: g.s12, bottom: g.s12 }, right: { position: 'absolute', right: g.s12, bottom: g.s12 }, you: { position: 'absolute', bottom: g.s8, left: 0, right: 0, alignItems: 'center' },
  spot: { position: 'absolute', top: 0, alignItems: 'center' }, tap: { alignItems: 'center', minWidth: z.target, gap: g.s2 }, ring: { borderWidth: z.stroke, borderColor: c.green, borderRadius: z.markBig }, noRing: { borderWidth: z.stroke, borderColor: c.clear, borderRadius: z.markBig }, name: { textAlign: 'center' },
  desk: { height: z.desk, backgroundColor: c.paper, borderTopLeftRadius: z.sheet, borderTopRightRadius: z.sheet, overflow: 'hidden' }, deskTall: { height: z.deskTall }, deskIn: { padding: z.gutter, paddingBottom: g.s12 },
});
