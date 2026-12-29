// 10. Layout 7 in large lettering. No panels at all: size and weight alone say what matters. The figure stays away until
// you ask to see a movement, and then has the page to itself for a moment.
import { useEffect, useState, type ReactNode } from 'react';
import { Pressable, View } from 'react-native';
import { clock, dayName, shortName, SNACK, TODAY, WEEK, type Length } from './data';
import { Btn, dayLabel, Enter, Fill, IconBtn, Leave, LogBtn, LogSteps, Mark, Month, Note, Row, T, useEnv, useNarrow, useSnack, useWork } from './kit';
import { useLead } from './lead';
import { c } from './look';
import { Felt, Figure, Screen, Scroll, setsLine, useFinish } from './parts';
import { useToday } from './state';

export function V10() { const { s } = useToday(); return s.view === 'workout' ? <Work /> : s.view === 'snack' ? <Snack /> : s.view === 'finish' ? <Finish /> : <Day />; }
const Page = ({ rail, foot, children }: { rail: ReactNode; foot?: ReactNode; children: ReactNode }) => { const { top } = useEnv(); return <Screen flush><View style={{ flex: 1, flexDirection: 'row', paddingTop: top }}><View style={{ width: 70, paddingLeft: 8 }}><View style={{ flex: 1 }}>{rail}</View>{foot}</View><View style={{ flex: 1, minWidth: 0, paddingRight: 20, paddingLeft: 10 }}>{children}</View></View></Screen>; };
const Tick = ({ on, label, testID, onPress, children }: { on: boolean; label: string; testID: string; onPress: () => void; children: ReactNode }) => <Pressable testID={testID} accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ selected: on }} onPress={onPress} style={{ flex: on ? 1.5 : 1, minHeight: 48, justifyContent: 'center' }}>{children}</Pressable>;

