// 6. Refined: the quiet days. Form counts how long a spot has been quiet and only takes a note when it isn't. Weeks are pages
// that turn sideways, written out in words; a settled spot is a closed chapter. Learned from a ship's log, where a calm day needs one line.
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { countFollow, countLevels, dateOf, NOT_A_CAUSE, quietRun, sameDaysLine, signsIn, TODAY, type Level, type Spot } from './model';
import { DaySheet, Elsewhere, OnePage, Private, SignPick, SpotSheet, spotOf, useNav, useSigns, type VersionProps } from './parts';
import { size, sp } from './tokens';
import { Btn, Gap, Go, IconBtn, Pill, Rise, Row, Say, Screen, Txt, Undo, useStore, type Tab } from './ui';

const TIMES = ['never', 'once', 'twice', 'three times', 'four times', 'five times', 'six times', 'every day'];
/** One week in plain words, counted from its notes. */
function weekText(spot: Spot, week: number): string {
  const a = week * 7, c = countLevels(spot.days, a, a + 6), st = countFollow(spot.days, 'stairs', a, a + 6);
  if (!c.of) return 'Nothing was written this week.';
  const there = c.noticed === 0 ? 'It was quiet all week' : c.noticed === c.of ? 'It was there every day' : `It was quiet on ${c.of - c.noticed} of ${c.of} days`;
  const way = !c.noticed ? '' : c.inWay ? ` and got in the way ${TIMES[c.inWay]}` : ' and never got in the way';
  return `${there}${way}. Stairs were as usual ${st.usual ? `on ${st.usual} ${st.usual === 1 ? 'day' : 'days'}` : 'on none of them'}.`;
}
const NAMES = ['The first week', 'The second week', 'The third week'];

