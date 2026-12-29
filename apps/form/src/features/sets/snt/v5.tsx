// 5. Refined. A short talk with Coach that ends in a written agreement. You change it by saying so, in your own words or by
// tapping a sentence of it. Typed words are read with plain rules; when they aren't clear, Coach says so and offers answers.
import { useEffect, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Head, Home, Messages, Settings, Tabs, WorkoutPage, type Tab } from './home';
import { Example, LockScreen, usePhone } from './phone';
import { clock, DAY, DEAL, listOf, momentTime, privateWord, QUIET, understand, wordsFor, WORKOUTS, type Deal, type Moment, type Workout } from './state';
import { Act, Band, Field, G, In, Page, RoundBtn, Row, s, T, Undo, useStore, useTh } from './ui';
import { pct, px } from './tokens';

type Step = 'offer' | 'when' | 'silence' | 'confirm' | 'words' | 'phone' | 'agreed' | 'days' | 'refused' | 'off' | 'ignored';
type Line = { who: 'coach' | 'you'; text: string };
type State = { step: Step; lines: readonly Line[]; deal: Deal; silence: 'week' | 'ask'; messages: boolean };
const OPEN: Record<Step, string> = {
  offer: 'On weekdays you usually start a little after seven. Would a reminder help, or do you manage well without one?', when: 'When would it be the most use to you?', silence: 'And if you don’t answer one?', confirm: 'This is exactly what I’d send. Shall I?', words: 'What should it say? Write it the way you’d want to read it.',
  phone: 'Your phone will ask you next, in its own words. Yes covers what we’ve just agreed and nothing more.', agreed: 'It’s all written under “What we agreed”. To change any of it, tell me here.', days: 'Which days should have one?', refused: 'Your phone said no, so I won’t send anything. I’ll keep what we agreed in case you change that.', off: 'Then I won’t, and I won’t bring it up again. If you ever want one, just say so here.', ignored: 'Two evenings went by without an answer, so I’ve paused them. Would another moment suit you better?',
};
const c = (text: string): Line => ({ who: 'coach', text }), y = (text: string): Line => ({ who: 'you', text });
const first = (start: string): State => {
  const base: State = { step: 'offer', lines: [c(OPEN.offer)], deal: { ...DEAL, on: false }, silence: 'week', messages: true };
  if (start === 'ask') return { ...base, step: 'phone', lines: [c(OPEN.confirm), y('Yes, send that'), c(OPEN.phone)] };
  if (start === 'confirm') return { ...base, step: 'confirm', lines: [c(OPEN.silence), y('Leave it for that week'), c(OPEN.confirm)] };
  if (start === 'refused') return { ...base, step: 'refused', lines: [c(OPEN.refused)] };
  if (start === 'off') return { ...base, step: 'off', lines: [y('I manage without'), c(OPEN.off)] };
  if (start === 'ignored') return { ...base, step: 'ignored', deal: { ...DEAL, when: 'evening' }, lines: [c(OPEN.ignored)] };
  if (start === 'later' || start === 'lock') return { ...base, step: 'agreed', deal: DEAL, lines: [c(OPEN.agreed)] };
  return base;
};

