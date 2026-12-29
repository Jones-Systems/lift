// 4. Standard. One note a day instead of reminders. You edit the note itself: tap a line to leave it out. A day with nothing
// to say gets no note. Learned from the morning briefing and the phone's own daily summary.
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Home, Messages, Settings, WorkoutPage, type Tab } from './home';
import { LockScreen, usePhone } from './phone';
import { clock, DAY, noteFor, NOTE_LINES, plural, QUIET, SHORT, suggested, WORKOUTS, workoutOn, type Day, type NoteLine, type Workout } from './state';
import { Act, Btn, Chip, G, In, Opened, Page, Row, Sheet, T, TimeStep, Undo, s, useEase, useRoomy, useStore, useTh } from './ui';
import { px } from './tokens';

type State = { on: boolean; time: number; left: readonly NoteLine[]; held: readonly Day[]; only: boolean; messages: boolean };
const FRESH: State = { on: false, time: 7 * 60, left: [], held: [], only: false, messages: true };
const ORDER: readonly Day[] = [2, 3, 4, 5, 6, 0, 1];

export function V4({ start }: { start: string }) {
  const known = ['later', 'lock', 'ignored', 'empty'].includes(start), store = useStore<State>({ ...FRESH, on: known }), { s: st, set } = store, th = useTh(), ease = useEase();
  const phone = usePhone(start === 'refused' ? 'refused' : known ? 'allowed' : 'unasked');
  const [tab, go] = useState<Tab>('today'), [page, setPage] = useState<'home' | 'note' | 'settings'>(start === 'start' ? 'home' : 'note'), [workout, openWorkout] = useState<Workout | null>(null), [day, setDay] = useState<Day>(start === 'empty' ? 3 : 2), [ask, setAsk] = useState(start === 'ask'), [no, setNo] = useState(start === 'refused'), [lock, setLock] = useState(start === 'lock'), [part, setPart] = useState<string | null>(start === 'ignored' ? 'ignored' : null);
  const roomy = useRoomy(), lines = noteFor(day, st.left), full = noteFor(day, []), held = st.held.includes(day), skipped = st.only && !workoutOn(day), early = suggested(WORKOUTS[0]);
  const count = ORDER.filter((d) => noteFor(d, st.left).length && !st.held.includes(d) && !(st.only && !workoutOn(d))).length;
  const turnOn = () => { set({ on: true }, { at: 'note', text: `On. One note at ${clock(st.time)}, on days with something to say.` }); setAsk(false); setNo(false); };
  const drop = (l: NoteLine) => set({ left: [...st.left, l] }, { at: 'note', text: `“${NOTE_LINES[l]}” left out, on every day.` });
  const enter = () => setPage('note'), first = noteFor(2, st.left);
  const slot = (
    <Pressable accessibilityRole="button" accessibilityLabel={st.on ? 'Open your daily note' : 'Read tomorrow’s note'} onPress={enter} testID="enter" style={({ pressed }) => [v.sheet, { backgroundColor: th.white, borderColor: th.line }, pressed && s.dim]}>
      <T as="label" tone="soft">{st.on ? `Tomorrow’s note, ${clock(st.time)}` : 'What a daily note would say tomorrow'}</T><G n={8} />
      {st.held.includes(2) ? <T as="lead">Held. Nothing arrives tomorrow.</T> : first.length ? first.map((l) => <T key={l.line} as="lead">{l.words}</T>) : <T as="lead">Nothing to say, so nothing arrives.</T>}
      <G n={10} /><T as="strong" tone="accent">{st.on ? 'Change your note' : 'One note a day, instead of reminders'}</T>
    </Pressable>
  );
  const foot = st.on ? undefined : ask ? <Sheet><T as="body">Your phone will ask next. Yes means one note a day at most, and nothing in between.</T><Btn label="Continue" onPress={() => phone.request(turnOn, () => { setAsk(false); setNo(true); })} id="continue" /><Act label="Not now" onPress={() => setAsk(false)} id="not-now" style={v.mid} /></Sheet>
    : no ? <Sheet><T as="body">Your phone said no. The same note waits at the top of Today, and nothing is sent.</T><Act label="Open phone settings" onPress={() => phone.openSettings((ok) => { if (ok) turnOn(); })} id="phone-settings-open" /><Btn quiet label="Read it on Today" onPress={() => { setNo(false); setPage('home'); }} id="read-today" /></Sheet>
    : <Btn label="Send me this note" onPress={() => (phone.perm === 'allowed' ? turnOn() : phone.perm === 'refused' ? setNo(true) : setAsk(true))} id="use" />;
  const note = (
    <Page id="note" back="Today" onBack={() => setPage('home')} foot={foot}>
      <T as="title">{st.on ? 'Your daily note' : 'One note a day'}</T><G n={12} />
      <View style={v.stripIn} accessibilityRole="tablist">
        {ORDER.map((d) => { const some = noteFor(d, st.left).length > 0 && !st.held.includes(d) && !(st.only && !workoutOn(d)), on = d === day; return (
          <Pressable key={d} accessibilityRole="tab" accessibilityState={{ selected: on }} accessibilityLabel={`${DAY[d]}, ${some ? 'a note' : 'no note'}`} onPress={() => setDay(d)} testID={`day-${d}`} style={[v.day, on && { backgroundColor: th.tint }, ease]}><T as={on ? 'strong' : 'body'} tone={some ? 'ink' : 'soft'} numberOfLines={1} style={roomy ? v.dayText : null}>{SHORT[d]}</T><View style={[v.mark, { backgroundColor: some ? th.accent : 'transparent', borderColor: some ? th.accent : th.soft }]} /></Pressable>
        ); })}
      </View>
      <G n={14} />
      <In k={`${day}-${held}-${skipped}`} style={[v.sheet, { backgroundColor: th.white, borderColor: th.line }]}>
        <T as="label" tone="soft">{`${DAY[day]}, ${clock(st.time)}`}</T><G n={8} />
        {held ? <T as="lead">Held. Nothing arrives this day.</T> : skipped ? <T as="lead">No note. You’re on workout days only.</T> : !lines.length ? <><T as="lead">No note.</T><T as="body" tone="soft">{full.length ? 'You’ve left out everything it would say.' : `There’s nothing to say on ${DAY[day]}, so nothing is sent.`}</T></> : (
          <>{lines.map((l) => <Pressable key={l.line} accessibilityRole="button" accessibilityLabel={`${l.words} Leave this out`} onPress={() => drop(l.line)} testID={`line-${l.line}`} style={({ pressed }) => [v.noteLine, pressed && s.dim]}><T as="lead" style={s.flex}>{l.words}</T><T as="label" tone="accent">Leave out</T></Pressable>)}</>
        )}
      </In>
      <Undo store={store} at="note" />
      {st.left.length ? <><G n={8} /><T as="label" tone="soft">Left out of every note. Tap to put back.</T><G n={8} /><View style={s.wrap}>{st.left.map((l) => <Chip key={l} label={NOTE_LINES[l]} on={false} onPress={() => set({ left: st.left.filter((x) => x !== l) })} id={`back-${l}`} />)}</View></> : null}
      <G n={6} /><View style={[s.line, s.between, v.two]}>{lines.length && !held && !skipped ? <Act label="See it on the lock screen" onPress={() => setLock(true)} id="see-lock" /> : <View />}<Act label={held ? 'Send it after all' : 'Hold this day'} onPress={() => set({ held: held ? st.held.filter((d) => d !== day) : [...st.held, day] }, { at: 'note', text: held ? `${DAY[day]}’s note is back.` : `${DAY[day]}’s note is held.` })} id="hold" /></View>
      <View style={v.time}><T as="strong">Arrives at</T><TimeStep label="Note" value={st.time} step={10} min={QUIET.to} max={20 * 60} onChange={(time) => set({ time })} id="time" /></View>
      {st.time > early && st.time < 9 * 60 ? <><T as="label" tone="soft">On Mondays you usually begin at 7:12 AM. A little earlier would reach you first.</T><Act label={`Use ${clock(early)}`} onPress={() => set({ time: early }, { at: 'note', text: `Now at ${clock(early)}.` })} id="use-early" /></> : null}
      <Row label="If you don’t open it" sub={st.only ? 'Now on workout days only' : 'It comes less often, then stops'} open={part === 'ignored'} onPress={() => setPart(part === 'ignored' ? null : 'ignored')} id="ignored" />
      {part === 'ignored' ? <Opened><T as="body">After five unopened notes it comes on workout days only. After five more it stops, and Today tells you so.</T><Act label={st.only ? 'Go back to every day' : 'Show me workout days only'} onPress={() => set({ only: !st.only }, { at: 'note', text: st.only ? 'Back to every day with something to say.' : 'Workout days only.' })} id="only" /></Opened> : null}
      <Messages on={st.messages} set={(messages) => set({ messages })} /><Row label="Movement snacks" sub="Not in the note. They’re set on their own page." />
      {st.on ? <Act label="Stop the daily note" onPress={() => set({ on: false }, { at: 'note', text: 'Stopped. Nothing will be sent.' })} id="off" /> : null}
    </Page>
  );
  return (
    <>
      {workout ? <WorkoutPage w={workout} onBack={() => openWorkout(null)} /> : page === 'note' ? note : page === 'settings' ? <Settings onBack={() => setPage('home')} summary={st.on ? `One daily note at ${clock(st.time)}, ${plural(count, 'day')} this week` : 'Off'} open={enter} messages={st.messages} setMessages={(messages) => set({ messages })} /> : <Home tab={tab} go={go} band={false} slot={{ today: slot }} settings={() => setPage('settings')} openWorkout={openWorkout} />}
      {lock ? <LockScreen day={day} time={st.time} title="Your note" words={lines.map((l) => l.words).join(' ') || 'No note.'} back="Note" onClose={() => setLock(false)} onOpen={() => { setLock(false); openWorkout(workoutOn(day) ?? WORKOUTS[1]); }} more={[{ label: 'Workout days only', id: 'only', run: () => 'The note would skip your free days from now on.' }]} /> : null}
      {phone.layer}
    </>
  );
}
const v = StyleSheet.create({
  stripIn: { flexDirection: 'row', marginHorizontal: -px.n6 }, day: { flexGrow: 1, flexBasis: 0, minWidth: px.n44, minHeight: px.n60, borderRadius: px.n18, alignItems: 'center', justifyContent: 'center', gap: px.n5, paddingHorizontal: px.n2 }, dayText: { fontSize: px.n19, lineHeight: px.n26 }, mark: { width: px.n7, height: px.n7, borderRadius: px.n4, borderWidth: px.n1 },
  sheet: { borderRadius: px.n26, borderWidth: px.n1, padding: px.n22 }, noteLine: { minHeight: px.n52, flexDirection: 'row', alignItems: 'center', gap: px.n14, paddingVertical: px.n8 }, two: { flexWrap: 'wrap' }, time: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', minHeight: px.n60 }, mid: { alignSelf: 'center' },
});
