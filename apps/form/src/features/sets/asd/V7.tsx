// 7. Refined. Form asks one small question at a time about what looks old or unused. Nothing changes until every answer is on one page.
import { useState, type ReactNode } from 'react';
import { View } from 'react-native';
import { COACH_LINE, kept, LEAVE, type Action, type State } from './data';
import { Arrive, Button, Choose, Done, Link, Page, st, Txt, useForm, useScreen } from './kit';
import { Bullets, CheckAgain, Confirm, CopyMaker, Membership, ProgressLines, RequestLine, SignedOut, SignOut, Stays, useCounts, useStage } from './parts';
import { PlanLines } from './today';

const NAME = 'A short look through';
type Answer = { say: string; /** How it reads on the last page. Null keeps things as they are. */ then: string | null; do: (s: State) => Action[] };
type Question = { id: string; ask: string; because: (s: State) => string; answers: readonly Answer[] };
const ids = (s: State, group: Parameters<typeof kept>[1], olderThan = 0) => kept(s, group).filter((i) => i.ago > olderThan).map((i) => i.id);
const KEEP = (say: string): Answer => ({ say, then: null, do: () => [] });
const QUESTIONS: readonly Question[] = [
  { id: 'text', ask: 'Is this easy to read?', because: (s) => COACH_LINE.why(s.settings.unit), answers: [KEEP('Yes, it’s fine'), { say: 'A little larger', then: 'Text a little larger', do: () => [{ do: 'set', key: 'text', to: 1 }] }, { say: 'Much larger', then: 'Text much larger', do: () => [{ do: 'set', key: 'text', to: 2 }] }] },
  { id: 'remind', ask: 'Is 7:30 in the morning still a good time?', because: () => 'Form reminds you then on training days.', answers: [KEEP('Yes, keep it'), { say: 'Noon is better', then: 'Reminders at noon', do: () => [{ do: 'set', key: 'remindAt', to: '12:00 PM' }] }, { say: '5:30 is better', then: 'Reminders at 5:30 in the afternoon', do: () => [{ do: 'set', key: 'remindAt', to: '5:30 PM' }] }, { say: 'Stop reminding me', then: 'No more reminders', do: () => [{ do: 'set', key: 'reminders', to: false }] }] },
  { id: 'photos', ask: 'Would you like to keep your photos?', because: (s) => { const n = ids(s, 'photos').length; return n ? `There are ${n}, only on this phone. The oldest three are from September.` : 'There are none left on this phone.'; }, answers: [KEEP('Keep them all'), { say: 'Keep only the newest three', then: 'Six older photos removed', do: (s) => [{ do: 'remove', ids: ids(s, 'photos', 30) }] }, { say: 'Remove them all', then: 'All photos removed', do: (s) => [{ do: 'remove', ids: ids(s, 'photos') }] }] },
  { id: 'talks', ask: 'Should Coach still remember these talks?', because: (s) => { const c = kept(s, 'coach'); return c.length ? `${c.length} conversations, back to September. The oldest is “${c[c.length - 1].title}”.` : 'There are none left.'; }, answers: [KEEP('Yes, all of them'), { say: 'Only the last two months', then: 'Older conversations forgotten', do: (s) => [{ do: 'remove', ids: ids(s, 'coach', 60) }] }, { say: 'Forget them all', then: 'All conversations forgotten', do: (s) => [{ do: 'remove', ids: ids(s, 'coach') }] }] },
  { id: 'health', ask: 'Are your Health readings still useful here?', because: () => 'Form reads sleep, resting heart rate and steps from Apple Health so Coach can go easier after a short night.', answers: [KEEP('Yes, keep reading them'), { say: 'Keep them, but not for Coach', then: 'Coach plans without Health readings', do: () => [{ do: 'set', key: 'coachHealth', to: false }] }, { say: 'Stop, and remove the copy', then: 'Health readings stopped and Form’s copy removed', do: (s) => [{ do: 'remove', ids: ids(s, 'health') }] }] },
  { id: 'ipad', ask: 'Is the iPad still yours?', because: (s) => (s.otherDevices ? 'It’s signed in to your account and was last used on November 14.' : 'It’s already signed out.'), answers: [KEEP('Yes, leave it signed in'), { say: 'Sign it out', then: 'iPad signed out', do: () => [{ do: 'signOutOthers' }] }] },
];
type Said = Record<string, number>;
export default function V7({ state }: { state: string }) {
  const { s, act } = useForm(), some: Said = { text: 1, remind: 0, photos: 1, talks: 0, health: 0, ipad: 1 };
  const [at, setAt] = useState<'today' | 'q' | 'answers' | 'done' | 'leave' | 'after'>(state === 'question' ? 'q' : state === 'answers' || state === 'done' || state === 'leave' || state === 'after' ? state : 'today'), [n, setN] = useState(state === 'question' ? 2 : 0), [said, setSaid] = useState<Said>(state === 'answers' || state === 'done' ? some : {}), [before, setBefore] = useState<State | null>(null);
  if (at === 'after' && s.deletion) return <After onClose={() => setAt('today')} />;
  if (!s.signedIn) return <SignedOut name={NAME} onStatus={() => setAt('after')} />;
  const answer = (i: number) => { const next = { ...said, [QUESTIONS[n].id]: i }; setSaid(next); if (QUESTIONS.every((q) => next[q.id] !== undefined)) setAt('answers'); else setN(n + 1); };
  const apply = () => { setBefore(s); for (const q of QUESTIONS) q.answers[said[q.id] ?? 0].do(s).forEach(act); setAt('done'); };
  if (at === 'q') return <Ask key={n} n={n} said={said[QUESTIONS[n].id]} onAnswer={answer} onBack={() => (n ? setN(n - 1) : setAt('today'))} onStop={() => setAt('today')} />;
  if (at === 'answers') return <Answers said={said} onChange={(i) => { setN(i); setAt('q'); }} onApply={apply} onBack={() => { setN(QUESTIONS.length - 1); setAt('q'); }} onLeave={() => setAt('leave')} />;
  if (at === 'done') return <Finished said={said} before={before} onUndo={() => { if (before) act({ do: 'load', state: before }); setBefore(null); setAt('answers'); }} onClose={() => setAt('today')} />;
  if (at === 'leave') return <Leave onBack={() => setAt('today')} onGone={() => setAt('after')} />;
  return <Today onBegin={() => { setN(0); setSaid({}); setAt('q'); }} onLeave={() => setAt('leave')} />;
}
function Today({ onBegin, onLeave }: { onBegin: () => void; onLeave: () => void }) {
  const { look } = useForm(), [later, setLater] = useState(false), [you, setYou] = useState(false); useScreen(`${NAME}: today`);
  return <Page right={<Link testID="you" label="You" icon="user-round" onPress={() => setYou(!you)} style={{ marginLeft: -10 }} />}><View style={{ gap: 26 }}>
    {you ? <Arrive style={{ gap: 14 }}><Button testID="begin-you" kind="quiet" label="Look through what Form keeps" onPress={onBegin} /><Txt as="small" tone={look.soft}>Six short questions. Your copy, signing out and deleting are here too.</Txt><CopyMaker quiet makeLabel="Take a copy" /><SignOut /><Link testID="leave" label="Delete my account" onPress={onLeave} tone={look.alert} style={{ marginLeft: -10 }} /></Arrive> : null}
    <View><Txt as="small" tone={look.soft}>Tuesday, December 29</Txt><Txt as="title">Lower body</Txt></View><PlanLines />
    {later ? <Done text="All right. It’s under You whenever you like, and Form won’t ask again this month." onUndo={() => setLater(false)} /> : <View style={{ backgroundColor: look.quiet, borderRadius: look.corner, padding: 22, gap: 12 }}><Txt as="head">A short look through?</Txt><Txt>It’s been four months since you set Form up. Six questions about what it keeps and how it’s set. Nothing changes until you’ve seen all your answers.</Txt><Button testID="begin" label="Look through" onPress={onBegin} /><Link testID="not-now" label="Not now" onPress={() => setLater(true)} style={{ alignSelf: 'center' }} /></View>}
  </View></Page>;
}
function Ask({ n, said, onAnswer, onBack, onStop }: { n: number; said: number | undefined; onAnswer: (i: number) => void; onBack: () => void; onStop: () => void }) {
  const { s, look } = useForm(), q = QUESTIONS[n]; useScreen(`${NAME}: question ${n + 1} of ${QUESTIONS.length}`);
  return <Page back={n ? 'Back' : 'Today'} onBack={onBack} right={<Txt as="small" tone={look.soft}>{`${n + 1} of ${QUESTIONS.length}`}</Txt>} foot={<Link testID="stop" label="Stop here, change nothing" onPress={onStop} style={{ alignSelf: 'center' }} />}><View style={{ flexGrow: 1, justifyContent: 'center', gap: 22, paddingBottom: 20 }}>
    <Txt as="title">{q.ask}</Txt><Txt>{q.because(s)}</Txt><Choose tall name={q.ask} testID="answer" value={said ?? null} options={q.answers.map((a, i) => ({ value: i, label: a.say }))} onPick={onAnswer} />
  </View></Page>;
}
const changed = (said: Said) => QUESTIONS.map((q, i) => ({ i, q, then: q.answers[said[q.id] ?? 0].then })).filter((x) => x.then);
function Answers({ said, onChange, onApply, onBack, onLeave }: { said: Said; onChange: (i: number) => void; onApply: () => void; onBack: () => void; onLeave: () => void }) {
  const { look } = useForm(), list = changed(said), same = QUESTIONS.length - list.length; useScreen(`${NAME}: your answers`);
  return <Page back="Back" onBack={onBack} foot={<Button testID="apply" label={list.length ? `Make ${list.length === 1 ? 'this change' : `these ${list.length} changes`}` : 'Done, keep it all'} onPress={onApply} />}><View style={{ gap: 20 }}>
    <View style={{ gap: 8 }}><Txt as="title">{list.length ? 'What would change' : 'Everything stays'}</Txt><Txt tone={look.soft}>{list.length ? 'Nothing has changed yet.' : 'You kept everything as it is.'}</Txt></View>
    {list.map(({ i, q, then }) => <View key={q.id} style={st.between}><Txt as="head" style={{ flex: 1 }}>{then}</Txt><Link testID={`edit-${q.id}`} label="Edit" spoken={`Change the answer: ${q.ask}`} onPress={() => onChange(i)} style={{ marginRight: -10 }} /></View>)}
    {list.length && same ? <Txt tone={look.soft}>{`${same === 1 ? 'One other thing stays' : `The other ${same} things stay`} as they are.`.replace('stays as they are', 'stays as it is')}</Txt> : null}
    <Link testID="leave" label="I’d rather delete my account" onPress={onLeave} tone={look.soft} style={{ marginLeft: -10 }} />
  </View></Page>;
}
function Finished({ said, before, onUndo, onClose }: { said: Said; before: State | null; onUndo: () => void; onClose: () => void }) {
  const { look } = useForm(), list = changed(said), [again, setAgain] = useState<'spring' | 'ask'>('spring'); useScreen(`${NAME}: done`);
  return <Page foot={<Button testID="finished" label="Back to Today" onPress={onClose} />}><View style={{ flexGrow: 1, justifyContent: 'center', gap: 22 }}>
    <Txt as="title">{list.length ? 'That’s done' : 'All as it was'}</Txt>{list.length ? <Bullets lines={list.map((x) => x.then ?? '')} icon="check" tone={look.deep} /> : null}
    {list.length && before ? <View><Link testID="undo-all" label="Undo all of it" icon="undo-2" onPress={onUndo} style={{ marginLeft: -10 }} /><Txt as="small" tone={look.soft}>You can undo until you leave this page.</Txt></View> : null}
    <View style={{ gap: 10 }}><Txt>Ask again?</Txt><Choose name="Ask again" value={again} options={[{ value: 'spring', label: 'In four months' }, { value: 'ask', label: 'Only when I ask' }]} onPick={setAgain} testID="again" /></View>
  </View></Page>;
}

