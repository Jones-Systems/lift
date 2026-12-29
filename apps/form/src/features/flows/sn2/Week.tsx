// The week as the same blocks, a column for each day. Any day opens underneath: what happened, or what is planned and can be
// taken out. Below it, the one moment that is not working, with something to do about it.
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { c, size } from './look';
import { DAY_NAMES, doneInWeek, doneOn, lower, minutes, minutesOf, plannedOn, record, TODAY, type Action, type Slot, type State } from './model';
import { Arrive, Button, Minutes, T, useRoomy } from './ui';

export function Week({ s, act, still, top, bottom }: { s: State; act: (a: Action) => void; still: boolean; top: number; bottom: number }) {
  const roomy = useRoomy(), slots = s.week[s.day], done = doneOn(slots), ahead = s.day > TODAY, kept = record(s), never = kept.find((r) => r.of >= 3 && r.kept === 0), steady = kept.find((r) => r.of >= 3 && r.kept === r.of);
  const what = ahead ? `${minutes(plannedOn(slots))} planned` : s.day === TODAY ? `${done} of ${minutes(plannedOn(slots))} done` : `${minutes(done)} done`;
  const note = s.change?.where === 'week' ? s.change : null;
  return (
    <ScrollView testID="sn2-week" style={st.page} contentContainerStyle={{ paddingTop: top + 4, paddingBottom: bottom + 20, paddingHorizontal: size.gutter }}>
      <View style={st.bar}><Button look="text" label="Back to my day" testID="sn2-back" onPress={() => act({ type: 'go', screen: 'day' })} /></View>
      <T kind="title" accessibilityRole="header">{minutes(doneInWeek(s.week))} this week</T>
      <View style={st.columns} accessibilityRole="tablist">
        {s.week.map((d, i) => {
          const on = i === s.day, n = doneOn(d), plan = i >= TODAY ? plannedOn(d) : n;
          return (
            <Pressable key={DAY_NAMES[i]} testID={`sn2-day-${i}`} accessibilityRole="tab" accessibilityState={{ selected: on }} accessibilityLabel={`${DAY_NAMES[i]}, ${i > TODAY ? `${minutes(plan)} planned` : `${minutes(n)} done`}`} onPress={() => act({ type: 'pick-day', day: i })} style={({ pressed }) => [st.column, on && st.columnOn, pressed && st.pressed]}>
              <Minutes total={Math.max(1, plan)} done={n} still={still} high={size.bigColumnUnit} wide={26} />
              <T kind="strong" color={on ? c.ink : c.soft}>{roomy ? DAY_NAMES[i].slice(0, 2) : DAY_NAMES[i][0]}</T>
            </Pressable>
          );
        })}
      </View>
      <Arrive key={s.day} still={still}>
        <T kind="name" accessibilityRole="header">{s.day === TODAY ? 'Today' : DAY_NAMES[s.day]}</T>
        <T color={c.soft} testID="sn2-day-total">{what}</T>
        <View style={st.list}>{slots.map((slot) => <Line key={slot.key} s={s} slot={slot} act={act} />)}</View>
      </Arrive>
      <View style={st.found}>
        {note ? <View style={st.row}><T kind="strong" style={st.shrink}>{note.text}</T><Button look="text" label="Undo" testID="sn2-undo" onPress={() => act({ type: 'undo' })} /></View> : never ? (
          <>
            <T kind="strong">{never.moment.name} hasn’t happened yet this week.</T>
            <T color={c.soft} style={st.gap}>It may be the wrong moment. A shorter one, or a different one, might fit better.</T>
            <View style={st.wrap}>
              <Button look="outline" label="Make it 1 minute" testID="sn2-shorten" onPress={() => act({ type: 'shorten-moment', id: never.moment.id })} />
              <Button look="text" label="Drop it" testID="sn2-drop-moment" onPress={() => act({ type: 'drop-moment', id: never.moment.id })} />
            </View>
          </>
        ) : null}
        {steady && !note ? <T color={c.soft} style={never ? st.after : undefined}>You haven’t missed one {lower(steady.moment.name)}.</T> : null}
      </View>
    </ScrollView>
  );
}

function Line({ s, slot, act }: { s: State; slot: Slot; act: (a: Action) => void }) {
  const ahead = s.day > TODAY, out = slot.state === 'skipped', said = out ? (ahead ? 'Taken out' : s.day === TODAY ? 'Not today' : 'Didn’t happen') : slot.state === 'done' || slot.done ? `${minutes(slot.done)} done` : minutes(minutesOf(slot));
  return (
    <View style={st.line}>
      <View style={st.units}><Minutes total={out ? 1 : minutesOf(slot)} done={slot.done} still high={9} rest={out ? c.mist : c.mistDeep} /></View>
      <View style={st.fill}><T kind="strong" color={out ? c.soft : c.ink}>{slot.name}</T><T kind="small" color={c.soft}>{said}</T></View>
      {ahead ? <Button look="text" label={out ? 'Put back' : 'Take out'} testID={`sn2-line-${slot.key}`} onPress={() => act(out ? { type: 'bring-back', key: slot.key } : { type: 'skip', key: slot.key })} /> : null}
    </View>
  );
}

const st = StyleSheet.create({
  page: { flex: 1, backgroundColor: c.paper }, fill: { flex: 1 }, shrink: { flexShrink: 1 }, pressed: { opacity: 0.7 }, bar: { flexDirection: 'row', marginLeft: -8 },
  columns: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-end', marginTop: 18, marginBottom: 20, marginHorizontal: -6 }, column: { alignItems: 'center', justifyContent: 'flex-end', gap: 8, minWidth: 44, minHeight: 60, paddingTop: 10, paddingBottom: 6, borderRadius: size.radius }, columnOn: { backgroundColor: c.mist },
  list: { marginTop: 6 }, line: { flexDirection: 'row', alignItems: 'center', gap: 16, minHeight: 52, paddingVertical: 3, marginRight: -8 }, units: { width: size.unitWide },
  found: { marginTop: 18, marginHorizontal: -size.gutter, paddingHorizontal: size.gutter, paddingVertical: 18, backgroundColor: c.mist }, gap: { marginTop: 4 }, wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 12, alignItems: 'center', marginTop: 12 }, after: { marginTop: 14 }, row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
});
