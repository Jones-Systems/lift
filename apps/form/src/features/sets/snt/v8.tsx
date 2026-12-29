// 8. Clinical. The record is the control: everything sent or held back, why, and what followed. Each line can be tuned or
// stopped where it stands. Learned from bank statements and from mail that says why you got it.
import { useState } from 'react';
import { Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';
import { Home, Messages, Settings, WorkoutPage, type Tab } from './home';
import { Example, LockScreen, usePhone } from './phone';
import { clock, DAY, KINDS, LOG, plural, SHORT, suggested, TRAINED, usualStart, wordsFor, WORKOUTS, type Entry, type Kind, type Workout } from './state';
import { Act, Btn, Chip, G, Opened, Page, Row, Sheet, T, Undo, s, useEase, useRoomy, useStore, useTh } from './ui';
import { px } from './tokens';

type State = { on: boolean; month: boolean; /** The month shown is a sample, opened before there is a record. */ example: boolean; stopped: readonly Kind[]; shift: Partial<Record<Kind, number>>; paused: boolean; messages: boolean };
const DAYS_SHOWN = 28;
const why = (e: Entry): string => (e.kind === 'change' ? 'A workout moved, and you asked to hear about that.' : e.kind === 'evening' ? 'The evening before a workout, at 8:00 PM.' : `Half an hour before your usual ${DAY[e.day]} start, ${clock(usualStart(WORKOUTS.find((w) => w.day === e.day)?.starts ?? [0]))}.`);

export function V8({ start }: { start: string }) {
  const known = ['later', 'lock', 'ignored', 'entry'].includes(start), store = useStore<State>({ on: known, month: known, example: false, stopped: [], shift: {}, paused: false, messages: true }), { s: st, set } = store, th = useTh(), ease = useEase(), roomy = useRoomy(), { width } = useWindowDimensions();
  const phone = usePhone(start === 'refused' ? 'refused' : known ? 'allowed' : 'unasked'), next = WORKOUTS[1];
  const [tab, go] = useState<Tab>('progress'), [page, setPage] = useState<'home' | 'log' | 'settings'>(start === 'start' ? 'home' : 'log'), [workout, openWorkout] = useState<Workout | null>(null), [open, setOpen] = useState<number | null>(start === 'entry' ? 1 : start === 'ignored' ? 2 : null), [only, setOnly] = useState<'all' | 'sent' | 'held'>('all'), [ask, setAsk] = useState(start === 'ask'), [no, setNo] = useState(start === 'refused'), [lock, setLock] = useState<Entry | null>(start === 'lock' ? LOG[0] : null);
  const sent = LOG.filter((e) => !e.held), held = LOG.filter((e) => e.held), trained = sent.filter((e) => e.trained), shown = only === 'sent' ? sent : only === 'held' ? held : LOG, time = suggested(next) + (st.shift.before ?? 0), off = st.stopped.includes('before');
  const turnOn = () => { set({ on: true }, { at: 'next', text: `On. The first is ${DAY[next.day]}, ${clock(time)}.` }); setAsk(false); setNo(false); };
  const stop = (k: Kind, at: string) => set({ stopped: [...st.stopped, k] }, { at, text: `${KINDS[k]}: stopped. Nothing more of this kind.` });
  const move = (k: Kind, by: number, at: string) => set({ shift: { ...st.shift, [k]: (st.shift[k] ?? 0) + by } }, { at, text: `${KINDS[k]} now come ${Math.abs(by)} minutes ${by < 0 ? 'earlier' : 'later'}.` });
  const enter = () => setPage('log');
  const cell = (Math.min(width, 560) - 48) / DAYS_SHOWN, at = (ago: number, size: number) => cell * (DAYS_SHOWN - 1 - ago) + cell / 2 - size / 2;
  /** Four weeks on one line: a bar for each day you trained, a dot for each reminder, a ring for one held back. */
  const weeks = (dots: boolean) => (
    <View>
      <View style={v.strip} accessible accessibilityLabel={`Four weeks: you trained on ${TRAINED.length} days. ${dots ? `${sent.length} reminders sent, ${held.length} held back.` : 'No reminders sent.'}`}>
        <View style={[v.axis, { backgroundColor: th.deep }]} />{TRAINED.map((ago) => <View key={ago} style={[v.bar, { left: at(ago, 7), backgroundColor: th.soft }]} />)}
        {dots ? LOG.map((e) => <View key={e.id} style={[v.tick, { left: at(e.ago, 11), backgroundColor: e.held ? th.paper : th.accent, borderColor: th.accent, transform: [{ scale: open === e.id ? 1.5 : 1 }] }, ease]} />) : null}
      </View>
      <View style={[s.line, s.between]}><T as="label" tone="soft">4 weeks ago</T><T as="label" tone="soft">Today</T></View>
    </View>
  );
  const slot = (
    <Pressable accessibilityRole="button" onPress={enter} testID="enter" style={({ pressed }) => pressed && s.dim}>
      <T as="head">{st.month ? `${sent.length} reminders sent, ${held.length} held back` : st.on ? 'Reminders are on' : 'No reminders sent'}</T><T as="body" tone="soft">{st.month ? `You trained on ${trained.length} of the ${sent.length} days one came.` : `You trained on ${TRAINED.length} days without one.`}</T><G n={10} />{weeks(st.month)}<G n={st.month ? 8 : 14} />
      {st.month ? null : <><T as="label" tone="soft">{st.on ? 'Next' : 'The first would be'}</T><T as="strong">{`${DAY[next.day]}, ${clock(time)}`}</T><G n={8} /><Example time={clock(time)} words={wordsFor(next, 'before')} tag={st.on ? 'As it will look' : 'Example'} /><G n={6} /></>}
      <T as="strong" tone="accent">{st.month ? 'Open the record' : 'Why this one, and how to change it'}</T>
    </Pressable>
  );
  const foot = st.on ? undefined : ask ? <Sheet><T as="body">Your phone will ask next. Yes covers workout mornings, three a week at most. Every one is recorded here.</T><Btn label="Continue" onPress={() => phone.request(turnOn, () => { setAsk(false); setNo(true); })} id="continue" /><Act label="Not now" onPress={() => setAsk(false)} id="not-now" style={v.mid} /></Sheet>
    : no ? <Sheet><T as="body">Blocked by your phone. Nothing is sent, and the record stays empty.</T><Btn quiet label="Open phone settings" onPress={() => phone.openSettings((ok) => { if (ok) turnOn(); })} id="phone-settings-open" /></Sheet>
    : <Btn label="Send this one" onPress={() => (phone.perm === 'allowed' ? turnOn() : phone.perm === 'refused' ? setNo(true) : setAsk(true))} id="use" />;
  const log = (
    <Page id="log" back="Progress" onBack={() => { setPage('home'); go('progress'); }} foot={foot} scrollKey={String(st.example)}>
      <T as="title">Reminder record</T><G n={st.example ? 2 : 12} />{st.example ? <View style={[s.line, s.between]}><T as="body" tone="soft" style={s.shrink}>An example month, not yours.</T><Act label="Close it" onPress={() => { set({ month: false, example: false, stopped: [], shift: {} }); setOpen(null); }} id="example-close" /></View> : null}
      {st.month ? (
        <>
          <View style={roomy ? v.stack : [s.line, v.figures]}>{([[sent.length, 'sent'], [trained.length, 'and you trained'], [held.length, 'held back']] as [number, string][]).map(([n, l]) => <View key={l} style={v.figure}><T as="num">{n}</T><T as="label" tone="soft">{l}</T></View>)}</View>
          <G n={14} />
          {weeks(true)}<View style={[s.wrap, v.key]}><Key kind="bar" label="You trained" /><Key kind="sent" label="Sent" /><Key kind="held" label="Held back" /></View><G n={12} />
        </>
      ) : null}
      {off ? <T as="body" tone="soft">Nothing is coming.</T> : <><T as="label" tone="soft">{st.on ? 'Next' : 'Nothing sent yet. The first would be'}</T><T as="strong">{`${DAY[next.day]}, ${clock(time)}`}</T><G n={8} /><Example time={clock(time)} words={wordsFor(next, 'before')} tag={st.on ? 'As it will look' : 'Example'} /><G n={8} /><T as="body" tone="soft">{`Why: you usually start at ${clock(usualStart(next.starts))} on Wednesdays.`}</T>
        <View style={[s.wrap, v.acts]}><Act label="10 min earlier" onPress={() => move('before', -10, 'next')} id="next-earlier" /><Act label="10 min later" onPress={() => move('before', 10, 'next')} id="next-later" />{st.on ? <Act label="Stop these" onPress={() => stop('before', 'next')} id="next-stop" /> : null}</View></>}
      <Undo store={store} at="next" />
      {!st.month ? <><G n={8} /><Row label="See an example month" sub="What the record looks like once it fills up" onPress={() => set({ month: true, example: true })} id="example" /></> : (
        <>
          <G n={12} />
          <View style={s.wrap} accessibilityRole="radiogroup">{([['all', 'All'], ['sent', 'Sent'], ['held', 'Held back']] as const).map(([k, l]) => <Chip key={k} label={l} on={only === k} onPress={() => { setOnly(k); setOpen(null); }} id={`only-${k}`} />)}</View><G n={8} />
          {shown.map((e) => { const isOpen = open === e.id, gone = st.stopped.includes(e.kind), key = `e${e.id}`; return (
            <View key={e.id} style={[v.entry, isOpen && { backgroundColor: th.tint }]}>
              <Pressable accessibilityRole="button" accessibilityState={{ expanded: isOpen }} accessibilityLabel={`${DAY[e.day]}, ${clock(e.time)}. ${e.held ? 'Held back' : e.after}`} onPress={() => setOpen(isOpen ? null : e.id)} testID={`entry-${e.id}`} style={({ pressed }) => [v.entryRow, roomy && v.tall, pressed && s.dim]}>
                <View style={roomy ? null : v.when}><T as="strong">{SHORT[e.day]}</T><T as="label" tone="soft">{clock(e.time)}</T></View><View style={roomy ? null : s.flex}><T as="strong">{e.held ? 'Held back' : KINDS[e.kind]}</T><T as="body" tone="soft">{e.held ?? e.after}</T></View>
              </Pressable>
              {isOpen ? <Opened style={[v.entryIn, roomy && v.flush]}><T as="body">{`“${e.words}”`}</T><G n={4} /><T as="body" tone="soft">{`Why: ${why(e)}`}</T>
                {gone ? null : <View style={[s.wrap, v.acts]}>{e.kind === 'change' ? null : <><Act label="Earlier" spoken="Send these 15 minutes earlier" onPress={() => move(e.kind, -15, key)} id="earlier" /><Act label="Later" spoken="Send these 15 minutes later" onPress={() => move(e.kind, 15, key)} id="later" /></>}<Act label="Stop this kind" onPress={() => stop(e.kind, key)} id="stop" /><Act label="Lock screen" spoken="See it on the lock screen" onPress={() => setLock(e)} id="see-lock" /></View>}<Undo store={store} at={key} /></Opened> : null}
            </View>
          ); })}
          <G n={8} /><Row label="Two evenings in a row unanswered" sub={st.stopped.includes('evening') ? 'Evening reminders are stopped' : 'One more and evening reminders pause themselves'} />
        </>
      )}
      {st.on ? <><Row label={st.paused ? 'Paused until Monday' : 'Pause until Monday'} sub={st.paused ? 'Tap to start again' : 'For holidays or a full week'} onPress={() => set({ paused: !st.paused }, { at: 'pause', text: st.paused ? 'Started again.' : 'Paused. Nothing until Monday.' })} id="pause" /><Undo store={store} at="pause" /></> : null}
      <T as="label" tone="soft" style={v.small}>Quiet hours: 9:00 PM to 6:30 AM. Limit: 3 a week.</T><Messages on={st.messages} set={(messages) => set({ messages })} /><Row label="Movement snacks" sub="Recorded and set on their own page" />
    </Page>
  );
  return (
    <>
      {workout ? <WorkoutPage w={workout} onBack={() => openWorkout(null)} /> : page === 'log' ? log : page === 'settings' ? <Settings onBack={() => setPage('home')} summary={st.on ? (off ? 'Workout mornings stopped' : `Next: ${SHORT[next.day]}, ${clock(time)}`) : 'Off'} open={enter} messages={st.messages} setMessages={(messages) => set({ messages })} /> : <Home tab={tab} go={go} slot={{ progress: slot }} settings={() => setPage('settings')} openWorkout={openWorkout} />}
      {lock ? <LockScreen day={lock.day} time={lock.time} words={lock.words} back="Record" onClose={() => setLock(null)} onOpen={() => { const to = WORKOUTS.find((x) => x.day === lock.day) ?? next; setLock(null); openWorkout(to); }} more={[{ label: 'Why did I get this?', id: 'why', run: () => why(lock) }, { label: 'Stop this kind', id: 'stop', run: () => `${KINDS[lock.kind]} would stop, and the record would say so.` }]} /> : null}
      {phone.layer}
    </>
  );
}
function Key({ kind, label }: { kind: 'bar' | 'sent' | 'held'; label: string }) {
  const th = useTh();
  return <View style={[s.line, v.keyOne]}><View style={[v.keyMark, kind === 'bar' ? [v.keyBar, { backgroundColor: th.soft, borderColor: th.soft }] : { borderColor: th.accent, backgroundColor: kind === 'sent' ? th.accent : th.paper }]} /><T as="label" tone="soft">{label}</T></View>;
}
const v = StyleSheet.create({
  figures: { alignItems: 'flex-start', gap: px.n14 }, stack: { gap: px.n8 }, figure: { flex: 1 }, strip: { height: px.n46 }, axis: { position: 'absolute', left: 0, right: 0, height: px.n2, top: px.n26 }, bar: { position: 'absolute', width: px.n7, height: px.n24, borderRadius: px.n2, top: px.n2 }, tick: { position: 'absolute', width: px.n11, height: px.n11, borderRadius: px.n6, borderWidth: px.n2, top: px.n32 }, key: { columnGap: px.n18, rowGap: px.n2, marginTop: px.n4 }, keyOne: { gap: px.n8 }, keyMark: { width: px.n11, height: px.n11, borderRadius: px.n6, borderWidth: px.n2 }, keyBar: { width: px.n7, height: px.n16, borderRadius: px.n2 },
  entry: { marginHorizontal: -px.n24, paddingHorizontal: px.n24 }, entryRow: { flexDirection: 'row', gap: px.n14, paddingVertical: px.n11, minHeight: px.n60 }, entryIn: { paddingBottom: px.n10, paddingLeft: px.n88 }, tall: { flexDirection: 'column', gap: 0 }, flush: { paddingLeft: 0 }, when: { width: px.n74 }, acts: { columnGap: px.n20, rowGap: 0 }, mid: { alignSelf: 'center' }, small: { marginTop: px.n10 },
});
