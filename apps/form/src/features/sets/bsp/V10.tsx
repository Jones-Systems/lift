// 10. Clinical: show the moment. You slide a 3D person through the lift, stop where you feel it and leave a mark there. The marks
// move over the weeks, and the plan can stop a little short of the last one. It starts from the movement, never from a pain score.
// Learned from video editing, where you stop on the exact frame and drop a marker on the timeline.
import { useState } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import { PointBody } from './body/PointBody';
import type { PoseMove } from './body/types';
import { dateOf, NOT_A_CAUSE, sameDaysLine, TODAY, type Moment } from './model';
import { Elsewhere, Kept, OnePage, Private, SignPick, SpotSheet, spotOf, useNav, useSigns, type VersionProps } from './parts';
import { size, sp } from './tokens';
import { Btn, Gap, Go, IconBtn, Pill, Rise, Row, Screen, Sheet, Txt, Undo, useEnv, useStore, type Tab } from './ui';

type Lift = { id: PoseMove; name: string; place: string; spot: string; way: 'down' | 'up'; start: string };
const LIFTS: readonly Lift[] = [
  { id: 'back-squat', name: 'Squat', place: 'kneeL', spot: 'knee', way: 'down', start: 'Standing' }, { id: 'reverse-lunge', name: 'Lunge', place: 'kneeL', spot: 'knee', way: 'down', start: 'Standing' },
  { id: 'overhead-press', name: 'Press', place: 'shoulderR', spot: 'shoulder', way: 'up', start: 'At the shoulders' },
];
/** The shoulder keeps its own limit since the operation. It isn't a mark from these weeks. */
const PRESS_LIMIT = 70, STEP = 5, SHORT = 10;
const seed = (later: boolean): Moment[] => [
  ...([[4, 45], [11, 55], [14, 65], [20, 80]] as const).map(([day, at]): Moment => (later && day >= 14 ? { id: `s${day}`, move: 'back-squat', day, at: 100, feel: 'nothing' } : { id: `s${day}`, move: 'back-squat', day, at, feel: day < 11 ? 'stopped' : 'noticed' })),
  { id: 'l4', move: 'reverse-lunge', day: 4, at: 40, feel: 'noticed' }, { id: 'l11', move: 'reverse-lunge', day: 11, at: 30, feel: 'stopped' },
];
const rounded = (at: number) => Math.max(0, Math.min(100, Math.round(at / STEP) * STEP));

