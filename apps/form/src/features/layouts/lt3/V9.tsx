// 9. Layout 2, led by the figure. The upper half is the body in soft light, showing the movement you point at; the snack
// is a white sheet that lies over it and rises when touched. Light and one soft shadow do the work of colour.
import { useEffect, useState } from 'react';
import { Animated, Pressable, ScrollView, View, type ViewStyle } from 'react-native';
import { clock, dayName, SNACK, TODAY } from './data';
import { Btn, Chip, Enter, Fill, IconBtn, k, Leave, LengthChips, LogBtn, LogSteps, Month, Note, Row, T, useEased, useEnv, useSnack, useWork, WeekRow } from './kit';
import { SNACK_WORDS, useLead } from './lead';
import { c, gutter, r } from './look';
import { Felt, Figure, Screen, setsLine, useFinish } from './parts';
import { useToday } from './state';

const LIGHT = c.paper, FLOOR = '#d5e2e1', MAT = '#eef3f1';
/** The same soft light the figure stands in, for the moment the figure steps aside. */
const FADE = { backgroundImage: `linear-gradient(${LIGHT} 45%, ${FLOOR})`, experimental_backgroundImage: `linear-gradient(${LIGHT} 45%, ${FLOOR})` } as ViewStyle;
const sheet = { backgroundColor: c.white, borderTopLeftRadius: 32, borderTopRightRadius: 32, shadowColor: c.ink, shadowOpacity: 0.12, shadowRadius: 24, shadowOffset: { width: 0, height: -6 }, elevation: 8 } as const;
export function V9() { const { s } = useToday(); return s.view === 'workout' ? <Work /> : s.view === 'snack' ? <Snack /> : s.view === 'finish' ? <Finish /> : <Home />; }

