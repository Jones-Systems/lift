// 4. Standard: Form asks, once, the morning after training. It shows every question it plans to ask, keeps "that was hard"
// apart from "that hurt", and lets ordinary soreness go by itself. Learned from mail apps, where a thing can come back on a day.
import { useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { Icon } from '../../shared/icons';
import { dateOf, gettingWorse, newSpot, NOT_A_CAUSE, placeOf, sameDaysLine, TODAY, WORKOUTS, type Level } from './model';
import { DaySheet, Elsewhere, feelOptions, Kept, OnePage, PlaceWords, Private, SignPick, SpotSheet, spotOf, useNav, useSigns, type VersionProps } from './parts';
import { size, sp } from './tokens';
import { Btn, Choices, Gap, Go, Pill, Rise, Row, Screen, Txt, Undo, useEnv, useStore, type Tab } from './ui';

type Ask = { id: string; when: string; text: string; on: boolean };
const ASKS: readonly Ask[] = [
  { id: 'fri', when: 'Friday morning', text: 'How is the left knee? The day after legs.', on: true },
  { id: 'sun', when: 'Sunday morning', text: 'Did anything hurt? The day after upper body.', on: true },
  { id: 'tue', when: 'Tuesday 5 January', text: 'If the left knee has been quiet, shall Form stop asking?', on: true },
];
const SAID: Record<Level, string> = { 0: 'Not noticed', 1: 'Noticed', 2: 'Got in the way' };

export function V4({ start, show }: VersionProps) {
  const { skin } = useEnv();
  const store = useStore((d) => { if (start === 'empty') d.spots = d.spots.filter((x) => x.kind === 'always'); });
  const nav = useNav(({ new: 'signs', story: 'mornings', summary: 'page' } as Record<string, string>)[start] ?? 'home', show);
  const [tab, setTab] = useState<Tab>('today'), signs = useSigns(store, 'today', () => nav.home('home'), start === 'warning' ? 'fall' : null);
  const [hard, setHard] = useState<string | null>(null), [hurt, setHurt] = useState<'no' | 'sore' | 'spot' | 'knee' | null>(start === 'later' ? 'sore' : null);
  const [area, setArea] = useState('Both thighs'), [asks, setAsks] = useState<readonly Ask[]>(ASKS), [place, setPlace] = useState<string | null>(null), [day, setDay] = useState<number | null>(null), [edit, setEdit] = useState(false);
  const knee = spotOf(store, 'knee');
  const mornings = Object.keys(WORKOUTS).map(Number).sort((a, b) => b - a).map((d) => ({ day: d + 1, what: WORKOUTS[d], level: knee?.days[d + 1]?.level ?? null })).filter((m) => m.day <= TODAY);
  const kneeToday = (level: Level, label: string) => store.act('today', label, (d) => { const k = d.spots.find((x) => x.id === 'knee'); if (k) k.days[TODAY].level = level; });
  if (signs.screen) return signs.screen;
  if (nav.at === 'page') return <OnePage store={store} back={nav.deep ? 'Back' : 'Today'} onBack={() => (nav.deep ? nav.back() : nav.home('home'))} />;
  if (nav.at === 'signs') return <Screen back="Today" onBack={() => nav.home('home')}><Gap h={2} /><SignPick onSign={signs.ask} onNone={() => nav.go('which')} /></Screen>;
  if (nav.at === 'which') return (
    <Screen back="Back" onBack={nav.back} testID="v4-which">
      <Gap h={2} /><Txt kind="title">Which sounds more like it?</Txt><Gap h={6} />
      <Txt kind="head">All over a muscle</Txt><Gap h={1} /><Txt>Dull and stiff, often on both sides. It came on a day or two after training and eases as you move.</Txt><Gap h={3} />
      <Btn label="More like this" tone="quiet" onPress={() => nav.go('area')} testID="v4-sore" /><Gap h={8} />
      <Txt kind="head">In one place</Txt><Gap h={1} /><Txt>A spot you could put a finger on, often at a joint. Sharp, catching, or there when you rest.</Txt><Gap h={3} />
      <Btn label="More like this" tone="quiet" onPress={() => nav.go('place')} testID="v4-spot" /><Gap h={6} />
      <Txt tone="soft">Not sure? Choose the second. Form will ask again sooner.</Txt>
    </Screen>
  );
  if (nav.at === 'area') return (
    <Screen back="Back" onBack={nav.back}><Gap h={2} /><Txt kind="title">Where are you sore?</Txt><Gap h={6} />
      <Row wrap>{['Both thighs', 'Backs of the legs', 'Calves', 'Buttocks', 'Chest', 'Shoulders and arms', 'Back', 'All over'].map((x) => <Pill key={x} label={x} testID={`v4-area-${x.split(' ')[0]}`} onPress={() => { setArea(x); setHurt('sore'); nav.home('home'); }} />)}</Row>
    </Screen>
  );
  if (nav.at === 'place') return (
    <Screen back="Back" onBack={nav.back}><Gap h={2} /><Txt kind="title">{place ? `Your ${placeOf(place).name.toLowerCase()}…` : 'Where, exactly?'}</Txt><Gap h={6} />
      {place ? <Rise><Choices options={feelOptions} testID="v4-feel" onPick={(feel) => {
        if (place === 'kneeL' && knee) { store.act('today', 'Added to your left knee', (d) => { const k = d.spots.find((x) => x.id === 'knee')!; k.feel = feel; k.days[TODAY].level = 2; }); setHurt('knee'); }
        else { store.act('today', `Watching your ${placeOf(place).name.toLowerCase()} for two weeks`, (d) => { d.spots.push(newSpot(`new-${place}`, place, feel, 'nothing much')); }); setHurt('spot'); }
        nav.home('home');
      }} /></Rise> : <PlaceWords onPick={(p) => (p === 'chest' ? signs.ask('chest') : setPlace(p))} />}
    </Screen>
  );
  if (nav.at === 'mornings') return (
    <Screen back="Today" onBack={() => nav.home('home')} right={<Btn tone="plain" label="Edit" onPress={() => setEdit(true)} style={s.edit} />}
      over={day !== null ? <DaySheet store={store} day={day} at="mornings" onClose={() => setDay(null)} /> : edit ? <SpotSheet store={store} id="knee" at="mornings" onClose={() => setEdit(false)} /> : null}>
      <Gap h={1} /><Txt kind="title">The mornings after</Txt><Gap h={1} /><Txt tone="soft">Left knee. Tap a morning to change it.</Txt><Undo store={store} at="mornings" /><Gap h={5} />
      {([['After lunges', true], ['After other training', false]] as const).map(([name, lunges]) => (
        <View key={name}><Txt kind="head">{name}</Txt><Gap h={3} />
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={s.bleed} contentContainerStyle={s.side}>
            {mornings.filter((m) => m.what.includes('with lunges') === lunges).map((m) => <Pill key={m.day} testID={`v4-day-${m.day}`} onPress={() => setDay(m.day)} label={`${dateOf(m.day).short}\n${m.level === null ? 'Not yet' : SAID[m.level]}`} style={[s.morning, m.level === 2 && { backgroundColor: skin.markSoft }]} />)}
          </ScrollView><Gap h={6} /></View>
      ))}
      {knee ? <Txt>{sameDaysLine(knee.days, 'lunges')}</Txt> : null}<Gap h={2} /><Txt tone="soft">{NOT_A_CAUSE}</Txt><Gap h={3} />
      <Go label="What changed in your plan" onPress={() => nav.go('plan')} testID="v4-plan" /><Go label="Take it to someone" onPress={() => nav.go('page')} testID="v4-page" />
    </Screen>
  );
  if (nav.at === 'plan') return (
    <Screen back="Back" onBack={nav.back}><Gap h={2} /><Txt kind="title">Changed for your knee</Txt><Undo store={store} at="plan" /><Gap h={4} />
      {store.data.changes.filter((c) => c.spot === 'knee' && c.state === 'on').map((c) => <View key={c.id} style={s.change}><Txt kind="head">{c.move}</Txt><Txt>{c.now}, since {c.date}. It was {c.was}.</Txt><Go label={`Put ${c.move.toLowerCase()} back`} icon="undo-2" onPress={() => store.act('plan', `${c.move} is back`, (d) => { d.changes.find((x) => x.id === c.id)!.state = 'undone'; })} /></View>)}
    </Screen>
  );
  if (nav.at === 'asks') return (
    <Screen back="Today" onBack={() => nav.home('home')} testID="v4-asks">
      <Gap h={1} /><Txt kind="title">What Form will ask you</Txt><Gap h={1} /><Txt tone="soft">These, and nothing else.</Txt><Gap h={6} />
      {hurt === 'sore' ? <View style={s.ask}><View style={s.fill}><Txt kind="strong">Friday evening</Txt><Txt>No question. {area}: the soreness is dropped.</Txt></View></View> : null}
      {asks.map((a) => <View key={a.id} style={[s.ask, !a.on && s.off]}><View style={s.fill}><Txt kind="strong">{a.when}</Txt><Txt>{a.text}</Txt></View><Pill label={a.on ? 'Skip' : 'Ask me'} onPress={() => setAsks(asks.map((x) => (x.id === a.id ? { ...x, on: !x.on } : x)))} testID={`v4-skip-${a.id}`} /></View>)}
      <Go label="Ask me now instead" onPress={() => { setHurt(null); setHard(null); nav.home('home'); }} />
    </Screen>
  );
  if (tab !== 'today') return <Elsewhere tab={tab} onTab={setTab} link="The morning after" onLink={() => setTab('today')} />;
  const next = asks.find((a) => a.on), worse = knee ? gettingWorse(knee.days) : false;
  return (
    <Screen tab={tab} onTab={setTab} testID="v4-home">
      <Txt tone="soft">Tuesday, the morning after legs</Txt><Gap h={1} />{hurt === null ? <Kept store={store} at="today" /> : null}
      {hurt === null ? <>
        <Txt kind="hero">How was yesterday?</Txt><Gap h={6} />
        <Txt kind="head">Was it hard?</Txt><Gap h={3} /><Choices testID="v4-hard" options={[['easy', 'Easy'], ['right', 'About right'], ['hard', 'Hard']]} value={hard} onPick={setHard} /><Gap h={7} />
        <Txt kind="head">Did anything hurt?</Txt><Gap h={1} /><Txt tone="soft">Hard is one thing. Hurting is another.</Txt><Gap h={3} />
        <Btn tone="quiet" label="No, nothing" onPress={() => { setHurt('no'); kneeToday(0, 'A quiet morning, noted'); }} testID="v4-no" style={s.stack} />
        {knee ? <Btn tone="quiet" label="The left knee, as before" onPress={() => { setHurt('knee'); kneeToday(1, 'Left knee: noticed today'); }} testID="v4-knee" style={s.stack} /> : null}
        <Btn tone="quiet" label="Something new" onPress={() => nav.go('signs')} testID="v4-yes" />
      </> : <Rise>
        <Txt kind="hero">{hurt === 'no' ? 'Good. That’s all.' : hurt === 'sore' ? `${area}, noted as soreness.` : hurt === 'knee' ? 'Left knee, noted.' : 'Form will keep watch.'}</Txt><Gap h={3} />
        <Txt kind="lead">{hurt === 'sore' ? 'It drops out of your notes on Friday evening. If it’s still there, say so and Form follows it properly.' : hurt === 'no' ? 'Nothing more to log today.' : hurt === 'knee' ? 'Thursday stays as planned: legs, without lunges.' : 'It asks each morning for three days, then only after training.'}</Txt>
        <Kept store={store} at="today" /><Gap h={4} />
        <Row wrap>{hurt === 'sore' ? <Btn tone="quiet" label="It’s still there" onPress={() => { setPlace(null); nav.go('signs'); }} testID="v4-still" /> : null}<Btn tone={hurt === 'sore' ? 'plain' : 'quiet'} label="Change my answer" onPress={() => { store.clear(); setHurt(null); }} testID="v4-change" /></Row>
      </Rise>}
      {worse ? <Rise><Gap h={4} /><Txt kind="strong">Your left knee has got in the way more this week.</Txt><Go label="When to get help" onPress={() => signs.ask('spreading')} testID="v4-worse" /></Rise> : null}
      <View style={s.fill} /><Gap h={5} />
      <View style={s.next}><Icon name="bell" size={size.icon} color={skin.soft} /><Txt style={s.fill}>{next ? `Next question: ${next.when}` : 'No more questions this week'}</Txt><Btn tone="plain" label="See all" onPress={() => nav.go('asks')} testID="v4-see" style={s.edit} /></View>
      {knee ? <Go label="Left knee: the mornings after" onPress={() => nav.go('mornings')} testID="v4-mornings" /> : <Private />}
    </Screen>
  );
}
const s = StyleSheet.create({
  fill: { flex: 1 }, stack: { marginBottom: sp(2) }, edit: { paddingHorizontal: sp(2), minHeight: size.target }, off: { opacity: size.faded }, bleed: { marginHorizontal: -size.gutter }, side: { paddingHorizontal: size.gutter, gap: sp(2) },
  morning: { borderRadius: sp(5), paddingHorizontal: sp(4), paddingVertical: sp(3) }, change: { marginBottom: sp(4) }, ask: { flexDirection: 'row', alignItems: 'center', gap: sp(3), marginBottom: sp(6) }, next: { flexDirection: 'row', alignItems: 'center', gap: sp(3), minHeight: size.target },
});
