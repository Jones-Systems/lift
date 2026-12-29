// 7. Days down the side. The week is a column at the left, the chosen day fills the rest, and each movement opens where it
// stands. In a workout the same column holds the movements, and the log stacks beside it.
import { useState, type ReactNode } from 'react';
import { Pressable, View } from 'react-native';
import { Icon } from '../../shared/icons';
import { clock, dayName, shortName, SNACK, TODAY, WEEK } from './data';
import { Btn, dayLabel, Enter, Fill, IconBtn, k, Leave, LengthChips, LogBtn, LogSteps, Mark, Month, Note, Row, SetsAcross, T, useEnv, useSnack, useWork } from './kit';
import { useLead } from './lead';
import { c, r } from './look';
import { Felt, Figure, Screen, Scroll, setsLine, useFinish } from './parts';
import { useToday } from './state';

export function V7() { const { s } = useToday(); return s.view === 'workout' ? <Work /> : s.view === 'snack' ? <Snack /> : s.view === 'finish' ? <Finish /> : <Day />; }
const RAIL = 78;
/** The column at the left. What is chosen reaches out to the page beside it. */
function Rail({ children, foot }: { children: ReactNode; foot?: ReactNode }) { const { top } = useEnv(); return <View style={{ width: RAIL, backgroundColor: c.quiet, paddingTop: top, paddingBottom: 10 }}><View style={{ flex: 1 }}>{children}</View>{foot}</View>; }
const Stop = ({ on, onPress, label, testID, children }: { on: boolean; onPress: () => void; label: string; testID: string; children: ReactNode }) => <Pressable testID={testID} accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ selected: on }} onPress={onPress} style={{ flex: 1, maxHeight: 96, minHeight: 52, marginLeft: 8, borderTopLeftRadius: r.mid, borderBottomLeftRadius: r.mid, alignItems: 'center', justifyContent: 'center', gap: 1, backgroundColor: on ? c.paper : 'transparent' }}>{children}</Pressable>;

