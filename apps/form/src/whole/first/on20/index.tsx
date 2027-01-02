// The app's first launch as a conversation that becomes a plan. Talking and typing are equal all the way through, what has
// been learned can be opened and changed at any time, and the health steps are fixed. Fictional and local: nothing is
// sent, saved or listened to. Afterwards the app keeps what was learned (keep.ts).
import { useCallback, useEffect, useRef, useState } from 'react';
import { KeyboardAvoidingView, Platform, View } from 'react-native';
import { announceScreen } from '../../../gallery/announce';
import { IS_WEB, L } from '../../../variants/a/theme';
import type { FirstLaunchProps } from '../index';
import { Button, Chip, Chips, Txt } from '../../kit';
import { makeStyles, useLook } from '../../look';
import { AboutYou, Review } from './AboutYou';
import { answer, begin, changeUnits, costOf, fromHealth, passOn, reword, undo, type Interruption, type Session } from './coach';
import { Conversation, TopBar } from './Conversation';
import { resultOf } from './keep';
import { lower } from './model';
import { Bullets, Composer, Sheet } from './parts';
import { PEOPLE, sayingFor, type Person } from './people';
import { makePlan } from './plan';
import { PlanMade } from './PlanMade';
import { asked, type Page, type SheetId } from './ready';
import { SafetyPage } from './Safety';
import { Talking } from './Talking';
import { SignIn, type SignedIn } from '../../SignIn';
import { Welcome } from './Welcome';

/** Invented numbers, standing in for Apple Health. */
const HEALTH = Object.fromEntries([['age', 61], ['weight', 158], ['height', 65]]) as Readonly<{ age: number; weight: number; height: number }>;
const BY = { apple: 'Apple', google: 'Google', facebook: 'Facebook' } as const;
const top = L.viewport.safeTop, bottom = L.viewport.safeBottom;

