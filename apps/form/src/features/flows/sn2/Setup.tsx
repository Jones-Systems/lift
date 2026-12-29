// Choosing the day: first the moments it already has, then what is within reach at each one.
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { c, size } from './look';
import { clock, IDEAS, MOST_MINUTES, MOVES, minutes, movesFor, type Action, type Moment, type State } from './model';
import { Arrive, Button, Choice, KitRow, Length, Minutes, T, Tick, useRoomy } from './ui';

type Props = { s: State; act: (a: Action) => void; still: boolean; top: number; bottom: number };
const PARTS = [{ name: 'Morning', at: 9 * 60 }, { name: 'Midday', at: 13 * 60 }, { name: 'Afternoon', at: 16 * 60 }, { name: 'Evening', at: 19 * 60 }] as const;
const total = (moments: readonly Moment[]) => moments.reduce((n, m) => n + m.minutes, 0);
/** The moves in the order they come, each named once. */
const sentence = (m: Moment) => { const names = [...new Set(movesFor(m.kit, m.minutes))].map((id) => MOVES[id].name.toLowerCase()), text = names.join(', '); return text.charAt(0).toUpperCase() + text.slice(1); };

export function Pick({ s, act, still, top, bottom }: Props) {
  const [adding, setAdding] = useState(false), [name, setName] = useState(''), [at, setAt] = useState<number>(PARTS[0].at);
  const known = [...IDEAS, ...(s.before ?? []).filter((m) => !IDEAS.some((i) => i.id === m.id)), ...s.moments.filter((m) => !IDEAS.some((i) => i.id === m.id) && !s.before?.some((b) => b.id === m.id))].sort((a, b) => a.at - b.at);
  const add = () => { if (!name.trim()) return; act({ type: 'add-own', name, at }); setName(''); setAdding(false); };
  return (
    <View style={st.page}>
      <ScrollView testID="sn2-pick" style={st.fill} contentContainerStyle={[st.content, { paddingTop: top + (s.first ? 20 : 4) }]} keyboardShouldPersistTaps="handled">
        {s.first ? null : <View style={st.bar}><Button look="text" label="Cancel" testID="sn2-cancel" onPress={() => act({ type: 'cancel-edit' })} /></View>}
        <T kind="title" accessibilityRole="header">When could you spare a few minutes?</T>
        <T color={c.soft} style={st.lead}>Pick gaps your day already has. Two or three is plenty.</T>
        <View style={st.list}>
          {known.map((idea) => {
            const mine = s.moments.find((m) => m.id === idea.id), m = mine ?? idea;
            return (
              <Pressable key={m.id} testID={`sn2-moment-${m.id}`} accessibilityRole="checkbox" accessibilityState={{ checked: !!mine }} accessibilityLabel={`${m.name}, around ${clock(m.at)}`} onPress={() => act({ type: 'toggle-moment', id: m.id })}
                style={({ pressed }) => [st.idea, pressed && st.pressed]}>
                <View style={[st.box, mine ? st.boxOn : null]}>{mine ? <Tick color={c.onDeep} /> : null}</View>
                <View style={st.fill}><T kind="strong" color={c.ink}>{m.name}</T><T kind="small" color={c.soft}>Around {clock(m.at)}{m.days === 'weekdays' ? ', weekdays' : ''}</T></View>
                {mine ? <Arrive still={still}><Minutes total={m.minutes} done={m.minutes} still high={9} /></Arrive> : null}
              </Pressable>
            );
          })}
        </View>
        {adding ? (
          <Arrive still={still} style={st.own}>
            <T kind="strong">What are you usually doing?</T>
            <TextInput testID="sn2-own-name" value={name} onChangeText={setName} onSubmitEditing={add} autoFocus maxLength={40} placeholder="After walking the dog" placeholderTextColor={c.soft} accessibilityLabel="Name of the moment" style={st.input} />
            <View style={st.wrap}>{PARTS.map((p) => <Choice key={p.name} label={p.name} on={at === p.at} testID={`sn2-own-${p.name.toLowerCase()}`} onPress={() => setAt(p.at)} />)}</View>
            <View style={st.row}><Button look="outline" label="Add it" disabled={!name.trim()} testID="sn2-own-add" onPress={add} /><Button look="text" label="Never mind" onPress={() => { setAdding(false); setName(''); }} /></View>
          </Arrive>
        ) : <View style={st.bar}><Button look="text" label="Add your own" testID="sn2-own" onPress={() => setAdding(true)} /></View>}
      </ScrollView>
      <View style={[st.foot, { paddingBottom: bottom + 8 }]}>
        <T kind="strong" color={s.moments.length ? c.ink : c.soft} accessibilityLiveRegion="polite" style={st.count}>{s.moments.length ? `${s.moments.length} ${s.moments.length === 1 ? 'moment' : 'moments'}, ${minutes(total(s.moments))} a day` : 'Nothing picked yet'}</T>
        <Button label="Next: what’s to hand" disabled={!s.moments.length} testID="sn2-to-hand" onPress={() => act({ type: 'go', screen: 'hand' })} />
      </View>
    </View>
  );
}