function Home() {
  const { s, act, day, moves } = useToday(), { top, short, scale, big } = useEnv(), [change, setChange] = useState(false), tight = short || big, lead = useLead(true), workout = lead.kind === 'workout' || lead.kind === 'later', [risen, setRisen] = useState(false), [seen, setSeen] = useState(0), [part, setPart] = useState(0), [month, setMonth] = useState(false), [head, setHead] = useState(190);
  useEffect(() => { setSeen(0); setRisen(false); }, [s.selected, day.length, s.view]);
  const low = short ? 74 : 122, high = short ? 300 : 370, h = useEased(risen ? high : low), m = moves[Math.min(seen, moves.length - 1)], showing = risen || !workout ? SNACK[part].id : m.id;
  return (
    <Screen flush>
      <View style={{ flex: 1, backgroundColor: FLOOR }}>
        {change && tight ? <View style={[{ position: 'absolute', top: 0, left: 0, right: 0, height: head + 90 }, FADE]} /> : <Figure move={showing} ground={LIGHT} to={FLOOR} mat={MAT} above={head} style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: risen ? high - 30 : workout ? (short ? 150 : 196) + low : 80 + low }} />}
        <View pointerEvents="box-none" style={{ paddingTop: top }} onLayout={(e) => setHead(e.nativeEvent.layout.height)}>
          <Row gap={0} style={{ paddingHorizontal: 8 }}><WeekRow plain style={k.fill} /></Row>
          {month ? <Enter y={-10} style={{ paddingHorizontal: 12, backgroundColor: c.paper }}><Month high={44} onPick={(d) => { act({ type: 'select', date: d }); setMonth(false); }} /></Enter> : null}
          <Row style={{ paddingHorizontal: gutter, paddingTop: 6, alignItems: 'flex-start' }} gap={6}><View style={k.fill}><T v={short ? 'head' : 'title'} display header>{lead.title}</T><T soft>{lead.line}</T></View><IconBtn testID="lt3-month" tone="clear" icon={month ? 'x' : 'calendar-days'} label={month ? 'Close the month' : `Open the month. ${dayName(day.date)} is chosen`} onPress={() => setMonth(!month)} style={{ marginRight: tight ? 0 : -12 }} />{tight && lead.others.some((o) => o.id !== 'snack') && workout ? <IconBtn testID="lt3-change" tone="clear" icon="calendar-clock" label="Change this day" onPress={() => setChange(!change)} style={{ marginRight: -12 }} /> : null}</Row>
        </View>
        <Fill />
        <View style={{ backgroundColor: FLOOR, paddingBottom: 38, paddingTop: 4, gap: 8 }}>
          {risen ? null : workout ? <>
            {change && short ? <LengthChips grow panel style={{ paddingHorizontal: gutter }} /> : null}{change && tight && !s.note ? <Row gap={22} wrap style={{ paddingHorizontal: gutter }}>{lead.others.map((o) => <Btn key={o.id} testID={`lt3-${o.id}`} tone="text" onPress={o.run}>{o.label}</Btn>)}</Row> : null}<Row style={{ paddingHorizontal: gutter, minHeight: 24 }}>{s.note || big || (change && tight) ? null : <T soft v="small">{`${m.cue} ${setsLine(m, day.length)}`}</T>}<Note at={['day', 'time', 'length', 'body']} style={{ minHeight: 24, marginVertical: -10 }} /></Row>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ flexGrow: 0 }} contentContainerStyle={{ paddingHorizontal: gutter - 6, gap: 6 }}>{moves.map((x, i) => <Pressable key={x.id} testID={`lt3-see-${x.id}`} accessibilityRole="button" accessibilityLabel={`${x.name}, ${setsLine(x, day.length)}. Show it`} accessibilityState={{ selected: i === seen }} onPress={() => setSeen(i)} style={{ minHeight: 46, justifyContent: 'center', paddingHorizontal: 14, borderRadius: r.full, backgroundColor: i === seen ? c.white : 'transparent' }}><T strong={i === seen}>{x.name}</T></Pressable>)}</ScrollView>
            <View style={{ paddingHorizontal: gutter, gap: 8 }}>{short ? null : <LengthChips grow panel />}{lead.main ? <Btn testID={`lt3-${lead.main.id}`} onPress={lead.main.run}>{lead.main.label}</Btn> : null}</View></>
            : <View style={{ paddingHorizontal: gutter }}><Note at={['day', 'time', 'length', 'body']} />{lead.main && lead.main.id !== 'snack' ? <Btn testID={`lt3-${lead.main.id}`} onPress={lead.main.run}>{lead.main.label}</Btn> : null}<Row gap={22} wrap>{lead.others.filter((o) => o.id !== 'snack').map((o) => <Btn key={o.id} testID={`lt3-${o.id}`} tone="text" onPress={o.run}>{o.label}</Btn>)}</Row></View>}
        </View>
        <Animated.View style={[sheet, { minHeight: h, marginTop: -30, paddingHorizontal: gutter, paddingTop: 14, paddingBottom: 8 }]}>
          <Row style={{ alignItems: 'center' }}><Pressable testID="lt3-snack-sheet" accessibilityRole="button" accessibilityState={{ expanded: risen }} accessibilityLabel={risen ? 'Fold the snack away' : 'What is in the snack'} onPress={() => { setRisen(!risen); setPart(0); }} style={{ flex: 1, minHeight: 52, justifyContent: 'center' }}><T v="lead" strong>4-minute snack</T>{short && !risen || scale > 1.5 ? null : <T soft v="small">{SNACK_WORDS}</T>}</Pressable>{risen ? <IconBtn testID="lt3-shrink" icon="chevron-down" label="Fold the snack away" onPress={() => setRisen(false)} /> : <IconBtn testID="lt3-snack" icon="play" label="Start the 4-minute snack" onPress={() => act({ type: 'snack' })} />}</Row>
          {risen ? <Enter style={{ flex: 1, gap: 10, paddingTop: 8 }}><Row gap={6} wrap>{SNACK.map((p, i) => <Chip key={p.id} testID={`lt3-part-${i}`} on={i === part} onPress={() => setPart(i)}>{p.name}</Chip>)}</Row><T v="lead">{SNACK[part].cue}</T><T soft>No equipment. Stop whenever you like.</T><Fill /><Btn testID="lt3-snack" onPress={() => act({ type: 'snack' })}>Start snack</Btn></Enter>
            : !tight && workout ? <Row gap={22} wrap>{lead.others.map((o) => <Btn key={o.id} testID={`lt3-${o.id}`} tone="text" onPress={o.run}>{o.label}</Btn>)}</Row> : null}
        </Animated.View>
      </View>
    </Screen>
  );
}
/** Sets as a line of bars: full, under way, to come. */
function Bars() { const w = useWork(), { big } = useEnv(); if (!w) return null; return <Row gap={6}>{w.marks.map((l, i) => <View key={i} accessible accessibilityLabel={`Set ${i + 1}: ${l ? `${l.reps} reps, ${l.kg ? `${l.kg} kg` : 'bodyweight'}` : 'to come'}`} style={{ flex: 1, minHeight: 30, borderRadius: 18, alignItems: 'center', justifyContent: 'center', backgroundColor: l ? c.mint : c.wash, borderWidth: 2, borderColor: !l && !w.done && i + 1 === w.x.set ? c.green : 'transparent' }}><T v="small" strong={!!l} soft={!l} lines={1}>{l ? (big ? String(l.reps) : `${l.reps} × ${l.kg || 'body'}`) : String(i + 1)}</T></View>)}</Row>; }
function Work() {
  const w = useWork(), { top, bottom, short, big } = useEnv(), [head, setHead] = useState(170); if (!w) return null; const { x, m, act } = w;
  return (
    <Screen flush style={{ paddingBottom: 0 }}>
      <View style={{ flex: 1 }}><Figure move={m.id} ground={LIGHT} to={FLOOR} mat={MAT} above={head} style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 20 }} />
        <View pointerEvents="box-none" style={{ paddingTop: top }} onLayout={(e) => setHead(e.nativeEvent.layout.height)}><Row style={{ paddingHorizontal: 14 }} gap={8}><Leave style={{ backgroundColor: c.white }} /><Fill><T soft center>{clock(x.seconds)}</T></Fill><Btn testID="lt3-finish" tone="text" onPress={() => act({ type: 'finish' })}>Finish</Btn></Row>
          <View style={{ paddingHorizontal: gutter }} pointerEvents="none"><T v="title" display header>{m.name}</T><T v="lead">{m.cue}</T>{short || big ? null : <T soft>{m.more}</T>}</View></View>
      </View>
      <View style={[sheet, { marginTop: -30, padding: gutter, paddingTop: 10, paddingBottom: bottom, gap: 10 }]}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginHorizontal: -gutter, flexGrow: 0 }} contentContainerStyle={{ paddingHorizontal: gutter - 8, gap: 4 }}>{x.moves.map((o, i) => <Pressable key={o.id} testID={`lt3-go-${o.id}`} accessibilityRole="button" accessibilityState={{ selected: i === x.move }} onPress={() => act({ type: 'go', move: i })} style={{ minHeight: 44, justifyContent: 'center', paddingHorizontal: 12, borderRadius: r.full, backgroundColor: i === x.move ? c.quiet : 'transparent' }}><T strong={i === x.move} soft={i !== x.move}>{o.name}</T></Pressable>)}</ScrollView>
        <Row style={{ justifyContent: 'space-between' }}><T strong v="lead" live>{w.line}</T><T soft>{w.aim}</T></Row><Bars /><Row gap={14}><LogSteps /></Row><LogBtn /><Note at="set" keep />
      </View>
    </Screen>
  );
}
function Snack() {
  const n = useSnack(), { top, bottom } = useEnv(); if (!n) return null;
  return <Screen flush style={{ paddingBottom: 0 }}><View style={{ flex: 1 }}><Figure move={n.move.id} ground={LIGHT} to={FLOOR} mat={MAT} above={top + 48} style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 20 }} /><Row style={{ paddingTop: top, paddingHorizontal: 14, justifyContent: 'space-between' }}><IconBtn testID="lt3-snack-stop" tone="white" icon="x" label="Stop the snack" onPress={() => n.act({ type: 'snack-stop' })} /><T soft>{`${n.part + 1} of ${n.total}`}</T></Row></View>
    <View style={[sheet, { marginTop: -30, padding: gutter, paddingBottom: bottom, gap: 8 }]}><Row style={{ alignItems: 'flex-start' }}><Fill><T v="title" display header>{n.move.name}</T><T v="lead">{n.move.cue}</T></Fill><T v="title">{clock(n.left)}</T></Row><View style={{ height: 8, borderRadius: 4, backgroundColor: c.quiet, overflow: 'hidden' }}><View style={{ height: 8, width: `${n.share * 100}%`, backgroundColor: c.green }} /></View><T soft>{n.then ? `Then ${n.then.toLowerCase()}` : 'Last one'}</T><Row><Btn testID="lt3-snack-pause" tone="quiet" style={k.fill} onPress={() => n.act({ type: 'snack-pause' })}>{n.paused ? 'Carry on' : 'Pause'}</Btn><Btn testID="lt3-snack-next" style={k.fill} onPress={n.next}>{n.last ? 'Finish' : 'Next'}</Btn></Row></View></Screen>;
}
function Finish() {
  const f = useFinish(), { bottom, top, day } = { ...useEnv(), day: useToday().day };
  return <Screen flush style={{ paddingBottom: 0 }}><View style={{ flex: 1 }}><Figure move={day.date === TODAY ? 'calf-raise' : 'back-squat'} ground={LIGHT} to={FLOOR} mat={MAT} above={top} style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 20 }} /></View><Enter y={60} style={[sheet, { marginTop: -30, padding: gutter, paddingBottom: bottom, gap: 10 }]}><T v="title" display header>{f.title}</T><T v="lead">{f.line}</T>{f.sets ? <Felt /> : null}<T soft>{f.next}</T><Btn testID="lt3-close" onPress={f.close}>Back to today</Btn></Enter></Screen>;
}
