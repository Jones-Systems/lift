// 1. Standard: follow one thing you want to do again. The story is told by an ordinary act (stairs, a side to sleep on),
// never by a pain score. Learned from physiotherapy, where people pick the activities that matter and rate those.
import { useState } from 'react';
import { Pressable, StyleSheet, View, useWindowDimensions } from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';
import { countFollow, dateOf, FOLLOW, FOLLOWS, NOT_A_CAUSE, placeOf, sameDaysLine, TODAY, type Fn, type FollowId, type Spot } from './model';
import { DaySheet, Elsewhere, Kept, OnePage, PlaceWords, Private, SignPick, SpotSheet, useNav, useSigns, spotOf, type VersionProps } from './parts';
import { size, sp } from './tokens';
import { Btn, Gap, Go, Pill, Rise, Row, Say, Screen, Txt, Undo, useEnv, useStore, type Tab } from './ui';

const LANE: Record<Fn, number> = { usual: 0, careful: 1, avoided: 2 }, ORDER: Fn[] = ['usual', 'careful', 'avoided'];
/** Three weeks of answers: one dot a day, on the lane of what you could do. Any day opens to be changed. */
function Lanes({ spot, id, high, onDay }: { spot: Spot; id: FollowId; high: number; onDay: (day: number) => void }) {
  const { skin, scale } = useEnv(), [wide, setWide] = useState(0), names = Math.min(sp(30) * scale, wide * 0.45), room = Math.max(0, wide - names - sp(3)), x = (i: number) => names + (room * i) / TODAY, y = (f: Fn) => high * (0.17 + 0.33 * LANE[f]), r = Math.min(6, (room / TODAY) * 0.42);
  return (
    <View onLayout={(e) => setWide(e.nativeEvent.layout.width)} style={{ height: high }}>
      {ORDER.map((f) => <Txt key={f} kind="small" tone="soft" numberOfLines={1} style={[s.lane, { top: y(f) - sp(2.75) * scale, width: names }]}>{FOLLOW[id].words[f]}</Txt>)}
      {wide ? <Svg width={wide} height={high} style={StyleSheet.absoluteFill}>
        {ORDER.map((f) => <Path key={f} d={`M${names} ${y(f)}H${wide - sp(3)}`} stroke={skin.quiet} strokeWidth={22} strokeLinecap="round" />)}
        {spot.days.map((d, i) => { const f = d.follow[id]; return f ? <Circle key={i} cx={x(i)} cy={y(f)} r={i === TODAY ? r + 2.5 : r} fill={skin.action} opacity={0.4 + (0.6 * i) / TODAY} /> : null; })}
      </Svg> : null}
      <Pressable testID="v1-line" accessibilityRole="button" accessibilityLabel={`${FOLLOW[id].title}, three weeks. Opens a day to change it.`} onPress={(e) => { const at = e.nativeEvent as { locationX?: number; offsetX?: number }; onDay(Math.max(0, Math.min(TODAY - 1, Math.round((((at.locationX ?? at.offsetX ?? wide) - names) / Math.max(1, room)) * TODAY)))); }} style={StyleSheet.absoluteFill} />
    </View>
  );
}
export function V1({ start, show }: VersionProps) {
  const tall = useWindowDimensions().height > 760;
  const store = useStore((d) => { if (start === 'empty') d.spots = d.spots.filter((x) => x.kind !== 'now'); }), nav = useNav(start === 'new' ? 'signs' : start === 'story' ? 'story' : start === 'summary' ? 'page' : 'home', show), [tab, setTab] = useState<Tab>('today');
  const [id, setId] = useState<FollowId>(start === 'later' ? 'side' : 'stairs'), [day, setDay] = useState<number | null>(null), [manage, setManage] = useState(false), [want, setWant] = useState<string | null>(null), [extra, setExtra] = useState<{ want: string; place: string } | null>(null), [kept, setKept] = useState(false), [open, setOpen] = useState<string | null>(null);
  const signs = useSigns(store, 'today', () => nav.home('home'), start === 'warning' ? 'swelling' : null), knee = spotOf(store, 'knee'), f = FOLLOW[id];
  if (signs.screen) return signs.screen;
  if (nav.at === 'page') return <OnePage store={store} back="Back" onBack={() => (nav.deep ? nav.back() : nav.home('home'))} />;
  if (nav.at === 'signs') return <Screen back="Today" onBack={() => nav.home('home')}><Gap h={2} /><SignPick onSign={signs.ask} onNone={() => nav.go('want')} /></Screen>;
  if (nav.at === 'want') return (
    <Screen back="Back" onBack={nav.back}><Gap h={2} /><Txt kind="title">What would you like to do as usual again?</Txt><Gap h={2} /><Txt tone="soft">We’ll follow this, so you never have to score a pain.</Txt><Gap h={5} />
      <Row wrap>{['Going up stairs', 'Carrying the shopping', 'Reaching a high shelf', 'Getting up from the floor', 'Walking for an hour', 'Sleeping through'].map((w) => <Pill key={w} label={w} onPress={() => { setWant(w); nav.go('where'); }} />)}</Row><Gap h={4} /><Say placeholder="Something else" onSend={(w) => { setWant(w); nav.go('where'); }} testID="v1-want" /></Screen>
  );
  if (nav.at === 'where') return <Screen back="Back" onBack={nav.back}><Gap h={2} /><Txt kind="title">Where does it get in the way?</Txt><Gap h={5} /><PlaceWords onPick={(place) => { setExtra({ want: want ?? 'Walking for an hour', place }); nav.go('done'); }} /></Screen>;
  if (nav.at === 'done' && extra) return (
    <Screen footer={<><Btn label="Good" onPress={() => nav.home('home')} testID="v1-done" /><Btn tone="plain" label="Don’t follow this" onPress={() => { setExtra(null); nav.home('home'); }} /></>}><Gap h={10} /><Rise><Txt kind="hero">{extra.want}</Txt><Gap h={3} /><Txt kind="lead">Because of your {placeOf(extra.place).name.toLowerCase()}. Form asks once a day, in the evening, and stops when it’s back to usual.</Txt></Rise><Gap h={6} /><Private /></Screen>
  );
  if (tab !== 'today') return <Elsewhere tab={tab} onTab={setTab} link={`${f.title}: three weeks`} onLink={() => setTab('today')} />;
  if (!knee) return <Screen tab={tab} onTab={setTab}><Gap h={2} /><Txt tone="soft">{dateOf(TODAY).long}</Txt><Txt kind="hero">Good morning.</Txt><Gap h={3} /><Txt kind="lead">A rest day. Legs on Thursday.</Txt><Kept store={store} at="today" /><Gap h={8} /><Txt kind="head">Nothing in the way right now</Txt><Gap h={2} /><Txt>If something starts to stop you doing an ordinary thing, tell Form which thing. That’s all it follows.</Txt><Gap h={4} /><Btn tone="quiet" label="Something’s in my way" onPress={() => nav.go('signs')} testID="v1-new" /></Screen>;
  const w1 = countFollow(knee.days, id, 0, 6), w3 = countFollow(knee.days, id, 15, TODAY), answer = knee.days[TODAY].follow[id], set = (x: Fn) => store.act('answer', `${f.words[x]} today`, (d) => { const t = d.spots.find((y) => y.id === 'knee')!.days[TODAY]; t.follow[id] = x; });
  const steady = start === 'later' && id === 'side' && !kept;
  if (nav.at === 'story') return (
    <Screen back="Today" onBack={() => nav.home('home')} right={<Btn tone="plain" label="Edit" onPress={() => setManage(true)} testID="v1-edit" style={s.edit} />}
      over={day !== null ? <DaySheet store={store} day={day} at="story" onClose={() => setDay(null)} /> : manage ? <SpotSheet store={store} id="knee" at="story" onClose={() => setManage(false)} /> : null}>
      <Gap h={1} /><Txt kind="title">{f.title}</Txt><Gap h={1} /><Txt kind="lead">As usual on {w1.usual || 'none'} of the first 7 days, and on {w3.usual} of the last {w3.of}.</Txt><Gap h={3} />
      <Lanes spot={knee} id={id} high={190} onDay={setDay} /><Row style={s.ends}><Txt kind="small" tone="soft">{dateOf(0).short}</Txt><View style={s.fill} /><Txt kind="small" tone="soft">Today</Txt></Row><Undo store={store} at="story" /><Gap h={2} />
      <Row wrap>{FOLLOWS.map((x) => <Pill key={x} role="radio" selected={x === id} label={x === 'stairs' ? 'Stairs' : x === 'side' ? 'Left side' : 'Kneeling'} onPress={() => setId(x)} />)}</Row><Gap h={3} />
      <Go label="What was going on around it" icon={open === 'a' ? 'chevron-up' : 'chevron-down'} onPress={() => setOpen(open === 'a' ? null : 'a')} testID="v1-around" />{open === 'a' ? <Rise><Txt>{sameDaysLine(knee.days, 'lunges')}</Txt><Gap h={1} /><Txt tone="soft">{NOT_A_CAUSE}</Txt></Rise> : null}
      <Go label="What your plan is doing" icon={open === 'p' ? 'chevron-up' : 'chevron-down'} onPress={() => setOpen(open === 'p' ? null : 'p')} />{open === 'p' ? <Rise>{store.data.changes.filter((c) => c.spot === 'knee' && c.state === 'on').map((c) => <Row key={c.id}><View style={s.fill}><Txt><Txt kind="strong">{c.move}</Txt>  {c.now.toLowerCase()}</Txt></View><Btn tone="plain" label="Put back" onPress={() => store.act('plan', `${c.move} is back to ${c.was}`, (d) => { d.changes.find((y) => y.id === c.id)!.state = 'undone'; })} style={s.edit} /></Row>)}</Rise> : null}<Undo store={store} at="plan" />
      <Go label="Take it to someone" onPress={() => nav.go('page')} testID="v1-page" />
    </Screen>
  );
  return (
    <Screen tab={tab} onTab={setTab} testID="v1-home">
      <Txt tone="soft">{dateOf(TODAY).long}</Txt><Txt kind="hero">Good morning.</Txt><Gap h={1} /><Txt>A rest day. Legs on Thursday, without lunges.</Txt><Kept store={store} at="today" /><Gap h={6} />
      {steady ? <Rise><Txt kind="head">Sleeping on your left side has been as usual for {trail(knee, 'side')} days.</Txt><Gap h={2} /><Txt>Shall Form stop asking about it? It stays in your notes.</Txt><Gap h={4} /><Row wrap><Btn label="Stop asking" onPress={() => { store.act('answer', 'Form won’t ask about your left side', () => undefined); setKept(true); setId('stairs'); }} testID="v1-stop" /><Btn tone="quiet" label="Keep asking" onPress={() => setKept(true)} /></Row></Rise>
        : <><Txt kind="head">{f.ask}</Txt><Gap h={3} />{ORDER.map((x) => (answer && answer !== x ? null : <Btn key={x} tone={answer === x ? 'main' : 'quiet'} label={f.words[x]} onPress={() => set(x)} testID={`v1-${x}`} style={s.answer} />))}<Undo store={store} at="answer" />{answer ? <Rise><Txt>As usual on {w3.usual} of the last {w3.of} days. The first week it was {w1.usual || 'none'} of 7.</Txt></Rise> : null}</>}
      <Gap h={3} /><Lanes spot={knee} id={id} high={tall ? 204 : 156} onDay={() => nav.go('story')} /><Row><Go label="The three weeks" onPress={() => nav.go('story')} testID="v1-story" /><View style={s.fill} /><Go label="Follow another" icon="plus" onPress={() => nav.go('signs')} testID="v1-new" /></Row>
      {extra ? <Rise><Txt>Also following: {extra.want.toLowerCase()}, from tonight.</Txt></Rise> : null}
    </Screen>
  );
}
const trail = (spot: Spot, id: FollowId) => { let n = 0; for (let i = TODAY - 1; i >= 0 && spot.days[i].follow[id] === 'usual'; i -= 1) n += 1; return n; };
const s = StyleSheet.create({ fill: { flex: 1 }, lane: { position: 'absolute', left: 0 }, ends: { paddingLeft: sp(30) }, answer: { marginBottom: sp(2) }, edit: { paddingHorizontal: sp(2), minHeight: size.target } });
