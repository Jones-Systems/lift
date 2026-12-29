// 1. Each day is a page. The week is a rail; the days lie side by side and you swipe between them. The button under the
// pages never moves. A workout works the same way: its movements are pages, over controls that stay put.
import { useEffect, useRef, useState } from 'react';
import { ScrollView, useWindowDimensions, View } from 'react-native';
import { clock, dayName, SNACK, TODAY, WEEK } from './data';
import { Btn, Enter, Fill, IconBtn, k, Leave, LengthChips, LogBtn, LogSteps, Note, Row, SetsAcross, T, useEnv, useSnack, useWork, WeekRow, Month } from './kit';
import { useLead } from './lead';
import { c, gutter, r } from './look';
import { Felt, Figure, MoveLine, Screen, Scroll, useFinish } from './parts';
import { movesOf, titleOf, useToday } from './state';

/** Pages side by side that follow, and report, which one is on. */
export function Pages({ at, count, onAt, render, width }: { at: number; count: number; onAt: (i: number) => void; render: (i: number) => React.ReactNode; width: number }) {
  const { calm } = useEnv(), ref = useRef<ScrollView | null>(null), timer = useRef<ReturnType<typeof setTimeout> | null>(null), seen = useRef(-1), [high, setHigh] = useState(0);
  // Until a move made by the app has arrived, its scrolling is not taken for a swipe.
  const aim = useRef<number | null>(at), free = useRef<ReturnType<typeof setTimeout> | null>(null);
  const go = (i: number, animated: boolean) => { aim.current = i; if (timer.current) clearTimeout(timer.current); if (free.current) clearTimeout(free.current); free.current = setTimeout(() => { aim.current = null; }, 700); ref.current?.scrollTo({ x: i * width, animated }); };
  useEffect(() => { if (seen.current === at) return; const animated = seen.current !== -1 && !calm; seen.current = at; go(at, animated); }, [at, width, calm]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => () => { if (timer.current) clearTimeout(timer.current); if (free.current) clearTimeout(free.current); }, []);
  return <ScrollView ref={ref} horizontal pagingEnabled showsHorizontalScrollIndicator={false} scrollEventThrottle={32} style={k.fill} contentContainerStyle={{ width: width * count, height: high || undefined }} onLayout={(e) => { setHigh(e.nativeEvent.layout.height); go(at, false); }}
    onScroll={(e) => { const x = e.nativeEvent.contentOffset.x, i = Math.round(x / width); if (aim.current !== null) { if (Math.abs(x - aim.current * width) < 2) aim.current = null; return; } if (timer.current) clearTimeout(timer.current); timer.current = setTimeout(() => { if (i !== seen.current && i >= 0 && i < count) { seen.current = i; onAt(i); } }, 140); }}>
    {Array.from({ length: count }, (_, i) => <View key={i} style={{ width, height: high || undefined }} aria-hidden={i !== at} pointerEvents={i === at ? 'auto' : 'none'}>{Math.abs(i - at) < 2 ? render(i) : null}</View>)}
  </ScrollView>;
}
export const usePageWidth = () => Math.min(440, useWindowDimensions().width);

export function V1() { const { s } = useToday(); return s.view === 'workout' ? <Work /> : s.view === 'snack' ? <Snack /> : s.view === 'finish' ? <Finish /> : <Days />; }

function Days() {
  const { s, act } = useToday(), width = usePageWidth(), lead = useLead(true), [month, setMonth] = useState(false), date = s.selected, inWeek = WEEK.findIndex((d) => d === date);
  return (
    <Screen>
      <Row style={{ paddingHorizontal: gutter, justifyContent: 'space-between' }}><T strong v="lead">{`${dayName(date)}, ${date} October`}</T><IconBtn testID="lt3-month" tone="clear" icon={month ? 'x' : 'calendar-days'} label={month ? 'Close the month' : 'Open the month'} onPress={() => setMonth(!month)} /></Row>
      {month ? <Enter y={-10} style={{ paddingHorizontal: 12 }}><Month high={46} onPick={(d) => { act({ type: 'select', date: d }); setMonth(false); }} /></Enter> : <WeekRow style={{ paddingHorizontal: 12 }} />}
      {inWeek < 0 ? <DayPage date={date} /> : <Pages at={inWeek} count={7} width={width} onAt={(i) => act({ type: 'select', date: WEEK[i] })} render={(i) => <DayPage date={WEEK[i]} />} />}
      <View style={{ paddingHorizontal: gutter, paddingVertical: 8, minHeight: 72 }}>{lead.main ? <Btn testID={`lt3-${lead.main.id}`} onPress={lead.main.run}>{lead.main.label}</Btn> : <Btn testID="lt3-snack" tone="quiet" onPress={() => act({ type: 'snack' })}>4-minute snack</Btn>}</View>
    </Screen>
  );
}
function DayPage({ date }: { date: number }) {
  const { s, act, day } = useToday(), snack = () => act({ type: 'snack' }), here = s.selected === date, lead = useLead(true), d = s.days[date], moves = movesOf(d, s.sore);
  if (!here) return <View style={{ paddingHorizontal: gutter, paddingTop: 16 }}><T v="title" display>{d.kind === 'workout' ? titleOf(d) : 'Rest day'}</T></View>;
  const list = lead.kind === 'workout' || lead.kind === 'later' || lead.kind === 'open';
  return (
    <Scroll inside={{ paddingHorizontal: gutter, paddingTop: 14, gap: 10 }}>
      <T v="title" display header>{lead.title}</T><T soft>{lead.line}</T><Note at={['day', 'time', 'length', 'body']} />
      {list ? <><View style={{ gap: 2, paddingVertical: 4 }}>{moves.map((m) => <MoveLine key={m.id} m={m} length={d.length} />)}</View>{lead.kind !== 'open' ? <LengthChips /> : null}</>
        : <Figure move={SNACK[0].id} style={{ flex: 1, minHeight: 190 }} />}
      <Row gap={22} wrap>{lead.others.map((o) => <Btn key={o.id} testID={`lt3-${o.id}`} tone="text" onPress={o.run}>{o.label}</Btn>)}{day.date === TODAY && lead.kind === 'workout' ? <Btn testID="lt3-snack" tone="text" onPress={snack}>4-minute snack instead</Btn> : null}</Row>
    </Scroll>
  );
}


