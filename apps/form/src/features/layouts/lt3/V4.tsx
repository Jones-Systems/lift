// 4. The day by the hour. The workout has its place among the other things you do; tap a free stretch and it moves there.
// New here: free time found around your own calendar. A workout is a timeline too, with the open movement in it.
import { useState, type ReactNode } from 'react';
import { Pressable, View } from 'react-native';
import { Icon } from '../../shared/icons';
import { clock, clockTime, dayName, SNACK, TODAY } from './data';
import { Btn, Enter, Fill, IconBtn, k, Leave, LengthChips, LogBtn, LogSteps, Month, Note, Row, SetsAcross, T, useEnv, useSnack, useWork, WeekRow } from './kit';
import { list, useLead } from './lead';
import { c, gutter, r } from './look';
import { Felt, Figure, Screen, Scroll, setsLine, useFinish } from './parts';
import { logged, useToday } from './state';

/** Sample calendar: what else is on, by date. Every other day has only the evening walk. */
const EVENTS: Record<number, [at: number, until: number, what: string][]> = { 7: [[14, 15, 'Dentist'], [18.75, 20, 'Dinner out']], 8: [[10, 11.5, 'Work call'], [19, 20, 'Choir']], 9: [[12, 13, 'Lunch with a friend']] };
const FREE = [9, 13, 15.5, 17.5, 20.5], NOW = 12.67;
export function V4() { const { s } = useToday(); return s.view === 'workout' ? <Work /> : s.view === 'snack' ? <Snack /> : s.view === 'finish' ? <Finish /> : <Hours />; }