export function V6({ start, show }: VersionProps) {
  const store = useStore((d) => { if (start === 'empty') d.spots = d.spots.filter((x) => x.kind === 'always'); if (start === 'later') d.spots[0].days.forEach((x, i) => { if (i >= 6 && i < TODAY) x.level = 0; }); });
  const nav = useNav(({ new: 'signs', story: 'weeks', summary: 'page' } as Record<string, string>)[start] ?? 'home', show), [tab, setTab] = useState<Tab>('today'), signs = useSigns(store, 'quiet', () => nav.home('home'), start === 'warning' ? 'spreading' : null);
  const [level, setLevel] = useState<Level | null>(null), [week, setWeek] = useState(2), [day, setDay] = useState<number | null>(null), [edit, setEdit] = useState<string | null>(null), [open, setOpen] = useState(false);
  const knee = spotOf(store, 'knee'), quiet = knee ? quietRun(knee.days) : 0, closed = store.data.spots.filter((x) => x.kind === 'settled'), always = store.data.spots.filter((x) => x.kind === 'always');
  const write = (words?: string) => {
    if (words) { const f = signsIn(words); if (f.length) { signs.ask(f[0]); return; } }
    store.act('quiet', 'Written down', (d) => { const x = d.spots.find((y) => y.id === 'knee')?.days[TODAY]; if (x) { x.level = level ?? 1; x.words = words; } }); nav.home('home');
  };
  if (signs.screen) return signs.screen;
  if (nav.at === 'page') return <OnePage store={store} back={nav.deep ? 'Back' : 'Today'} onBack={() => (nav.deep ? nav.back() : nav.home('home'))} />;
  if (nav.at === 'signs') return <Screen back="Not now" onBack={() => nav.home('home')}><Gap h={2} /><SignPick onSign={signs.ask} onNone={() => nav.go('note')} /></Screen>;
  if (nav.at === 'note') return (
    <Screen back="Back" onBack={nav.back} testID="v6-note" footer={level !== null ? <Btn tone="quiet" label="That’s enough" onPress={() => write()} testID="v6-enough" /> : null}>
      <Gap h={3} /><Txt kind="title">How much of your day did it take?</Txt><Gap h={6} />
      {([[1, 'I noticed it and carried on'], [2, 'It got in the way']] as const).map(([l, text]) => <Btn key={l} tone={level === l ? 'main' : 'quiet'} label={text} onPress={() => setLevel(l)} testID={`v6-level-${l}`} style={s.stack} />)}
      {level !== null ? <Rise><Gap h={6} /><Txt kind="head">What were you doing?</Txt><Gap h={3} /><Row wrap>{['On the stairs', 'Kneeling', 'Sitting long', 'Walking', 'Nothing special'].map((x) => <Pill key={x} label={x} onPress={() => write(x)} testID={`v6-doing-${x.split(' ')[0]}`} />)}</Row><Gap h={3} /><Say placeholder="Or a few words" onSend={write} testID="v6-words" button="check" /></Rise> : null}
    </Screen>
  );
  if (nav.at === 'weeks' && knee) {
    const days = knee.days.slice(week * 7, week * 7 + 7).map((d, i) => ({ d, i: week * 7 + i })).filter(({ d }) => d.words);
    return (
      <Screen back="Today" onBack={() => nav.home('home')} right={<Btn tone="plain" label="Edit" onPress={() => setEdit('knee')} style={s.edit} />} testID="v6-weeks"
        over={day !== null ? <DaySheet store={store} day={day} at="weeks" onClose={() => setDay(null)} /> : edit ? <SpotSheet store={store} id={edit} at="weeks" onClose={() => setEdit(null)} /> : null}
        footer={<Row><IconBtn icon="chevron-left" label="The week before" onPress={() => setWeek(Math.max(0, week - 1))} style={week === 0 ? s.off : null} testID="v6-before" /><Txt center style={s.fill}>{dateOf(week * 7).short} to {dateOf(week * 7 + 6).short}</Txt><IconBtn icon="chevron-right" label="The week after" onPress={() => setWeek(Math.min(2, week + 1))} style={week === 2 ? s.off : null} testID="v6-after" /></Row>}>
        <Rise key={week}><Gap h={2} /><Txt tone="soft">Left knee</Txt><Txt kind="hero">{NAMES[week]}</Txt><Gap h={3} /><Txt kind="lead">{weekText(knee, week)}</Txt><Undo store={store} at="weeks" /><Gap h={5} />
          {days.map(({ d, i }) => <View key={i} style={s.entry}><Txt kind="small" tone="soft">{dateOf(i).weekday}</Txt><Txt>{d.words}</Txt></View>)}
          <Row gap={1} style={s.days}>{[0, 1, 2, 3, 4, 5, 6].map((i) => { const l = knee.days[week * 7 + i].level; return <Pill key={i} label={dateOf(week * 7 + i).weekday.slice(0, 1)} selected={l === 2} style={[s.weekday, l !== 1 && l !== 2 && s.calm]} onPress={() => setDay(week * 7 + i)} testID={`v6-day-${week * 7 + i}`} />; })}</Row>
          <Gap h={2} /><Txt kind="small" tone="soft">Dark days got in the way, pale days were quiet. Tap one to change it.</Txt><Gap h={2} />
          <Go label="What was going on around it" icon={open ? 'chevron-up' : 'chevron-down'} onPress={() => setOpen(!open)} testID="v6-around" />{open ? <Rise><Txt>{sameDaysLine(knee.days, 'lunges')}</Txt><Gap h={1} /><Txt tone="soft">{NOT_A_CAUSE}</Txt></Rise> : null}</Rise>
      </Screen>
    );
  }
  if (nav.at === 'chapters') return (
    <Screen back="Today" onBack={() => nav.home('home')} testID="v6-chapters" over={edit ? <SpotSheet store={store} id={edit} at="chapters" onClose={() => setEdit(null)} /> : null}>
      <Gap h={2} /><Txt kind="title">Always keep in mind</Txt><Gap h={2} />
      {always.length ? always.map((x) => <View key={x.id} style={s.entry}><Txt kind="lead">{x.words}</Txt><Txt tone="soft">Your {x.name.toLowerCase()}. Form plans around it without asking.</Txt><Go label="Change this" icon={null} onPress={() => setEdit(x.id)} testID={`v6-always-${x.id}`} /></View>) : <Txt>Nothing here. An old injury or operation can live on this page.</Txt>}<Gap h={5} />
      <Txt kind="title">Closed chapters</Txt><Gap h={2} />{closed.length ? closed.map((x) => <View key={x.id} style={s.entry}><Txt kind="lead">{x.name}, quiet since {x.quietSince}.</Txt><Txt tone="soft">{x.words}</Txt><Go label="Open it" icon={null} onPress={() => setEdit(x.id)} testID={`v6-open-${x.id}`} /></View>) : <Txt>None yet.</Txt>}<Undo store={store} at="chapters" /><Private />
    </Screen>
  );
  if (tab !== 'today') return <Elsewhere tab={tab} onTab={setTab} link={knee ? `Left knee, quiet for ${quiet} days` : 'Your quiet days'} onLink={() => setTab('today')} />;
  const today = knee?.days[TODAY], spoke = !!today && today.level !== null && today.level > 0, close = quiet >= 14 && knee?.kind === 'now';
  return (
    <Screen tab={tab} onTab={setTab} testID="v6-home">
      <Txt tone="soft">{dateOf(TODAY).long}</Txt><Gap h={9} />
      {!knee || knee.kind !== 'now' ? <Rise><Txt kind="hero" style={s.big}>All quiet.</Txt><Gap h={3} /><Txt kind="lead">Nothing to follow. If something starts to bother you, write it down here.</Txt><Undo store={store} at="quiet" /><Gap h={6} /><Btn tone="quiet" label="Something is bothering me" onPress={() => nav.go('signs')} testID="v6-spoke" /></Rise> : <>
        <Txt kind="hero" style={s.big}>{spoke ? 'Your left knee made itself known today.' : `Your left knee has been quiet for ${quiet} days.`}</Txt><Gap h={4} />
        <Txt kind="lead">{spoke ? `Before that it was quiet for ${quietRun(knee.days.slice(0, TODAY))} days. Those days still count.` : close ? `The last note was on ${dateOf(TODAY - quiet - 1).long}.` : `The last note was on ${dateOf(17).long}, the day after a long drive.`}</Txt><Undo store={store} at="quiet" /><Gap h={7} />
        {close ? <Rise><Btn label="Close this chapter" testID="v6-close" onPress={() => store.act('quiet', 'Closed. You can open it again any time', (d) => { d.spots[0].kind = 'settled'; d.spots[0].quietSince = `${dateOf(TODAY - quiet).day} December`; })} /><Gap h={2} /></Rise> : null}
        {spoke ? <Btn tone="quiet" label="Change what I wrote" onPress={() => { setLevel(null); nav.go('note'); }} testID="v6-change" /> : <><Btn tone="quiet" label="It bothered me today" onPress={() => nav.go('signs')} testID="v6-spoke" /><Gap h={3} /><Txt tone="soft">Nothing to say? Then do nothing. Form writes “quiet” at bedtime, and you can change any day later.</Txt></>}</>}
      <View style={s.grow} /><Gap h={5} />{knee ? <Go label="Read the three weeks" onPress={() => nav.go('weeks')} testID="v6-read" /> : null}<Row wrap gap={6}><Go label="Past and always" onPress={() => nav.go('chapters')} testID="v6-shelf" />{knee ? <Go label="For an appointment" onPress={() => nav.go('page')} testID="v6-page" /> : null}</Row>
    </Screen>
  );
}
const s = StyleSheet.create({
  fill: { flex: 1 }, grow: { flexGrow: 1 }, stack: { marginBottom: sp(2) }, edit: { paddingHorizontal: sp(2), minHeight: size.target }, off: { opacity: size.faded }, entry: { marginBottom: sp(4) },
  days: { justifyContent: 'space-between' }, weekday: { width: size.target - sp(1), minWidth: 0, paddingHorizontal: 0 }, calm: { opacity: size.faded }, big: { fontSize: sp(11), lineHeight: sp(12) },
});
