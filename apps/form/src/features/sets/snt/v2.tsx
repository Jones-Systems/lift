// 2. Standard. One volume for everything: Quiet, Some or More, each showing its real week before you choose it.
// It turns itself down when it goes unanswered, and says so in the app, never in a notification.
import { useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Home, Messages, Settings, WorkoutPage, type Tab } from './home';
import { LockScreen, usePhone } from './phone';
import { ALL_DAYS, clock, DAY, LEVELS, listOf, plural, QUIET, SHORT, weekAt, WORKOUTS, type Day, type Level, type Quiet, type Send, type Workout } from './state';
import { Act, Btn, Chip, G, In, Opened, Page, Row, Sheet, T, TimeStep, Undo, s, useEase, useRoomy, useStore, useTh } from './ui';
import { px } from './tokens';

type State = { level: Level; left: readonly string[]; quiet: Quiet; back: Day | null; messages: boolean };
const FRESH: State = { level: 0, left: [], quiet: QUIET, back: null, messages: true };

export function V2({ start }: { start: string }) {
  const known = start === 'later' || start === 'lock' || start === 'ignored', store = useStore<State>({ ...FRESH, level: start === 'ignored' ? 1 : known ? 1 : 0 }), { s: st, set } = store;
  const phone = usePhone(start === 'refused' ? 'refused' : known ? 'allowed' : 'unasked'), th = useTh(), roomy = useRoomy();
  const [tab, go] = useState<Tab>('today'), [page, setPage] = useState<'home' | 'volume' | 'settings'>(start === 'start' ? 'home' : 'volume'), [workout, openWorkout] = useState<Workout | null>(null);
  const [look, setLook] = useState<Level>(start === 'start' ? 0 : start === 'more' ? 2 : 1), [open, setOpen] = useState<string | null>(null), [part, setPart] = useState<string | null>(start === 'ignored' ? 'ignored' : null), [ask, setAsk] = useState(start === 'ask'), [no, setNo] = useState(start === 'refused'), [lock, setLock] = useState<Send | null>(start === 'lock' ? weekAt(1)[0] : null);
  // An Undo moves the volume back, so the week on show goes back with it.
  const was = useRef(st.level); useEffect(() => { if (was.current !== st.level) { was.current = st.level; setLook(st.level); } }, [st.level]);
  const week = weekAt(look).filter((x) => !st.left.includes(x.id)), free = ALL_DAYS.filter((d) => !week.some((x) => x.day === d)), saved = look === st.level;
  const keep = () => { set({ level: look }, { at: 'level', text: look === 0 ? 'Form is on Quiet. Nothing will be sent.' : `Form is on ${LEVELS[look].name}.` }); setAsk(false); setNo(false); };
  const save = () => { if (look === 0 || phone.perm === 'allowed') keep(); else if (phone.perm === 'refused') setNo(true); else setAsk(true); };
  const pick = (l: Level) => { setLook(l); setAsk(false); setNo(false); setOpen(null); };
  const enter = () => { setLook(st.level); setPage('volume'); };
  const slot = (
    <View><T as="head">{st.level ? `Reminders are on ${LEVELS[st.level].name}` : 'Form is on Quiet'}</T><T as="body" tone="soft">{st.back !== null ? `Nothing until ${DAY[st.back]}.` : st.level ? `${plural(weekAt(st.level).filter((x) => !st.left.includes(x.id)).length, 'reminder')} this week.` : 'It sends nothing to your phone.'}</T><G n={12} /><Volume at={st.level} pick={(l) => { pick(l); setPage('volume'); }} /><Act label="See the week and the words" onPress={enter} id="enter" /></View>
  );
  const foot = ask ? <Sheet><T as="body">{`Your phone will ask next. Yes means at most ${LEVELS[look].most} a week, the ones above.`}</T><Btn label="Continue" onPress={() => phone.request(keep, () => { setAsk(false); setNo(true); })} id="continue" /><Act label="Stay on Quiet" onPress={() => { pick(0); }} id="stay" style={v.mid} /></Sheet>
    : no ? <Sheet><T as="body">Your phone said no, so Form stays on Quiet. The same notes wait on Today.</T><Act label="Open phone settings" onPress={() => phone.openSettings((ok) => { if (ok) keep(); })} id="phone-settings-open" /><Btn quiet label="Stay on Quiet" onPress={() => pick(0)} id="stay" /></Sheet>
    : saved ? <Undo store={store} at="level" /> : <Btn label={look === 0 ? 'Turn it down to Quiet' : `Set it to ${LEVELS[look].name}`} onPress={save} id="save" />;
  const volume = (
    <Page id="volume" back="Today" onBack={() => setPage('home')} foot={foot} tone={[th.paper, '#f3f6f5', '#eaf0f1'][look]}>
      <T as="title">How much should Form say?</T><G n={18} /><Volume at={look} pick={pick} /><G n={18} />
      <In k={look}>
        <T as="head">{look === 0 ? 'Nothing is sent' : week.length === LEVELS[look].most ? `${week.length} a week, never more` : `${week.length} this week, never more than ${LEVELS[look].most}`}</T><T as="body" tone="soft">{LEVELS[look].line}</T><G n={10} />
        {week.map((x) => (
          <View key={x.id}>
            <Pressable accessibilityRole="button" accessibilityState={{ expanded: open === x.id }} onPress={() => setOpen(open === x.id ? null : x.id)} testID={`send-${x.id}`} style={({ pressed }) => [v.send, roomy && v.sendTall, pressed && s.dim]}>
              <View style={roomy ? null : v.when}><T as="strong">{SHORT[x.day]}</T><T as="label" tone="soft">{clock(x.time)}</T></View><T as="body" style={roomy ? null : s.flex}>{x.words}</T>
            </Pressable>
            {open === x.id ? <In style={[s.wrap, v.sendActs, roomy && v.flush]}><Act label="Leave this one out" onPress={() => { set({ left: [...st.left, x.id] }, { at: 'week', text: `${DAY[x.day]}, ${clock(x.time)} left out.` }); setOpen(null); }} id="leave-out" /><Act label="Try it on the lock screen" onPress={() => setLock(x)} id="see-lock" /></In> : null}
          </View>
        ))}
        <Undo store={store} at="week" />{look ? <><G n={6} /><T as="label" tone="soft">{`${listOf(free.map((d) => DAY[d]))}: nothing.`}</T></> : null}
      </In>
      <G n={18} />
      <Row label="Quiet hours" sub={`Nothing from ${clock(st.quiet.from)} to ${clock(st.quiet.to)}`} open={part === 'quiet'} onPress={() => setPart(part === 'quiet' ? null : 'quiet')} id="quiet" />
      {part === 'quiet' ? <Opened><View style={v.step}><T as="body">From</T><TimeStep label="Quiet from" value={st.quiet.from} min={18 * 60} max={23 * 60} onChange={(from) => set({ quiet: { ...st.quiet, from } })} id="from" /></View><View style={v.step}><T as="body">To</T><TimeStep label="Quiet to" value={st.quiet.to} min={5 * 60} max={10 * 60} onChange={(to) => set({ quiet: { ...st.quiet, to } })} id="to" /></View></Opened> : null}
      <Row label="Away" sub={st.back === null ? 'No days away' : `Quiet until ${DAY[st.back]}`} open={part === 'away'} onPress={() => setPart(part === 'away' ? null : 'away')} id="away" />
      {part === 'away' ? <Opened><T as="body">Quiet until</T><G n={8} /><View style={s.wrap}>{([3, 4, 5, 6, 0] as Day[]).map((d) => <Chip key={d} label={DAY[d]} on={st.back === d} onPress={() => set({ back: st.back === d ? null : d })} id={`back-${d}`} />)}</View><G n={8} /></Opened> : null}
      <Row label="If you don’t answer" sub="Form turns itself down" open={part === 'ignored'} onPress={() => setPart(part === 'ignored' ? null : 'ignored')} id="ignored" />
      {part === 'ignored' ? <Opened><T as="body">After three in a row without an answer, the volume drops one step. You’d see it here and on Today, never as another notification.</T>{st.level ? <Act label={`Show me: ${LEVELS[st.level].name} becomes ${LEVELS[st.level - 1].name}`} onPress={() => { const down = (st.level - 1) as Level; set({ level: down }, { at: 'level', text: `Example: turned down to ${LEVELS[down].name} after three without an answer.` }); setLook(down); }} id="turn-down" /> : null}<G n={8} /></Opened> : null}
      <Messages on={st.messages} set={(messages) => set({ messages })} /><Row label="Movement snacks" sub="Set on their own page. The volume doesn’t change them." />
    </Page>
  );
  return (
    <>
      {workout ? <WorkoutPage w={workout} onBack={() => openWorkout(null)} /> : page === 'volume' ? volume : page === 'settings' ? <Settings onBack={() => setPage('home')} summary={`On ${LEVELS[st.level].name}`} open={enter} messages={st.messages} setMessages={(messages) => set({ messages })} /> : <Home tab={tab} go={go} slot={{ today: slot }} settings={() => setPage('settings')} openWorkout={openWorkout} />}
      {lock ? <LockScreen day={lock.day} time={lock.time} words={lock.words} back="Reminders" onClose={() => setLock(null)} onOpen={() => { openWorkout(WORKOUTS.find((w) => w.day === lock.day) ?? WORKOUTS[1]); setLock(null); }} more={[{ label: 'Turn Form down one step', id: 'down', run: () => `Form would drop to ${LEVELS[Math.max(0, look - 1)].name} from the next one on.` }]} /> : null}
      {phone.layer}
    </>
  );
}

