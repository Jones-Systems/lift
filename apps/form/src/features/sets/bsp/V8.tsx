// 8. Clinical: lay one thing over another. Three weeks on one strip; put lunges, long drives, short nights or stairs over it and
// see which days they share, as counts and never as a cause. Learned from sound editing, where tracks are lined up in time.
import { useState } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import Svg, { Circle, Rect } from 'react-native-svg';
import { countLevels, dateOf, EVENTS, FOLLOW, NOT_A_CAUSE, sameDays, sameDaysLine, TODAY, WORKOUTS, type EventId, type Level, type Spot } from './model';
import { DaySheet, Elsewhere, Kept, OnePage, Private, SignPick, SpotSheet, spotOf, useNav, useSigns, type VersionProps } from './parts';
import { size, sp } from './tokens';
import { Btn, Choices, Gap, Go, IconBtn, Rise, Row, Screen, Scrub, Sheet, Txt, useEnv, useStore, type Tab } from './ui';

type Over = EventId | 'stairs' | 'none';
const OVERS: readonly (readonly [Over, string])[] = [['lunges', 'Lunges'], ['drives', 'Drives'], ['nights', 'Nights'], ['stairs', 'Stairs']];
const SAID: Record<Level, string> = { 0: 'Not noticed', 1: 'Noticed', 2: 'Got in the way' };
const sharedDays = (spot: Spot, over: Over): Set<number> => new Set(over === 'none' ? [] : over === 'stairs' ? spot.days.flatMap((d, i) => (d.follow.stairs === 'avoided' ? [i] : [])) : EVENTS[over].days.map((d) => d + 1).filter((d) => spot.days[d]?.level !== null));
function overLine(spot: Spot, over: Over): string {
  if (over === 'none') return 'Choose something to lay over the days.';
  if (over !== 'stairs') return sameDaysLine(spot.days, over);
  const bad = spot.days.filter((d) => d.level === 2); return `Of the ${bad.length} days it got in the way, you avoided the stairs on ${bad.filter((d) => d.follow.stairs === 'avoided').length}.`;
}
/** One bar a day: tall when it got in the way, short when noticed, a dot when quiet. The days after the chosen thing stand on a tint. */
function Strip({ spot, over, at, high }: { spot: Spot; over: Over; at: number; high: number }) {
  const { skin } = useEnv(), [wide, setWide] = useState(0), left = sp(3), step = Math.max(0, wide - left * 2) / TODAY, shared = sharedDays(spot, over), bar = Math.min(10, step * 0.6);
  return (
    <View onLayout={(e) => setWide(e.nativeEvent.layout.width)} style={{ height: high }} accessible accessibilityRole="image" accessibilityLabel={`Left knee, ${dateOf(0).short} to ${dateOf(TODAY).short}. ${overLine(spot, over)}`}>
      {wide ? <Svg width={wide} height={high}>
        {[...shared].map((i) => <Rect key={i} x={left + i * step - step / 2} y={0} width={step} height={high} rx={step / 2} fill={skin.markFaint} />)}
        <Rect x={left + at * step - 1} y={0} width={2} height={high} fill={skin.ink} opacity={0.5} />
        {spot.days.map((d, i) => { const x = left + i * step, h = d.level === 2 ? high * 0.78 : high * 0.34; return d.level === null ? <Circle key={i} cx={x} cy={high - sp(3)} r={4} fill="none" stroke={skin.markSoft} strokeWidth={2} /> : d.level === 0 ? <Circle key={i} cx={x} cy={high - sp(3)} r={3} fill={skin.markSoft} /> : <Rect key={i} x={x - bar / 2} y={high - h - sp(2)} width={bar} height={h} rx={bar / 2} fill={d.level === 2 ? skin.mark : skin.markSoft} />; })}
      </Svg> : null}
    </View>
  );
}
export function V8({ start, show }: VersionProps) {
  const { skin, scale } = useEnv(), low = useWindowDimensions().height <= 760, store = useStore((d) => { if (start === 'empty') d.spots[0].days.forEach((x, i) => { if (i < 19) { x.level = null; x.follow = {}; x.words = undefined; } }); });
  const nav = useNav(start === 'summary' ? 'page' : 'home', show), [tab, setTab] = useState<Tab>('progress'), signs = useSigns(store, 'strip', () => setLog(null), start === 'warning' ? 'numb' : null);
  const [over, setOver] = useState<Over>(start === 'later' ? 'drives' : 'lunges'), [at, setAt] = useState(start === 'story' ? 12 : TODAY), [day, setDay] = useState<number | null>(null), [log, setLog] = useState<'signs' | 'level' | null>(start === 'new' ? 'signs' : null), [edit, setEdit] = useState<string | null>(null), [others, setOthers] = useState(false);
  const knee = spotOf(store, 'knee');
  if (signs.screen) return signs.screen;
  if (nav.at === 'page') return <OnePage store={store} back="Progress" onBack={() => nav.home('home')} />;
  if (tab !== 'progress') return <Elsewhere tab={tab} onTab={setTab} link="Left knee, day by day" onLink={() => setTab('progress')} />;
  if (!knee || knee.kind !== 'now') return <Screen tab={tab} onTab={setTab}><Gap h={2} /><Txt kind="hero">Nothing to track</Txt><Gap h={3} /><Txt kind="lead">Your left knee is out of the picture. Its notes come back with Undo.</Txt><Kept store={store} at="strip" /><Private /></Screen>;
  const w3 = countLevels(knee.days, 14, 20), w2 = countLevels(knee.days, 7, 13), few = knee.days.filter((d) => d.level !== null).length < 7, d = knee.days[at], today = knee.days[TODAY].level;
  return (
    <Screen tab={tab} onTab={setTab} testID="v8-home" footer={<Btn label={today === null ? 'Log today' : `Today: ${SAID[today].toLowerCase()}. Change`} onPress={() => setLog(today === null ? 'signs' : 'level')} testID="v8-log" />}
      over={log ? <Sheet title={log === 'signs' ? 'Log today' : 'Left knee today'} onClose={() => setLog(null)} testID="v8-sheet">{log === 'signs' ? <SignPick compact title="First, any of these?" onSign={signs.ask} onNone={() => setLog('level')} /> : <><Choices testID="v8-level" options={[['0', 'Not noticed'], ['1', 'Noticed'], ['2', 'Got in the way']]} value={today === null ? null : String(today)} onPick={(x) => { store.act('strip', `Today: ${SAID[Number(x) as Level].toLowerCase()}`, (data) => { data.spots[0].days[TODAY].level = Number(x) as Level; }); setLog(null); setAt(TODAY); }} /><Gap h={4} /><Txt tone="soft">This is about hurting, not about how hard training was.</Txt></>}</Sheet>
        : day !== null ? <DaySheet store={store} day={day} at="strip" onClose={() => setDay(null)} /> : edit ? <SpotSheet store={store} id={edit} at="strip" onClose={() => setEdit(null)} /> : others ? <Sheet title="Everything noted" onClose={() => setOthers(false)}>{store.data.spots.map((x) => <Go key={x.id} label={`${x.name}: ${x.kind === 'now' ? `since ${x.since}` : x.kind === 'settled' ? `quiet since ${x.quietSince}` : 'operation in 2014'}`} onPress={() => { setOthers(false); if (x.id !== 'knee') setEdit(x.id); }} testID={`v8-spot-${x.id}`} />)}</Sheet> : null}>
      <Row><Txt kind="strong" style={s.fill}>Left knee</Txt><IconBtn icon="list" label="Everything noted" onPress={() => setOthers(true)} testID="v8-others" /><IconBtn icon="pencil" label="Edit the left knee" onPress={() => setEdit('knee')} testID="v8-edit" style={s.edge} /></Row>
      {few ? <Txt kind="lead">Two days so far. A week of notes makes this worth reading.</Txt> : <Row gap={4}><Txt kind="number">{w3.noticed}</Txt><View style={s.fill}><Txt kind="lead">of the last {w3.of} days you noticed it.</Txt><Txt tone="soft">{w2.noticed} of {w2.of} the week before.</Txt></View></Row>}<Gap h={4} />
      <Strip spot={knee} over={over} at={at} high={scale > 1.3 || low ? 96 : 132} /><Scrub testID="v8-scrub" label="Choose a day" value={at} max={TODAY} name={(x) => dateOf(x).long} onChange={setAt} />
      <Row><View style={s.fill}><Txt kind="strong">{at === TODAY ? 'Today' : dateOf(at).long}</Txt><Txt numberOfLines={2}>{d.level === null ? 'No note yet' : SAID[d.level]}.{WORKOUTS[at - 1] ? ` The day before: ${WORKOUTS[at - 1].toLowerCase()}.` : ''}</Txt></View><Btn tone="quiet" label={d.level === null ? 'Add' : 'Change'} onPress={() => (at === TODAY ? setLog(d.level === null ? 'signs' : 'level') : setDay(at))} testID="v8-day" style={s.small} /></Row><Kept store={store} at="strip" /><Gap h={low ? 3 : 5} />
      <Txt kind="strong">Lay over it</Txt><Gap h={2} /><Choices testID="v8-over" options={OVERS} value={over} onPick={(x) => setOver(over === x ? 'none' : (x as Over))} /><Gap h={3} />
      <Rise key={over}><Txt>{overLine(knee, over)}</Txt>{over === 'none' || (over !== 'stairs' && !sameDays(knee.days, over).enough) ? null : <Txt tone="soft">{NOT_A_CAUSE}</Txt>}</Rise><Gap h={2} />
      <Row wrap gap={5}><Go label="One page for an appointment" onPress={() => nav.go('page')} testID="v8-page" /></Row>{over === 'stairs' ? <Txt kind="small" tone="soft">{FOLLOW.stairs.title}: tinted days are the ones you avoided.</Txt> : null}
    </Screen>
  );
}
const s = StyleSheet.create({ fill: { flex: 1 }, edge: { marginRight: -sp(3) }, small: { minHeight: size.target, paddingHorizontal: sp(5) } });
