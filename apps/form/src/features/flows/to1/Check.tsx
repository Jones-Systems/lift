// The last look before anything starts: the whole list in order, what to have ready, and when it ends.
import type { Dispatch } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { Figure } from './figure/Figure';
import { clock, kept, listOf, needs, optionOf, planOf, repWords, totalOf, warmUp, type Action, type State } from './model';
import { leftOut } from './Today';
import { c, d, tones } from './tokens';
import { Button, Credit, Enter, Txt, useBig, useRoom } from './ui';

export function Check({ state, act, now }: { state: State; act: Dispatch<Action>; now: number }) {
  const room = useRoom(), large = useBig(), plan = planOf(state), lines = kept(plan), sum = totalOf(state), warm = warmUp(plan, state.time), first = optionOf(lines[0]), gear = needs(plan), out = leftOut(state);
  const stage = Math.max(d.stageLeast, room.height - room.top - room.bottom - (lines.length + (warm ? 1 : 0)) * 54 - 344), show = !large && room.height - lines.length * 54 > 540;
  return (
    <Enter style={[s.fill, s.deep]}>
      {show ? <Figure move={first.move} free={first.kg === null} tone={tones.deep} reps={0} top={room.top} label={`Ready for ${first.name.toLowerCase()}, shown by a 3D figure`} style={{ height: stage + room.top }} /> : <View style={{ height: room.top }} />}
      <ScrollView style={s.fill} contentContainerStyle={s.list}>
        <Txt role="title" color={c.onDeep} accessibilityRole="header">{`Ready for ${sum} minutes?`}</Txt>
        <Txt color={c.onDeepSoft} style={s.sub}>{`Start now and you’re done by about ${clock(now + sum * 60_000)}.`}</Txt>
        {warm ? <Txt color={c.onDeepSoft} style={s.warm}>{`Warm-up, ${warm} min`}</Txt> : null}
        {lines.map((l) => <View key={l.row} testID={`to1-check-${l.row}`} style={s.line}><Txt role="name" color={c.onDeep}>{optionOf(l).name}</Txt><Txt color={c.onDeepSoft}>{`${l.sets} ${l.sets === 1 ? 'set' : 'sets'}, ${repWords(optionOf(l))}`}</Txt></View>)}
        <Txt color={c.onDeep} style={s.need}>{gear.length ? `You’ll need ${listOf(gear)}.` : 'Nothing to set up. A bit of floor is enough.'}</Txt>
        {out ? <Txt color={c.onDeepSoft}>{`Not today: ${out}.`}</Txt> : null}
        {show ? <Credit deep /> : null}
      </ScrollView>
      <View style={[s.foot, { paddingBottom: room.bottom }]}>
        <Button kind="onDeep" label="Start" testID="to1-start" onPress={() => act({ type: 'start', now: Date.now() })} />
        <Button kind="plainDeep" label="Change something" testID="to1-back" onPress={() => act({ type: 'back' })} />
      </View>
    </Enter>
  );
}
const s = StyleSheet.create({
  fill: { flex: 1 }, deep: { backgroundColor: c.deep }, list: { paddingHorizontal: d.gutter, paddingTop: d.x12, paddingBottom: d.x12 }, sub: { paddingTop: d.x4, paddingBottom: d.x12 }, warm: { paddingBottom: d.x4 },
  line: { paddingVertical: d.x4 }, need: { paddingTop: d.x12 }, foot: { paddingHorizontal: d.gutter, paddingTop: d.x8, gap: d.x4 },
});