export function FirstLaunch({ onDone }: FirstLaunchProps) {
  const s = useStyles(), { roomy } = useLook(), [start] = useState(asked), [person, setPerson] = useState<Person | 'nobody'>(start.person), sample = person === 'nobody' ? PEOPLE[0] : person;
  const [session, setSession] = useState<Session>(() => start.session ?? begin(sample.name, 'Apple')), [page, setPage] = useState<Page>(start.page ?? 'welcome'), [back, setBack] = useState<Page>('talk');
  const [draft, setDraft] = useState(''), [typing, setTyping] = useState(false), [talking, setTalking] = useState(!!start.talking), [sheet, setSheet] = useState<SheetId | null>(start.sheet ?? null), [focus, setFocus] = useState<string | null>(start.focus ?? null), [notice, setNotice] = useState<string | null>(null), [safety, setSafety] = useState<Interruption>(start.safety ?? null);
  /** Null until they have chosen whether an AI may read their words. */ const [allowed, setAllowed] = useState<boolean | null>(session.turns.length ? true : null), waiting = useRef<{ words: string; how: 'typed' | 'said' } | null>(null);

  const name = safety ? (safety === 'urgent' ? 'Get help now' : 'Get it checked first') : sheet === 'allow' ? 'Before your words are sent' : sheet === 'pass' ? 'I’d rather not say' : sheet === 'health' ? 'Apple Health' : talking ? 'Talking' : page === 'welcome' ? 'Welcome' : page === 'about' ? 'About you' : page === 'review' ? 'Is this right?' : page === 'plan' ? 'Your first plan' : session.turns.length ? 'The conversation' : 'Tell me about you';
  // After the app has said "first", so the page around it hears the name of the step last.
  useEffect(() => { const timer = setTimeout(() => announceScreen(name), 0); return () => clearTimeout(timer); }, [name]);

  const take = useCallback((next: Session) => { setSession(next); setDraft(''); if (next.interruption) setSafety(next.interruption); }, []);
  const send = (words: string, how: 'typed' | 'said') => {
    if (!words.trim()) return;
    if (allowed === null) { waiting.current = { words, how }; setSheet('allow'); return; }
    const next = answer(session, words, how); take(next); setTalking(false);
    // From "About you" or the check, a correction lands on the same page.
    if (page === 'about' || page === 'review') { const turn = next.turns[next.turns.length - 1]; setNotice(turn.notes.length ? turn.notes.map((n) => `${n.label}: ${n.value}`).slice(0, 2).join('. ') : turn.reply); }
  };
  const allow = (yes: boolean) => { setSheet(null); setTalking(false); setAllowed(yes); const w = waiting.current; waiting.current = null; if (w) take(answer(session, w.words, w.how)); };
  const edited = (next: Session, said: string) => { setSession(next); setNotice(said); if (next.interruption) setSafety(next.interruption); };
  const go = (to: Page) => { setNotice(null); setFocus(null); setTyping(false); setPage(to); };
  const about = (id?: string) => { if (page !== 'about') setBack(page); setNotice(null); setFocus(id ?? null); setPage('about'); };
  const undoEdit = () => { setSession(undo(session)); setNotice(null); };
  const stepBack = () => { const was = session.past, last = session.turns[session.turns.length - 1]; if (!was) { go('welcome'); return; } setSession(was); setDraft(was.turns.length < session.turns.length && last && !last.passed ? last.words : ''); };
  /** A name that comes with the sign-in is where it starts. They can change it on the next page, and say yes to it at the end. */
  const signedIn = ({ by, name: given }: SignedIn) => { setSheet(null); setSession(begin(given ?? '', by === 'email' ? null : BY[by])); go('talk'); };
  const talk = () => { setTyping(false); setTalking(true); }, close = () => setSheet(null), chat = page === 'talk' || page === 'about' || page === 'review';

  return <View style={s.fill} testID="on20-root">
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={s.fill} aria-hidden={talking || !!sheet || !!safety}>
      {page === 'welcome' ? <Welcome top={top} bottom={bottom} onExisting={() => setSheet('existing')} onSignIn={signedIn} /> : null}
      {page === 'talk' ? <><TopBar session={session} top={top} onBack={stepBack} onAbout={() => about()} /><Conversation session={session} draft={draft} typing={typing} onDraft={setDraft} onFixed={(x) => send(x, 'typed')} onPass={() => setSheet('pass')} onAbout={about} onReword={(words) => take(reword(session, words))} onHealth={() => setSheet('health')} onUnits={() => setSession(changeUnits(session, session.units === 'lb' ? 'kg' : 'lb'))} onName={(x) => { const clean = x.trim(); if (clean && clean !== session.known.name) setSession({ ...session, known: { ...session.known, name: clean, nameFrom: 'said' } }); }} onReview={() => go('review')} onUrgent={() => setSafety('urgent')} /></> : null}
      {page === 'about' ? <AboutYou key={focus ?? 'all'} session={session} top={top} focus={focus} notice={notice} onUndo={undoEdit} onChange={edited} onClose={() => go(back)} /> : null}
      {page === 'review' ? <Review session={session} top={top} notice={notice} onUndo={undoEdit} onChange={edited} onBack={() => go('talk')} onConfirm={() => go('plan')} onUrgent={() => setSafety('urgent')} /> : null}
      {page === 'plan' ? <PlanMade plan={makePlan(session.known)} known={session.known} top={top} bottom={bottom} onBack={() => go('review')} onAbout={() => about()} onStart={() => onDone(resultOf(session.known, session.units))} /> : null}
      {/* The box stays where it is when it loses focus, or a tap on Send would miss it. */}
      {chat ? <View style={{ paddingBottom: typing && !IS_WEB ? 0 : bottom }}><Composer value={draft} onChange={setDraft} onSend={() => send(draft, 'typed')} onTalk={talk} onFocus={() => setTyping(true)} onBlur={() => setTyping(false)} hint={page !== 'talk' ? (roomy ? 'Change something' : 'Tell me what to change') : session.turns.length ? 'Type your answer' : 'Type here'} /></View> : null}
    </KeyboardAvoidingView>
    {talking ? <View style={s.over} aria-hidden={!!sheet}><Talking key={person === 'nobody' ? 'nobody' : person.id} ask={session.ask} known={session.known} units={session.units} start={draft} top={top} bottom={bottom} who={person === 'nobody' ? 'Nobody speaks' : `${person.name}’s sample voice`} speech={person === 'nobody' ? null : session.ask.id === 'name' && session.known.name !== person.name ? `Actually, call me ${person.name}.` : sayingFor(person, session.ask.id, session.tries[session.ask.id] ?? 0)} onDone={(words) => send(words, 'said')} onType={(words) => { setDraft(words); setTalking(false); }} onWho={() => setSheet('who')} /></View> : null}
    {safety ? <SafetyPage kind={safety} words={safety === 'urgent' ? session.trigger : null} known={session.known} top={top} bottom={bottom} onGoOn={() => { setSafety(null); setSession({ ...session, interruption: null, trigger: null }); }} /> : null}
    {sheet === 'allow' ? <Sheet title="May an AI read your words?" testID="on20-allow" onClose={close}>
      <Txt>To understand you well, Form would send what you say to an AI service. The app will name it here, before anything is sent.</Txt>
      <Txt role="bodyStrong">It would get</Txt><Bullets lines={['The words you type or say in this chat']} /><Txt role="bodyStrong">It wouldn’t get</Txt><Bullets lines={['Recordings of your voice', 'Your email, or your Apple Health numbers']} />
      <Txt>If you say no, a simpler helper on your phone does it. It understands less, so I may ask more.</Txt>
      <Button kind="quiet" label="Yes, that’s fine" onPress={() => allow(true)} testID="on20-allow-yes" /><Button kind="quiet" label="No, keep it on my phone" onPress={() => allow(false)} testID="on20-allow-no" />
      <Txt role="meta" tone="soft">In this preview nothing is sent, whichever you choose.</Txt>
    </Sheet> : null}
    {sheet === 'pass' ? <Sheet title="That’s fine" testID="on20-pass-sheet" onClose={close}><Txt>{costOf(session.ask.id, session.known)}</Txt><Txt tone="soft">You can tell me later, whenever you like.</Txt><Button label="Leave it out" onPress={() => { close(); setSession(passOn(session)); setDraft(''); }} testID="on20-pass-yes" /><Button kind="quiet" label="Go back" onPress={close} /></Sheet> : null}
    {sheet === 'health' ? <Sheet title="Use Apple Health?" testID="on20-health-sheet" onClose={close}>
      <Txt>It can fill in your age, weight and height, so you don’t have to. I’ll show you each number before I use it.</Txt>
      <Txt role="bodyStrong">Form would read</Txt><Bullets lines={['Date of birth, weight and height']} /><Txt role="bodyStrong">Form would never</Txt><Bullets lines={['Read anything else without asking', 'Send these numbers to an AI']} />
      <Button label="Continue" onPress={() => { close(); setSession(fromHealth(session, HEALTH)); }} testID="on20-health-yes" /><Button kind="quiet" label="I’ll tell you myself" onPress={close} />
      <Txt role="meta" tone="soft">Apple’s own permission page would come next. In this preview the numbers are made up.</Txt>
    </Sheet> : null}
    {sheet === 'who' ? <Sheet title="Who’s talking?" testID="on20-who-sheet" onClose={close}><Txt tone="soft">For this preview only. The microphone is off, and an invented person speaks for you, without any sound.</Txt><Chips label="Sample voices">{PEOPLE.map((p) => <Chip key={p.id} role="radio" testID={`on20-who-${p.id}`} label={`${p.name}: ${lower(p.about)}`} on={person !== 'nobody' && person.id === p.id} onPress={() => { close(); setPerson(p); }} />)}<Chip role="radio" label="Nobody speaks" testID="on20-who-nobody" on={person === 'nobody'} onPress={() => { close(); setPerson('nobody'); }} /></Chips></Sheet> : null}
    {sheet === 'existing' ? <Sheet title="Welcome back" testID="on20-existing-sheet" onClose={close}><Txt>Sign in and your plan is back, with everything you’ve told me.</Txt><SignIn onDone={signedIn} /><Txt role="meta" tone="soft">There’s no saved plan in this preview, so it starts from the beginning.</Txt></Sheet> : null}
  </View>;
}
const useStyles = makeStyles(({ c }) => ({ fill: { flex: 1, backgroundColor: c.page }, over: { position: 'absolute', top: 0, bottom: 0, left: 0, right: 0, backgroundColor: c.page } }));