/** One thing on the line: its time at the left, a point on the line, and what it is. */
function Stop({ time, strong, children, last, solid, quiet }: { time: string; strong?: boolean; solid?: boolean; quiet?: boolean; last?: boolean; children: ReactNode }) {
  const { scale } = useEnv();
  return <View style={{ flexDirection: 'row', gap: 10 }}><View style={{ width: 82 * Math.min(1.35, scale), paddingTop: 11 }}><T v="small" soft={!strong} strong={strong} lines={1} style={{ textAlign: 'right' }}>{time}</T></View>
    <View style={{ width: 14, alignItems: 'center' }}><View style={{ width: 2, height: 15, backgroundColor: c.line }} /><View style={{ width: solid ? 14 : 8, height: solid ? 14 : 8, borderRadius: 8, backgroundColor: solid ? c.green : quiet ? c.line : c.soft }} />{last ? null : <View style={{ width: 2, flex: 1, backgroundColor: c.line }} />}</View>
    <View style={{ flex: 1, minWidth: 0, paddingBottom: 10 }}>{children}</View></View>;
}
function Hours() {
  const { s, act, day, moves, sets } = useToday(), [listed, setListed] = useState(false), lead = useLead(true), [month, setMonth] = useState(false), isToday = day.date === TODAY, block = lead.kind !== 'rest' && lead.kind !== 'past', at = lead.kind === 'open' ? NOW + 0.01 : day.time, end = at + day.length / 60;
  const events = EVENTS[day.date] ?? [[18.5, 19, 'Evening walk'] as [number, number, string]], canMove = lead.kind === 'workout' || lead.kind === 'later';
  const free = FREE.filter((t) => (!isToday || t > NOW) && events.every(([a, b]) => t + day.length / 60 <= a || t >= b) && (t + 0.6 <= at || t >= end));
  type Item = { t: number; el: ReactNode }; const items: Item[] = [];
  if (isToday && lead.main?.id !== 'snack' && lead.kind !== 'open') items.push({ t: NOW, el: <Stop key="now" time="Now" strong><Pressable testID="lt3-snack" accessibilityRole="button" accessibilityLabel="Start a 4-minute snack now" onPress={() => act({ type: 'snack' })} style={rowBtn}><T strong style={k.fill}>4-minute snack</T><Icon name="play" size={20} color={c.green} /></Pressable></Stop> });
  events.forEach(([a, b, what]) => items.push({ t: a, el: <Stop key={what} time={clockTime(a)} quiet><View style={{ minHeight: 40 + (b - a) * 8, paddingTop: 8 }}><T soft>{what}</T></View></Stop> }));
  if (canMove) free.forEach((t) => items.push({ t, el: <Stop key={t} time={clockTime(t)} quiet><Pressable testID={`lt3-free-${t}`} accessibilityRole="button" accessibilityLabel={`Free at ${clockTime(t)}. Move the workout here`} onPress={() => act({ type: 'time', time: t })} style={[rowBtn, { flexWrap: 'wrap', justifyContent: 'space-between', alignContent: 'center', columnGap: 10, rowGap: 0 }]}><T soft>Free</T><T strong color={c.green}>Move here</T></Pressable></Stop> }));
  items.push({ t: block ? at : NOW, el: (
    <Stop key="workout" time={block ? (lead.kind === 'open' ? 'Now' : clockTime(at)) : isToday ? 'Now' : 'All day'} strong solid>
      <View style={{ backgroundColor: c.quiet, borderRadius: r.mid, padding: 16, gap: 8 }}>
        <T v="head" display header>{lead.title}</T>{canMove ? <T soft>{`${day.length} minutes, until ${clockTime(end)}`}</T> : <T soft>{lead.line}</T>}
        <Note at={['day', 'time', 'length', 'body']} />
        {canMove ? <><Pressable testID="lt3-list" accessibilityRole="button" accessibilityState={{ expanded: listed }} onPress={() => setListed(!listed)} style={{ minHeight: 44, justifyContent: 'center' }}>{listed ? moves.map((m) => <View key={m.id} style={{ paddingVertical: 4 }}><T strong>{m.name}</T><T soft v="small">{setsLine(m, day.length)}</T></View>) : <T>{list(moves)}</T>}<T strong color={c.green} style={{ paddingTop: 4 }}>{listed ? 'Hide the sets' : `See all ${sets} sets`}</T></Pressable><LengthChips grow panel /></> : null}
        {lead.others.filter((o) => o.id !== 'snack').length ? <Row wrap gap={20}>{lead.others.filter((o) => o.id !== 'snack').map((o) => <Btn key={o.id} testID={`lt3-${o.id}`} tone="text" onPress={o.run}>{o.label}</Btn>)}</Row> : null}
      </View>
    </Stop>) });
  items.sort((a, b) => a.t - b.t);
  return (
    <Screen>
      <Row style={{ paddingHorizontal: gutter, justifyContent: 'space-between' }}><T strong v="lead">{`${dayName(day.date)}, ${day.date} October`}</T><IconBtn testID="lt3-month" tone="clear" icon={month ? 'x' : 'calendar-days'} label={month ? 'Close the month' : 'Open the month'} onPress={() => setMonth(!month)} /></Row>
      {month ? <Enter y={-10} style={{ paddingHorizontal: 12 }}><Month high={44} onPick={(d) => { act({ type: 'select', date: d }); setMonth(false); }} /></Enter> : <WeekRow style={{ paddingHorizontal: 12 }} />}
      <Scroll inside={{ paddingRight: 14, paddingTop: 8 }}><Enter key={`${s.selected}-${day.time}`}>{items.map((i) => i.el)}</Enter></Scroll>
      {lead.main ? <View style={{ paddingHorizontal: gutter, paddingVertical: 8 }}><Btn testID={`lt3-${lead.main.id}`} onPress={lead.main.run}>{lead.main.id === 'begin' ? 'Start workout now' : lead.main.label}</Btn></View> : null}
    </Screen>
  );
}
const rowBtn = { minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: 10, paddingRight: 12 } as const;

