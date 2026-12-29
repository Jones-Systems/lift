// 10. Clinical: agree the line in advance. On the first day you pick a date and what would make you book someone; Form keeps the
// promise and asks you to decide that day. Several spots live together as dates, not as a list of what is wrong.
// Learned from general practice, where a good visit ends with "come back if it hasn't changed by then".
import { useState } from 'react';
import { Animated, StyleSheet, View } from 'react-native';
import { Icon } from '../../shared/icons';
import { countFollow, countLevels, dateOf, newSpot, placeOf, SIGNS, TODAY, type Fn } from './model';
import { DaySheet, Elsewhere, Kept, OnePage, PlaceWords, Private, SignPick, SpotSheet, spotOf, useNav, useSigns, type VersionProps } from './parts';
import { size, sp } from './tokens';
import { Btn, Choices, Gap, Go, IconBtn, Pill, Rise, Row, Screen, Txt, Undo, useEnv, useGlide, useStore, type Tab } from './ui';

type LineId = 'stairs' | 'way' | 'sleep';
const LINES: Record<LineId, { pick: string; if: string }> = {
  stairs: { pick: 'Stairs still aren’t as usual', if: 'the stairs still aren’t as usual' }, way: { pick: 'It still gets in the way', if: 'it still gets in the way' }, sleep: { pick: 'It still wakes me', if: 'it still wakes me' },
};
const WHO = ['the physio', 'my doctor', 'someone'] as const;
/** The way to the date: how much has gone, and where today is. */
function Way({ from, to }: { from: number; to: number }) {
  const { skin } = useEnv(), part = Math.min(1, (TODAY - from) / (to - from)), w = useGlide(part);
  return (
    <View accessible accessibilityLabel={`Day ${TODAY - from + 1} of ${to - from + 1}`}><View style={[s.track, { backgroundColor: skin.quiet }]}><Animated.View style={[s.gone, { backgroundColor: skin.markSoft, width: w.interpolate({ inputRange: [0, 1], outputRange: ['0%', '100%'] }) }]}><View style={[s.now, { backgroundColor: skin.action, borderColor: skin.paper }]} /></Animated.View></View><Gap h={3} /><Row><Txt kind="small" tone="soft" style={s.fill}>{dateOf(from).short}</Txt><Txt kind="smallStrong">{dateOf(to).short}</Txt></Row></View>
  );
}
export function V10({ start, show }: VersionProps) {
  const { skin } = useEnv(), store = useStore((d) => { if (start === 'empty') d.spots = d.spots.filter((x) => x.kind === 'always'); });
  const nav = useNav(({ new: 'signs', story: 'facts', summary: 'page', later: 'decide' } as Record<string, string>)[start] ?? 'home', show), [tab, setTab] = useState<Tab>('today'), signs = useSigns(store, 'line', () => nav.home('home'), start === 'warning' ? 'spreading' : null);
  const [until, setUntil] = useState(28), [line, setLine] = useState<LineId>('stairs'), [who, setWho] = useState<string>(WHO[0]), [moved, setMoved] = useState(0), [edit, setEdit] = useState<string | null>(null), [day, setDay] = useState<number | null>(null), [draft, setDraft] = useState<{ place: string; weeks: number; line: LineId } | null>(null), [extra, setExtra] = useState<{ name: string; day: number } | null>(null), [change, setChange] = useState(false);
  const knee = spotOf(store, 'knee');
  if (signs.screen) return signs.screen;
  if (nav.at === 'page') return <OnePage store={store} back={nav.deep ? 'Back' : 'Today'} onBack={() => (nav.deep ? nav.back() : nav.home('home'))} />;
  if (nav.at === 'signs') return <Screen back="Today" onBack={() => nav.home('home')}><Gap h={2} /><SignPick title="These never wait for a date. Is any of this happening?" onSign={signs.ask} onNone={() => nav.go('where')} /></Screen>;
  if (nav.at === 'where') return <Screen back="Back" onBack={nav.back}><Gap h={2} /><Txt kind="title">Where is it?</Txt><Gap h={5} /><PlaceWords onPick={(place) => { setDraft({ place, weeks: 2, line: 'way' }); nav.go('set'); }} /></Screen>;
  if (nav.at === 'set' && draft) {
    const to = TODAY + draft.weeks * 7;
    return (
      <Screen back="Back" onBack={nav.back} testID="v10-set" footer={<Btn label="That’s my line" testID="v10-agree" onPress={() => { store.act('line', `${placeOf(draft.place).name}: you’ll decide on ${dateOf(to).short}`, (d) => { d.spots.push(newSpot(`new-${draft.place}`, draft.place, 'aches', 'nothing much')); }); setExtra({ name: placeOf(draft.place).name, day: to }); nav.home('home'); }} />}>
        <Gap h={2} /><Txt kind="title" accessibilityRole="text">If {LINES[draft.line].if} on {dateOf(to).day} {dateOf(to).month}, I’ll book {who}.</Txt><Gap h={7} />
        <Txt kind="strong">How long will you give it?</Txt><Gap h={2} /><Choices options={[['1', 'A week'], ['2', 'Two weeks'], ['4', 'Four weeks']]} value={String(draft.weeks)} onPick={(x) => setDraft({ ...draft, weeks: Number(x) })} testID="v10-weeks" /><Gap h={5} />
        <Txt kind="strong">What would make you go?</Txt><Gap h={2} /><Choices options={(Object.keys(LINES) as LineId[]).map((k) => [k, LINES[k].pick] as const)} value={draft.line} onPick={(x) => setDraft({ ...draft, line: x as LineId })} testID="v10-line" /><Gap h={5} />
        <Txt kind="strong">Who?</Txt><Gap h={2} /><Choices options={WHO.map((x) => [x, x.replace(/^(the|my) /, (m) => (m === 'my ' ? 'My ' : 'The ')).replace(/^someone/, 'Someone')] as const)} value={who} onPick={setWho} /></Screen>
    );
  }
  const w1 = knee ? countLevels(knee.days, 0, 6) : null, w3 = knee ? countLevels(knee.days, 14, 20) : null, f1 = knee ? countFollow(knee.days, 'stairs', 0, 6) : null, f3 = knee ? countFollow(knee.days, 'stairs', 14, 20) : null;
  const facts = knee && w1 && w3 && f1 && f3 ? ([['Stairs as usual', f1.usual, f3.usual], ['Got in the way', w1.inWay, w3.inWay], ['Noticed at all', w1.noticed, w3.noticed]] as const) : [];
  const Facts = () => <View>{facts.map(([name, a, b]) => <Row key={name} style={s.fact}><Txt style={s.fill}>{name}</Txt><Txt tone="soft">{a} {a === 1 ? 'day' : 'days'}</Txt><Icon name="arrow-right" size={size.iconSmall} color={skin.soft} /><Txt kind="strong">{b} {b === 1 ? 'day' : 'days'}</Txt></Row>)}<Txt kind="small" tone="soft">The first week, then the last. Counted from your notes.</Txt></View>;
  if (nav.at === 'decide' && knee) return (
    <Screen back="Today" onBack={() => nav.home('home')} testID="v10-decide">
      <Gap h={2} /><Txt tone="soft">Tuesday 5 January</Txt><Txt kind="hero">Today’s the day you picked.</Txt><Gap h={3} /><Txt kind="lead">“If {LINES[line].if}, I’ll book {who}.”</Txt><Gap h={6} /><Facts /><Gap h={6} />
      <Btn label={`Book ${who}`} onPress={() => nav.go('booked')} testID="v10-book" style={s.stack} />
      <Btn tone="quiet" label="It has settled" testID="v10-settled" onPress={() => { store.act('line', 'Settled. It stays in your past', (d) => { const k = d.spots.find((x) => x.id === 'knee')!; k.kind = 'settled'; k.quietSince = '26 December'; }); nav.home('home'); }} style={s.stack} />
      {moved ? <Txt tone="soft">You’ve already moved this date once.</Txt> : <Btn tone="plain" label="Give it two more weeks" testID="v10-more" onPress={() => { setMoved(1); setUntil(42); nav.home('home'); }} />}
    </Screen>
  );
  if (nav.at === 'booked') return (
    <Screen back="Back" onBack={nav.back} testID="v10-booked"><Gap h={2} /><Txt kind="title">What to say when you call</Txt><Gap h={3} /><Txt kind="lead">“My left knee has ached going down stairs since 8 December. I said I’d come in if it hadn’t cleared by now.”</Txt><Gap h={6} /><Btn label="Get the page ready" onPress={() => nav.go('page')} testID="v10-page" /><Gap h={2} /><Btn tone="quiet" label="Remind me tomorrow at 9" onPress={() => { store.act('line', 'Form will remind you tomorrow at 9', () => undefined); nav.home('home'); }} testID="v10-remind" /></Screen>
  );
  if (nav.at === 'facts' && knee) return (
    <Screen back="Today" onBack={() => nav.home('home')} testID="v10-facts" over={day !== null ? <DaySheet store={store} day={day} at="facts" onClose={() => setDay(null)} /> : null}><Gap h={2} /><Txt kind="title">Then and now</Txt><Undo store={store} at="facts" /><Gap h={4} /><Facts /><Gap h={7} />
      <Txt kind="head">Your notes, day by day</Txt><Gap h={1} /><Txt tone="soft">Darker days got in the way. Tap any day to change it.</Txt><Gap h={3} /><Row wrap gap={1.5}>{knee.days.slice(0, TODAY).map((d, i) => <Pill key={i} label={String(dateOf(i).day)} onPress={() => setDay(i)} testID={`v10-day-${i}`} selected={d.level === 2} style={[s.date, d.level === 1 && { backgroundColor: skin.markFaint }, !d.level && { backgroundColor: skin.raised }]} />)}</Row><Gap h={5} /><Go label="Take it to someone" onPress={() => nav.go('page')} />
    </Screen>
  );
  if (tab !== 'today') return <Elsewhere tab={tab} onTab={setTab} link={knee ? `Left knee: you decide on ${dateOf(until).short}` : 'Sore spots'} onLink={() => setTab('today')} />;
  const answer = knee?.days[TODAY].follow.stairs, live = knee?.kind === 'now';
  return (
    <Screen tab={tab} onTab={setTab} testID="v10-home" over={edit ? <SpotSheet store={store} id={edit} at="line" onClose={() => setEdit(null)} /> : null}>
      <Row><Txt tone="soft" style={s.fill}>{dateOf(TODAY).long}</Txt>{live ? <IconBtn icon="pencil" label="Edit the left knee" onPress={() => setEdit('knee')} style={s.edge} testID="v10-edit" /> : null}</Row>
      {live ? <>
        <Row gap={4}><Txt kind="number">{until - TODAY}</Txt><View style={s.fill}><Txt kind="lead">days until you decide about your left knee.</Txt></View></Row><Gap h={4} /><Way from={0} to={until} /><Gap h={4} />
        <Txt kind="lead">“If {LINES[line].if} by then, I’ll book {who}.”</Txt><Row wrap gap={5}><Go label="Change my line" icon={change ? 'chevron-up' : 'chevron-down'} onPress={() => setChange(!change)} testID="v10-change" /><Go label="Decide now" onPress={() => nav.go('decide')} testID="v10-now" /></Row>
        {change ? <Rise><Choices options={(Object.keys(LINES) as LineId[]).map((k) => [k, LINES[k].pick] as const)} value={line} onPick={(x) => setLine(x as LineId)} /><Gap h={2} /><Choices options={[['24', '1 January'], ['28', '5 January'], ['35', '12 January']]} value={String(until)} onPick={(x) => setUntil(Number(x))} /><Gap h={2} /></Rise> : null}<Kept store={store} at="line" /><Gap h={3} />
        <Txt kind="strong">Stairs today?</Txt><Gap h={2} /><Choices testID="v10-stairs" options={[['usual', 'As usual'], ['careful', 'Carefully'], ['avoided', 'Avoided']]} value={answer} onPick={(x) => store.act('answer', 'Noted for today', (d) => { const t = d.spots.find((y) => y.id === 'knee')!.days[TODAY]; t.follow.stairs = x as Fn; })} /><Undo store={store} at="answer" /><Gap h={2} />
        <Go label="Then and now" onPress={() => nav.go('facts')} testID="v10-facts-link" />
      </> : <Rise><Txt kind="hero">No dates to keep</Txt><Gap h={3} /><Txt kind="lead">When something starts to hurt, choose how long you’ll give it. Form holds you to it.</Txt><Kept store={store} at="line" /><Gap h={3} /></Rise>}
      {extra ? <Rise><Row><Txt style={s.fill}><Txt kind="strong">{extra.name}</Txt>: you decide on {dateOf(extra.day).short}</Txt></Row><Gap h={2} /></Rise> : null}
      <Btn tone="quiet" label="Something new hurts" onPress={() => nav.go('signs')} testID="v10-new" /><Gap h={5} />
      <Txt kind="strong">These never wait for a date</Txt><Gap h={2} /><Row wrap>{SIGNS.map((x) => <Pill key={x.id} label={x.label} onPress={() => signs.ask(x.id)} testID={`v10-sign-${x.id}`} />)}</Row><Gap h={4} />
      <Txt tone="soft">Always kept in mind: right shoulder, operation in 2014. Lower back, quiet since 12 December.</Txt><Private />
    </Screen>
  );
}
const s = StyleSheet.create({ fill: { flex: 1 }, stack: { marginBottom: sp(2) }, edge: { marginRight: -sp(3) }, track: { height: sp(2.5), borderRadius: size.round, marginTop: sp(3) }, gone: { height: '100%', borderRadius: size.round, alignItems: 'flex-end', justifyContent: 'center' }, now: { width: sp(7), height: sp(7), borderRadius: size.round, borderWidth: size.ring, marginRight: -sp(3) }, fact: { minHeight: sp(10) }, date: { width: sp(12), paddingHorizontal: 0 } });
