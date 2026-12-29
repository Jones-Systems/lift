// 8. Clinical. The record is the control: everything sent or held back, why, and what followed. Each line can be tuned or
// stopped where it stands. Learned from bank statements and from mail that says why you got it.
import { useState } from 'react';
import { Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';
import { Home, Messages, Settings, WorkoutPage, type Tab } from './home';
import { Example, LockScreen, usePhone } from './phone';
import { clock, DAY, KINDS, LOG, plural, SHORT, suggested, usualStart, wordsFor, WORKOUTS, type Entry, type Kind, type Workout } from './state';
import { Act, Btn, Chip, G, In, Page, Row, s, T, Undo, useEase, useRoomy, useStore, useTh } from './ui';

type State = { on: boolean; month: boolean; stopped: readonly Kind[]; shift: Partial<Record<Kind, number>>; paused: boolean; messages: boolean };
const DAYS_SHOWN = 28;
const why = (e: Entry): string => (e.kind === 'change' ? 'A workout moved, and you asked to hear about that.' : e.kind === 'evening' ? 'The evening before a workout, at 8:00 PM.' : `Half an hour before your usual ${DAY[e.day]} start, ${clock(usualStart(WORKOUTS.find((w) => w.day === e.day)?.starts ?? [0]))}.`);

export function V8({ start }: { start: string }) {
  const known = ['later', 'lock', 'ignored', 'entry'].includes(start), store = useStore<State>({ on: known, month: known, stopped: [], shift: {}, paused: false, messages: true }), { s: st, set } = store, th = useTh(), ease = useEase(), roomy = useRoomy(), { width } = useWindowDimensions();
  const phone = usePhone(start === 'refused' ? 'refused' : known ? 'allowed' : 'unasked'), next = WORKOUTS[1];
  const [tab, go] = useState<Tab>('today'), [page, setPage] = useState<'home' | 'log' | 'settings'>(start === 'start' ? 'home' : 'log'), [workout, openWorkout] = useState<Workout | null>(null), [open, setOpen] = useState<number | null>(start === 'entry' ? 1 : start === 'ignored' ? 2 : null), [only, setOnly] = useState<'all' | 'sent' | 'held'>('all'), [ask, setAsk] = useState(start === 'ask'), [no, setNo] = useState(start === 'refused'), [lock, setLock] = useState<Entry | null>(start === 'lock' ? LOG[0] : null);
  const sent = LOG.filter((e) => !e.held), held = LOG.filter((e) => e.held), trained = sent.filter((e) => e.trained), shown = only === 'sent' ? sent : only === 'held' ? held : LOG, time = suggested(next) + (st.shift.before ?? 0), off = st.stopped.includes('before');
  const turnOn = () => { set({ on: true }, { at: 'next', text: `On. The first is ${DAY[next.day]}, ${clock(time)}.` }); setAsk(false); setNo(false); };
  const stop = (k: Kind, at: string) => set({ stopped: [...st.stopped, k] }, { at, text: `${KINDS[k]}: stopped. Nothing more of this kind.` });
  const move = (k: Kind, by: number, at: string) => set({ shift: { ...st.shift, [k]: (st.shift[k] ?? 0) + by } }, { at, text: `${KINDS[k]} now come ${Math.abs(by)} minutes ${by < 0 ? 'earlier' : 'later'}.` });
  const enter = () => setPage('log');
  const slot = <Row icon="bell" label={st.month ? `${sent.length} reminders in four weeks` : st.on ? `Next reminder ${SHORT[next.day]}, ${clock(time)}` : 'No reminders sent'} sub={st.month ? `${trained.length} on days you trained, ${held.length} held back` : st.on ? 'See what it says and why' : 'See what the first would be'} onPress={enter} id="enter" />;
  const foot = st.on ? undefined : ask ? <In style={v.foot}><T as="body">Your phone will ask next. Yes covers workout mornings, three a week at most. Every one is recorded here.</T><Btn label="Continue" onPress={() => phone.request(turnOn, () => { setAsk(false); setNo(true); })} id="continue" /><Act label="Not now" onPress={() => setAsk(false)} id="not-now" style={v.mid} /></In>
    : no ? <In style={v.foot}><T as="body">Blocked by your phone. Nothing is sent, and the record stays empty.</T><Btn quiet label="Open phone settings" onPress={() => phone.openSettings((ok) => { if (ok) turnOn(); })} id="phone-settings-open" /></In>
    : <Btn label="Send this one" onPress={() => (phone.perm === 'allowed' ? turnOn() : phone.perm === 'refused' ? setNo(true) : setAsk(true))} id="use" />;
  const cell = (Math.min(width, 560) - 48) / DAYS_SHOWN;
  const log = (
    <Page id="log" back="Today" onBack={() => setPage('home')} foot={foot}>
      <T as="title">Reminder record</T><G n={12} />
      {st.month ? (
        <>
          <View style={roomy ? v.stack : [s.line, v.figures]}>{([[sent.length, 'sent'], [trained.length, 'on days you trained'], [held.length, 'held back']] as [number, string][]).map(([n, l]) => <View key={l} style={v.figure}><T as="num">{n}</T><T as="label" tone="soft">{l}</T></View>)}</View>
          <G n={14} />
          <View style={v.strip} accessible accessibilityLabel={`Four weeks: ${sent.length} sent, ${held.length} held back`}>{LOG.map((e) => <View key={e.id} style={[v.tick, { left: cell * (DAYS_SHOWN - 1 - e.ago) + cell / 2 - 5, backgroundColor: e.held ? 'transparent' : th.accent, borderColor: th.accent, transform: [{ scale: open === e.id ? 1.5 : 1 }] }, ease]} />)}<View style={[v.axis, { backgroundColor: th.deep }]} /></View>
          <View style={[s.line, s.between]}><T as="label" tone="soft">4 weeks ago</T><T as="label" tone="soft">Today</T></View><G n={12} />
        </>
      ) : null}
      {off ? <T as="body" tone="soft">Nothing is coming.</T> : <><T as="label" tone="soft">{st.on ? 'Next' : 'Nothing sent yet. The first would be'}</T><T as="strong">{`${DAY[next.day]}, ${clock(time)}`}</T><G n={8} /><Example time={clock(time)} words={wordsFor(next, 'before')} tag={st.on ? 'As it will look' : 'Example'} /><G n={8} /><T as="body" tone="soft">{`Why: you usually start at ${clock(usualStart(next.starts))} on Wednesdays.`}</T>
        <View style={[s.wrap, v.acts]}><Act label="10 min earlier" onPress={() => move('before', -10, 'next')} id="next-earlier" /><Act label="10 min later" onPress={() => move('before', 10, 'next')} id="next-later" />{st.on ? <Act label="Stop these" onPress={() => stop('before', 'next')} id="next-stop" /> : null}</View></>}
      <Undo store={store} at="next" />
      {!st.month ? <><G n={8} /><Row label="See an example month" sub="What the record looks like once it fills up" onPress={() => set({ month: true, on: true }, { at: 'month', text: 'An example month, not yours.' })} id="example" /></> : (
        <>
          <Undo store={store} at="month" /><G n={12} />
          <View style={s.wrap} accessibilityRole="radiogroup">{([['all', 'All'], ['sent', 'Sent'], ['held', 'Held back']] as const).map(([k, l]) => <Chip key={k} label={l} on={only === k} onPress={() => { setOnly(k); setOpen(null); }} id={`only-${k}`} />)}</View><G n={8} />
          {shown.map((e) => { const isOpen = open === e.id, gone = st.stopped.includes(e.kind), key = `e${e.id}`; return (
            <View key={e.id} style={[v.entry, isOpen && { backgroundColor: th.tint }]}>
              <Pressable accessibilityRole="button" accessibilityState={{ expanded: isOpen }} accessibilityLabel={`${DAY[e.day]}, ${clock(e.time)}. ${e.held ? 'Held back' : e.after}`} onPress={() => setOpen(isOpen ? null : e.id)} testID={`entry-${e.id}`} style={({ pressed }) => [v.entryRow, pressed && s.dim]}>
                <View style={v.when}><T as="strong">{SHORT[e.day]}</T><T as="label" tone="soft">{clock(e.time)}</T></View><View style={s.flex}><T as="strong">{e.held ? 'Held back' : KINDS[e.kind]}</T><T as="body" tone="soft">{e.held ?? e.after}</T></View>
              </Pressable>
              {isOpen ? <In style={v.entryIn}><T as="body">{`“${e.words}”`}</T><G n={4} /><T as="body" tone="soft">{`Why: ${why(e)}`}</T>
                {gone ? null : <View style={[s.wrap, v.acts]}>{e.kind === 'change' ? null : <><Act label="Earlier" spoken="Send these 15 minutes earlier" onPress={() => move(e.kind, -15, key)} id="earlier" /><Act label="Later" spoken="Send these 15 minutes later" onPress={() => move(e.kind, 15, key)} id="later" /></>}<Act label="Stop this kind" onPress={() => stop(e.kind, key)} id="stop" /><Act label="Lock screen" spoken="See it on the lock screen" onPress={() => setLock(e)} id="see-lock" /></View>}<Undo store={store} at={key} /></In> : null}
            </View>
          ); })}
          <G n={8} /><Row label="Two evenings in a row unanswered" sub={st.stopped.includes('evening') ? 'Evening reminders are stopped' : 'One more and evening reminders pause themselves'} />
        </>
      )}
      {st.on ? <Row label={st.paused ? 'Paused until Monday' : 'Pause until Monday'} sub={st.paused ? 'Tap to start again' : 'For holidays or a full week'} onPress={() => set({ paused: !st.paused })} id="pause" /> : null}
      <T as="label" tone="soft" style={v.small}>Quiet hours: 9:00 PM to 6:30 AM. Limit: 3 a week.</T><Messages on={st.messages} set={(messages) => set({ messages })} /><Row label="Movement snacks" sub="Recorded and set on their own page" />
    </Page>
  );
  return (
    <>
      {workout ? <WorkoutPage w={workout} onBack={() => openWorkout(null)} /> : page === 'log' ? log : page === 'settings' ? <Settings onBack={() => setPage('home')} summary={st.on ? (off ? 'Workout mornings stopped' : `Next: ${SHORT[next.day]}, ${clock(time)}`) : 'Off'} open={enter} messages={st.messages} setMessages={(messages) => set({ messages })} /> : <Home tab={tab} go={go} slot={{ today: slot }} settings={() => setPage('settings')} openWorkout={openWorkout} />}
      {lock ? <LockScreen day={lock.day} time={lock.time} words={lock.words} back="Record" onClose={() => setLock(null)} onOpen={() => { const to = WORKOUTS.find((x) => x.day === lock.day) ?? next; setLock(null); openWorkout(to); }} more={[{ label: 'Why did I get this?', id: 'why', run: () => why(lock) }, { label: 'Stop this kind', id: 'stop', run: () => `${KINDS[lock.kind]} would stop, and the record would say so.` }]} /> : null}
      {phone.layer}
    </>
  );
}
const v = StyleSheet.create({
  figures: { alignItems: 'flex-start', gap: 20 }, stack: { gap: 8 }, figure: { flexShrink: 1 }, strip: { height: 26, justifyContent: 'center' }, axis: { position: 'absolute', left: 0, right: 0, height: 2, top: 12, zIndex: -1 }, tick: { position: 'absolute', width: 11, height: 11, borderRadius: 6, borderWidth: 2, top: 8 },
  entry: { marginHorizontal: -24, paddingHorizontal: 24 }, entryRow: { flexDirection: 'row', gap: 14, paddingVertical: 11, minHeight: 60 }, entryIn: { paddingBottom: 10, paddingLeft: 88 }, when: { width: 74 }, acts: { columnGap: 20, rowGap: 0 }, foot: { gap: 8 }, mid: { alignSelf: 'center' }, small: { marginTop: 10 },
});