/** The way through the lift as a line beside the person. Dots are earlier marks; drag the line or the person. */
function Rail({ lift, at, marks, limit, onSlide, high }: { lift: Lift; at: number; marks: readonly Moment[]; limit: number | null; onSlide: (at: number) => void; high: number }) {
  const { skin } = useEnv(), pad = sp(5), long = Math.max(1, high - pad * 2), down = lift.way === 'down', y = (v: number) => pad + long * (down ? v : 100 - v) / 100, pick = (e: { nativeEvent: { locationY: number } }) => { const k = (e.nativeEvent.locationY - pad) / long * 100; onSlide(rounded(down ? k : 100 - k)); };
  const named = [marks[0], marks[marks.length - 1]].filter((m, i, l) => !!m && l.indexOf(m) === i && Math.abs(m.at - at) >= 9);
  return (
    <View testID="v10-rail" accessible accessibilityRole="adjustable" accessibilityLabel={`How far ${lift.way}`} accessibilityValue={{ text: `${at} percent of the way ${lift.way}` }} accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]} onAccessibilityAction={(e) => onSlide(rounded(at + (e.nativeEvent.actionName === 'increment' ? STEP : -STEP)))}
      onStartShouldSetResponder={() => true} onMoveShouldSetResponder={() => true} onResponderTerminationRequest={() => false} onResponderGrant={pick} onResponderMove={pick} style={s.rail}>
      <View pointerEvents="none" style={[s.line, { top: pad, height: long, backgroundColor: skin.quiet }]} />
      {limit === null ? null : <View pointerEvents="none" style={[s.stop, { top: y(limit) - 1, backgroundColor: skin.ink }]} />}
      {marks.map((m) => <View key={m.id} pointerEvents="none" style={[s.mark, { top: y(m.at) - sp(1.5), backgroundColor: m.feel === 'nothing' ? skin.raised : skin.markSoft, borderColor: skin.markSoft }]} />)}
      {named.map((m) => <View key={`n${m.id}`} pointerEvents="none" style={[s.name, { top: y(m.at) - sp(2.75) }]}><Txt kind="small" tone="soft" numberOfLines={1}>{dateOf(m.day).short}</Txt></View>)}
      <View pointerEvents="none" style={[s.thumb, { top: y(at) - sp(4), backgroundColor: skin.action, borderColor: skin.paper }]} />
    </View>
  );
}
export function V10({ start, show }: VersionProps) {
  const { calm, scale } = useEnv(), { height } = useWindowDimensions();
  const store = useStore((d) => { d.moments = start === 'empty' ? [] : seed(start === 'later'); if (start === 'empty') d.spots = d.spots.filter((x) => x.kind === 'always'); });
  const nav = useNav(({ story: 'marks', summary: 'page' } as Record<string, string>)[start] ?? 'home', show), [tab, setTab] = useState<Tab>('workout'), [ask, setAsk] = useState<'signs' | 'feel' | null>(start === 'new' ? 'signs' : null), signs = useSigns(store, 'mark', () => setAsk(null), start === 'warning' ? 'swelling' : null);
  const [id, setId] = useState<PoseMove>('back-squat'), [drag, setDrag] = useState<number | null>(start === 'new' ? 70 : null), [sel, setSel] = useState<string | null>(null), [moving, setMoving] = useState(false), [limits, setLimits] = useState<Partial<Record<PoseMove, number | null>>>(start === 'later' ? { 'back-squat': 70 } : {}), [offer, setOffer] = useState(false), [edit, setEdit] = useState(false), [around, setAround] = useState(false);
  const lift = LIFTS.find((x) => x.id === id)!, all = store.data.moments.filter((m) => m.move === id).sort((a, b) => a.day - b.day), last = all[all.length - 1], first = all[0], press = id === 'overhead-press', shoulder = spotOf(store, 'shoulder');
  const picked = all.find((m) => m.id === sel) ?? null, limit = press ? (shoulder ? PRESS_LIMIT : null) : limits[id] ?? null, at = drag ?? picked?.at ?? last?.at ?? (press && limit !== null ? limit : 0), high = Math.round(Math.max(210, Math.min(450, height * (scale > 1.3 ? 0.36 : height > 760 ? 0.49 : 0.44))));
  // Sliding while an earlier mark is open moves that mark; otherwise it looks for where it is felt today.
  const slide = (x: number) => { setOffer(false); setMoving(!!picked); setDrag(rounded(x)); }, rest = () => { setDrag(null); setSel(null); setMoving(false); setOffer(false); }, go = (x: PoseMove) => { setId(x); rest(); store.clear(); };
  const move = () => { if (!picked) return; const where = at; store.act('mark', `${dateOf(picked.day).short} moved to ${where}%`, (d) => { const m = d.moments.find((y) => y.id === picked.id); if (m) { m.at = where; if (m.feel === 'nothing') m.feel = 'noticed'; } }); rest(); };
  const keep = (feel: Moment['feel']) => {
    const where = feel === 'nothing' ? 100 : at; store.act('mark', feel === 'nothing' ? `${lift.name}: nothing felt today` : `${lift.name}: marked at ${where}%`, (d) => { d.moments = d.moments.filter((m) => !(m.move === id && m.day === TODAY)); d.moments.push({ id: `${id}-today`, move: id, day: TODAY, at: where, feel }); });
    setAsk(null); rest(); setOffer(feel !== 'nothing');
  };
  if (signs.screen) return signs.screen;
  if (nav.at === 'page') return <OnePage store={store} back={nav.deep ? 'Back' : 'Workout'} onBack={() => (nav.deep ? nav.back() : nav.home('home'))} />;
  if (nav.at === 'marks') return (
    <Screen back="Workout" onBack={() => nav.home('home')} testID="v10-marks"><Gap h={2} /><Txt kind="title">Every mark</Txt><Gap h={1} /><Txt tone="soft">Tap a mark to see it on the person, or to change it.</Txt><Undo store={store} at="marks" />
      {LIFTS.map((l) => { const list = store.data.moments.filter((m) => m.move === l.id).sort((a, b) => b.day - a.day); return list.length ? <View key={l.id} style={s.group}><Txt kind="head">{l.name}</Txt><Gap h={2} />
        {list.map((m) => <Row key={m.id} style={s.entry}><Go icon={null} label={dateOf(m.day).short} onPress={() => { go(l.id); setSel(m.id); nav.home('home'); }} testID={`v10-mark-${m.id}`} style={s.date} /><Txt style={s.fill}>{m.feel === 'nothing' ? 'All the way, nothing felt' : `${m.at}% ${l.way}, ${m.feel === 'stopped' ? 'it stopped you' : 'you noticed it'}`}</Txt><IconBtn icon="trash-2" label={`Delete the mark from ${dateOf(m.day).short}`} onPress={() => store.act('marks', `${dateOf(m.day).short} deleted`, (d) => { d.moments = d.moments.filter((x) => x.id !== m.id); })} /></Row>)}</View> : null; })}
      {store.data.moments.length ? null : <><Gap h={4} /><Txt kind="lead">No marks yet.</Txt></>}<Gap h={4} />
      <Go label="What was going on around it" icon={around ? 'chevron-up' : 'chevron-down'} onPress={() => setAround(!around)} testID="v10-around" />{around ? <Rise><Txt>{sameDaysLine(spotOf(store, 'knee')?.days ?? [], 'lunges')}</Txt><Txt tone="soft">{NOT_A_CAUSE}</Txt></Rise> : null}<Go label="One page for an appointment" onPress={() => nav.go('page')} testID="v10-page" /><Private />
    </Screen>
  );
  if (tab !== 'workout') return <Elsewhere tab={tab} onTab={setTab} link={last ? `Squat: marked at ${last.at}%` : 'Show where it hurts in a lift'} onLink={() => setTab('workout')} />;
  const fine = !press && all.length > 1 && all.slice(-2).every((m) => m.feel === 'nothing') && limit !== null, felt = last && last.feel !== 'nothing', before = all.slice(0, -1).reverse().find((m) => m.feel !== 'nothing'), sooner = !!felt && !!before && !picked && drag === null && last.at < before.at, shown = picked ?? (drag === null ? last : null);
  const when = (m: Moment) => (m.day === TODAY ? 'today' : `on ${dateOf(m.day).short}`);
  const short = Math.max(STEP, (last?.at ?? 0) - SHORT), room = height <= 760 && (fine || sooner || offer) ? sp(11) : 0;
  const line = drag !== null ? (moving && picked ? `${lift.way}. Move ${dateOf(picked.day).short} to here?` : `of the way ${lift.way}. Do you feel it here?`) : shown ? (shown.feel === 'nothing' ? `of the way ${lift.way}, and nothing felt ${when(shown)}.` : `of the way ${lift.way}. You felt it here ${when(shown)}.`) : press && limit !== null ? 'of the way up. Your own limit since 2014.' : `of the way ${lift.way}. Slide to where you feel it.`;
  const under = drag !== null || press ? null : picked ? null : first && last && first !== last ? (first.at < last.at ? `It was ${first.at}% ${when(first)}. Slide the person, or the line, to mark today.` : first.at > last.at ? `It was ${first.at}% ${when(first)}.` : `The same as ${when(first)}.`) : null;
  // With large text the person comes first, so sliding never happens out of sight.
  const words = (
      <Row gap={3} wrap={scale > 1.3} style={scale > 1.3 ? null : s.top}><Txt kind="number">{at}%</Txt><View style={scale > 1.3 ? s.whole : s.fill}><Txt kind={scale > 1.3 ? 'body' : 'lead'}>{line}</Txt></View></Row>
  ), person = (
      <View style={{ height: high - room }}>
        <View style={s.stage}><PointBody skin="clinical" view="front" calm={calm} top={sp(2)} bottom={sp(2)} pose={{ move: id, at }} onSlide={slide} label={`A 3D person part way through a ${lift.name.toLowerCase()}, ${at} percent ${lift.way}. Slide up and down to move, sideways to turn.`} marks={press ? (shoulder ? [{ id: 'spot', place: lift.place, tone: 'always', size: 0.05 }] : []) : store.data.moments.length || drag !== null ? [{ id: 'spot', place: lift.place, tone: 'now', size: 0.3 }] : []} onMark={() => setEdit(true)} /></View>
        <Rail lift={lift} at={at} marks={all} limit={limit} onSlide={slide} high={high - room} />
      </View>
  );
  return (
    <Screen tab={tab} onTab={setTab} testID="v10-home" footer={offer && felt ? <Rise key="offer"><Txt kind="strong">Should Thursday’s {lift.name.toLowerCase()} stop short of this?</Txt><Gap h={2} /><Row><Btn label={`Stop at ${short}%`} onPress={() => { setLimits({ ...limits, [id]: short }); setOffer(false); }} style={s.half} testID="v10-stop" /><Btn tone="quiet" label="Leave it" onPress={() => setOffer(false)} style={s.other} testID="v10-leave" /></Row></Rise>
      : picked && moving ? <Row><Btn label={`Move it to ${at}%`} onPress={move} style={s.half} testID="v10-move" /><Btn tone="quiet" label="Leave it" onPress={rest} style={s.other} testID="v10-leave-it" /></Row>
      : picked ? <Row><Btn tone="quiet" label="Done" onPress={rest} style={s.half} testID="v10-done" /><Btn tone="plain" label="Delete" onPress={() => { store.act('mark', `${dateOf(picked.day).short} deleted`, (d) => { d.moments = d.moments.filter((m) => m.id !== picked.id); }); rest(); }} testID="v10-delete" /></Row>
      : <Row><Btn label="I feel it here" onPress={() => setAsk('signs')} disabled={at === 0} style={s.half} testID="v10-here" /><Btn tone="quiet" label="Not at all" onPress={() => keep('nothing')} style={s.other} testID="v10-nothing" /></Row>}
      over={ask ? <Sheet title={ask === 'signs' ? `${lift.name}, ${at}% ${lift.way}` : 'What does it do there?'} onClose={() => setAsk(null)} testID="v10-sheet">{ask === 'signs' ? <SignPick compact title="First, any of these?" onSign={signs.ask} onNone={() => setAsk('feel')} /> : <><Btn tone="quiet" label="I notice it and carry on" onPress={() => keep('noticed')} style={s.stack} testID="v10-noticed" /><Btn tone="quiet" label="It stops me" onPress={() => keep('stopped')} testID="v10-stopped" /><Gap h={4} /><Txt tone="soft">Hurting, not hard work. A heavy set that burns doesn’t need a mark.</Txt></>}</Sheet> : edit ? <SpotSheet store={store} id={lift.spot} at="mark" onClose={() => setEdit(false)} /> : null}>
      <Row><Row wrap style={s.fill}>{LIFTS.map((x) => <Pill key={x.id} role="radio" selected={id === x.id} label={x.name} onPress={() => go(x.id)} testID={`v10-lift-${x.id}`} />)}</Row><IconBtn icon="list" label="Every mark" onPress={() => nav.go('marks')} testID="v10-all" style={s.edge} /></Row><Gap h={3} />
      {scale > 1.3 ? <>{person}{words}</> : <>{words}{person}</>}
      <Kept store={store} at="mark" />
      {sooner ? <Rise key="sooner"><Txt>You felt it sooner than {when(before)}, when it was {before.at}%. If that goes on, see someone.</Txt><Go label="When it can’t wait" onPress={() => signs.ask('spreading')} testID="v10-sooner" /></Rise> : null}
      {fine ? <Rise key="fine"><Txt>Nothing felt in the last two squat days. Your plan still stops at {limit}%.</Txt><Row wrap gap={5}><Go label="Take the stop away" icon={null} onPress={() => setLimits({ ...limits, [id]: null })} testID="v10-clear" /><Txt tone="soft">or leave it.</Txt></Row></Rise>
        : limit !== null && !press ? <Rise key="limit"><Row wrap gap={4}><Txt style={s.shrink}>Your plan stops at {limit}%, the dark line.</Txt><Go label="Undo" icon={null} onPress={() => setLimits({ ...limits, [id]: null })} testID="v10-unstop" /></Row></Rise>
            : press ? <Txt tone="soft">Always kept in mind. {shoulder ? 'Form never plans a press past the dark line.' : ''}</Txt>   : sooner ? null : <Txt tone="soft">{picked && !moving ? 'Slide to change this mark.' : under ?? 'Slide the person, or the line beside them.'}</Txt>}
    </Screen>
  );
}
const s = StyleSheet.create({
  fill: { flex: 1 }, shrink: { flexShrink: 1 }, half: { flex: 1.5 }, other: { flex: 1 }, stack: { marginBottom: sp(2) }, edge: { marginRight: -sp(3) }, group: { marginTop: sp(6) }, entry: { minHeight: size.target }, date: { minWidth: sp(17) },
  stage: { position: 'absolute', left: -size.gutter, right: sp(9), top: 0, bottom: 0 }, rail: { position: 'absolute', right: -sp(2), top: 0, bottom: 0, width: sp(24) }, line: { position: 'absolute', right: sp(4), width: sp(2), borderRadius: size.round },
  whole: { width: '100%' }, top: { minHeight: sp(19) }, stop: { position: 'absolute', right: -sp(1), width: sp(12), height: size.ring, borderRadius: size.round }, mark: { position: 'absolute', right: sp(3.5), width: sp(3), height: sp(3), borderRadius: size.round, borderWidth: size.rule }, name: { position: 'absolute', right: sp(9), alignItems: 'flex-end' }, thumb: { position: 'absolute', right: sp(1), width: sp(8), height: sp(8), borderRadius: size.round, borderWidth: size.ring },
});
