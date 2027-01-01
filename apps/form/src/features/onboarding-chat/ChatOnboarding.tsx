// The app's first launch: a conversation that becomes a plan. Talking and typing are equal all the way through, what has
// been learned can be opened and changed at any time, and the health steps are fixed. Fictional and local: nothing is
// sent, saved or listened to. The same pages open from the app's Coach tab afterwards.
import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { KeyboardAvoidingView, Platform, StatusBar, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { SheetLayer, SimulatedChrome, type SheetClose, type SheetSpec } from '../../variants/a/frame';
import { IS_WEB, L, PrefsContext, t, useAccessibilityPrefs } from '../../variants/a/theme';
import { k, skin } from '../../variants/d/tokens';
import { CalmContext, Pill, Push, Txt } from '../../variants/d/ui';
import { AboutYou, Review } from './AboutYou';
import { answer, begin, changeUnits, costOf, fromHealth, passOn, reword, settle, undo, type Interruption, type Session } from './coach';
import { Conversation, TopBar } from './Conversation';
import type { Known } from './model';
import { Composer } from './parts';
import { PEOPLE, sayingFor, type Person } from './people';
import { makePlan, type Plan } from './plan';
import { PlanPage } from './PlanPage';
import { SafetyPage } from './Safety';
import { Talking } from './Talking';
import { c } from './tokens';
import { Welcome, type Account } from './Welcome';

export type Page = 'welcome' | 'talk' | 'about' | 'review' | 'plan';
type SheetId = 'allow' | 'pass' | 'health' | 'who' | 'existing';
/** Invented numbers, standing in for Apple Health. */
const HEALTH = Object.fromEntries([['age', 61], ['weight', 158], ['height', 65]]) as Readonly<{ age: number; weight: number; height: number }>;

/** Where a preview begins. The app itself always begins at the welcome. */
export type Begin = Readonly<{ page?: Page; session?: Session; talking?: boolean; sheet?: SheetId; safety?: NonNullable<Interruption>; focus?: string; person?: Person | 'nobody' }>;

/** The bottom of every chat page: the box, the button, and the words on their way. */
export function ChatOnboarding({ start = {}, calm: still, onScreen, onDone }: { start?: Begin; /** Less motion, asked for by the gallery. */ calm?: boolean; onScreen?: (name: string) => void; onDone: (session: Session, plan: Plan) => void }) {
  const insets = useSafeAreaInsets(), own = useAccessibilityPrefs(), prefs = still ? { ...own, reduceMotion: true } : own, top = IS_WEB ? L.viewport.safeTop : insets.top, bottom = IS_WEB ? L.viewport.safeBottom : insets.bottom;
  const [person, setPerson] = useState<Person | 'nobody'>(start.person ?? PEOPLE[0]), sample = person === 'nobody' ? PEOPLE[0] : person;
  const [session, setSession] = useState<Session>(() => start.session ?? begin(sample.name, 'Apple')), [page, setPage] = useState<Page>(start.page ?? 'welcome'), [back, setBack] = useState<Page>('talk');
  const [draft, setDraft] = useState(''), [typing, setTyping] = useState(false), [talking, setTalking] = useState(!!start.talking), [sheet, setSheet] = useState<SheetId | null>(start.sheet ?? null), [focus, setFocus] = useState<string | null>(start.focus ?? null), [notice, setNotice] = useState<string | null>(null);
  const [safety, setSafety] = useState<Interruption>(start.safety ?? null);
  /** Null until they have chosen whether an AI may read their words. */ const [allowed, setAllowed] = useState<boolean | null>(start.session && start.session.turns.length ? true : null), waiting = useRef<{ words: string; how: 'typed' | 'said' } | null>(null), closer = useRef<SheetClose | null>(null);

  const name = safety ? (safety === 'urgent' ? 'Get help now' : 'Get it checked first') : talking ? 'Talking' : sheet === 'allow' ? 'Before your words are sent' : sheet === 'pass' ? 'I’d rather not say' : sheet === 'health' ? 'Apple Health' : page === 'welcome' ? 'Welcome' : page === 'about' ? 'About you' : page === 'review' ? 'Is this right?' : page === 'plan' ? 'Your first plan' : session.turns.length ? 'The conversation' : 'Tell me about you';
  useEffect(() => { onScreen?.(name); }, [name, onScreen]);

  const take = useCallback((next: Session) => { setSession(next); setDraft(''); setTyping(false); if (next.interruption) setSafety(next.interruption); }, []);
  const send = (words: string, how: 'typed' | 'said') => {
    if (!words.trim()) return;
    if (allowed === null) { waiting.current = { words, how }; setTalking(false); setSheet('allow'); return; }
    const next = answer(session, words, how); take(next); setTalking(false);
    // From "About you" or the check, a correction lands on the same page; anything new goes back to the conversation.
    if (page === 'about' || page === 'review') { const t1 = next.turns[next.turns.length - 1]; setNotice(t1.notes.length ? t1.notes.map((n) => `${n.label}: ${n.value}`).slice(0, 2).join('. ') : t1.reply); }
  };
  const allow = (yes: boolean) => closeSheet(() => { setAllowed(yes); const w = waiting.current; waiting.current = null; if (w) take(answer(session, w.words, w.how)); });
  const closeSheet = (after?: () => void) => { if (closer.current) closer.current(after); else { setSheet(null); after?.(); } };
  const edited = (next: Session, said: string) => { setSession(next); setNotice(said); if (next.interruption) setSafety(next.interruption); };
  const go = (to: Page) => { setNotice(null); setFocus(null); setTyping(false); setPage(to); };
  const about = (id?: string) => { setBack(page === 'about' ? back : page); setNotice(null); setFocus(id ?? null); setPage('about'); };
  const undoEdit = () => { setSession(undo(session)); setNotice(null); };
  const stepBack = () => { if (session.past) { const last = session.turns[session.turns.length - 1], was = session.past; setSession(was); setDraft(was.turns.length < session.turns.length && last && !last.passed ? last.words : ''); } else go('welcome'); };

  const plan = page === 'plan' ? makePlan(session.known) : null;
  const sheets: Record<SheetId, () => SheetSpec> = {
    allow: () => ({ id: 'on20-allow', title: 'May an AI read your words?', closeId: 'on20-allow-close', body: (
      <Body>
        <Txt role="body">To understand you well, form would send what you say to an AI service: [provider name, once chosen].</Txt>
        <Lines title="It would get" lines={['The words you type or say in this chat']} /><Lines title="It wouldn’t get" lines={['Recordings of your voice', 'Your email, or your Apple Health numbers']} />
        <Txt role="body">If you say no, a simpler helper on your phone does it. It understands less, so I may ask more.</Txt>
        <Push tone="quiet" label="Yes, that’s fine" onPress={() => allow(true)} testID="on20-allow-yes" /><Push tone="quiet" label="No, keep it on my phone" onPress={() => allow(false)} testID="on20-allow-no" />
        <Txt role="meta" style={s.soft}>In this preview nothing is sent, whichever you choose.</Txt>
      </Body>
    ) }),
    pass: () => ({ id: 'on20-pass-sheet', title: 'That’s fine', closeId: 'on20-pass-close', body: <Body><Txt role="body">{costOf(session.ask.id, session.known)}</Txt><Txt role="body" style={s.soft}>You can tell me later, whenever you like.</Txt><Push label="Leave it out" onPress={() => closeSheet(() => { setSession(passOn(session)); setDraft(''); })} testID="on20-pass-yes" /><Push tone="quiet" label="Go back" onPress={() => closeSheet()} /></Body> }),
    health: () => ({ id: 'on20-health-sheet', title: 'Use Apple Health?', closeId: 'on20-health-close', body: (
      <Body>
        <Txt role="body">It can fill in your age, weight and height, so you don’t have to. I’ll show you each number before I use it.</Txt>
        <Lines title="form would read" lines={['Date of birth, weight and height']} /><Lines title="form would never" lines={['Read anything else without asking', 'Send these numbers to an AI']} />
        <Push label="Continue" onPress={() => closeSheet(() => setSession(fromHealth(session, HEALTH)))} testID="on20-health-yes" /><Push tone="quiet" label="I’ll tell you myself" onPress={() => closeSheet()} />
        <Txt role="meta" style={s.soft}>In this preview the numbers are made up.</Txt>
      </Body>
    ) }),
    who: () => ({ id: 'on20-who-sheet', title: 'Who’s talking?', closeId: 'on20-who-close', body: <Body><Txt role="body" style={s.soft}>For this preview only. The microphone is off, and an invented person speaks for you, without any sound.</Txt><View style={s.pills}>{PEOPLE.map((p) => <Pill key={p.id} testID={`on20-who-${p.id}`} label={`${p.name}: ${p.about.charAt(0).toLowerCase()}${p.about.slice(1)}`} selected={person !== 'nobody' && person.id === p.id} onPress={() => closeSheet(() => setPerson(p))} />)}<Pill label="Nobody speaks" testID="on20-who-nobody" selected={person === 'nobody'} onPress={() => closeSheet(() => setPerson('nobody'))} /></View></Body> }),
    existing: () => ({ id: 'on20-existing-sheet', title: 'Welcome back', closeId: 'on20-existing-close', body: <Body><Txt role="body">In the finished app, signing in brings back your plan and everything you’ve told me. This preview has no accounts, so it starts from the beginning.</Txt><Push label="OK" onPress={() => closeSheet()} /></Body> }),
  };
  const spec = sheet ? sheets[sheet]() : null, chat = page === 'talk' || page === 'about' || page === 'review', hint = page === 'talk' ? (session.turns.length ? 'Type your answer' : 'Type here') : 'Tell me what to change';
  return (
    <PrefsContext.Provider value={prefs}><CalmContext.Provider value={prefs.reduceMotion}>
      <View style={s.root} testID="on20-root">
        <StatusBar barStyle="dark-content" />
        <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={s.fill}>
          {page === 'welcome' ? <Welcome top={top} bottom={bottom} onExisting={() => setSheet('existing')} onSignIn={(from: Account) => { setSession(begin(sample.name, from)); go('talk'); }} /> : null}
          {page === 'talk' ? <><TopBar session={session} top={top} onBack={stepBack} onAbout={() => about()} /><Conversation session={session} draft={draft} typing={typing} onDraft={setDraft} onFixed={(x) => send(x, 'typed')} onPass={() => setSheet('pass')} onAbout={about} onReword={(words) => take(reword(session, words))} onHealth={() => setSheet('health')} onUnits={() => setSession(changeUnits(session, session.units === 'lb' ? 'kg' : 'lb'))} onName={(x) => { const clean = x.trim(); if (clean && clean !== session.known.name) setSession({ ...session, known: { ...session.known, name: clean, nameFrom: 'said' } }); }} onReview={() => go('review')} onUrgent={() => setSafety('urgent')} /></> : null}
          {page === 'about' ? <AboutYou key={focus ?? 'all'} session={session} top={top} focus={focus} notice={notice} onUndo={undoEdit} onChange={edited} onClose={() => go(back)} /> : null}
          {page === 'review' ? <Review session={session} top={top} notice={notice} onUndo={undoEdit} onChange={edited} onBack={() => go('talk')} onConfirm={() => go('plan')} onUrgent={() => setSafety('urgent')} /> : null}
          {plan ? <PlanPage plan={plan} known={session.known} top={top} bottom={bottom} onBack={() => go('review')} onAbout={() => about()} onStart={() => onDone(session, plan)} /> : null}
          {chat ? <View style={{ paddingBottom: typing ? 0 : bottom }}><Composer value={draft} onChange={setDraft} onSend={() => send(draft, 'typed')} onTalk={() => { setTyping(false); setTalking(true); }} onFocus={() => setTyping(true)} hint={hint} /></View> : null}
        </KeyboardAvoidingView>
        {talking ? <View style={[s.over, { paddingBottom: bottom }]}><Talking key={person === 'nobody' ? 'nobody' : person.id} ask={session.ask} known={session.known} units={session.units} start={draft} top={top} who={person === 'nobody' ? 'nobody speaks' : `${person.name}’s sample voice`} speech={person === 'nobody' ? null : sayingFor(person, session.ask.id, session.tries[session.ask.id] ?? 0)} onDone={(words) => send(words, 'said')} onType={(words) => { setDraft(words); setTalking(false); }} onWho={() => setSheet('who')} /></View> : null}
        {safety ? <SafetyPage kind={safety} words={safety === 'urgent' ? session.trigger : null} known={session.known} top={top} bottom={bottom} onGoOn={() => { setSafety(null); setSession({ ...session, interruption: null, trigger: null }); }} /> : null}
        {spec ? <SheetLayer key={spec.id} spec={spec} topInset={top} bottomInset={bottom} reduceMotion={prefs.reduceMotion} onDismiss={() => { closer.current = null; setSheet(null); }} closeRef={closer} /> : null}
        <SimulatedChrome />
      </View>
    </CalmContext.Provider></PrefsContext.Provider>
  );
}
const Body = ({ children }: { children: ReactNode }) => <View style={s.body}>{children}</View>;
const Lines = ({ title, lines }: { title: string; lines: readonly string[] }) => <View style={s.lines}><Txt role="bodyStrong">{title}</Txt>{lines.map((x) => <View key={x} style={s.line}><View style={s.bullet} /><Txt role="body" style={s.fill}>{x}</Txt></View>)}</View>;

/** A whole conversation, answered by an invented person, up to a question or to its end. */
export function played(person: Person, until?: string): Session {
  let x = begin(person.name, 'Apple');
  for (let n = 0; !x.done && n < 40 && x.ask.id !== until; n += 1) x = answer(x, sayingFor(person, x.ask.id, x.tries[x.ask.id] ?? 0), 'typed');
  return { ...x, interruption: null, trigger: null };
}
export const withKnown = (x: Session, known: Known): Session => settle(x, known);

const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: skin.panel, overflow: 'hidden' }, fill: { flex: 1 }, over: { position: 'absolute', top: 0, bottom: 0, left: 0, right: 0, backgroundColor: skin.panel }, soft: { color: skin.soft },
  body: { paddingTop: t.space.s4, gap: t.space.s12 }, lines: { gap: t.space.s4 }, line: { flexDirection: 'row', alignItems: 'baseline', gap: t.space.s12 }, bullet: { width: k.pageDot, height: k.pageDot, borderRadius: k.radius, backgroundColor: skin.action }, pills: { flexDirection: 'row', flexWrap: 'wrap', gap: t.space.s8, paddingBottom: c.gap },
});
