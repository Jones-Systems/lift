// 7. Refined. No settings to learn: Form shows two real examples at a time and you say which you'd rather get. "Neither" is
// always an answer. Learned from the optician's "better one, or two?".
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Icon } from '../../shared/icons';
import { Home, Messages, Settings, WorkoutPage, type Tab } from './home';
import { LockScreen, usePhone } from './phone';
import { clock, DAY, EVENING, momentTime, QUIET, wordsFor, WORKOUTS, type Day, type Workout } from './state';
import { Act, Btn, G, In, Page, Row, Sheet, T, Undo, s, useStore, useTh } from './ui';
import { px } from './tokens';

type Q = 'when' | 'tone' | 'often' | 'silence' | 'early';
type Pick = 'a' | 'b' | 'none';
type Side = { over: string; words: string };
const w = WORKOUTS[1], EARLY = 8 * 60;
const PLAIN = `${w.minutes} minutes today.`;
const ask: Record<Q, { title: string; a: Side; b: Side; none: string }> = {
  when: { title: 'Which would you rather get?', a: { over: `Tuesday, ${clock(EVENING)}`, words: wordsFor(w, 'evening') }, b: { over: `Wednesday, ${clock(momentTime(w, 'before'))}`, words: wordsFor(w, 'before') }, none: 'Neither. No reminders' },
  tone: { title: 'And which of these?', a: { over: 'Just the facts', words: PLAIN }, b: { over: 'A little warmer', words: wordsFor(w, 'before') }, none: 'Either is fine' },
  often: { title: 'How many in a week?', a: { over: 'Every workout', words: 'Monday, Wednesday and Saturday. Three a week.' }, b: { over: 'Only the first', words: 'Monday, to open the week. Then nothing.' }, none: 'You decide' },
  silence: { title: 'If you don’t answer one?', a: { over: 'Go quiet', words: 'Nothing more that week.' }, b: { over: 'Ask me once', words: 'A question on Today: “Keep these?” Never a second notification.' }, none: 'Either is fine' },
  early: { title: 'How early is too early?', a: { over: `Before ${clock(QUIET.to)}`, words: 'Weekday reminders can come before breakfast.' }, b: { over: `Before ${clock(EARLY)}`, words: `Anything earlier waits until ${clock(EARLY)}.` }, none: 'Either is fine' },
};
const PATH: readonly Q[] = ['when', 'tone', 'often', 'silence'];
type State = { picks: Partial<Record<Q, Pick>>; on: boolean; away: boolean; messages: boolean };
const CHOSEN: State['picks'] = { when: 'b', tone: 'b', often: 'a', silence: 'a' };