/** One line with three places. The words are the control; the line shows where it stands. */
function Volume({ at, pick }: { at: Level; pick: (l: Level) => void }) {
  const th = useTh(), ease = useEase(), roomy = useRoomy();
  return (
    <View accessibilityRole="radiogroup" accessibilityLabel="How much">
      <View style={roomy ? v.stack : s.line}>{LEVELS.map((l, i) => <Pressable key={l.name} accessibilityRole="radio" accessibilityState={{ checked: at === i }} accessibilityLabel={`${l.name}. ${l.line}`} onPress={() => pick(i as Level)} testID={`level-${i}`} style={[v.stop, !roomy && s.flex]}><T as="head" tone={at === i ? 'accent' : 'soft'} style={roomy ? null : [s.center, v.word]}>{l.name}</T></Pressable>)}</View>
      {roomy ? null : <View style={[v.rail, { backgroundColor: th.deep }]}><View style={[v.fill, { backgroundColor: th.accent, width: `${[16.7, 50, 83.3][at]}%` }, ease]} /><View style={[v.thumb, { backgroundColor: th.white, borderColor: th.accent, left: `${[16.7, 50, 83.3][at]}%` }, ease]} /></View>}
    </View>
  );
}
const v = StyleSheet.create({
  stop: { minHeight: px.n52, justifyContent: 'center' }, stack: { gap: px.n4 }, word: { fontSize: px.n23 }, rail: { height: px.n6, borderRadius: px.n3, marginTop: px.n8, marginBottom: px.n12 }, fill: { height: px.n6, borderRadius: px.n3 }, thumb: { position: 'absolute', top: -px.n11, width: px.n28, height: px.n28, borderRadius: px.n14, borderWidth: px.n7, marginLeft: -px.n14 },
  send: { flexDirection: 'row', gap: px.n14, paddingVertical: px.n10, minHeight: px.n56, alignItems: 'flex-start' }, sendTall: { flexDirection: 'column', gap: 0 }, flush: { paddingLeft: 0 }, when: { width: px.n78 }, sendActs: { paddingLeft: px.n92, columnGap: px.n20, rowGap: 0 }, step: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', minHeight: px.n56 }, mid: { alignSelf: 'center' },
});