function Day() {
  const { s, act, day, moves } = useToday(), lead = useLead(true), { top, short } = useEnv(), [open, setOpen] = useState<string | null>(null), [month, setMonth] = useState(false), workout = lead.kind === 'workout' || lead.kind === 'later';
  return (
    <Screen flush><View style={{ flex: 1, flexDirection: 'row' }}>
      <Rail foot={<IconBtn testID="lt3-month" tone="clear" icon={month ? 'x' : 'calendar-days'} label={month ? 'Close the month' : 'Open the month'} onPress={() => setMonth(!month)} style={{ alignSelf: 'center' }} />}>
        {WEEK.map((date) => { const d = s.days[date], on = date === s.selected; return <Stop key={date} testID={`lt3-day-${date}`} on={on} label={dayLabel(d)} onPress={() => { act({ type: 'select', date }); setOpen(null); setMonth(false); }}><T v="small" soft={!on} lines={1}>{shortName(date)}</T><Row gap={5}><T v="lead" strong={on || date === TODAY} color={date === TODAY ? c.green : c.ink}>{String(date)}</T>{d.kind === 'workout' ? <Mark d={d} size={10} /> : null}</Row></Stop>; })}
      </Rail>
      <View style={{ flex: 1, paddingTop: top, minWidth: 0 }}>
        {month ? <Enter x={-20} y={0} style={{ paddingHorizontal: 8, flex: 1 }}><T v="title" display header style={{ padding: 10 }}>October</T><Month high={52} onPick={(d) => { act({ type: 'select', date: d }); setMonth(false); }} /></Enter> : <>
          <Scroll inside={{ paddingHorizontal: 18, gap: 6 }}>
            <T soft>{dayName(day.date)}</T><T v={short ? 'head' : 'title'} display header>{lead.title}</T><T soft>{lead.line}</T><Note at={['day', 'time', 'length', 'body']} />
            {workout ? <View style={{ paddingVertical: 4 }}>{moves.map((m) => { const on = open === m.id; return <View key={m.id}><Pressable testID={`lt3-move-${m.id}`} accessibilityRole="button" accessibilityState={{ expanded: on }} accessibilityLabel={`${m.name}, ${setsLine(m, day.length)}`} onPress={() => setOpen(on ? null : m.id)} style={{ minHeight: short ? 52 : 58, flexDirection: 'row', alignItems: 'center', gap: 8 }}><Fill><T strong>{m.name}</T><T soft v="small">{setsLine(m, day.length)}</T></Fill><Icon name={on ? 'chevron-up' : 'chevron-down'} size={20} color={c.soft} /></Pressable>{on ? <Enter style={{ paddingBottom: 10 }}><Figure move={m.id} style={{ height: 190 }} /><T>{m.cue}</T><T soft>{m.more}</T></Enter> : null}</View>; })}</View>
              : lead.kind === 'rest' || lead.kind === 'done' ? <Figure move={SNACK[0].id} style={{ flex: 1, minHeight: 180 }} /> : null}
            {workout ? <LengthChips grow style={{ marginHorizontal: -4 }} /> : null}
            <View style={{ alignItems: 'flex-start' }}>{lead.others.map((o) => <Btn key={o.id} testID={`lt3-${o.id}`} tone="text" onPress={o.run}>{o.label}</Btn>)}{day.date === TODAY && lead.kind === 'workout' ? <Btn testID="lt3-snack" tone="text" onPress={() => act({ type: 'snack' })}>4-minute snack instead</Btn> : null}</View>
          </Scroll>
          <View style={{ paddingHorizontal: 14, paddingBottom: 8 }}>{lead.main ? <Btn testID={`lt3-${lead.main.id}`} onPress={lead.main.run}>{lead.main.label}</Btn> : null}</View></>}
      </View>
    </View></Screen>
  );
}
function Work() {
  const w = useWork(), { top, bottom, short, big } = useEnv(); if (!w) return null; const { x, m, act } = w;
  return (
    <Screen flush style={{ paddingBottom: 0 }}><View style={{ flex: 1, flexDirection: 'row' }}>
      <Rail foot={<Leave style={{ alignSelf: 'center' }} />}>{x.moves.map((o, i) => { const n = x.logged.filter((l) => l.move === i).length, on = i === x.move, all = n >= o.sets[x.length]; return <Stop key={o.id} testID={`lt3-go-${o.id}`} on={on} label={`${o.name}, ${n} of ${o.sets[x.length]} sets logged`} onPress={() => act({ type: 'go', move: i })}>{all ? <Icon name="check" size={22} color={c.green} /> : <T v="lead" strong={on} soft={!on}>{String(i + 1)}</T>}{big ? null : <T v="small" soft>{`${n} of ${o.sets[x.length]}`}</T>}</Stop>; })}</Rail>
      <View style={{ flex: 1, paddingTop: top, paddingBottom: bottom, paddingHorizontal: 18, gap: short ? 6 : 10, minWidth: 0 }}>
        <Row style={{ justifyContent: 'space-between' }}><T soft>{clock(x.seconds)}</T><Btn testID="lt3-finish" tone="text" onPress={() => act({ type: 'finish' })}>Finish</Btn></Row>
        <View><T v={short ? 'head' : 'title'} display header>{m.name}</T><T v="lead">{m.cue}</T>{short || big ? null : <T soft>{m.more}</T>}</View><Figure move={m.id} style={{ flex: 1, minHeight: 60, marginHorizontal: -10 }} />
        <Row style={{ justifyContent: 'space-between' }}><T strong v="lead" live>{w.line}</T><T soft>{`Aim ${m.reps}`}</T></Row>{big ? null : <SetsAcross />}<Row><LogSteps only="reps" /></Row><Row><LogSteps only="kg" /></Row><LogBtn /><Note at="set" keep />
      </View>
    </View></Screen>
  );
}
function Snack() {
  const n = useSnack(), { top, bottom } = useEnv(); if (!n) return null;
  return <Screen flush style={{ paddingBottom: 0 }}><View style={{ flex: 1, flexDirection: 'row' }}><Rail foot={<IconBtn testID="lt3-snack-stop" tone="clear" icon="x" label="Stop the snack" onPress={() => n.act({ type: 'snack-stop' })} style={{ alignSelf: 'center' }} />}>{SNACK.map((p, i) => <View key={p.id} style={{ height: 96, marginLeft: 8, borderTopLeftRadius: r.mid, borderBottomLeftRadius: r.mid, alignItems: 'center', justifyContent: 'center', backgroundColor: i === n.part ? c.paper : 'transparent' }}>{i < n.part ? <Icon name="check" size={22} color={c.green} /> : <T v="lead" strong={i === n.part}>{String(i + 1)}</T>}</View>)}</Rail>
    <View style={{ flex: 1, paddingTop: top, paddingBottom: bottom, paddingHorizontal: 18, gap: 8 }}><T v="title" display header>{n.move.name}</T><T v="lead">{n.move.cue}</T><Figure move={n.move.id} style={{ flex: 1, marginHorizontal: -10 }} /><T v="title">{clock(n.left)}</T><T soft>{n.then ? `Then ${n.then.toLowerCase()}` : 'Last one'}</T><Btn testID="lt3-snack-pause" tone="quiet" onPress={() => n.act({ type: 'snack-pause' })}>{n.paused ? 'Carry on' : 'Pause'}</Btn><Btn testID="lt3-snack-next" onPress={n.next}>{n.last ? 'Finish' : 'Next movement'}</Btn></View></View></Screen>;
}
function Finish() {
  const f = useFinish(), { s } = useToday(), { top, bottom } = useEnv();
  return <Screen flush style={{ paddingBottom: 0 }}><View style={{ flex: 1, flexDirection: 'row' }}><Rail>{WEEK.map((date) => <Stop key={date} testID={`lt3-day-${date}`} on={date === TODAY} label={dayLabel(s.days[date])} onPress={f.close}><T v="small" lines={1}>{shortName(date)}</T><Mark d={s.days[date]} size={14} /></Stop>)}</Rail><View style={{ flex: 1, paddingTop: top, paddingBottom: bottom, paddingHorizontal: 18, gap: 12 }}><Fill /><T v="title" display header>{f.title}</T><T v="lead">{f.line}</T><T soft>{f.next}</T><Fill />{f.sets ? <Felt /> : null}<Btn testID="lt3-close" onPress={f.close}>Back to today</Btn></View></View></Screen>;
}