export function Hand({ s, act, still, top, bottom }: Props) {
  const roomy = useRoomy();
  return (
    <View style={st.page}>
      <ScrollView testID="sn2-hand" style={st.fill} contentContainerStyle={[st.content, { paddingTop: top + 4 }]}>
        <View style={st.bar}><Button look="text" label="Back" testID="sn2-back" onPress={() => act({ type: 'go', screen: 'pick' })} /></View>
        <T kind="title" accessibilityRole="header">What’s to hand?</T>
        <T color={c.soft} style={st.lead}>Tap what you can reach. The moves follow from that.</T>
        {s.moments.map((m) => (
          <View key={m.id} testID={`sn2-hand-${m.id}`} style={st.hand}>
            <View style={[st.head, !roomy && st.under]}>
              <T kind="name" style={roomy ? st.fill : undefined}>{m.name}</T>
              <Length testID={`sn2-length-${m.id}`} value={m.minutes} least={1} most={MOST_MINUTES} onLess={() => act({ type: 'moment', id: m.id, patch: { minutes: m.minutes - 1 } })} onMore={() => act({ type: 'moment', id: m.id, patch: { minutes: m.minutes + 1 } })} />
            </View>
            <KitRow kit={m.kit} testID={`sn2-kit-${m.id}`} onToggle={(k) => act({ type: 'moment', id: m.id, patch: { kit: m.kit.includes(k) ? m.kit.filter((x) => x !== k) : [...m.kit, k] } })} />
            <View style={[st.follow, !roomy && st.under]}>
              <Arrive key={sentence(m)} still={still} style={st.fill}><T color={c.soft} testID={`sn2-moves-${m.id}`}>{sentence(m)}</T></Arrive>
              <Button look="text" label={m.days === 'every' ? 'Every day' : 'Weekdays'} hint="Changes which days" testID={`sn2-days-${m.id}`} onPress={() => act({ type: 'moment', id: m.id, patch: { days: m.days === 'every' ? 'weekdays' : 'every' } })} />
            </View>
          </View>
        ))}
      </ScrollView>
      <View style={[st.foot, { paddingBottom: bottom + 8 }]}>
        <T kind="strong" style={st.count}>{minutes(total(s.moments))} across the day</T>
        <Button label={s.first ? 'Use this day' : 'Save my day'} testID="sn2-use-day" onPress={() => act({ type: 'use-day' })} />
      </View>
    </View>
  );
}

const st = StyleSheet.create({
  fill: { flex: 1 }, page: { flex: 1, backgroundColor: c.paper }, content: { paddingHorizontal: size.gutter, paddingBottom: 24 }, pressed: { opacity: 0.7 },
  bar: { flexDirection: 'row', marginLeft: -8 }, lead: { marginTop: 8 }, list: { marginTop: 14 }, row: { flexDirection: 'row', gap: 12, alignItems: 'center' }, wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  idea: { flexDirection: 'row', alignItems: 'center', gap: 16, minHeight: 60, paddingVertical: 6 },
  box: { width: 28, height: 28, borderRadius: 14, borderWidth: 1.5, borderColor: c.soft, alignItems: 'center', justifyContent: 'center' }, boxOn: { backgroundColor: c.green, borderColor: c.green },
  own: { gap: 14, marginTop: 12 }, input: { minHeight: 52, borderBottomWidth: 1.5, borderBottomColor: c.ink, fontFamily: 'AtkinsonNext400', fontSize: 18, color: c.ink, paddingVertical: 8 },
  foot: { paddingHorizontal: size.gutter, paddingTop: 12, backgroundColor: c.paper }, count: { marginBottom: 10 },
  hand: { marginTop: 26, gap: 10 }, head: { flexDirection: 'row', alignItems: 'center', gap: 12 }, under: { flexDirection: 'column', alignItems: 'flex-start' }, follow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginRight: -8, marginTop: -4 },
});
