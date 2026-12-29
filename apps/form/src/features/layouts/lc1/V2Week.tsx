// 2. The week as a grid. People down, days across; a tapped day opens under its own row.
import { useState } from 'react';
import { Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';
import { Icon } from '../../shared/icons';
import { DAYS, nameOf, SLOTS, slotText, TODAY, WEEK, weekTotal, type PersonId } from './data';
import { Btn, c, Ease, HiddenNote, IconBtn, Panel, Pick, Screen, T, Undo, useBig } from './kit';
import { useStore } from './store';

export type Cell = { who: PersonId; day: number };
export function useCell(first: Cell | null = { who: 'ruth', day: 2 }) { const [cell, setCell] = useState<Cell | null>(first); return { cell, tap: (n: Cell) => setCell((o) => (o && o.who === n.who && o.day === n.day ? null : n)) }; }
/** What one day held, in one line, and what to do about it. */
export function CellDetail({ cell }: { cell: Cell }) {
  const big = useBig();
  const { s, open } = useStore(), { who, day } = cell, done = WEEK[who].done.find((d) => d.day === day), planned = WEEK[who].planned.includes(day), you = who === 'you', slot = SLOTS.find((x) => x.free.includes(who) && x.day === DAYS[day]);
  return (
    <Ease key={`${who}${day}`} style={z.detail}>
      <View style={[z.flex, big && z.whole]}>
        <T r="smallStrong">{DAYS[day]}{done ? `: ${done.name}` : planned ? ': planned' : ': rest'}</T>
        <T r="small" soft>{done ? `${done.min} min, ${done.sets} sets` : planned ? (slot ? `Free at ${slot.time}` : 'No time set') : 'Nothing planned'}</T>
      </View>
      {you ? (done ? null : <Btn small tone="line" label={s.slot ? 'Change' : 'Pick a time'} id="cell-time" onPress={() => open('together')} />)
        : <><IconBtn icon="flag" label={`Report or hide ${nameOf(who)}`} id={`flag-${who}`} onPress={() => open('report', who)} />{done ? <Btn small tone="line" label={s.notes[who] ? 'Sent' : 'Encourage'} disabled={!!s.notes[who]} id="cell-note" onPress={() => open('note', who)} /> : planned && slot && s.slot !== slot.id ? <Btn small tone="line" label="Join in" id="cell-join" onPress={() => open('together')} /> : null}</>}
    </Ease>
  );
}
export function V2() {
  const { s, act, open, people } = useStore(), low = useWindowDimensions().height < 740, { cell, tap } = useCell(low ? null : undefined), big = useBig(), sum = weekTotal(people);
  return (
    <Screen title="This week" note={`Steady knees, ${people.length} people`} pinned={(
      <><Undo at="slot" /><Undo at="asked" /><View style={z.row}><Btn tone="quiet" label="Ask" icon="message-square" id="ask" style={z.flex} onPress={() => open('ask')} /><Btn label={s.slot ? `In, ${slotText(s.slot)}` : 'Do one together'} id="together" style={z.wide} onPress={() => open('together')} /></View></>
    )}>
      <View style={z.sum}><T r="num">{sum.done}</T><View style={z.flex}><T r="strong">of {sum.all} sessions done</T><T r="small" soft>{s.paused ? 'You are on a quiet week' : 'Each person against their own plan'}</T></View></View>
      <Undo at="people" />{s.hidden.map((h) => <HiddenNote key={h} id={h} />)}
      <Panel style={z.grid}>
        <View style={z.days}>{DAYS.map((d, i) => <View key={d} style={z.col}><T r="tab" color={i === TODAY ? c.accent : c.soft}>{big ? d[0] : d}</T></View>)}</View>
        {people.map((p) => { const w = WEEK[p], here = cell?.who === p; return (
          <View key={p} style={z.person}>
            <View style={z.name}><T r="strong">{nameOf(p)}</T><T r="small" soft>{w.done.length} of {w.done.length + w.planned.length}</T></View>
            <View style={z.cells}>{DAYS.map((d, i) => { const done = w.done.some((x) => x.day === i), plan = w.planned.includes(i), on = here && cell?.day === i, mine = p === 'you' && s.slot && slotText(s.slot).startsWith(d); return (
              <View key={d} style={z.col}><Pressable testID={`cell-${p}-${i}`} accessibilityRole="button" accessibilityState={{ expanded: on }} accessibilityLabel={`${nameOf(p)}, ${d}, ${done ? 'done' : plan ? 'planned' : 'rest'}`} onPress={() => tap({ who: p, day: i })} style={z.hit}>
                <View style={[z.cell, done ? z.done : plan || mine ? z.plan : z.rest, on && z.on]}>{done ? <Icon name="check" size={20} color={c.ink} /> : mine ? <Icon name="clock" size={18} color={c.accent} /> : plan ? null : <View style={z.none} />}</View>
              </Pressable></View>); })}</View>
            {here && cell ? <CellDetail cell={cell} /> : null}<Undo at={`note-${p}`} />
          </View>); })}
      </Panel>
      <View style={z.next}><View style={z.flex}><T r="strong">Free at the same time</T><T r="small" soft>Tap a time to do 20 minutes together</T></View></View>
      <View style={z.slots}>{SLOTS.map((x) => <Pick key={x.id} label={`${x.day} ${x.time}`} on={s.slot === x.id} face={c.white} id={`free-${x.id}`} onPress={() => (s.slot === x.id ? open('together') : act('slot', `You are in, ${slotText(x.id)}`, { slot: x.id }))} />)}</View>
    </Screen>
  );
}
const z = StyleSheet.create({
  flex: { flex: 1, minWidth: 0 }, wide: { flex: 1.7, minWidth: 0 }, row: { flexDirection: 'row', gap: 10 }, sum: { flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 8 },
  grid: { paddingHorizontal: 10, paddingTop: 10, paddingBottom: 10, gap: 8 }, days: { flexDirection: 'row' }, col: { flex: 1, alignItems: 'center' }, person: { gap: 0 }, name: { flexDirection: 'row', justifyContent: 'space-between', paddingHorizontal: 6 }, cells: { flexDirection: 'row' },
  hit: { width: '100%', height: 46, alignItems: 'center', justifyContent: 'center' }, cell: { width: 38, height: 38, borderRadius: 19, alignItems: 'center', justifyContent: 'center', borderWidth: 2, borderColor: c.clear }, done: { backgroundColor: c.tintDeep }, plan: { backgroundColor: c.white, borderColor: c.tintDeep }, rest: { backgroundColor: c.clear }, on: { borderColor: c.accent },
  next: { flexDirection: 'row', marginTop: 16, marginBottom: 8, paddingHorizontal: 6 }, slots: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  whole: { flexBasis: '100%' }, none: { width: 6, height: 6, borderRadius: 3, backgroundColor: c.tintDeep },
  detail: { flexDirection: 'row', alignItems: 'center', gap: 4, flexWrap: 'wrap', backgroundColor: c.page, borderRadius: 18, paddingLeft: 14, paddingRight: 6, paddingVertical: 6, marginTop: 4 },
});
