// 8. Layout 1 in one calm tone. Today fills the screen with a quiet green-grey and one large number: how long it takes.
// The other days and the workout are paper, so the colour marks a single moment.
import { useEffect, useState, type ReactNode } from 'react';
import { Pressable, View } from 'react-native';
import { clock, dayName, fullName, SNACK, TODAY, WEEK, type Length } from './data';
import { Btn, dayLabel, Enter, Fill, IconBtn, k, Leave, LogBtn, LogSteps, Mark, Month, Note, Row, T, useEnv, useSnack, useWork, WeekRow } from './kit';
import { list, useLead } from './lead';
import { c, gutter, r } from './look';
import { Felt, Figure, MoveLine, Screen, Scroll, useFinish } from './parts';
import { movesOf, titleOf, useToday, type State } from './state';
import { Pages, usePageWidth } from './V1';

const MAT = '#b9cecb';
/** Only today, and only while there is something to begin, wears the tone. */
export const toneOf = (s: State): string => (s.selected === TODAY && s.view !== 'finish' ? c.tone : c.paper);
export function V8() { const { s } = useToday(); return s.view === 'workout' ? <Work /> : s.view === 'snack' ? <Snack /> : s.view === 'finish' ? <Finish /> : <Days />; }

function Days() {
  const { s, act } = useToday(), width = usePageWidth(), lead = useLead(true), [month, setMonth] = useState(false), at = WEEK.findIndex((d) => d === s.selected), bg = toneOf(s), pick = bg === c.tone ? c.paper : c.quiet;
  return (
    <Screen bg={bg}>
      <View style={{ paddingHorizontal: 12, flexDirection: 'row' }} accessibilityLabel="This week">{WEEK.map((date) => { const d = s.days[date], on = date === s.selected; return <Pressable key={date} testID={`lt3-day-${date}`} accessibilityRole="button" accessibilityLabel={dayLabel(d)} accessibilityState={{ selected: on }} onPress={() => act({ type: 'select', date })} style={{ flex: 1, minHeight: 60, alignItems: 'center', justifyContent: 'center', gap: 4, borderRadius: r.full, backgroundColor: on ? pick : 'transparent' }}><T v="lead" strong={on || date === TODAY}>{String(date)}</T><Mark d={d} size={10} /></Pressable>; })}</View>
      <Row style={{ paddingHorizontal: gutter, justifyContent: 'space-between' }}><T strong v="lead">{s.selected === TODAY ? `Today, ${fullName(TODAY)}` : `${dayName(s.selected)}, ${s.selected} October`}</T><IconBtn testID="lt3-month" tone="clear" icon={month ? 'x' : 'calendar-days'} label={month ? 'Close the month' : 'Open the month'} onPress={() => setMonth(!month)} /></Row>
      {month ? <Enter y={-10} style={{ paddingHorizontal: 12, flex: 1 }}><Month high={56} onPick={(d) => { act({ type: 'select', date: d }); setMonth(false); }} /></Enter>
        : at < 0 ? <DayPage date={s.selected} /> : <Pages at={at} count={7} width={width} onAt={(i) => act({ type: 'select', date: WEEK[i] })} render={(i) => <DayPage date={WEEK[i]} />} />}
      <View style={{ paddingHorizontal: gutter, paddingVertical: 8, minHeight: 72 }}>{lead.main ? <Btn testID={`lt3-${lead.main.id}`} onPress={lead.main.run}>{lead.main.label}</Btn> : <Btn testID="lt3-snack" tone="white" onPress={() => act({ type: 'snack' })}>4-minute snack</Btn>}</View>
    </Screen>
  );
}
const LENGTHS: Length[] = [10, 20, 35];
function DayPage({ date }: { date: number }) {
  const { s, act, day } = useToday(), lead = useLead(true), { short, big } = useEnv(), [open, setOpen] = useState(false), d = s.days[date], here = s.selected === date, moves = movesOf(d, s.sore);
  useEffect(() => { if (!here) setOpen(false); }, [here]);
  if (!here) return <View style={{ paddingHorizontal: gutter, paddingTop: 16 }}><T v="title" display>{d.kind === 'workout' ? titleOf(d) : 'Rest day'}</T></View>;
  const list1 = lead.kind === 'workout' || lead.kind === 'later', bg = toneOf(s), n = LENGTHS.indexOf(day.length), others = <Row gap={22} wrap>{lead.others.map((o) => <Btn key={o.id} testID={`lt3-${o.id}`} tone="text" onPress={o.run}>{o.label}</Btn>)}{date === TODAY && list1 ? <Btn testID="lt3-snack" tone="text" onPress={() => act({ type: 'snack' })}>4-minute snack</Btn> : null}</Row>;
  if (!list1) return <View style={{ flex: 1, paddingHorizontal: gutter, gap: 6 }}><T v="title" display header>{lead.title}</T><T v="lead">{lead.line}</T><Note at={['day', 'time', 'length', 'body']} /><Figure move={lead.kind === 'open' ? 'back-squat' : SNACK[0].id} ground={bg} mat={MAT} style={{ flex: 1, minHeight: 120, marginHorizontal: -gutter }} />{others}</View>;
  const steps = <Row style={{ minHeight: 56 }} gap={8} wrap={big}><IconBtn testID="lt3-shorter" icon="minus" tone={bg === c.tone ? 'white' : 'quiet'} label="A shorter workout" disabled={n <= 0} onPress={() => act({ type: 'length', length: LENGTHS[n - 1] })} /><IconBtn testID="lt3-longer" icon="plus" tone={bg === c.tone ? 'white' : 'quiet'} label="A longer workout" disabled={n >= 2} onPress={() => act({ type: 'length', length: LENGTHS[n + 1] })} /><Fill><Note at={['day', 'time', 'length', 'body']} /></Fill></Row>;
  if (big) return <Scroll inside={{ paddingHorizontal: gutter, gap: 6 }}><T v="lead" strong header>{lead.title}</T><T v="title" display>{`${day.length} minutes`}</T>{steps}{moves.map((m) => <MoveLine key={m.id} m={m} length={day.length} />)}{others}</Scroll>;
  return (
    <View style={{ flex: 1, paddingHorizontal: gutter }}>
      <T v="lead" strong header>{lead.title}</T>{s.scenario === 'first' && date === TODAY ? <T>Nothing recorded yet, so start light.</T> : null}
      {open ? <Scroll>{<Enter>{moves.map((m) => <MoveLine key={m.id} m={m} length={day.length} />)}</Enter>}</Scroll>
        : <View style={{ flex: 1, minHeight: 0 }}><Figure move={moves[0].id} ground={bg} mat={MAT} style={{ position: 'absolute', top: 0, bottom: 0, right: -gutter, left: short ? 150 : 96 }} />
          <View style={{ position: 'absolute', left: 0, bottom: 0 }}><Enter key={day.length} y={24}><T v={short ? 'hero' : 'giant'} display style={{ letterSpacing: short ? -2 : -6 }}>{String(day.length)}</T></Enter><T v="lead" strong>minutes</T></View></View>}
      {steps}
      <Pressable testID="lt3-list" accessibilityRole="button" accessibilityState={{ expanded: open }} onPress={() => setOpen(!open)} style={{ minHeight: 48, justifyContent: 'center' }}>{open ? null : <T>{list(moves)}</T>}<T strong color={c.green}>{open ? 'Hide the sets' : 'See the sets'}</T></Pressable>{others}
    </View>
  );
}
function Work() {
  const w = useWork(), { short, big } = useEnv(), width = usePageWidth(); if (!w) return null; const { x, act } = w;
  return (
    <Screen>
      <Row style={{ paddingHorizontal: 14 }} gap={8}><Leave /><Fill><T soft center>{`Movement ${x.move + 1} of ${x.moves.length}, ${clock(x.seconds)}`}</T></Fill><Btn testID="lt3-finish" tone="text" onPress={() => act({ type: 'finish' })}>Finish</Btn></Row>
      <Pages at={x.move} count={x.moves.length} width={width} onAt={(i) => act({ type: 'go', move: i })} render={(i) => { const m = x.moves[i]; return <View style={{ flex: 1 }}>{i === x.move ? <Figure move={m.id} style={{ flex: 1, minHeight: 90 }} /> : <Fill />}<View style={{ paddingHorizontal: gutter }}><T v="lead" strong header>{m.name}</T><T v={short ? 'lead' : 'head'} strong={!short}>{m.cue}</T>{short || big ? null : <T soft>{m.more}</T>}</View></View>; }} />
      <View style={{ paddingHorizontal: gutter, gap: 8 }}>
        <Note at="set" keep />
        <Row gap={16}><View style={{ minWidth: 118 }}><T v="hero" display>{w.resting ? clock(x.rest!) : String(w.done ? x.logged.length : x.set)}</T><T soft>{w.done ? 'sets logged' : w.resting ? 'rest' : `set, of ${w.total}`}</T></View><Fill><T>{w.aim}</T>{w.marks.map((l, i) => l ? <T key={i} v="small" soft>{`Set ${i + 1}: ${l.reps} × ${l.kg ? `${l.kg} kg` : 'bodyweight'}`}</T> : null)}</Fill></Row>
        <Row gap={14}><LogSteps /></Row><LogBtn />
      </View>
    </Screen>
  );
}
function Shell({ bg, children, foot }: { bg: string; children: ReactNode; foot: ReactNode }) { return <Screen bg={bg}><View style={{ flex: 1, paddingHorizontal: gutter }}>{children}</View><View style={{ paddingHorizontal: gutter, gap: 8 }}>{foot}</View></Screen>; }
function Snack() {
  const n = useSnack(); if (!n) return null;
  return <Shell bg={c.tone} foot={<Row><Btn testID="lt3-snack-pause" tone="white" style={k.fill} onPress={() => n.act({ type: 'snack-pause' })}>{n.paused ? 'Carry on' : 'Pause'}</Btn><Btn testID="lt3-snack-next" style={k.fill} onPress={n.next}>{n.last ? 'Finish' : 'Next'}</Btn></Row>}>
    <Row style={{ marginLeft: -8 }}><IconBtn testID="lt3-snack-stop" tone="white" icon="x" label="Stop the snack" onPress={() => n.act({ type: 'snack-stop' })} /><T soft>{`${n.part + 1} of ${n.total}`}</T></Row>
    <Figure move={n.move.id} ground={c.tone} mat={MAT} style={{ flex: 1, marginHorizontal: -gutter }} /><T v="lead" strong header>{n.move.name}</T><T v="lead">{n.move.cue}</T><T v="hero" display>{clock(n.left)}</T><T style={{ marginBottom: 12 }}>{n.then ? `Then ${n.then.toLowerCase()}` : 'Last one'}</T></Shell>;
}
function Finish() {
  const f = useFinish(), { s } = useToday(), sets = s.finished?.sets ?? 0;
  return <Shell bg={c.paper} foot={<Btn testID="lt3-close" onPress={f.close}>Back to today</Btn>}><Fill /><T v="lead" strong header>{f.title}</T>{sets ? <><T v="giant" display style={{ letterSpacing: -6 }}>{String(sets)}</T><T v="lead">{f.line.replace(/^\d+ /, '')}</T></> : <T v="title" display>{f.line}</T>}<WeekRow onPick={f.close} style={{ marginHorizontal: -10, marginVertical: 18 }} />{f.sets ? <Felt /> : null}<T soft>{f.next}</T><Fill /></Shell>;
}