function Day() {
  const { s, act, day, moves } = useToday(), lead = useLead(true), { short, scale } = useEnv(), narrow = useNarrow(), [open, setOpen] = useState<string | null>(null), [month, setMonth] = useState(false), workout = lead.kind === 'workout' || lead.kind === 'later', size = scale > 1.3 ? 'lead' : narrow || short ? 'lead' : 'head';
  useEffect(() => setOpen(null), [s.selected, day.length]);
  return (
    <Page foot={<IconBtn testID="lt3-month" tone="clear" icon={month ? 'x' : 'calendar-days'} label={month ? 'Close the month' : 'Open the month'} onPress={() => setMonth(!month)} />}
      rail={WEEK.map((date) => { const d = s.days[date], on = date === s.selected; return <Tick key={date} testID={`lt3-day-${date}`} on={on} label={dayLabel(d)} onPress={() => { act({ type: 'select', date }); setMonth(false); }}>{on ? <Enter y={0} x={-12}><T v="small" strong>{shortName(date)}</T><T v={short ? 'title' : 'hero'} strong color={date === TODAY ? c.green : c.ink} style={{ letterSpacing: -3 }}>{String(date)}</T></Enter> : <T v="lead" soft>{String(date)}</T>}{d.kind === 'workout' ? <Mark d={d} size={9} /> : null}</Tick>; })}>
      {month ? <Enter x={-16} y={0}><T v="title" display header style={{ paddingBottom: 10 }}>October</T><Month high={50} onPick={(d) => { act({ type: 'select', date: d }); setMonth(false); }} /></Enter> : <>
        <Scroll inside={{ gap: 4 }}>
          <T v={short ? 'title' : workout ? 'hero' : 'title'} display header style={workout && !short ? { fontSize: 50, lineHeight: 52, letterSpacing: -1.5 } : undefined}>{workout ? `${day.length} minutes` : lead.title}</T>
          <T v="lead">{workout ? (s.scenario === 'first' && day.date === TODAY ? 'Your first workout. Start light.' : `${lead.title}${day.date === TODAY ? '' : `, ${dayName(day.date)}`}`) : lead.line}</T>
          <Note at={['day', 'time', 'length', 'body']} />
          {workout ? <><Row gap={18} wrap style={{ marginBottom: short ? 0 : 8 }}>{([10, 20, 35] as Length[]).map((n) => <Pressable key={n} testID={`lt3-length-${n}`} accessibilityRole="button" accessibilityLabel={`${n} minutes`} accessibilityState={{ selected: n === day.length }} onPress={() => act({ type: 'length', length: n })} style={{ minHeight: 46, minWidth: 48, justifyContent: 'center' }}><T v="lead" strong={n === day.length} soft={n !== day.length} style={n === day.length ? { textDecorationLine: 'underline', textDecorationColor: c.green } : undefined}>{`${n} min`}</T></Pressable>)}</Row>
            {moves.map((m) => { const on = open === m.id; return <View key={m.id}><Pressable testID={`lt3-move-${m.id}`} accessibilityRole="button" accessibilityState={{ expanded: on }} accessibilityLabel={`${m.name}, ${setsLine(m, day.length)}`} onPress={() => setOpen(on ? null : m.id)} style={{ minHeight: 48, justifyContent: 'center' }}><T v={size} strong color={open && !on ? '#5d7771' : c.ink}>{m.name}</T></Pressable>{on ? <Enter><T v="lead">{m.cue}</T><T soft>{setsLine(m, day.length)}</T><Figure move={m.id} style={{ height: 220, marginLeft: -20 }} /></Enter> : null}</View>; })}</> : null}
          {lead.kind === 'open' ? null : <View style={{ alignItems: 'flex-start', marginTop: 10 }}>{lead.others.map((o) => <Btn key={o.id} testID={`lt3-${o.id}`} tone="text" onPress={o.run}>{o.label}</Btn>)}{workout && day.date === TODAY ? <Btn testID="lt3-snack" tone="text" onPress={() => act({ type: 'snack' })}>4-minute snack</Btn> : null}</View>}
        </Scroll>
        <View style={{ paddingVertical: 8 }}>{lead.main ? <Btn testID={`lt3-${lead.main.id}`} onPress={lead.main.run}>{lead.main.label}</Btn> : null}</View></>}
    </Page>
  );
}
function Work() {
  const w = useWork(), { short, big } = useEnv(), [see, setSee] = useState(false), move = w?.x.move; useEffect(() => setSee(false), [move]); if (!w) return null; const { x, m, act } = w;
  return (
    <Page foot={<Leave style={{ backgroundColor: 'transparent' }} />} rail={x.moves.map((o, i) => { const n = x.logged.filter((l) => l.move === i).length, on = i === x.move; return <Tick key={o.id} testID={`lt3-go-${o.id}`} on={on} label={`${o.name}, ${n} of ${o.sets[x.length]} sets logged`} onPress={() => act({ type: 'go', move: i })}>{on ? <T v={short ? 'title' : 'hero'} strong color={c.green}>{String(i + 1)}</T> : <T v="lead" soft>{String(i + 1)}</T>}<Row gap={4} style={{ marginTop: 3 }}>{Array.from({ length: o.sets[x.length] }, (_, j) => <View key={j} style={{ width: 11, height: 5, borderRadius: 3, backgroundColor: j < n ? c.green : c.quietDown }} />)}</Row></Tick>; })}>
      <Row style={{ justifyContent: 'space-between' }}><T soft>{clock(x.seconds)}</T><Btn testID="lt3-finish" tone="text" onPress={() => act({ type: 'finish' })}>Finish</Btn></Row>
      {see ? <Figure move={m.id} style={{ flex: 1, marginLeft: -20 }} /> : <Scroll><Enter key={m.id} style={{ gap: 8 }}><T v="title" display header style={short ? undefined : { fontSize: 46, lineHeight: 48, letterSpacing: -1.2 }}>{m.name}</T><T v="head" strong={false}>{m.cue}</T>{big ? null : <T soft>{m.more}</T>}</Enter></Scroll>}
      <Btn testID="lt3-see" tone="text" onPress={() => setSee(!see)} style={{ alignSelf: 'flex-start' }}>{see ? 'Back to the words' : 'See the movement'}</Btn>
      <View style={{ gap: short ? 4 : 10 }}><T v="head" strong live>{w.line}</T><T soft>{w.aim}</T><Row><LogSteps only="reps" /></Row><Row><LogSteps only="kg" /></Row><LogBtn /><Note at="set" keep /></View>
    </Page>
  );
}
function Snack() {
  const n = useSnack(), { short } = useEnv(); if (!n) return null;
  return <Page foot={<IconBtn testID="lt3-snack-stop" tone="clear" icon="x" label="Stop the snack" onPress={() => n.act({ type: 'snack-stop' })} />} rail={SNACK.map((p, i) => <View key={p.id} style={{ height: 90, justifyContent: 'center' }}><T v={i === n.part ? 'hero' : 'lead'} strong={i === n.part} soft={i !== n.part} color={i === n.part ? c.green : undefined}>{String(i + 1)}</T></View>)}>
    <T v="title" display header style={short ? undefined : { fontSize: 46, lineHeight: 48, letterSpacing: -1.2 }}>{n.move.name}</T><T v="head">{n.move.cue}</T><Figure move={n.move.id} style={{ flex: 1, marginLeft: -20 }} /><T v="hero" strong>{clock(n.left)}</T><T soft>{n.then ? `Then ${n.then.toLowerCase()}` : 'Last one'}</T><Row gap={8} style={{ paddingTop: 8 }}><Btn testID="lt3-snack-pause" tone="quiet" style={{ flex: 1, paddingHorizontal: 8 }} onPress={() => n.act({ type: 'snack-pause' })}>{n.paused ? 'Carry on' : 'Pause'}</Btn><Btn testID="lt3-snack-next" style={{ flex: 1, paddingHorizontal: 8 }} onPress={n.next}>{n.last ? 'Finish' : 'Next'}</Btn></Row></Page>;
}
function Finish() {
  const f = useFinish(), { s } = useToday();
  return <Page rail={WEEK.map((date) => <Tick key={date} testID={`lt3-day-${date}`} on={date === TODAY} label={dayLabel(s.days[date])} onPress={f.close}><T v={date === TODAY ? 'hero' : 'lead'} strong={date === TODAY} soft={date !== TODAY} color={date === TODAY ? c.green : undefined}>{String(date)}</T><Mark d={s.days[date]} size={date === TODAY ? 14 : 9} /></Tick>)}><Fill /><T v="title" display header style={{ fontSize: 46, lineHeight: 48, letterSpacing: -1.2 }}>{f.title}</T><T v="head">{f.line}</T><T soft style={{ marginTop: 8 }}>{f.next}</T><Fill />{f.sets ? <Felt /> : null}<Btn testID="lt3-close" onPress={f.close}>Back to today</Btn></Page>;
}
