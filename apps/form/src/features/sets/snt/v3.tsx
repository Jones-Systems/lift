// 3. Standard. One sentence: "After coffee, on workout days, tell me…". The reminder leans on something you already do and
// retires once you start without it. Learned from habit research (tie a new thing to an old one) and fill-in sentences.
import { useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { Home, Messages, Settings, WorkoutPage, type Tab } from './home';
import { Example, LockScreen, usePhone } from './phone';
import { clock, plural, QUIET, suggested, WORKOUTS, type Workout } from './state';
import { Act, Band, Btn, Chip, Field, G, In, Opened, Page, Row, Sheet, T, TimeStep, Undo, s, useFace, useStore, useTh } from './ui';
import { px } from './tokens';

const AFTER: readonly { id: string; label: string; around: string; time: number }[] = [{ id: 'coffee', label: 'coffee', around: 'Coffee is around', time: 6 * 60 + 40 }, { id: 'breakfast', label: 'breakfast', around: 'Breakfast is around', time: 7 * 60 }, { id: 'walk', label: 'walking the dog', around: 'The walk is around', time: 7 * 60 + 30 }, { id: 'lunch', label: 'lunch', around: 'Lunch is around', time: 13 * 60 }, { id: 'work', label: 'work', around: 'Work ends around', time: 17 * 60 + 30 }];
const DAYS: readonly { id: string; label: string; n: number }[] = [{ id: 'all', label: 'workout days', n: 3 }, { id: 'week', label: 'Mondays and Wednesdays', n: 2 }, { id: 'sat', label: 'Saturdays', n: 1 }];
const WORDS = ['Workout’s ready when you are.', '30 minutes, whenever you like.', 'Shoes first, then see.'];
const HOLD = 8;
type State = { after: string; days: string; words: string; time: number; on: boolean; held: number; retired: boolean; paused: boolean; messages: boolean };
const FRESH: State = { after: 'coffee', days: 'all', words: WORDS[0], time: suggested(WORKOUTS[0]), on: false, held: 0, retired: false, paused: false, messages: true };
type Blank = 'after' | 'days' | 'words' | null;

export function V3({ start }: { start: string }) {
  const known = ['later', 'lock', 'ignored', 'retired'].includes(start), store = useStore<State>({ ...FRESH, on: known && start !== 'retired', held: start === 'retired' ? HOLD : known ? 3 : 0, retired: start === 'retired' }), { s: st, set } = store;
  const phone = usePhone(start === 'refused' ? 'refused' : known ? 'allowed' : 'unasked');
  const [tab, go] = useState<Tab>('plan'), [page, setPage] = useState<'home' | 'line' | 'settings'>(start === 'start' ? 'home' : 'line'), [workout, openWorkout] = useState<Workout | null>(null), [blank, setBlank] = useState<Blank>(start === 'line' ? 'after' : null), [ask, setAsk] = useState(start === 'ask'), [no, setNo] = useState(start === 'refused'), [lock, setLock] = useState(start === 'lock'), [part, setPart] = useState<string | null>(start === 'ignored' ? 'ignored' : null), [own, setOwn] = useState(false);
  const after = AFTER.find((a) => a.id === st.after) ?? AFTER[0], days = DAYS.find((d) => d.id === st.days) ?? DAYS[0], day = st.days === 'sat' ? 5 : 2;
  const turnOn = () => { set({ on: true, retired: false, paused: false }, { at: 'line', text: `On. ${plural(days.n, 'reminder')} a week, at ${clock(st.time)}.` }); setAsk(false); setNo(false); setBlank(null); };
  const change = (patch: Partial<State>, text: string) => set(patch, st.on ? { at: 'line', text } : undefined);
  const enter = () => setPage('line');
  const slot = st.on || st.retired ? <Row icon={st.retired ? 'check' : 'bell'} label={st.retired ? 'Your reminder has retired' : `After ${after.label}, on ${days.label}`} sub={st.retired ? 'You start without it now.' : st.paused ? 'Paused this week.' : `Around ${clock(st.time)}: “${st.words}”`} onPress={enter} id="enter" />
    : <View><T as="body" tone="soft">Tie training to something you already do.</T><G n={6} /><Text style={v.sentence}><Piece>After </Piece><Slot label="coffee" on={false} onPress={() => { enter(); setBlank('after'); }} id="enter-after" /><Piece>{'\ntell me…'}</Piece></Text><Act label="Finish the sentence" onPress={enter} id="enter" /></View>;
  const foot = st.retired ? <Btn quiet label="Bring it back" onPress={() => { set({ held: 0 }); turnOn(); }} id="bring-back" /> : st.on ? undefined : ask ? <Sheet><T as="body">Your phone will ask next. Yes covers this one sentence and nothing else.</T><Btn label="Continue" onPress={() => phone.request(turnOn, () => { setAsk(false); setNo(true); })} id="continue" /><Act label="Not now" onPress={() => setAsk(false)} id="not-now" style={v.mid} /></Sheet>
    : no ? <Sheet><T as="body">Your phone keeps Form quiet. The sentence still works without it: say it to yourself, or put a note by the kettle.</T><Act label="Open phone settings" onPress={() => phone.openSettings((ok) => { if (ok) turnOn(); })} id="phone-settings-open" /><Btn quiet label="Keep the sentence, no reminder" onPress={() => { setNo(false); setPage('home'); }} id="keep-line" /></Sheet>
    : <Btn label="Use this sentence" onPress={() => (phone.perm === 'allowed' ? turnOn() : phone.perm === 'refused' ? setNo(true) : setAsk(true))} id="use" />;
  const line = (
    <Page id="line" back="Plan" onBack={() => setPage('home')} foot={foot}>
      {st.retired ? <In><T as="title">Your reminder has retired</T><G n={12} /><T as="lead">{`You began ${HOLD} workouts without needing it, so it stopped by itself. It won’t come back unless you ask.`}</T><G n={20} /><T as="label" tone="soft">It said</T><T as="lead">{`“${st.words}” after ${after.label}.`}</T><Undo store={store} at="line" /></In> : (
        <>
          <G n={6} />
          <Text accessibilityRole="header" style={v.sentence}>
            <Piece>After </Piece><Slot label={after.label} on={blank === 'after'} onPress={() => setBlank(blank === 'after' ? null : 'after')} id="blank-after" /><Piece>{'\non '}</Piece><Slot label={days.label} on={blank === 'days'} onPress={() => setBlank(blank === 'days' ? null : 'days')} id="blank-days" /><Piece>{'\ntell me\n'}</Piece><Slot label={`“${st.words || '…'}”`} on={blank === 'words'} onPress={() => setBlank(blank === 'words' ? null : 'words')} id="blank-words" />
          </Text>
          <G n={18} />
          {blank ? <Band style={v.band}><In k={blank}>
            {blank === 'words' ? <><View style={v.stack}>{WORDS.map((w) => <Chip key={w} label={w} on={!own && st.words === w} onPress={() => { setOwn(false); change({ words: w }, 'Words changed.'); }} />)}<Chip label="Write my own" on={own} onPress={() => { setOwn(true); set({ words: '' }); }} id="own" /></View>{own ? <><G n={10} /><Field label="Your words" placeholder="A few words you’d accept" value={st.words} onChange={(words) => set({ words })} max={60} id="own-words" onDone={() => setBlank(null)} /></> : null}</>
              : <ScrollView horizontal showsHorizontalScrollIndicator={false} style={v.rail} contentContainerStyle={v.railIn}>{blank === 'after' ? AFTER.map((a) => <Chip key={a.id} label={a.label} on={st.after === a.id} onPress={() => change({ after: a.id, time: a.time }, `Now after ${a.label}, around ${clock(a.time)}.`)} id={`after-${a.id}`} />) : DAYS.map((d) => <Chip key={d.id} label={d.label} on={st.days === d.id} onPress={() => change({ days: d.id }, `Now on ${d.label}.`)} id={`days-${d.id}`} />)}</ScrollView>}
          </In></Band> : null}
          <View style={v.time}><View style={v.timeText}><T as="strong">{after.around}</T></View><TimeStep label={after.label} value={st.time} step={5} min={QUIET.to} max={QUIET.from} onChange={(time) => change({ time }, `Now around ${clock(time)}.`)} id="time" /></View>
          <T as="label" tone="soft">{`Your phone can’t see ${after.id === 'walk' ? 'the dog' : `your ${after.label}`}, so Form goes by the time you give it.`}</T><G n={14} />
          <Undo store={store} at="line" />
          <Example time={clock(st.time)} words={st.words || '…'} tag={st.on ? 'As it will look' : 'Example'} /><Act label="Try it on the lock screen" onPress={() => setLock(true)} id="see-lock" />
          <G n={6} />
          <Row label="When it stops" sub={st.on ? `${st.held} of ${HOLD} workouts started before it came` : 'By itself, once you no longer need it'} open={part === 'retire'} onPress={() => setPart(part === 'retire' ? null : 'retire')} id="retire" />
          {part === 'retire' ? <Opened><T as="body">{`After ${HOLD} workouts you begin before it arrives, it retires for good. You can bring it back whenever you like.`}</T>{st.on ? <Act label="Retire it now" onPress={() => { set({ retired: true, on: false }, { at: 'line', text: 'Retired today.' }); setPart(null); }} id="retire-now" /> : null}</Opened> : null}
          <Row label="If you don’t answer" sub="It asks here, once, about the moment" open={part === 'ignored'} onPress={() => setPart(part === 'ignored' ? null : 'ignored')} id="ignored" />
          {part === 'ignored' ? <Opened><T as="body">{`After two without an answer it waits here with one question: is after ${after.label} the wrong moment?`}</T><G n={8} /><View style={s.wrap}>{AFTER.filter((a) => a.id !== st.after).slice(0, 3).map((a) => <Chip key={a.id} label={`Try ${a.label}`} on={false} onPress={() => change({ after: a.id, time: a.time }, `Now after ${a.label}, around ${clock(a.time)}.`)} id={`try-${a.id}`} />)}</View><G n={6} /></Opened> : null}
          {st.on ? <Row label={st.paused ? 'Paused this week' : 'Away or busy?'} sub={st.paused ? 'Picks up again on Monday' : 'Pause it until Monday'} open={part === 'pause'} onPress={() => { change({ paused: !st.paused }, st.paused ? 'Back on.' : 'Paused until Monday.'); }} id="pause" /> : null}
          <T as="label" tone="soft" style={v.small}>{`Nothing arrives between ${clock(QUIET.from)} and ${clock(QUIET.to)}.`}</T>
          <Messages on={st.messages} set={(messages) => set({ messages })} />
          {st.on ? <Act label="Turn this off" onPress={() => { set({ on: false }, { at: 'line', text: 'Off. Nothing will be sent.' }); }} id="off" /> : null}
        </>
      )}
    </Page>
  );
  return (
    <>
      {workout ? <WorkoutPage w={workout} back="Plan" onBack={() => openWorkout(null)} /> : page === 'line' ? line : page === 'settings' ? <Settings onBack={() => setPage('home')} back="Plan" summary={st.on ? `After ${after.label}, on ${days.label}` : st.retired ? 'Retired' : 'Off'} open={enter} messages={st.messages} setMessages={(messages) => set({ messages })} /> : <Home tab={tab} go={go} slot={{ plan: slot }} settings={() => setPage('settings')} openWorkout={openWorkout} />}
      {lock ? <LockScreen day={day} time={st.time} words={st.words || '…'} back="Sentence" onClose={() => setLock(false)} onOpen={() => { setLock(false); openWorkout(day === 5 ? WORKOUTS[2] : WORKOUTS[1]); }} more={[{ label: 'Wrong moment', id: 'moment', run: () => 'Form would ask you about the moment next time you open it, once.' }, { label: 'I don’t need this one', id: 'stop', run: () => 'It would retire now, and stay retired.' }]} /> : null}
      {phone.layer}
    </>
  );
}
const Piece = ({ children }: { children: string }) => { const th = useTh(), face = useFace('title'); return <Text allowFontScaling={false} style={[face, { color: th.ink, lineHeight: (face.lineHeight ?? 40) * 1.18 }]}>{children}</Text>; };
function Slot({ label, on, onPress, id }: { label: string; on: boolean; onPress: () => void; id: string }) {
  const th = useTh(), face = useFace('title');
  return <Text allowFontScaling={false} accessibilityRole="button" accessibilityHint="Changes this part of the sentence" onPress={onPress} testID={id} style={[face, v.slot, { color: th.accent, textDecorationColor: on ? th.accent : th.deep, lineHeight: (face.lineHeight ?? 40) * 1.18 }]}>{label}</Text>;
}
const v = StyleSheet.create({
  sentence: { fontSize: px.n34 }, slot: { textDecorationLine: 'underline' }, band: { paddingVertical: px.n14, marginBottom: px.n12 }, rail: { marginHorizontal: -px.n24 }, railIn: { gap: px.n10, paddingHorizontal: px.n24 }, stack: { gap: px.n8, alignItems: 'flex-start' },
  time: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: px.n8, minHeight: px.n56 }, timeText: { flexGrow: 1, flexShrink: 1, flexBasis: 130 }, mid: { alignSelf: 'center' }, small: { marginTop: px.n10, marginBottom: px.n6 },
});
