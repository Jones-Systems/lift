// Onboarding as one growing sentence. One question is in focus at a time; every answer, tapped, typed or spoken, joins the
// sentence above it, and nothing moves on until Next. Fictional and local: nothing is saved, sent, signed in or recorded.
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Keyboard, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, View, useWindowDimensions, type LayoutChangeEvent, type TextInput } from 'react-native';
import { Icon } from '../shared/icons';
import { HealthSheet, ProviderPanel } from './Account';
import { Controls, LookChoice } from './Controls';
import { PRIVATE, ask, example, missed, reply, sample, why } from './copy';
import { hear, type HeardNow } from './hear';
import { Insight } from './Insight';
import type { Trouble } from './mic';
import { A_CONDITION, type DayKey, type Place } from './model';
import { EnoughPanel, MicPanel, MicStatesPanel, PrivatePanel, UrgentPanel } from './Panels';
import { Btn, Fade, Panel, RoundButton, T, TalkProvider, focusRing, useTalk, usingKeyboard } from './parts';
import { PlanScreen, RecapScreen, SaveScreen, SignInScreen, type MarkRef } from './PlanScreens';
import { Flights, Sentence, Spoken, useSentenceLine, type Clause, type Flight } from './Sentence';
import { TalkMode } from './TalkMode';
import { GROUPS, NOTHING, answered, bandOf, keyOf, nextStep, phrase, route, sentence, slotOf, toGo, type Provider, type Slot, type StepId, type Told } from './told';
import { talkLayout as L, talkMotion as M, talkSpace as sp, talkStroke as stroke, type Look } from './tokens';
import { AccountScreen, Welcome } from './Welcome';
import { Understood, WordsBox } from './Words';

export const STEPS = ['name', 'goal', 'first', 'look', 'experience', 'care', 'check', 'pause', 'condition', 'limits', 'how', 'health', 'body', 'age', 'height', 'weight', 'place', 'gear-home', 'gear-gym', 'gear-outdoors', 'days', 'minutes', 'remind'] as const satisfies readonly StepId[];
export const SCREENS = ['welcome', 'account', 'recap', 'plan', 'save', 'signin'] as const;
type ScreenName = (typeof SCREENS)[number];
type At = Readonly<{ screen: ScreenName | 'ask'; step: StepId }>;
type Said = Readonly<{ text: string; /** What was known before these words; null once a tap has changed the answer since. */ base: Told | null; heard: HeardNow | null }>;
type Open = 'mic' | 'mic-states' | 'urgent' | 'look' | 'private' | 'enough' | 'health' | Provider;

/** What the sample person says, for opening a later screen on its own and for the made-up Apple Health numbers. */
const TALL = 67;
const HEALTH = { age: 58, height: TALL, weight: 164 } as const;
export const SAMPLE: Told = {
  ...NOTHING, name: 'Sam', nameFrom: 'apple', goals: ['family', 'steady'], experience: 'returning', care: { state: 'some', areas: ['knees'], worsening: 'no' },
  limits: { state: 'some', how: { floor: 'cant', kneel: 'help' }, doctor: '' }, health: 'use', came: HEALTH, age: '50s', years: 58, height: TALL, weight: 164,
  places: ['home', 'gym'], gear: { home: ['chair', 'dumbbells', 'bands'], gym: ['full'] }, days: ['mon', 'wed', 'fri'], minutes: 30,
};
/** Everything known before a question: what the steps ahead of it in the order would have given. */
function toldBefore(step: StepId): Told {
  const known = STEPS.slice(0, STEPS.indexOf(step)), has = (x: StepId) => known.includes(x);
  const t: Told = {
    ...SAMPLE, goals: has('goal') ? SAMPLE.goals : [], name: has('name') ? SAMPLE.name : '', nameFrom: has('name') ? 'apple' : null, experience: has('experience') ? SAMPLE.experience : null, care: has('care') ? SAMPLE.care : NOTHING.care, limits: has('limits') ? SAMPLE.limits : NOTHING.limits,
    health: has('health') ? 'use' : 'unasked', came: has('health') ? HEALTH : null, age: has('body') ? '50s' : null, years: has('body') ? 58 : null, height: has('body') ? 67 : null, weight: has('body') ? 164 : null,
    places: has('place') ? SAMPLE.places : [], gear: { ...(has('gear-home') && { home: SAMPLE.gear.home }), ...(has('gear-gym') && { gym: SAMPLE.gear.gym }) }, days: has('days') ? SAMPLE.days : [], minutes: has('minutes') ? SAMPLE.minutes : null,
  };
  switch (step) {
    case 'check': return { ...t, care: { state: 'some', areas: ['knees'], worsening: null } };
    case 'pause': return { ...t, care: { state: 'some', areas: ['knees'], worsening: 'yes' } };
    case 'condition': return { ...t, care: { state: 'some', areas: [], worsening: null, condition: 'my heart condition', cleared: null } };
    case 'how': return { ...t, limits: { state: 'some', how: { floor: null, kneel: null, overhead: null }, doctor: '' } };
    case 'body': return { ...t, age: '50s', years: 58, height: TALL, weight: 164 };
    // Asked one by one only when nothing came from Apple Health.
    case 'age': case 'height': case 'weight': return { ...t, health: 'skip', came: null, age: step === 'age' ? null : '60s', years: null, height: step === 'weight' ? 67 : null, weight: null };
    case 'gear-outdoors': return { ...t, places: ['home', 'gym', 'outdoors'] };
    default: return t;
  }
}