export function V5({ start }: { start: string }) {
  const store = useStore<State>(first(start)), { s: st, set } = store, th = useTh(), known = start === 'later' || start === 'lock' || start === 'ignored', phone = usePhone(start === 'refused' ? 'refused' : known ? 'allowed' : 'unasked');
  const [tab, go] = useState<Tab>('coach'), [page, setPage] = useState<'home' | 'settings'>('home'), [workout, openWorkout] = useState<Workout | null>(null), [text, setText] = useState(''), [open, setOpen] = useState(start === 'later'), [lock, setLock] = useState(start === 'lock'), turns = useRef(st.lines.length);
  useEffect(() => { turns.current = st.lines.length; }, [st.lines.length]);
  const { deal } = st, sample = WORKOUTS.find((w) => deal.days.includes(w.day) && w.day > 1) ?? WORKOUTS.find((w) => deal.days.includes(w.day)) ?? WORKOUTS[1], time = deal.time ?? momentTime(sample, deal.when), words = deal.words ?? wordsFor(sample, deal.when);
  const say = (mine: string, step: Step, patch: Partial<Deal> = {}, reply = OPEN[step], extra: Partial<State> = {}) => set({ ...extra, step, deal: { ...deal, ...patch }, lines: [...st.lines.slice(-4), y(mine), c(reply)] });
  const change = (mine: string, patch: Partial<Deal>) => { const d = { ...deal, ...patch }; set({ step: d.on ? 'agreed' : 'off', deal: d, lines: [...st.lines.slice(-4), y(mine), c(d.on ? `Changed. ${summary(d)}` : OPEN.off)] }, { at: 'deal', text: d.on ? 'Agreement changed.' : 'Reminders are off.' }); };
  const agree = () => set({ step: 'agreed', deal: { ...deal, on: true }, lines: [...st.lines.slice(-4), c(`Done. ${summary(deal)}`), c(OPEN.agreed)] });
  const refuse = () => set({ step: 'refused', lines: [...st.lines.slice(-4), c(OPEN.refused)] });
  const live = deal.on && st.step !== 'refused';
  const answers: Record<Step, readonly [string, () => void][]> = {
    offer: [['A reminder would help', () => say('A reminder would help', 'when')], ['I manage without', () => say('I manage without', 'off', { on: false })]],
    when: ([['That morning', 'before'], ['The evening before', 'evening'], ['When I usually start', 'start']] as [string, Moment][]).map(([l, when]) => [l, () => (live ? change(l, { when, time: null }) : say(l, 'silence', { when }))] as [string, () => void]),
    silence: [['Leave it for that week', () => (live ? set({ silence: 'week', step: 'agreed', lines: [...st.lines.slice(-4), y('Leave it for that week'), c('Changed. One goes unanswered, and I’m quiet for that week.')] }) : say('Leave it for that week', 'confirm', {}, OPEN.confirm, { silence: 'week' }))], ['Ask me here', () => (live ? set({ silence: 'ask', step: 'agreed', lines: [...st.lines.slice(-4), y('Ask me here'), c('Changed. After two, I’ll ask here, once.')] }) : say('Ask me here', 'confirm', {}, OPEN.confirm, { silence: 'ask' }))]],
    confirm: [['Yes, send that', () => (phone.perm === 'refused' ? refuse() : say('Yes, send that', phone.perm === 'allowed' ? 'agreed' : 'phone', phone.perm === 'allowed' ? { on: true } : {}))], ['Change the words', () => say('Change the words', 'words')]],
    words: [['Keep yours', () => (live ? change('Keep yours', { words: null }) : say('Keep yours', 'confirm', { words: null }))]],
    phone: [['Go ahead', () => phone.request(agree, refuse)], ['Not now', () => say('Not now', 'off', { on: false })]],
    agreed: [['Not on Saturdays', () => change('Not on Saturdays', { days: deal.days.filter((d) => d !== 5) })], ['Fewer, please', () => change('Fewer, please', { days: [0] })], ['I’m away until Friday', () => change('I’m away until Friday', { away: 4 })]],
    days: [['All three workouts', () => change('All three workouts', { days: [0, 2, 5] })], ['Mondays only', () => change('Mondays only', { days: [0] })], ['Not Saturdays', () => change('Not Saturdays', { days: [0, 2] })]],
    refused: [['Open phone settings', () => phone.openSettings((ok) => { if (ok) agree(); })], ['Leave it', () => say('Leave it', 'off', { on: false })]],
    off: [['Set one up after all', () => say('Set one up after all', 'when')], ['Look at tomorrow', () => openWorkout(WORKOUTS[1])]],
    ignored: [['Try the morning', () => change('Try the morning', { when: 'before' })], ['Just Mondays', () => change('Just Mondays', { days: [0] })], ['Stop them', () => change('Stop them', { on: false })]],
  };
  const typed = () => {
    const mine = text.trim(); if (!mine) return; setText('');
    if (st.step === 'words') { const word = privateWord(mine); if (word) say(mine, 'words', {}, `Other people can read a lock screen, so I’d leave “${word}” out. How else could it go?`); else if (live) change(mine, { words: mine }); else say(mine, 'confirm', { words: mine }); return; }
    const got = understand(mine);
    if (!got) say(mine, st.step, {}, 'I didn’t catch a day or a time in that. You could pick one of these, or say it another way, like “only Mondays” or “at 6:30”.');
    else if (live || got.on === false) change(mine, got);
    else say(mine, 'silence', got, `${summary({ ...deal, ...got })} And if you don’t answer one?`);
  };
  const recent = st.lines.slice(-3);
  const agreement = deal.on || st.step === 'refused' ? (
    <Band style={v.deal}>
      <Row icon="list-checks" label="What we agreed" sub={open ? undefined : st.step === 'refused' ? 'Kept, but nothing is sent' : `${short(deal)}, ${clock(time)}`} open={open} onPress={() => setOpen(!open)} id="deal" />
      {open ? <In style={v.dealIn}>
        {([[`A reminder on ${listOf(deal.days.map((d) => `${DAY[d]}s`))}.`, 'days'], [`It comes ${deal.when === 'evening' ? 'the evening before' : 'that morning'}, around ${clock(time)}.`, 'when'], [`It says: “${words}”`, 'words'], [st.silence === 'week' ? 'If you don’t answer, nothing more that week.' : 'If two go unanswered, I ask you here, once.', 'silence']] as [string, Step][]).map(([line, step]) => <Act key={step} label={line} tone="ink" onPress={() => { setOpen(false); set({ step, lines: [...st.lines.slice(-4), c(OPEN[step])] }); }} id={`deal-${step}`} />)}
        <T as="label" tone="soft">{`Nothing between ${clock(QUIET.from)} and ${clock(QUIET.to)}.${deal.away !== null ? ` Nothing until ${DAY[deal.away]}, while you’re away.` : ''}`}</T>
        <View style={[s.wrap, v.dealActs]}><Act label="Try it on the lock screen" onPress={() => setLock(true)} id="see-lock" /><Act label="Turn it off" onPress={() => { setOpen(false); change('Turn it off', { on: false }); }} id="off" /></View>
        <Messages on={st.messages} set={(messages) => set({ messages })} />
      </In> : null}
    </Band>
  ) : null;
  const talk = (
    <Page id="talk" scrollKey={undefined} tabs={<Tabs at={tab} go={go} openWorkout={openWorkout} />} foot={<View style={v.composer}><View style={s.flex}><Field label="Write to Coach" placeholder={st.step === 'words' ? 'Your words' : 'Or say it your way'} value={text} onChange={setText} onDone={typed} id="say" /></View><RoundBtn icon="send" label="Send" onPress={typed} off={!text.trim()} id="send" /></View>}>
      <Head title="Coach" settings={() => setPage('settings')} /><G n={12} />{agreement}<Undo store={store} at="deal" />
      {recent.map((l, i) => <In key={`${st.lines.length}-${i}-${l.text}`} style={l.who === 'you' ? [v.mine, { backgroundColor: th.tint }] : v.coach}><T as={l.who === 'you' ? 'body' : 'lead'} tone={i < recent.length - 1 && l.who === 'coach' ? 'soft' : 'ink'}>{l.text}</T></In>)}
      {st.step === 'confirm' ? <In style={v.example}><Example time={clock(time)} words={words} /></In> : null}
      <G n={14} /><View style={s.wrap}>{answers[st.step].map(([label, run]) => <AnswerChip key={label} label={label} run={run} />)}</View>
    </Page>
  );
  return (
    <>
      {workout ? <WorkoutPage w={workout} back="Coach" onBack={() => openWorkout(null)} /> : page === 'settings' ? <Settings onBack={() => setPage('home')} back="Coach" summary={deal.on ? `${short(deal)}, ${clock(time)}. Agreed with Coach.` : 'Off. Ask Coach if you want one.'} open={() => { setPage('home'); go('coach'); setOpen(true); }} messages={st.messages} setMessages={(messages) => set({ messages })} /> : tab === 'coach' ? talk : <Home tab={tab} go={go} settings={() => setPage('settings')} openWorkout={openWorkout} />}
      {lock ? <LockScreen day={sample.day} time={time} words={words} title="Coach, in Form" back="Coach" onClose={() => setLock(false)} onOpen={() => { setLock(false); openWorkout(sample); }} more={[{ label: 'Change this with Coach', id: 'talk', run: () => 'This opens Coach at “What we agreed”.' }]} /> : null}
      {phone.layer}
    </>
  );
}
function AnswerChip({ label, run }: { label: string; run: () => void }) { return <Act label={label} onPress={run} id={`say-${label.toLowerCase().replace(/[^a-z]+/g, '-')}`} style={useAnswer()} />; }
const useAnswer = () => { const th = useTh(); return [v.answer, { borderColor: th.accent, backgroundColor: th.white }]; };
const short = (d: Deal) => (d.days.length === 3 ? 'Every workout' : listOf(d.days.map((x) => `${DAY[x]}s`)));
function summary(d: Deal) { const when = d.time !== null ? `at ${clock(d.time)}` : d.when === 'evening' ? 'the evening before, at 8:00 PM' : d.when === 'start' ? 'around when you usually start' : 'half an hour before you usually start'; return `${d.days.length === 3 ? 'Every workout has one' : `One on ${listOf(d.days.map((x) => `${DAY[x]}s`))}`}, ${when}.${d.away !== null ? ` Nothing until ${DAY[d.away]}.` : ''}`; }
const v = StyleSheet.create({
  deal: { marginBottom: px.n14, paddingVertical: px.n2 }, dealIn: { paddingBottom: px.n12 }, dealActs: { columnGap: px.n22, rowGap: 0 }, composer: { flexDirection: 'row', alignItems: 'center', gap: px.n10 }, coach: { paddingVertical: px.n8, paddingRight: px.n12 }, mine: { alignSelf: 'flex-end', maxWidth: pct.p84, borderRadius: px.n22, paddingHorizontal: px.n18, paddingVertical: px.n10, marginVertical: px.n6 }, example: { marginTop: px.n8 },
  answer: { borderWidth: px.n1, borderRadius: px.n24, paddingHorizontal: px.n18, minHeight: px.n48 },
});
