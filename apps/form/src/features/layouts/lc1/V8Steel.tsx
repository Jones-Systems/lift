// 8. The week in steel. The grid of version 2 as flowing lanes on a steel field; a tap reads one day across everyone.
// The tone fills the whole screen for one moment only: right after you join a session.
import { useState } from 'react';
import { Animated, Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';
import { DAYS, nameOf, slotText, TODAY, WEEK, weekTotal, type PersonId } from './data';
import { Btn, c, Ease, HiddenNote, Screen, SkinProvider, T, Undo, useBig, useGlide, type Skin } from './kit';
import { useStore } from './store';

const steel: Skin = { page: c.calm, panel: '#ffffffb8', track: '#ffffffa6', ink: c.ink, soft: '#3a4f62', barLine: false };
const light: Skin = { ...steel, page: c.page, track: c.tint };
const LANE = 48;
/** One person's week: a soft lane, with each session as a longer or shorter bar inside it. */
function Lane({ p, day }: { p: PersonId; day: number }) {
  const { s } = useStore(), w = WEEK[p], mine = p === 'you' && s.slot ? DAYS.findIndex((d) => slotText(s.slot!).startsWith(d)) : -1;
  return <View style={z.lane}>{DAYS.map((d, i) => { const done = w.done.find((x) => x.day === i); return <View key={d} style={z.slot}>{done ? <View style={[z.fill, { height: 16 + done.min * 0.5 }, i === day && z.fillOn]} /> : w.planned.includes(i) || i === mine ? <View style={[z.open, (i === mine || i === day) && z.openOn]} /> : null}</View>; })}</View>;
}
export function V8() {
  const { s, open, people, last } = useStore(), joined = !!s.slot && last?.where === 'slot', [day, setDay] = useState(TODAY - 1), [w, setW] = useState(0), sum = weekTotal(people), x = useGlide(day * (w / 7)), big = useBig(), low = useWindowDimensions().height < 740 && !big;
  const that = people.map((p) => ({ p, done: WEEK[p].done.find((d) => d.day === day), plan: WEEK[p].planned.includes(day) })).filter((r) => r.done || r.plan);
  return (
    <SkinProvider value={joined ? steel : light}>
      <Screen title="Steady knees" note={s.paused ? 'You are on a quiet week' : low ? `This week, ${sum.done} of ${sum.all} sessions` : 'This week, together'} pinned={(
        <><Undo at="slot" /><Undo at="asked" /><View style={z.row}><Btn tone="quiet" label="Ask" id="ask" style={z.flex} onPress={() => open('ask')} /><Btn label={s.slot ? `In, ${slotText(s.slot)}` : 'Do one together'} id="together" style={z.wide} onPress={() => open('together')} /></View></>
      )}>
        <Undo at="people" />{s.hidden.map((h) => <HiddenNote key={h} id={h} />)}
        <View style={[z.steel, joined && z.whole0]}>{low ? null : <View style={z.sum}><T r="huge">{sum.done}</T><T r="lead" soft>of {sum.all}{'\n'}sessions</T></View>}
        <View style={z.field} onLayout={(e) => setW(e.nativeEvent.layout.width)}>
          <Animated.View style={[z.beam, { width: w / 7, left: x }]} />
          <View style={z.days} pointerEvents="none">{DAYS.map((d, i) => <View key={d} style={z.day}><T r="smallStrong" most={1.1} color={i === day ? c.accentDown : steel.soft}>{big ? d[0] : d}</T></View>)}</View>
          <View pointerEvents="none" style={z.lanes}>{people.map((p) => <View key={p} accessible accessibilityLabel={`${nameOf(p)}, ${WEEK[p].done.length} of ${WEEK[p].done.length + WEEK[p].planned.length} sessions`}><T r="smallStrong" style={z.name}>{nameOf(p)}</T><Lane p={p} day={day} /></View>)}</View>
          <View style={z.taps}>{DAYS.map((d, i) => <Pressable key={d} testID={`day-${i}`} accessibilityRole="tab" accessibilityLabel={`${d}${i === TODAY ? ', today' : ''}`} accessibilityState={{ selected: i === day }} onPress={() => setDay(i)} style={z.flex} />)}</View>
        </View>
        </View>
        <Ease key={day} style={z.read}>
          <T r="head">{DAYS[day]}{day === TODAY ? ', today' : ''}</T>
          {that.length ? that.map(({ p, done }) => <View key={p}><View style={[z.line, big && z.stack]}><View style={[z.flex, big && z.whole]}><T r="strong">{nameOf(p)}</T><T r="small" soft>{done ? `${done.name}, ${done.min} min` : 'Planned'}</T></View>
            {p === 'you' ? null : done ? <Btn small tone="quiet" label={s.notes[p] ? 'Sent' : 'Encourage'} a11y={`Encourage ${nameOf(p)}`} disabled={!!s.notes[p]} id={`cheer-${p}`} onPress={() => open('note', p)} /> : s.slot && slotText(s.slot).startsWith(DAYS[day]) ? null : <Btn small tone="quiet" label="Join in" id={`join-${p}`} onPress={() => open('together')} />}</View><Undo at={`note-${p}`} /></View>) : <T soft>A rest day for everyone.</T>}
        </Ease>
      </Screen>
    </SkinProvider>
  );
}
const z = StyleSheet.create({
  flex: { flex: 1, minWidth: 0 }, wide: { flex: 1.8, minWidth: 0 }, row: { flexDirection: 'row', gap: 10 }, sum: { flexDirection: 'row', alignItems: 'center', gap: 14, marginTop: -4, marginBottom: 4 },
  steel: { marginHorizontal: -12, borderRadius: 34, backgroundColor: c.calm, paddingHorizontal: 14, paddingTop: 6, paddingBottom: 16 }, whole0: { backgroundColor: c.clear }, field: { marginHorizontal: -4 }, beam: { position: 'absolute', top: 0, bottom: -6, borderRadius: 24, backgroundColor: '#ffffff73' }, days: { flexDirection: 'row', paddingVertical: 8 }, day: { flex: 1, alignItems: 'center' }, lanes: { gap: 6 }, name: { marginLeft: 14, marginBottom: 2 },
  lane: { height: LANE, flexDirection: 'row', borderRadius: LANE / 2, backgroundColor: '#ffffff80' }, slot: { flex: 1, alignItems: 'center', justifyContent: 'center' }, fill: { width: 26, borderRadius: 13, backgroundColor: c.steel }, fillOn: { backgroundColor: c.accent }, open: { width: 14, height: 14, borderRadius: 7, borderWidth: 2.5, borderColor: c.steelDeep }, openOn: { borderColor: c.accent },
  stack: { flexWrap: 'wrap' }, whole: { flexBasis: '100%' }, taps: { ...StyleSheet.absoluteFill, flexDirection: 'row' }, read: { marginTop: 18, gap: 8, minHeight: 116 }, line: { flexDirection: 'row', alignItems: 'center', gap: 10 },
});