type Start = Readonly<{ at: At; look: Look; talk: boolean; trouble: Trouble; paused: boolean; told: Told; sure: ReadonlySet<string>; open: Open | null }>;
/** `plan`, `plan-clear`, `goal-talk`, `goal-talk-silent`, `body-some`, `health-sheet`, `name-new`, `limits-private`. */
export function parseStart(value: string | undefined): Start {
  const name = value ?? 'welcome';
  const step = [...STEPS].sort((a, b) => b.length - a.length).find((x) => name === x || name.startsWith(`${x}-`));
  const screen = SCREENS.find((x) => name === x || name.startsWith(`${x}-`)) ?? 'welcome';
  const flags = name.slice((step ?? screen).length).split('-'), has = (x: string) => flags.includes(x);
  let told = step ? toldBefore(step) : screen === 'welcome' || screen === 'account' || screen === 'signin' ? NOTHING : SAMPLE;
  if (step === 'name' && !has('new')) told = { ...told, name: 'Sam', nameFrom: 'apple' };
  if (step === 'health' && has('sheet')) told = { ...told, health: 'use' };
  if (step === 'body' && has('some')) told = { ...told, came: { height: TALL }, age: null, years: null, weight: null };
  if (step === 'body' && has('none')) told = { ...told, came: {}, age: null, years: null, height: null, weight: null };
  if (screen === 'plan' && has('wait')) told = { ...told, care: { state: 'some', areas: [], worsening: null, condition: A_CONDITION, cleared: false } };
  // Nobody has confirmed anything before the first question.
  const before = told === NOTHING ? [] : step ? route(told).slice(0, Math.max(0, route(told).indexOf(step))) : route(told);
  return {
    at: step ? { screen: 'ask', step } : { screen, step: 'name' }, look: has('clear') ? 'clear' : 'standard', talk: has('talk'), paused: has('paused'),
    trouble: has('silent') ? 'silent' : has('muted') ? 'muted' : has('refused') ? 'refused' : 'none', told, sure: new Set(before.map((x) => keyOf(x, told))), open: has('sheet') ? 'health' : has('private') ? 'private' : has('enough') ? 'enough' : null,
  };
}

/** What the app gets: everything told, whether the larger look was kept, and the place the plan opens with. */
export type Made = Readonly<{ told: Told; large: boolean; place: Place }>;
/** The app's first launch. `told` opens it again on answers already given; `onDone` hands the plan to Today. */
export function OnboardingTalk({ initialScreen, told, inset, figure, today, onDone }: { initialScreen?: string; /** Where the week starts on the plan. */ today?: DayKey; /** The app's 3D person, for the welcome. */ figure?: ReactNode; told?: Told; inset?: Readonly<{ top: number; bottom: number }>; onDone?: (made: Made) => void }) {
  const [start] = useState<Start>(() => { const first = parseStart(initialScreen); return told ? { ...first, told, sure: new Set(route(told).map((x) => keyOf(x, told))) } : first; });
  const [look, setLook] = useState<Look>(start.look);
  return <TalkProvider look={look} inset={inset}><Talk start={start} setLook={setLook} figure={figure} today={today} onDone={onDone} /></TalkProvider>;
}

function tellFrame(screen: string) {
  if (Platform.OS !== 'web' || typeof window === 'undefined' || !window.parent || window.parent === window) return;
  window.parent.postMessage({ type: 'form-preview:screen', screen }, '*');
}
type Box = { x: number; y: number; w: number; h: number };
/** The words that share the first line where they land; the rest is written in as they touch down. */
function firstLine(text: string, room: number): string {
  const fit = Math.max(1, Math.floor(room / L.letter));
  let line = '';
  for (const word of text.split(' ')) { if (line && line.length + word.length + 1 > fit) break; line = line ? `${line} ${word}` : word; }
  return line;
}
/** Choosing one answer replaces what was typed; choosing several adds to it. */
const ONE: ReadonlySet<StepId> = new Set(['first', 'look', 'experience', 'check', 'condition', 'health', 'age', 'height', 'weight', 'minutes', 'remind', 'name']);