function Work() {
  const w = useWork(), { big } = useEnv(), width = usePageWidth(); if (!w) return null; const { x, act } = w;
  return (
    <Screen>
      <Row style={{ paddingHorizontal: 14 }} gap={8}><Leave /><Fill><Row gap={6}>{x.moves.map((m, i) => { const n = x.logged.filter((l) => l.move === i).length / m.sets[x.length]; return <View key={m.id} style={{ flex: 1, height: 8, borderRadius: r.full, backgroundColor: c.quiet, overflow: 'hidden' }}><View style={{ width: `${n * 100}%`, height: 8, backgroundColor: c.green }} /></View>; })}</Row></Fill><T soft>{clock(x.seconds)}</T><Btn testID="lt3-finish" tone="text" onPress={() => act({ type: 'finish' })}>Finish</Btn></Row>
      <Pages at={x.move} count={x.moves.length} width={width} onAt={(i) => act({ type: 'go', move: i })} render={(i) => { const m = x.moves[i]; return (
        <View style={{ flex: 1, paddingHorizontal: gutter }}>{i === x.move ? <Figure move={m.id} style={{ flex: 1, minHeight: 90 }} /> : <Fill />}<T v="title" display header>{m.name}</T><T v="lead">{m.cue}</T>{big ? null : <T soft>{m.more}</T>}</View>); }} />
      <View style={{ paddingHorizontal: gutter, gap: 8 }}>
        <Note at="set" keep /><Row style={{ justifyContent: 'space-between' }}><T strong v="lead" live>{w.line}</T><T soft>{w.aim}</T></Row><SetsAcross /><Row gap={14}><LogSteps /></Row><LogBtn />
      </View>
    </Screen>
  );
}
function Snack() {
  const n = useSnack(); if (!n) return null;
  return <Screen><Row style={{ paddingHorizontal: 14 }}><IconBtn testID="lt3-snack-stop" icon="x" label="Stop the snack" onPress={() => n.act({ type: 'snack-stop' })} /><Fill><Row gap={6}>{SNACK.map((p, i) => <View key={p.id} style={{ flex: 1, height: 8, borderRadius: 8, backgroundColor: c.quiet, overflow: 'hidden' }}><View style={{ height: 8, width: `${(i < n.part ? 1 : i === n.part ? n.share : 0) * 100}%`, backgroundColor: c.green }} /></View>)}</Row></Fill><IconBtn testID="lt3-snack-pause" icon={n.paused ? 'play' : 'pause'} label={n.paused ? 'Carry on' : 'Pause'} onPress={() => n.act({ type: 'snack-pause' })} /></Row>
    <Figure move={n.move.id} style={{ flex: 1 }} /><View style={{ paddingHorizontal: gutter, gap: 6 }}><Row style={{ justifyContent: 'space-between' }}><T v="title" display header style={k.shrink}>{n.move.name}</T><T v="head">{clock(n.left)}</T></Row><T v="lead">{n.move.cue}</T><T soft style={{ marginBottom: 8 }}>{n.then ? `Then ${n.then.toLowerCase()}` : 'Last one'}</T><Btn testID="lt3-snack-next" onPress={n.next}>{n.last ? 'Finish' : 'Next movement'}</Btn></View></Screen>;
}
function Finish() {
  const f = useFinish();
  return <Screen><View style={{ flex: 1, paddingHorizontal: gutter, justifyContent: 'center', gap: 14 }}><T v="title" display header>{f.title}</T><T v="lead">{f.line}</T><WeekRow style={{ marginHorizontal: -10 }} onPick={f.close} />{f.sets ? <Felt /> : null}<T soft>{f.next}</T></View><View style={{ paddingHorizontal: gutter }}><Btn testID="lt3-close" onPress={f.close}>Back to today</Btn></View></Screen>;
}