/* Leaving keeps the same pace: one question, one screen. */
function Leave({ onBack, onGone }: { onBack: () => void; onGone: () => void }) {
  const { act, look } = useForm(), [step, setStep] = useState(0), counts = useCounts(), next = () => setStep(step + 1); useScreen(`${NAME}: delete account, ${step + 1} of 4`);
  const screens: { ask: string; body: ReactNode; yes?: string }[] = [
    { ask: 'Would you like a copy first?', body: <><Txt>{`Everything you’ve written down here, including ${counts[0].n} workouts, in a diary you can read and a spreadsheet.`}</Txt><CopyMaker quiet /></>, yes: 'Go on' },
    { ask: 'Do you pay for a membership?', body: <Membership />, yes: 'Go on' },
    { ask: 'Is this all right with you?', body: <><Txt as="head">Deleted</Txt><Bullets lines={LEAVE.goes} /><Txt as="head">Stays</Txt><Stays short /></>, yes: 'Yes, go on' },
    { ask: 'Is it you?', body: <Confirm method="text" lead={<Txt as="strong">{LEAVE.final}</Txt>} onDone={() => { act({ do: 'delete' }); onGone(); }} /> },
  ], x = screens[step];
  return <Page key={step} back={step ? 'Back' : 'Today'} onBack={() => (step ? setStep(step - 1) : onBack())} right={<Txt as="small" tone={look.soft}>{`${step + 1} of 4`}</Txt>} foot={<>{x.yes ? <Button testID="leave-next" label={x.yes} onPress={next} /> : null}<Link testID="leave-stop" label="Stop, keep my account" onPress={onBack} style={{ alignSelf: 'center' }} /></>}><View style={{ flexGrow: 1, justifyContent: step === 2 ? 'flex-start' : 'center', gap: 18, paddingBottom: 16 }}><Txt as="title">{x.ask}</Txt>{x.body}</View></Page>;
}
function After({ onClose }: { onClose: () => void }) {
  const { title, body } = useStage(), [open, setOpen] = useState(false); useScreen(`${NAME}: deletion under way`);
  return <Page foot={<CheckAgain />}><View style={{ flexGrow: 1, justifyContent: 'center', gap: 20, paddingVertical: 24 }}><Txt as="title">{title}</Txt><Txt>{body}</Txt><Link label={open ? 'Hide the parts' : 'See it part by part'} onPress={() => setOpen(!open)} style={{ marginLeft: -10 }} />{open ? <Arrive><ProgressLines /></Arrive> : null}<Membership /><RequestLine /><Link label="Close this" onPress={onClose} style={{ marginLeft: -10 }} /></View></Page>;
}