function Work() {
  const w = useWork(); if (!w) return null; const { x, act } = w, per = x.length / x.moves.length;
  return (
    <Screen>
      <Row style={{ paddingHorizontal: 14 }} gap={8}><Leave /><Fill><T soft center>{`${clock(x.seconds)} so far`}</T></Fill><Btn testID="lt3-finish" tone="text" onPress={() => act({ type: 'finish' })}>Finish</Btn></Row>
      <Scroll inside={{ paddingRight: 14 }}>{x.moves.map((m, i) => { const now = i === x.move, n = Array.from({ length: m.sets[x.length] }, (_, j) => logged(x, i, j + 1)).filter(Boolean).length, done = n >= m.sets[x.length]; return (
        <Stop key={m.id} time={clockTime(NOW + (i * per) / 60)} strong={now} solid={now || done} quiet={!now} last={i === x.moves.length - 1}>
          {now ? <Enter><T v="title" display header>{m.name}</T><T v="lead">{m.cue}</T><T soft>{m.more}</T><Figure move={m.id} style={{ height: 170, marginTop: 4 }} /></Enter>
            : <Pressable testID={`lt3-go-${m.id}`} accessibilityRole="button" accessibilityLabel={`${m.name}, ${n} of ${m.sets[x.length]} sets. Open`} onPress={() => act({ type: 'go', move: i })} style={rowBtn}><T soft={!done} style={k.fill}>{m.name}</T><T soft v="small">{done ? 'Done' : `${m.sets[x.length] - n} ${m.sets[x.length] - n === 1 ? 'set' : 'sets'}`}</T></Pressable>}
        </Stop>); })}</Scroll>
      <View style={{ paddingHorizontal: gutter, paddingTop: 6, gap: 8 }}><Note at="set" keep /><Row style={{ justifyContent: 'space-between' }}><T strong v="lead" live>{w.line}</T><T soft>{w.aim}</T></Row><SetsAcross /><Row gap={14}><LogSteps /></Row><LogBtn /></View>
    </Screen>
  );
}
function Snack() {
  const n = useSnack(); if (!n) return null;
  return <Screen><Row style={{ paddingHorizontal: 14, justifyContent: 'space-between' }}><IconBtn testID="lt3-snack-stop" icon="x" label="Stop the snack" onPress={() => n.act({ type: 'snack-stop' })} /><T soft>{`Done by ${clockTime(NOW + 4 / 60)}`}</T><IconBtn testID="lt3-snack-pause" icon={n.paused ? 'play' : 'pause'} label={n.paused ? 'Carry on' : 'Pause'} onPress={() => n.act({ type: 'snack-pause' })} /></Row>
    <Scroll inside={{ paddingRight: 14, paddingTop: 10 }}>{SNACK.map((p, i) => <Stop key={p.id} time={i === n.part ? clock(n.left) : i < n.part ? 'Done' : clock(p.seconds)} strong={i === n.part} solid={i <= n.part} last={i === 2}>{i === n.part ? <Enter><T v="title" display header>{p.name}</T><T v="lead">{p.cue}</T><Figure move={p.id} style={{ height: 260 }} /></Enter> : <View style={{ minHeight: 48, justifyContent: 'center' }}><T soft>{p.name}</T></View>}</Stop>)}</Scroll>
    <View style={{ paddingHorizontal: gutter }}><Btn testID="lt3-snack-next" onPress={n.next}>{n.last ? 'Finish' : 'Next movement'}</Btn></View></Screen>;
}
function Finish() {
  const f = useFinish();
  return <Screen><Scroll inside={{ paddingRight: gutter, justifyContent: 'center' }}><Stop time="Now" strong solid><T v="title" display header>{f.title}</T><T v="lead" style={{ marginBottom: 14 }}>{f.line}</T>{f.sets ? <Felt /> : null}</Stop><Stop time="Later" quiet><View style={{ minHeight: 48, justifyContent: 'center' }}><T soft>Dinner out, 6:45 PM</T></View></Stop><Stop time="Next" quiet last><View style={{ paddingTop: 9 }}><T>{f.next.replace('Next: ', '').replace(/^./, (x) => x.toUpperCase())}</T></View></Stop></Scroll><View style={{ paddingHorizontal: gutter }}><Btn testID="lt3-close" onPress={f.close}>Back to today</Btn></View></Screen>;
}