export function V7({ start }: { start: string }) {
  const known = ['later', 'lock', 'ignored'].includes(start), store = useStore<State>({ picks: start === 'start' || start === 'pair' ? {} : start === 'neither' ? { when: 'none' } : CHOSEN, on: known, away: false, messages: true }), { s: st, set } = store, th = useTh();
  const phone = usePhone(start === 'refused' ? 'refused' : known ? 'allowed' : 'unasked');
  const [tab, go] = useState<Tab>('today'), [at, setAt] = useState<'home' | 'pair' | 'result' | 'settings'>(start === 'start' || start === 'ignored' ? 'home' : start === 'pair' ? 'pair' : 'result'), [q, setQ] = useState<Q>('when'), [again, setAgain] = useState(false), [workout, openWorkout] = useState<Workout | null>(null), [ask1, setAsk] = useState(start === 'ask'), [no, setNo] = useState(start === 'refused'), [lock, setLock] = useState(start === 'lock'), [quiet, setQuiet] = useState(start === 'ignored');
  const p = st.picks, evening = p.when === 'a', first = p.often === 'b', none = p.when === 'none', raw = momentTime(w, evening ? 'evening' : 'before'), time = p.early === 'b' && !evening ? Math.max(raw, EARLY) : raw, words = evening ? wordsFor(w, 'evening') : p.tone === 'a' ? PLAIN : wordsFor(w, 'before'), day: Day = evening ? 1 : 2;
  const choose = (pick: Pick) => { const picks = { ...p, [q]: pick }; if (again) { set({ picks }, { at: 'result', text: q === 'when' && pick === 'none' ? 'No reminders.' : 'Changed.' }); setAgain(false); setAt('result'); return; } set({ picks }); const i = PATH.indexOf(q); if ((q === 'when' && pick === 'none') || i === PATH.length - 1) setAt('result'); else setQ(PATH[i + 1]); };
  const redo = (x: Q) => { setQ(x); setAgain(true); setAt('pair'); };
  const back = () => { if (again) { setAgain(false); setAt('result'); return; } const i = PATH.indexOf(q); if (i > 0) setQ(PATH[i - 1]); else setAt('home'); };
  const turnOn = () => { set({ on: true }, { at: 'result', text: 'On, just as you chose.' }); setAsk(false); setNo(false); };
  const enter = () => { if (p.when) setAt('result'); else { setQ('when'); setAt('pair'); } };
  const pair = ask[q], Card = ({ side, k, small = false }: { side: Side; k: 'a' | 'b'; small?: boolean }) => (
    <Pressable accessibilityRole="button" accessibilityLabel={`${side.over}. ${side.words}`} onPress={() => { if (small) { set({ picks: { when: k } }); setQ('tone'); setAt('pair'); } else choose(k); }} testID={`pair-${k}`} style={({ pressed }) => [v.card, small && v.cardSmall, { backgroundColor: pressed || p[q] === k ? th.tint : th.white, borderColor: p[q] === k ? th.accent : th.deep }]}><T as="body" tone="soft">{side.over}</T><G n={small ? 2 : 6} /><T as={small ? 'body' : 'head'}>{side.words}</T></Pressable>
  );
  const slot = quiet ? <In><T as="head">Keep these reminders?</T><T as="body" tone="soft">Two went by without an answer, so they’ve stopped for now.</T><G n={6} /><View style={[s.wrap, v.gap]}><Act label="Keep them" onPress={() => setQuiet(false)} id="keep" /><Act label="Leave them off" onPress={() => { setQuiet(false); set({ on: false }, { at: 'today', text: 'Off. Form won’t ask again.' }); }} id="leave-off" /></View></In>
    : st.on ? <Row icon="bell" label="Reminders, the way you chose" sub={`${first ? 'Mondays' : 'Every workout'}, ${evening ? 'the evening before' : 'that morning'}`} onPress={enter} id="enter" />
    : p.when === 'none' ? (store.note?.at === 'today' ? <Undo store={store} at="today" /> : null)
    : p.when ? <View><Undo store={store} at="today" /><Row icon="bell" label="Your reminder choices" sub="Kept, and off. Nothing is sent." onPress={enter} id="enter" /></View>
    : <View><T as="head">Would a reminder help?</T><T as="body" tone="soft">Two examples. Tap the one you’d rather get.</T><G n={12} /><View style={v.pairSmall}><Card side={ask.when.a} k="a" small /><Card side={ask.when.b} k="b" small /></View><G n={4} /><Act label="Neither, no reminders" onPress={() => set({ picks: { when: 'none' } }, { at: 'today', text: 'No reminders. Form won’t ask again.' })} id="no-thanks" /></View>;
  const choosing = (
    <Page id={`pair-${q}`} fill back={again ? 'Your choices' : PATH.indexOf(q) > 0 ? 'Back' : 'Today'} onBack={back} right={again ? undefined : <T as="label" tone="soft">{`${PATH.indexOf(q) + 1} of ${PATH.length}`}</T>} foot={<Btn quiet label={pair.none} onPress={() => choose('none')} id="pair-none" />}>
      <T as="title">{pair.title}</T><G n={16} /><In k={q} style={v.pair}><Card side={pair.a} k="a" /><Card side={pair.b} k="b" /></In><G n={10} /><T as="label" tone="soft">{q === 'when' ? 'Examples. Nothing is being sent.' : 'You can change your mind later.'}</T>
    </Page>
  );
  const foot = st.on || none ? undefined : ask1 ? <Sheet><T as="body">{`Your phone will ask next. Yes means ${first ? 'one' : 'three'} a week, the way you chose, and nothing else.`}</T><Btn label="Continue" onPress={() => phone.request(turnOn, () => { setAsk(false); setNo(true); })} id="continue" /><Act label="Not now" onPress={() => { setAsk(false); }} id="not-now" style={v.mid} /></Sheet>
    : no ? <Sheet><T as="body">Your phone said no, and that settles it. Nothing is sent. Your choices stay here in case you change that.</T><Act label="Open phone settings" onPress={() => phone.openSettings((ok) => { if (ok) turnOn(); })} id="phone-settings-open" /><Btn quiet label="Back to Today" onPress={() => { setAt('home'); }} id="fine" /></Sheet>
    : <Btn label="Send me these" onPress={() => (phone.perm === 'allowed' ? turnOn() : phone.perm === 'refused' ? setNo(true) : setAsk(true))} id="use" />;
  const Said = ({ x, children }: { x: Q; children: string }) => <Pressable accessibilityRole="button" accessibilityLabel={`${children} Look at the two again`} onPress={() => redo(x)} testID={`redo-${x}`} style={({ pressed }) => [v.said, pressed && s.dim]}><T as="lead" style={s.flex}>{children}</T><Icon name="chevron-right" size={22} color={th.accent} /></Pressable>;
  const result = (
    <Page id="result" back="Today" onBack={() => setAt('home')} foot={foot}>
      <T as="title">{none ? 'Nothing, then' : 'What you chose'}</T><G n={4} />{none ? null : <T as="body" tone="soft">Tap a line to look at the two again.</T>}<G n={8} />
      {none ? <><T as="lead">Form won’t send reminders, and it won’t ask again.</T><Undo store={store} at="result" /><G n={8} /><Act label="Look at the two again" onPress={() => { setQ('when'); setAgain(false); setAt('pair'); }} id="redo-when" /></> : (
        <>
          <Said x="when">{evening ? 'The evening before, at 8:00 PM.' : `That morning, around ${clock(time)}.`}</Said><Said x="tone">{`“${words}”`}</Said><Said x="often">{first ? 'Only the first workout of the week.' : 'Every workout, three a week at most.'}</Said><Said x="silence">{p.silence === 'b' ? 'If two go unanswered, one question on Today.' : 'If you don’t answer, nothing more that week.'}</Said><Said x="early">{`Never before ${clock(p.early === 'b' ? EARLY : QUIET.to)} or after ${clock(QUIET.from)}.`}</Said>
          <Undo store={store} at="result" /><Act label="Try it on the lock screen" onPress={() => setLock(true)} id="see-lock" />
          {st.on ? <><G n={8} /><Row label={st.away ? `Quiet until ${DAY[0]}` : 'Going away?'} sub={st.away ? 'Tap to start again now' : 'Hold everything until Monday'} onPress={() => set({ away: !st.away })} id="away" /><Act label="Turn reminders off" onPress={() => set({ on: false }, { at: 'result', text: 'Off. Nothing will be sent.' })} id="off" /></> : null}
          <Messages on={st.messages} set={(messages) => set({ messages })} />
        </>
      )}
    </Page>
  );
  return (
    <>
      {workout ? <WorkoutPage w={workout} onBack={() => openWorkout(null)} /> : at === 'pair' ? choosing : at === 'result' ? result : at === 'settings' ? <Settings onBack={() => setAt('home')} summary={st.on ? 'On, the way you chose' : 'Off'} open={enter} messages={st.messages} setMessages={(messages) => set({ messages })} /> : <Home tab={tab} go={go} slot={{ today: slot }} settings={() => setAt('settings')} openWorkout={openWorkout} />}
      {lock ? <LockScreen day={day} time={time} words={words} back="Choices" onClose={() => setLock(false)} onOpen={() => { setLock(false); openWorkout(w); }} more={[{ label: 'Not like this one', id: 'not-like', run: () => 'Form would show you two again next time you open it.' }]} /> : null}
      {phone.layer}
    </>
  );
}
const v = StyleSheet.create({ pair: { gap: px.n14, flexGrow: 1 }, pairSmall: { gap: px.n10 }, cardSmall: { minHeight: px.n84, paddingVertical: px.n14, borderRadius: px.n24 }, card: { flexGrow: 1, borderRadius: px.n28, borderWidth: px.n1, paddingHorizontal: px.n22, paddingVertical: px.n20, minHeight: px.n148, justifyContent: 'center' }, said: { flexDirection: 'row', alignItems: 'center', gap: px.n14, minHeight: px.n60, paddingVertical: px.n8 }, mid: { alignSelf: 'center' }, gap: { columnGap: px.n22 } });
