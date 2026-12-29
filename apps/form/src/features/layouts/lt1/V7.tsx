// 7. One hand. Everything you touch is in the lower half: a ruler of minutes under the thumb, the week, and Start. Above it the
// numbers only report. Sliding the ruler rebuilds the workout as you move.
import { useRef } from 'react';
import { PanResponder, Pressable, StyleSheet, View } from 'react-native';
import { clockOf, liftOf, NOW, planFor, setsIn } from './data';
import { useDay } from './day';
import { Arrive, Btn, DayLine, Fig, k, LogPad, Notice, Num, Page, RestLine, T, useApp, Week, WorkHead } from './kit';
import { useLook } from './look';

const LOW = 10, HIGH = 50, STEP = 5, TICKS = (HIGH - LOW) / STEP + 1;
/** Minutes as a ruler. Drag along it, tap it, or use the arrow keys. */
export function Ruler({ height = 72 }: { height?: number }) {
  const { s, act, size } = useApp(), look = useLook(), w = Math.min(size.width, 440) - 40, live = useRef(s.minutes); live.current = s.minutes;
  const set = (m: number) => { const n = Math.max(LOW, Math.min(HIGH, m)); if (n !== live.current) act({ type: 'minutes', minutes: n }); }, at = (x: number) => set(LOW + Math.round((x / w) * (TICKS - 1)) * STEP), use = useRef(at); use.current = at;
  const from = useRef(0), pan = useRef(PanResponder.create({ onStartShouldSetPanResponder: () => true, onMoveShouldSetPanResponder: () => true, onPanResponderGrant: (e) => { from.current = e.nativeEvent.locationX; use.current(e.nativeEvent.locationX); }, onPanResponderMove: (_, g) => use.current(from.current + g.dx) })).current;
  return (
    <View testID="ruler" {...pan.panHandlers} tabIndex={0} accessible accessibilityRole="adjustable" accessibilityLabel="Minutes" aria-valuemin={LOW} aria-valuemax={HIGH} aria-valuenow={s.minutes} aria-valuetext={`${s.minutes} minutes`} accessibilityValue={{ min: LOW, max: HIGH, now: s.minutes, text: `${s.minutes} minutes` }} accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]} onAccessibilityAction={(e) => set(s.minutes + (e.nativeEvent.actionName === 'increment' ? STEP : -STEP))}
      {...{ onKeyDown: (e: { key: string }) => { if (e.key === 'ArrowRight') set(live.current + STEP); if (e.key === 'ArrowLeft') set(live.current - STEP); } }} style={[v.ruler, { width: w, height }]}>
      {Array.from({ length: TICKS }, (_, i) => { const m = LOW + i * STEP, on = m === s.minutes, big = i % 2 === 0; return <View key={m} pointerEvents="none" style={v.tick}><View style={{ width: on ? 8 : 3, borderRadius: 4, height: on ? height * 0.6 : big ? height * 0.42 : height * 0.26, backgroundColor: on ? look.accent : m < s.minutes ? look.strong : look.mid }} />{big ? <T role="meta" cap={1.2} c={on ? 'ink' : 'soft'}>{String(m)}</T> : <View style={v.space} />}</View>; })}
    </View>
  );
}
/** Each movement as wide as its share of the sets. */
export function Shares() {
  const { s } = useApp(), look = useLook();
  return <View style={v.shares}>{s.plan.map((e, i) => { const n = s.log.filter((x) => x.move === e.id).length; return <View key={e.id} style={{ flex: e.sets }} accessible accessibilityLabel={`${liftOf(e.id).name}, ${e.sets} sets`}><View style={v.units}>{Array.from({ length: e.sets }, (_, j) => <View key={j} style={[v.unit, { backgroundColor: j < n ? look.strong : i % 2 ? look.mid : look.tileOn }]} />)}</View></View>; })}</View>;
}
export function ThumbToday() {
  const { top: edge, s, low, big } = useApp(), look = useLook(), day = useDay(), ready = day.mode === 'ready', full = setsIn(planFor(35)), glass = look.id === 'layer';
  return (
    <Page testID="today" scroll={false} foot={<View style={[v.foot, glass && { backgroundColor: look.panel, marginHorizontal: 8, paddingHorizontal: 12, paddingTop: 14, paddingBottom: 12, borderRadius: 32 }, glass && look.card]}>
      <Notice place={['plan', 'week', 'snack']} />
      {ready ? <Ruler height={low ? 58 : 72} /> : null}
      <DayLine /><Week tile={look.tileOn} style={v.week} />
      <View style={v.go}><Btn label={ready ? 'Start' : day.main.label} onPress={day.main.go} style={k.grow} testID="start" />{day.side ? <Btn kind="soft" label={day.side.label} onPress={day.side.go} testID="change" /> : null}{ready && !big ? <Btn kind="soft" label="2 min" onPress={day.open('snacks')} testID="short" /> : null}</View>
    </View>}>
      {glass && !big && (ready || day.mode === 'going') ? <View style={[v.behind, { bottom: low ? 84 : 262 }]}><Fig move={s.plan[s.move].id} play under={edge - 8} zoom={0.76} testID="figure" /></View> : null}
      <View style={[k.grow, v.read]} pointerEvents="box-none">
        <T role="bodyStrong" c="soft">{day.title}</T>
        {ready || day.mode === 'going' ? <><Num size={low ? (glass ? 88 : 104) : big ? 120 : glass ? 108 : 164} unit={ready ? 'min' : `of ${day.sets} sets`} style={v.giant}>{ready ? s.minutes : day.logged}</Num>
          <View style={[v.sum, glass && !low && { backgroundColor: look.panel, borderRadius: look.radius, padding: 16 }, glass && !low && look.card]}><T role="sectionTitle" style={look.number}>{ready ? `${day.sets} sets, done by ${clockOf(NOW + s.minutes)}` : day.line}</T><Shares />
          {low || big ? null : <View style={v.names}>{s.plan.map((e) => <View key={e.id} style={k.between}><T>{liftOf(e.id).name}</T><T role="bodyStrong" c="soft" style={look.number}>{`${e.sets} × ${liftOf(e.id).reps}`}</T></View>)}</View>}
          {ready && s.minutes !== 35 && !big && low ? <T role="meta" c="soft">{`${Math.abs(day.sets - full)} sets ${day.sets < full ? 'fewer' : 'more'} than usual`}</T> : null}</View></>
          : <><Num size={low ? 72 : 96} style={v.giant}>{day.next}</Num><T role="sectionTitle">Next workout, 35 min</T></>}
      </View>
    </Page>
  );
}
export function ThumbWork() {
  const { s, act, low, big } = useApp(), look = useLook(), l = liftOf(s.plan[s.move].id), next = s.plan[s.move + 1];
  return (
    <View style={[k.fill, { backgroundColor: look.page }]} testID="work">
      <WorkHead />
      <View style={[k.grow, v.workTop]}>
        <View style={v.fig}><Fig move={l.id} play={s.pausedAt === null} bare={!l.kg} zoom={0.76} ground={look.page} testID="figure" /></View>
        <View style={v.set}><T role="bodyStrong" c="soft">Set</T><Arrive id={`${s.move}-${s.set}`}><Num size={low ? 96 : 132} style={v.giant} label={`Set ${s.set + 1} of ${s.plan[s.move].sets}`}>{s.set + 1}</Num></Arrive><T role="bodyStrong" c="soft">{`of ${s.plan[s.move].sets}`}</T></View>
      </View>
      <View style={[k.gutter, v.about]}><T role="exerciseTitle" accessibilityRole="header">{l.name}</T><T>{low || big ? `${l.cues[0]}.` : `${l.cues[0]}. ${l.cues[1]}.`}</T><Shares /></View>
      <RestLine />
      <LogPad />
      <View style={[v.moves, { backgroundColor: look.id === 'layer' ? 'transparent' : look.panel, marginTop: low ? 0 : -30, paddingBottom: low ? 4 : 26 }]}><Pressable testID="prev-move" accessibilityRole="button" disabled={!s.move} onPress={() => act({ type: 'goto', move: s.move - 1 })} style={[v.move, !s.move && k.off]}><T role="bodyStrong">Back</T></Pressable><Pressable testID="next-move" accessibilityRole="button" disabled={!next} onPress={() => act({ type: 'goto', move: s.move + 1 })} style={[v.move, v.moveNext, !next && k.off]}><T role="bodyStrong" numberOfLines={1}>{next ? (big ? 'Next' : `Next: ${liftOf(next.id).name}`) : 'Last movement'}</T></Pressable></View>
    </View>
  );
}
const v = StyleSheet.create({
  behind: { position: 'absolute', left: '46%', right: 0, top: 0 },
  ruler: { flexDirection: 'row', alignSelf: 'center', alignItems: 'flex-end', justifyContent: 'space-between', cursor: 'grab' as never }, tick: { width: 28, alignItems: 'center', gap: 3 }, space: { height: 21 }, shares: { flexDirection: 'row', gap: 10 }, units: { flexDirection: 'row', gap: 3 }, unit: { flex: 1, height: 14, borderRadius: 5 },
  foot: { paddingHorizontal: 20, paddingTop: 6, paddingBottom: 4, gap: 10 }, week: { paddingHorizontal: 0, marginHorizontal: -8 }, go: { flexDirection: 'row', gap: 8 }, read: { paddingHorizontal: 24, paddingTop: 8, justifyContent: 'space-evenly' }, giant: { letterSpacing: -4 }, sum: { gap: 14 }, names: { gap: 5 },
  workTop: { flexDirection: 'row' }, fig: { flex: 1 }, set: { width: 136, justifyContent: 'center', paddingLeft: 8 }, about: { gap: 6, paddingTop: 4 }, moves: { flexDirection: 'row', paddingHorizontal: 16 }, move: { minHeight: 48, minWidth: 72, justifyContent: 'center' }, moveNext: { flex: 1, alignItems: 'flex-end' },
});