function Talk({ start, setLook, figure, today, onDone }: { figure?: ReactNode; today?: DayKey; start: Start; setLook: (look: Look) => void; onDone?: (made: Made) => void }) {
  const { look, c, large, reduceMotion, top, bottom } = useTalk();
  const insets = { top, bottom }, window = useWindowDimensions();
  const [size, setSize] = useState({ width: Platform.OS === 'web' ? Math.min(402, window.width) : window.width, height: Platform.OS === 'web' ? Math.min(874, window.height) : window.height });
  const [told, setTold] = useState<Told>(start.told);
  /** Questions confirmed with Next. */
  const [sure, setSure] = useState<ReadonlySet<string>>(start.sure);
  const [at, setAt] = useState<At>(start.at);
  /** What was known when this question came up: its wording stays put, and Back undoes what was not confirmed. */
  const [known, setKnown] = useState<Told>(start.told);
  const [trail, setTrail] = useState<readonly At[]>([]);
  /** Set when one word is being changed from a finished screen: where to go back to. */
  const [home, setHome] = useState<At | null>(null);
  const [words, setWords] = useState<Readonly<Partial<Record<StepId, Said>>>>({});
  const [line, setLine] = useState('');
  const [kept, setKept] = useState<Look>(start.look);
  const [open, setOpen] = useState<Open | null>(start.open);
  const [talk, setTalk] = useState(start.talk);
  const [agreed, setAgreed] = useState(start.talk);
  const [paused, setPaused] = useState(start.paused);
  const [editing, setEditing] = useState(false);
  const [trouble, setTrouble] = useState<Trouble>(start.trouble);
  /** The voice may still be going, so an open question has not been missed yet. */
  const [more, setMore] = useState(true);
  const [again, setAgain] = useState(0);
  const [cue, setCue] = useState(true);
  const [signedIn, setSignedIn] = useState<Provider | null>(null);
  const [planPlace, setPlanPlace] = useState<Place | null>(null);
  const { screen, step } = at;
  const asking = screen === 'ask';

  /* ---------------- words on their way to the sentence ---------------- */

  const root = useRef<View>(null), field = useRef<TextInput>(null), middle = useRef<ScrollView>(null);
  const wordViews = useRef(new Map<Slot, View>());
  const setWord = useCallback((slot: Slot, view: View | null) => { if (view) wordViews.current.set(slot, view); else wordViews.current.delete(slot); }, []);
  const [landing, setLanding] = useState<readonly Slot[]>([]);
  const [flights, setFlights] = useState<readonly Flight[]>([]);
  const waiting = useRef<{ slot: Slot; from: Box } | null>(null), flightId = useRef(0), timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  const later = (ms: number, run: () => void) => { timers.current.push(setTimeout(run, ms)); };
  useEffect(() => () => timers.current.forEach(clearTimeout), []);
  const measure = (view: View | null, then: (o: Box) => void) => {
    if (!view || !root.current || reduceMotion) return;
    if (Platform.OS === 'web') {
      const base = (root.current as unknown as HTMLElement).getBoundingClientRect?.(), box = (view as unknown as HTMLElement).getBoundingClientRect?.();
      if (base && box && box.width > 0) then({ x: box.left - base.left, y: box.top - base.top, w: box.width, h: box.height });
      return;
    }
    root.current.measureInWindow((rx, ry) => view.measureInWindow((x, y, w, h) => { if (Number.isFinite(x) && w > 0) then({ x: x - rx, y: y - ry, w, h }); }));
  };
  const launch = (slot: Slot, from: View | null) => { if (reduceMotion || !from) return; setLanding([slot]); measure(from, (o) => { waiting.current = { slot, from: o }; }); };
  useLayoutEffect(() => {
    if (!landing.length) return undefined;
    const frame = requestAnimationFrame(() => {
      const go = waiting.current; waiting.current = null;
      const text = go && phrase(go.slot, told, true), target = go && wordViews.current.get(go.slot);
      if (go && text && target) measure(target, (to) => { const id = (flightId.current += 1); setFlights((all) => [...all, { id, slot: go.slot, text: firstLine(text, size.width - L.gutter - to.x), from: { ...go.from, x: Math.max(8, Math.min(go.from.x, size.width - 120)) }, to }]); });
      later(M.flight + 120, () => setLanding([]));
    });
    return () => cancelAnimationFrame(frame);
    // Runs when a new answer has been laid out; the measured positions are read from refs.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [landing]);
  // On the way to the plan, each word leaves the sentence and lands beside the movement it shaped.
  const lifting = useRef(new Map<Slot, Box>()), marks = useRef(new Map<string, { slot: Slot; text: string; view: View }>());
  const setMark = useCallback<MarkRef>((key, slot, text, view) => { if (view) marks.current.set(key, { slot, text, view }); else marks.current.delete(key); }, []);
  const lift = () => { lifting.current.clear(); wordViews.current.forEach((view, slot) => measure(view, (o) => { if (o.y > 0 && o.y < size.height) lifting.current.set(slot, o); })); };
  useLayoutEffect(() => {
    if (screen !== 'plan' || !lifting.current.size) return undefined;
    const frame = requestAnimationFrame(() => {
      let n = 0;
      marks.current.forEach(({ slot, text, view }) => {
        const from = lifting.current.get(slot === 'gear' ? 'gear-home' : slot);
        if (!from || n > 1) return;
        measure(view, (seen) => {
          if (seen.y > size.height - L.gutter * 7) return;
          const id = (flightId.current += 1), wait = n * M.planStep;
          n += 1;
          setFlights((all) => [...all, { id, slot, text, wait, from: { ...from, x: Math.min(from.x, size.width - L.gutter * 6) }, to: { x: seen.x, y: seen.y, h: seen.h } }]);
        });
      });
      lifting.current.clear();
    });
    return () => cancelAnimationFrame(frame);
    // Runs once as the plan is laid out.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [screen]);

  /* ---------------- moving through the questions ---------------- */

  const arrive = (to: At, t: Told) => { setAt(to); setKnown(t); setTold(t); setEditing(false); setPaused(false); Keyboard.dismiss(); };
  const go = (name: ScreenName) => { setTrail((all) => [...all, at]); setLine(''); arrive({ screen: name, step }, told); };
  /** Confirms this question with what is chosen now, and goes to whatever is still open. */
  const settle = (t: Told) => {
    const now = new Set(sure).add(keyOf(step, t)), next = nextStep(t, now);
    setSure(now); setKept(look); setCue(false); setTrail((all) => [...all, at]);
    setLine(reply(step, known, t) || (look !== kept ? (look === 'clear' ? 'Larger words and stronger contrast from here.' : 'Good. The usual look from here.') : ''));
    if (next) { arrive({ screen: 'ask', step: next }, t); return; }
    arrive(home ?? { screen: 'recap', step }, t); setHome(null);
  };
  /** Out of the questions and into the app: its Today page, with this plan. */
  const finish = (t: Told) => onDone?.({ told: t, large: look === 'clear', place: planPlace ?? t.places[0] ?? 'home' });
  const ready = answered(step, told) || step === 'remind';
  const next = () => {
    if (!ready) return;
    if (step === 'remind') { const t = told.remind ? told : { ...told, remind: { on: false, at: 1050 } }; setKept(look); setTrail((all) => [...all, at]); setLine(''); setTalk(false); if (signedIn) finish(t); else arrive({ screen: 'save', step }, t); return; }
    if (step === 'health' && told.health === 'use' && !told.came) { setOpen('health'); return; }
    settle(told);
  };
  /** Puts back whatever was chosen here without Next. */
  const undo = (): Told => { if (!sure.has(keyOf(step, known))) setWords((all) => ({ ...all, [step]: undefined })); setLook(kept); return known; };
  const back = () => {
    const to = trail[trail.length - 1], t = asking ? undo() : told;
    setLine('');
    if (home) { arrive(home, t); setHome(null); return; }
    setTrail((all) => all.slice(0, -1));
    if (to) { arrive(to, t); return; }
    const before = asking ? route(t)[route(t).indexOf(step) - 1] : undefined;
    arrive(before ? { screen: 'ask', step: before } : { screen: screen === 'plan' ? 'recap' : asking && step === 'remind' ? 'plan' : 'welcome', step }, t);
  };
  const fix = (slot: Slot) => {
    const to = (slot === 'gear' ? `gear-${planPlace ?? told.places[0] ?? 'home'}` : slot) as StepId;
    if (asking && to === step) return;
    const t = asking ? undo() : told;
    if (!asking) setHome(at); else setTrail((all) => [...all, at]);
    setLine(''); arrive({ screen: 'ask', step: to }, t);
  };

  /* ---------------- choosing, typing, talking ---------------- */

  const put = (t: Told, slot?: Slot, from?: View | null) => {
    setLine('');
    if (slot && from) launch(slot, from);
    setTold(t);
    setWords((all) => { const w = all[step]; return w ? { ...all, [step]: ONE.has(step) ? undefined : { ...w, base: null, heard: null } } : all; });
  };
  const keepPrivate = () => {
    setOpen(null);
    const t: Told = step === 'name' ? { ...told, name: '', noName: true } : step === 'care' ? { ...told, care: { state: 'skipped', areas: [], worsening: null } } : step === 'limits' ? { ...told, limits: { state: 'skipped', how: {}, doctor: '' } }
      : step === 'age' ? { ...told, age: 'private', years: null } : { ...told, [step]: 'private' };
    setWords((all) => ({ ...all, [step]: undefined }));
    setTold(t); settle(t);
  };
  const onText = (text: string) => {
    const was = words[step], base = was?.base ?? told;
    const heard = text.trim() ? hear(text, step, base) : null;
    setLine('');
    setWords((all) => ({ ...all, [step]: { text, base, heard } }));
    let t = heard?.told ?? base;
    // Passing over a follow-up never forgets what was named: it is kept as not sure, or as not agreed yet.
    if (heard?.skip && step === 'check') t = { ...t, care: { ...t.care, worsening: 'unsure' } };
    if (heard?.skip && step === 'condition') t = { ...t, care: { ...t.care, cleared: false } };
    setTold(t);
    if (heard?.look) setLook(heard.look); else if (was?.heard?.look) setLook(kept);
    if (heard?.urgent && !was?.heard?.urgent) { Keyboard.dismiss(); setPaused(true); setOpen('urgent'); } else if (heard?.skip && !was?.heard?.skip && PRIVATE[step]) { Keyboard.dismiss(); setPaused(true); setOpen('private'); }
  };
  const latest = useRef({ onText, text: '' });
  const said = words[step], text = said?.text ?? '', heard = said?.heard ?? null;
  latest.current = { onText, text };
  const onWord = useCallback((word: string) => { const l = latest.current; l.onText(l.text ? `${l.text.trimEnd()} ${word}` : word); }, []);
  const startTalking = () => { setCue(false); setLine(''); setPaused(false); Keyboard.dismiss(); setTalk(true); };
  // One script for each visit to a question. Words that are already there are never spoken over.
  const run = `${step}-${trail.length}-${again}`, script = useRef({ run: '', text: '' });
  if (script.current.run !== run) script.current = { run, text: text ? '' : sample(step, known) };
  const talking = talk && asking && step !== 'pause';

  /* ---------------- what is on screen ---------------- */

  useEffect(() => { tellFrame(asking ? step : screen); }, [asking, screen, step]);
  useEffect(() => { middle.current?.scrollTo({ y: 0, animated: false }); }, [screen, step, talking]);
  const question = asking ? ask(step, known, sure.has(keyOf(step, known))) : '', because = asking ? why(step, known) : '';
  const key = `${screen}-${step}-${trail.length}`;
  // For keyboards and screen readers: when an answer takes its button away, focus moves to the new question.
  useEffect(() => {
    if (Platform.OS !== 'web' || (document.activeElement && document.activeElement !== document.body) || !usingKeyboard()) return;
    const heading = document.querySelector<HTMLElement>('[data-testid="onboarding-talk"] [role="heading"]');
    if (heading) heading.style.outline = 'none';
    heading?.setAttribute('tabindex', '-1'); heading?.focus({ preventScroll: true });
  }, [key]);
  const short = size.height < 640, tight = short && large, compact = short || large;
  const segments = useMemo(() => (asking ? sentence(told, slotOf(step), true) : []), [asking, told, step]);
  const story = segments.length ? <Story key="story" segments={segments} active={slotOf(step)} onWord={fix} wordRef={setWord} landing={landing} rows={tight ? 1 : short || large ? 2 : 3} id={key} /> : null;
  // With large text or a small phone the answers need the room: the field joins the page, and only the microphone and Next stay put.
  const understood = text && heard ? <Understood heard={heard} missed={missed(step, text)} waiting={talking && more} /> : null;
  const box = <WordsBox value={text} onChange={onText} placeholder={compact ? 'Or in your own words' : `Or in your own words: ${example(step, known)}`} label="Answer in your own words" testID="talk-input" inputRef={field} />;
  const mic = (
    <Pressable testID="talk-mic" accessibilityRole="button" accessibilityLabel="Answer out loud" onPress={agreed ? startTalking : () => setOpen('mic')}
      style={(state) => [s.mic, { backgroundColor: state.pressed ? c.chipPressed : c.paper, borderColor: c.action }, (state as { focused?: boolean }).focused && focusRing(c)]}><Icon name="mic" size={sp.xxl} color={c.action} /></Pressable>
  );
  const pause = <Btn kind="second" icon={paused ? 'mic' : 'pause'} label={!paused ? 'Pause' : compact ? 'Talk' : 'Carry on talking'} onPress={() => { Keyboard.dismiss(); setEditing(false); setPaused(!paused); }} testID="talk-pause-mic" style={s.fill} />;
  const over = text ? <Btn kind="quiet" label="Start over" onPress={() => { onText(''); setPaused(false); setAgain((n) => n + 1); }} testID="talk-again" /> : null;
  const hint = cue && step === 'name' && !text ? (
    <View style={[s.cue, { backgroundColor: c.chipPressed }]} testID="talk-cue"><View style={s.fill}><T role="strong">You can just talk</T><T role="small">Tap the microphone on any question and say your answer.</T></View><Btn kind="quiet" label="Got it" onPress={() => setCue(false)} testID="talk-cue-ok" /></View>
  ) : null;
  const onLayout = (e: LayoutChangeEvent) => { const { width, height } = e.nativeEvent.layout; if (width && height) setSize({ width, height }); };
  const close = () => setOpen(null);
  const covered = open !== null;
  const signIn = (p: Provider, name: string) => {
    close(); setSignedIn(p);
    if (screen === 'save') { finish(told); return; }
    setTrail((all) => [...all, at]); arrive({ screen: 'ask', step: 'name' }, { ...told, name, nameFrom: name ? p : null });
  };
  const allow = (kinds: readonly (keyof typeof HEALTH)[]) => {
    close();
    const came = Object.fromEntries(kinds.map((k) => [k, HEALTH[k]])) as NonNullable<Told['came']>;
    settle({ ...told, came, ...(came.age && { years: came.age, age: bandOf(came.age) }), ...(came.height && { height: came.height }), ...(came.weight && { weight: came.weight }) });
  };

  return (
    <View ref={root} collapsable={false} testID="onboarding-talk" onLayout={onLayout} style={[s.root, { backgroundColor: c.table }]}>
      <View style={StyleSheet.absoluteFill} aria-hidden={covered || undefined} importantForAccessibility={covered ? 'no-hide-descendants' : 'auto'} accessibilityElementsHidden={covered}>
        <KeyboardAvoidingView style={s.fill} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
          <View style={[s.band, screen === 'welcome' && figure ? s.over : { backgroundColor: asking ? c.tableDeep : c.table }, { paddingTop: insets.top + sp.sm }]}>
            <Header compact={compact} back={screen !== 'welcome' ? back : null} talking={talking} onStop={() => { setTalk(false); setPaused(false); }} left={asking && step !== 'remind' ? toGo(told, sure, step) : null} onLook={() => { setPaused(true); setOpen('look'); }} />
            {tight ? null : story}
          </View>
          {screen === 'welcome' ? <Welcome figure={figure} bottom={insets.bottom} onStart={() => go('account')} onAccount={() => go('signin')} />
            : screen === 'account' ? <AccountScreen bottom={insets.bottom} onPick={(p) => setOpen(p)} onSkip={() => { setTrail((all) => [...all, at]); arrive({ screen: 'ask', step: 'name' }, told); }} />
            : screen === 'signin' ? <SignInScreen onNew={() => go('account')} />
            : screen === 'recap' ? <RecapScreen told={told} onWord={fix} wordRef={setWord} onPlan={() => { lift(); go('plan'); }} />
            : screen === 'plan' ? <PlanScreen told={told} today={today} place={planPlace ?? told.places[0] ?? 'home'} onPlace={setPlanPlace} onSwap={(m) => setTold((t) => ({ ...t, swaps: { ...t.swaps, [m.pattern]: m.id } }))} onCleared={() => setTold((t) => ({ ...t, care: { ...t.care, cleared: true } }))} markRef={setMark} onWord={fix}
                onOn={() => { setTrail((all) => [...all, at]); arrive({ screen: 'ask', step: 'remind' }, told); }} />
            : screen === 'save' ? <SaveScreen told={told} onPick={(p) => setOpen(p)} onOn={() => finish(told)} />
            : (
              <>
                <ScrollView ref={middle} style={s.fill} contentContainerStyle={s.talk} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false} testID={`talk-step-${step}`}>
                  {tight && story ? <View style={[s.inline, { backgroundColor: c.tableDeep }]}>{story}</View> : null}
                  {line ? <T role="strong" color={c.action} testID="talk-reply" accessibilityLiveRegion="polite">{line}</T> : null}
                  {talking ? (
                    <>
                    <TalkMode compact={compact} question={question} why={because} script={script.current.text} run={run} paused={paused || covered} editing={editing} trouble={trouble} answered={ready || !!heard?.answers} onWord={onWord} text={text} onText={onText} onWaiting={setMore}
                      onEditing={(on) => { setEditing(on); setPaused(true); }} example={example(step, known)} inputRef={field} onPreview={() => { setPaused(true); setOpen('mic-states'); }} />
                    {tight ? understood : null}
                    {compact ? over : null}
                    </>
                  ) : (
                    <>
                      <View style={s.asking}>
                        <Spoken key={question} text={question} header testID="talk-question" />
                        {because ? <T color={c.soft} testID="talk-why">{because}</T> : null}
                      </View>
                      <Controls step={step} t={told} look={look} onLook={(l) => { setLook(l); setWords((all) => ({ ...all, [step]: undefined })); }} put={put} onPrivate={() => { if ((step === 'name' && told.noName) || (step !== 'name' && privateNow(step, told))) put(unprivate(step, told)); else setOpen('private'); }} onUrgent={() => setOpen('urgent')} onEnough={() => setOpen('enough')} />
                      <Insight step={step} t={told} />
                      {compact && step !== 'pause' ? <>{hint}<View style={s.row}>{box}</View>{understood}</> : null}
                    </>
                  )}
                </ScrollView>
                <View style={[s.foot, { backgroundColor: c.table, paddingBottom: insets.bottom + sp.sm }]}>
                  <Fade />
                  {talking && !tight ? understood : null}
                  {compact ? null : talking ? <View style={s.row}>{pause}{over}</View> : step === 'pause' ? null : <>{hint}{understood}<View style={s.row}>{box}{mic}</View></>}
                  <View style={s.row}>
                    {!compact ? null : talking ? pause : step === 'pause' ? null : mic}
                    <Btn label="Next" disabled={!ready} hint={ready ? undefined : 'Answer the question first'} onPress={next} testID="talk-next" style={s.fill} />
                  </View>
                </View>
              </>
            )}
        </KeyboardAvoidingView>
        <Flights flights={flights} onDone={(id) => setFlights((all) => all.filter((f) => f.id !== id))} />
      </View>
      {open === 'mic' ? <MicPanel onClose={close} onOk={() => { close(); setAgreed(true); startTalking(); }} /> : null}
      {open === 'mic-states' ? <MicStatesPanel trouble={trouble} onPick={(t) => { setTrouble(t); close(); setPaused(false); onText(''); setAgain((n) => n + 1); }} onClose={close} /> : null}
      {open === 'urgent' ? <UrgentPanel onClose={close} /> : null}
      {open === 'enough' ? <EnoughPanel onClose={close} /> : null}
      {open === 'private' && PRIVATE[step] ? <PrivatePanel about={PRIVATE[step]} onLeave={keepPrivate} onClose={close} /> : null}
      {open === 'health' ? <HealthSheet onAllow={allow} onDeny={() => allow([])} /> : null}
      {open === 'apple' || open === 'google' || open === 'facebook' ? <ProviderPanel provider={open} onClose={close} onDone={(name) => signIn(open, name)} /> : null}
      {open === 'look' ? (
        <Panel title="Comfortable to read?" onClose={() => { setLook(kept); close(); }} testID="talk-look" actions={<Btn label="Keep this" onPress={() => { setKept(look); close(); }} testID="talk-look-keep" />}>
          <LookChoice look={look} onLook={setLook} />
          <T role="small" color={c.soft}>Tap one to see it. Closing this without “Keep this” puts it back. Your phone’s own text size works too.</T>
        </Panel>
      ) : null}
    </View>
  );
}

const privateNow = (step: StepId, t: Told) => (step === 'care' ? t.care.state === 'skipped' : step === 'limits' ? t.limits.state === 'skipped' : (step === 'age' || step === 'height' || step === 'weight') && t[step] === 'private');
const unprivate = (step: StepId, t: Told): Told => (step === 'name' ? { ...t, noName: false } : step === 'care' ? { ...t, care: NOTHING.care } : step === 'limits' ? { ...t, limits: NOTHING.limits } : { ...t, [step]: null });

/** Back, or an obvious way out of talking; how many topics are left; and the size of the words. */
function Header({ compact, back, talking, onStop, left, onLook }: { compact: boolean; back: (() => void) | null; talking: boolean; onStop: () => void; left: number | null; onLook: () => void }) {
  const { c } = useTalk();
  return (
    <View style={s.header}>
      {talking ? <Btn kind="second" icon="x" label={compact ? 'Stop' : 'Stop talking'} onPress={onStop} testID="talk-stop" style={s.shrink} /> : back ? <RoundButton icon="arrow-left" label="Back" onPress={back} testID="talk-back" /> : <View style={s.wordmark}><T role="title" maxFontSizeMultiplier={1.2} testID="talk-wordmark">form</T></View>}
      {left ? (
        <View testID="talk-progress" style={[s.progress, { backgroundColor: c.paper }]} accessible accessibilityRole="progressbar" accessibilityLabel={left === 1 ? 'Last topic' : `${left} topics to go`} accessibilityValue={{ min: 0, max: GROUPS, now: GROUPS - left }}>
          <T role="smallStrong" maxFontSizeMultiplier={1.3} style={s.count}>{left === 1 ? 'Last one' : `${left} to go`}</T>
        </View>
      ) : null}
      <View style={s.fill} />
      <RoundButton text="Aa" label="Text size and look" onPress={onLook} testID="talk-aa" />
    </View>
  );
}

/**
 * A small window onto the sentence. It opens on the part being talked about, with the one before it when both fit, and
 * always from the first word of a sentence. Everything else said is a short scroll away.
 */
function Story({ segments, active, onWord, wordRef, landing, rows, id }: { segments: ReturnType<typeof sentence>; active: Slot | null; onWord: (slot: Slot) => void; wordRef: (slot: Slot, view: View | null) => void; landing: readonly Slot[]; rows: number; id: string }) {
  const line = useSentenceLine(), room = line * rows;
  const [tall, setTall] = useState<number>(line);
  const scroller = useRef<ScrollView>(null), clauses = useRef<Clause[]>([]), top = useRef(0);
  const show = () => {
    // The web reports a line's size, not that it moved, so its place is read afresh there.
    // A new sentence can report itself before the one above it has.
    const all = clauses.current.filter((x) => x !== undefined).map((x) => { const el = Platform.OS === 'web' ? (x.node as HTMLElement | undefined) : undefined; return el?.isConnected ? { slots: x.slots, y: el.offsetTop, height: el.offsetHeight } : { slots: x.slots, y: x.y, height: x.height }; });
    const now = active ? all.findIndex((x) => x.slots.includes(active)) : all.length - 1;
    if (now < 0) return;
    let first = now, height = all[now].height;
    while (first > 0 && all[first - 1].height + height <= room) { first -= 1; height += all[first].height; }
    setTall(Math.min(height, Math.max(room, line * 3)));
    top.current = all[first].y;
    scroller.current?.scrollTo?.({ y: top.current, animated: false });
  };
  useLayoutEffect(() => { scroller.current?.scrollTo?.({ y: top.current, animated: false }); }, [tall]);
  useEffect(show, [active, id, room]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <ScrollView ref={scroller} style={[s.story, { height: tall }]} nestedScrollEnabled showsVerticalScrollIndicator={false} onContentSizeChange={show}>
      <Sentence segments={segments} active={active} onWord={onWord} wordRef={wordRef} landing={landing}
        onClause={(index, clause, total) => { clauses.current = clauses.current.slice(0, total); clauses.current[index] = clause; show(); }} />
    </ScrollView>
  );
}

const s = StyleSheet.create({
  root: { flex: 1, overflow: 'hidden' },
  fill: { flex: 1 },
  shrink: { flexShrink: 1 },
  band: { paddingBottom: sp.sm },
  over: { position: 'absolute', top: 0, left: 0, right: 0, zIndex: 1, pointerEvents: 'box-none' },
  header: { flexDirection: 'row', alignItems: 'center', gap: sp.sm, paddingHorizontal: sp.md, minHeight: L.target },
  progress: { minHeight: L.target - sp.md, borderRadius: L.target / 2, paddingHorizontal: sp.md, justifyContent: 'center' },
  wordmark: { minHeight: L.target, justifyContent: 'center', paddingHorizontal: sp.sm },
  count: { fontVariant: ['tabular-nums'] },
  story: { flexGrow: 0, paddingHorizontal: L.gutter, marginTop: sp.xs },
  inline: { marginHorizontal: -L.gutter, marginTop: -sp.lg, paddingBottom: sp.sm },
  talk: { flexGrow: 1, paddingHorizontal: L.gutter, paddingTop: sp.lg, paddingBottom: sp.xxl, gap: sp.lg },
  asking: { gap: sp.xs },
  foot: { paddingHorizontal: L.gutter, paddingTop: sp.sm, gap: sp.sm + 2 },
  row: { flexDirection: 'row', alignItems: 'center', gap: sp.md },
  cue: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', borderRadius: L.radius.tile, paddingLeft: sp.lg, paddingVertical: sp.sm },
  mic: { width: L.mic, height: L.mic, borderRadius: L.mic / 2, borderWidth: stroke.strong, alignItems: 'center', justifyContent: 'center' },
});
