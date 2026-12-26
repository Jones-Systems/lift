// Onboarding as one conversation across a table. The camera, the coach and the sentence stay for the whole talk; only
// the question changes. One tap answers and moves on. Fictional and local: nothing is saved, sent or recorded.
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { KeyboardAvoidingView, Linking, Platform, Pressable, ScrollView, StyleSheet, TextInput, View, useWindowDimensions, type LayoutChangeEvent } from 'react-native';
import Reanimated, { useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Icon } from '../shared/icons';
import { CoachLab, CoachScene, STAND_DROP, type CoachMood } from './Coach';
import { HeardWords, Listening } from './Listen';
import { MovesLab } from './Moves';
import { DoneScreen, PlanScreen, RecapScreen, SaveScreen, SignInScreen, StartScreen, ConfirmPanel } from './PlanScreens';
import {
  AGES, CARE_AREAS, CLAUSES, DAY_KEYS, DAY_SHORT, EMPTY, EXPERIENCES, GEAR, GOALS, MAX_GOALS, MINUTE_CHOICES, NO_CARE, PLACES, TURNS,
  A_CONDITION, sentence, slotPhrase, sore, toggle, toggleGear, turnAnswered, yours, type Answers, type Care, type DayKey, type SlotId, type TurnId,
} from './model';
import { Answer, AskWhy, Btn, Fade, Panel, RoundButton, T, TalkProvider, focusRing, useTalk, usingKeyboard } from './parts';
import { WHY, ask, missed, placeholder, reply, replyLook } from './replies';
import { Flights, Sentence, Spoken, speakTime, useSentenceLine, type Clause, type Flight } from './Sentence';
import { talkLayout as L, talkMotion as M, talkSpace as sp, talkStroke as stroke, talkType, topicColor, type Look } from './tokens';
import { merge, understand } from './understand';

export const SCREENS = ['welcome', ...TURNS, 'recap', 'plan', 'start', 'save', 'done', 'signin'] as const;
export type ScreenName = (typeof SCREENS)[number];
/** Smaller steps inside a question. They share its place in the count. */
type Step = 'main' | 'gear' | 'check' | 'pause' | 'condition';
type Place = Readonly<{ screen: ScreenName; step: Step }>;

/** The words that share the first line where they land; the rest is written in as they touch down. */
function firstLine(text: string, room: number): string {
  const fit = Math.max(1, Math.floor(room / L.letter));
  let line = '';
  for (const word of text.split(' ')) { if (line && line.length + word.length + 1 > fit) break; line = line ? `${line} ${word}` : word; }
  return line;
}
const isTurn = (screen: ScreenName): screen is TurnId => (TURNS as readonly string[]).includes(screen);
const SLOT_OF: Readonly<Partial<Record<TurnId, SlotId>>> = { goal: 'goal', experience: 'experience', days: 'days', minutes: 'minutes', place: 'place', care: 'care', age: 'age' };

/** What someone has already said when a later screen is opened on its own. */
const SAMPLE: Answers = {
  goals: ['family'], experience: 'returning', days: ['mon', 'wed', 'fri'], minutes: 30, place: 'home', gear: ['chair', 'dumbbells'],
  care: { state: 'some', areas: ['knees'], worsening: 'no' }, age: '60s', name: '', goalWords: null, swaps: {},
};
function answersBefore(screen: ScreenName): Answers {
  if (!isTurn(screen)) return screen === 'welcome' ? EMPTY : SAMPLE;
  const known = TURNS.slice(0, TURNS.indexOf(screen));
  return {
    ...EMPTY, goals: known.includes('goal') ? SAMPLE.goals : [], experience: known.includes('experience') ? SAMPLE.experience : null,
    days: known.includes('days') ? SAMPLE.days : [], minutes: known.includes('minutes') ? SAMPLE.minutes : null,
    place: known.includes('place') ? SAMPLE.place : null, gear: known.includes('place') ? SAMPLE.gear : [],
    care: known.includes('care') ? SAMPLE.care : NO_CARE, age: known.includes('age') ? SAMPLE.age : null, name: '',
  };
}

/** `plan`, `plan-clear`, `goal-listen`, `care-check`, `care-pause`, `place-gear`, `start-move`. */
function parseStart(value: string | undefined): { place: Place; look: Look; listening: boolean; moving: boolean; answers: Answers } {
  const [name, ...rest] = (value ?? '').split('-');
  const screen = (SCREENS as readonly string[]).includes(name) ? (name as ScreenName) : 'welcome';
  const step: Step = rest.includes('gear') ? 'gear' : rest.includes('check') ? 'check' : rest.includes('pause') ? 'pause' : rest.includes('condition') ? 'condition' : 'main';
  let answers = answersBefore(screen);
  if (step === 'gear') answers = { ...answers, place: 'home' };
  if (step === 'check' || step === 'pause') answers = { ...answers, care: { state: 'some', areas: ['knees'], worsening: step === 'pause' ? 'yes' : null } };
  if (step === 'condition') answers = { ...answers, care: { state: 'some', areas: [], worsening: null, condition: 'my heart condition', cleared: null } };
  return { place: { screen, step }, look: rest.includes('clear') ? 'clear' : 'standard', listening: rest.includes('listen'), moving: screen === 'start' && rest.includes('move'), answers };
}

export function OnboardingTalk({ initialScreen }: { initialScreen?: string }) {
  const start = useMemo(() => parseStart(initialScreen), [initialScreen]);
  const [look, setLook] = useState<Look>(start.look);
  if (initialScreen === 'lab-coach') return <CoachLab />;
  if (initialScreen === 'lab-moves') return <MovesLab />;
  return <TalkProvider look={look}><Talk start={start} setLook={setLook} /></TalkProvider>;
}

function tellFrame(screen: string) {
  if (Platform.OS !== 'web' || typeof window === 'undefined' || !window.parent || window.parent === window) return;
  window.parent.postMessage({ type: 'form-preview:screen', screen }, '*');
}

type Origin = { x: number; y: number; w: number; h: number };

function Talk({ start, setLook }: { start: ReturnType<typeof parseStart>; setLook: (look: Look) => void }) {
  const { look, c, large, reduceMotion } = useTalk();
  const insets = useSafeAreaInsets();
  const window = useWindowDimensions();
  const [size, setSize] = useState({ width: Platform.OS === 'web' ? Math.min(402, window.width) : window.width, height: Platform.OS === 'web' ? Math.min(874, window.height) : window.height });
  const [answers, setAnswers] = useState<Answers>(start.answers);
  const [at, setAt] = useState<Place>(start.place);
  const [trail, setTrail] = useState<readonly Place[]>([]);
  /** Set while correcting one word: where to go back to afterwards. */
  const [fixing, setFixing] = useState<{ slot: SlotId; back: Place } | null>(null);
  const [lookChosen, setLookChosen] = useState(start.look === 'clear' || TURNS.indexOf(at.screen as TurnId) > 1 || (!isTurn(at.screen) && at.screen !== 'welcome'));
  const [said, setSaid] = useState('');
  const [listening, setListening] = useState(start.listening);
  const [micAgreed, setMicAgreed] = useState(start.listening);
  const [panel, setPanel] = useState<'why' | 'mic' | 'who' | 'urgent' | 'look' | 'full' | null>(null);
  const [startNote, setStartNote] = useState('');
  const [moving, setMoving] = useState(start.moving);
  const [draft, setDraft] = useState('');
  const [nod, setNod] = useState(0);
  const [glance, setGlance] = useState<{ x: number; y: number } | null>(null);
  const [practised, setPractised] = useState(0);

  const root = useRef<View>(null);
  const wordViews = useRef(new Map<SlotId, View>());
  const pending = useRef<{ slot: SlotId; origin: Origin }[]>([]);
  const [landing, setLanding] = useState<readonly SlotId[]>([]);
  const [flights, setFlights] = useState<readonly Flight[]>([]);
  const flightId = useRef(0);
  const input = useRef<TextInput>(null);
  const middle = useRef<ScrollView>(null);
  const story = useRef<ScrollView>(null);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  const later = (ms: number, run: () => void) => { timers.current.push(setTimeout(run, ms)); };
  useEffect(() => () => timers.current.forEach(clearTimeout), []);

  const { screen, step } = at;
  const turn = isTurn(screen) ? screen : null;
  useEffect(() => { tellFrame(moving && screen === 'start' ? 'start-move' : step === 'main' ? screen : `${screen}-${step}`); }, [screen, step, moving]);
  useEffect(() => { middle.current?.scrollTo({ y: 0, animated: false }); }, [screen, step, listening]);

  /* ---------------- words in flight ---------------- */

  const measure = (view: View | null, then: (o: Origin) => void) => {
    if (!view || !root.current || reduceMotion) return;
    if (Platform.OS === 'web') {
      // Read now: a tapped answer leaves with its question, before a deferred measurement could find it.
      const base = (root.current as unknown as HTMLElement).getBoundingClientRect?.();
      const box = (view as unknown as HTMLElement).getBoundingClientRect?.();
      if (base && box && box.width > 0) then({ x: box.left - base.left, y: box.top - base.top, w: box.width, h: box.height });
      return;
    }
    root.current.measureInWindow((rx, ry) => view.measureInWindow((x, y, w, h) => { if (Number.isFinite(x) && w > 0) then({ x: x - rx, y: y - ry, w, h }); }));
  };
  const launch = (slots: readonly SlotId[], from: View | null) => {
    if (reduceMotion || !from || !slots.length) return;
    setLanding(slots);
    measure(from, (origin) => { pending.current = slots.map((slot, i) => ({ slot, origin: { ...origin, x: origin.x + i * 14, y: origin.y + i * 6 } })); });
  };
  useLayoutEffect(() => {
    if (!landing.length) return;
    const frame = requestAnimationFrame(() => {
      const waiting = pending.current;
      pending.current = [];
      waiting.forEach(({ slot, origin }) => {
        const text = slotPhrase(slot, answers);
        const target = wordViews.current.get(slot);
        if (!text || !target) return;
        const drift = slide.value;
        measure(target, (seen) => {
          const to = { ...seen, y: seen.y - drift }; // where the word rests once the camera has settled
          const id = (flightId.current += 1);
          setFlights((all) => [...all, { id, slot, text: firstLine(text, size.width - L.gutter - seen.x), from: { ...origin, x: Math.max(8, Math.min(origin.x, size.width - 120)) }, to }]);
        });
      });
      later(M.flight + 120, () => setLanding([]));
    });
    return () => cancelAnimationFrame(frame);
    // Runs when a new answer has been laid out; the measured positions are read from refs.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [landing]);

  // The plan is made of what was said: each word leaves the sentence and lands beside the movement it shaped.
  const lifting = useRef(new Map<SlotId, Origin>());
  const marks = useRef(new Map<string, { slot: SlotId; text: string; view: View }>());
  const setMark = useCallback((key: string, slot: SlotId, text: string, view: View | null) => { if (view) marks.current.set(key, { slot, text, view }); else marks.current.delete(key); }, []);
  const liftWords = () => { lifting.current.clear(); wordViews.current.forEach((view, slot) => measure(view, (o) => { if (o.y > 0 && o.y < size.height) lifting.current.set(slot, o); })); };
  useLayoutEffect(() => {
    if (screen !== 'plan' || !lifting.current.size) return undefined;
    const frame = requestAnimationFrame(() => {
      const drift = slide.value;
      let n = 0;
      marks.current.forEach(({ slot, text, view }) => {
        const from = lifting.current.get(slot);
        if (!from || slot === 'days' || n > 1) return;
        measure(view, (seen) => {
          const y = seen.y - drift + M.drop; // rows are still settling onto the table
          if (y > size.height - L.gutter * 5) return;
          const id = (flightId.current += 1);
          const wait = n * M.planStep;
          n += 1;
          setFlights((all) => [...all, { id, slot, text, wait, from: { ...from, x: Math.min(from.x, size.width - L.gutter * 6) }, to: { x: seen.x, y, h: seen.h } }]);
        });
      });
      lifting.current.clear();
    });
    return () => cancelAnimationFrame(frame);
    // Runs once as the plan is laid out.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [screen]);

  /* ---------------- moving through the talk ---------------- */

  const go = (next: Place) => { setTrail((t) => [...t, at]); setAt(next); setListening(false); setDraft(''); };
  /** The first thing still unknown. Anything already said, in whatever order, is never asked again. */
  const nextTurn = (a: Answers, chosen: boolean): Place => {
    const next = TURNS.find((t) => !turnAnswered(t, a, chosen ? 'chosen' : null));
    return next ? nextStep(next, a) : { screen: 'recap', step: 'main' };
  };
  const acknowledge = (from: { x: number; y: number }) => {
    setNod((n) => n + 1);
    setGlance(from);
    later(520, () => setGlance(null));
  };
  /** What was known before a question that takes several taps, so the reply covers all of them. */
  const before = useRef<Answers | null>(null);
  /** Takes an answer: the words fly, the coach nods and asks the next thing, all in the same moment. */
  const settle = (next: Answers, slots: readonly SlotId[], from: View | null, options: { stay?: boolean; chosen?: boolean; line?: string; note?: string } = {}) => {
    const chosen = options.chosen ?? lookChosen;
    // While several things can be chosen the coach waits; the reply comes with the next question.
    if (turn) setSaid(options.stay ? '' : options.line ?? options.note ?? reply(turn, before.current ?? answers, next));
    if (!options.stay) before.current = null; else before.current ??= answers;
    launch(slots, from);
    setAnswers(next);
    acknowledge({ x: 0, y: 1 });
    if (options.stay) return;
    // Something new, severe or getting worse comes first, however and whenever it was said.
    const { worsening } = next.care;
    if ((worsening === 'yes' || worsening === 'unsure') && worsening !== answers.care.worsening) { setSaid(''); go({ screen: 'care', step: 'pause' }); return; }
    if (fixing) {
      if (turn && !turnAnswered(turn, next, 'chosen')) { setAt(nextStep(turn, next)); return; }
      setAt(fixing.back); setFixing(null); setListening(false); setDraft('');
      return;
    }
    go(turn && !turnAnswered(turn, next, chosen ? 'chosen' : null) ? nextStep(turn, next) : nextTurn(next, chosen));
  };
  const nextStep = (t: TurnId, a: Answers): Place => (t === 'place' && a.place ? { screen: 'place', step: 'gear' } : t === 'care' && a.care.areas.length && a.care.worsening === null ? { screen: 'care', step: 'check' } : t === 'care' && a.care.condition && typeof a.care.cleared !== 'boolean' ? { screen: 'care', step: 'condition' } : { screen: t, step: 'main' });

  const back = () => {
    if (listening) { setListening(false); return; }
    if (moving && screen === 'start') { setMoving(false); return; }
    if (fixing) { setAt(fixing.back); setFixing(null); return; }
    const previous = trail[trail.length - 1];
    setSaid('');
    if (previous) { setTrail((t) => t.slice(0, -1)); setAt(previous); return; }
    const i = SCREENS.indexOf(screen);
    setAt({ screen: screen === 'signin' ? 'welcome' : SCREENS[Math.max(0, i - 1)], step: 'main' });
  };
  const fix = (slot: SlotId) => {
    if (fixing?.slot === slot) return;
    const clause = CLAUSES.find((x) => x.slot === slot);
    if (!clause) return;
    setSaid('');
    setListening(false);
    setFixing({ slot, back: fixing?.back ?? at });
    setAt({ screen: clause.turn, step: slot === 'gear' ? 'gear' : 'main' });
  };

  /** Something said or typed, on any question. */
  const hear = (text: string, from: View | null) => {
    if (!turn || !text.trim()) return;
    const heard = understand(text, turn, answers);
    // Urgent advice opens at once; anything sore that was named is still kept.
    if (heard.urgent) { if (heard.slots.length) setAnswers(merge(answers, heard)); setDraft(''); setListening(false); setPanel('urgent'); return; }
    if (heard.look) { setLook(heard.look); if (turn === 'look') { setLookChosen(true); settle(answers, [], from, { chosen: true, line: replyLook(heard.look) }); return; } setLookChosen(true); }
    if (heard.asksWhy) { setPanel('why'); return; }
    if (heard.skip && (turn === 'care' || turn === 'age')) { skip(from); return; }
    if (!heard.slots.length) {
      if (!heard.look) setSaid(missed(turn, text));
      setListening(false);
      return;
    }
    setDraft('');
    const next = merge(answers, heard);
    settle(next, heard.slots.filter((slot) => slotPhrase(slot, next) !== slotPhrase(slot, answers)), from, { note: heard.note });
  };
  const skip = (from: View | null) => {
    // Skipping a follow-up never forgets what was already named: it is treated as not sure, or as not agreed yet.
    if (turn === 'care' && step === 'condition') { settle({ ...answers, care: { ...answers.care, cleared: false } }, [], from); return; }
    if (turn === 'care' && answers.care.areas.length && step !== 'main') { settle({ ...answers, care: { ...answers.care, worsening: 'unsure' } }, [], from); return; }
    if (turn === 'care') settle({ ...answers, care: { state: 'skipped', areas: [], worsening: null } }, ['care'], from);
    if (turn === 'age') settle({ ...answers, age: 'private' }, ['age'], from);
  };
  const startListening = () => { if (micAgreed) { setSaid(''); setListening(true); } else setPanel('mic'); };

  /* ---------------- the shot ---------------- */

  const line = useSentenceLine();
  const short = size.height < 640;
  const tight = short || large;
  /** The coach has got up to do a movement with you. */
  const up = moving && screen === 'start';
  const share = (() => {
    if (screen === 'welcome') return short ? 0.32 : large ? 0.42 : L.horizon.welcome;
    if (up) return large ? L.horizon.floorLarge : short ? L.horizon.floorShort : L.horizon.floor;
    if (!isTurn(screen)) return AFTER[screen] * (tight ? (screen === 'plan' || screen === 'done' ? 0.7 : 0.8) : 1);
    if (step === 'pause' || step === 'condition') return tight ? L.horizon.near : L.horizon.short;
    if (large) return short ? L.horizon.strip : L.horizon.near;
    if (short) return step === 'main' && screen !== 'days' ? L.horizon.small : L.horizon.near;
    if (listening) return L.horizon.listen;
    return step === 'main' ? L.shot[screen] : L.horizon.talk;
  })();
  const horizon = Math.round(size.height * share);
  const slide = useSharedValue(0);
  const lastHorizon = useRef(horizon);
  useLayoutEffect(() => {
    const delta = lastHorizon.current - horizon;
    lastHorizon.current = horizon;
    if (!delta || reduceMotion) { slide.value = 0; return; }
    slide.value = delta;
    slide.value = withSpring(0, M.camera);
  }, [horizon, slide, reduceMotion]);
  const contentStyle = useAnimatedStyle(() => ({ transform: [{ translateY: slide.value }] }));

  // Asked once, on arrival: the coach never rewords a question while someone is still answering it.
  const asked = useRef({ key: '', text: '' });
  const askKey = `${screen}-${step}-${fixing?.slot ?? ''}-${trail.length}`;
  if (asked.current.key !== askKey) asked.current = { key: askKey, text: turn ? (fixing && (step === 'main' || (step === 'gear' && fixing.slot === 'gear')) ? fixLine(fixing.slot) : stepLine(turn, step, answers)) : '' };
  const question = asked.current.text;
  // For keyboards and screen readers: when an answer takes its button away, focus moves to the new question.
  useEffect(() => {
    if (Platform.OS !== 'web' || (document.activeElement && document.activeElement !== document.body)) return;
    if (!usingKeyboard()) return;
    const heading = document.querySelector<HTMLElement>('[data-testid="onboarding-talk"] [role="heading"]');
    if (heading) heading.style.outline = 'none';
    heading?.setAttribute('tabindex', '-1');
    heading?.focus({ preventScroll: true });
  }, [askKey]);
  // Attentive throughout; pleased only when the plan is there. Nothing about health is ever met with a grin.
  const mood: CoachMood = turn === 'care' ? 'caring' : listening || draft ? 'listening' : screen === 'plan' ? 'delighted' : 'warm';
  const answered = TURNS.filter((t) => turnAnswered(t, answers, lookChosen ? 'chosen' : null)).length;
  const activeSlot: SlotId | null = !turn || turn === 'look' ? null : fixing ? fixing.slot : step === 'gear' ? 'gear' : SLOT_OF[turn] ?? null;
  const segments = useMemo(() => sentence(answers, activeSlot), [answers, activeSlot]);
  // A small window onto the sentence. It opens on the part being talked about, with the one before it when both fit, and
  // always from the first word of a sentence. Everything else said is a short scroll away.
  const storyRoom = line * (short ? 2 : 3);
  const [storyTall, setStoryTall] = useState<number>(line);
  const clauses = useRef<Clause[]>([]);
  const showClause = () => {
    // The web reports a line's size, not that it moved, so its place is read afresh there.
    const all = clauses.current.map((x) => {
      const el = Platform.OS === 'web' ? (x.node as HTMLElement | undefined) : undefined;
      return el?.isConnected ? { slots: x.slots, y: el.offsetTop, height: el.offsetHeight } : { slots: x.slots, y: x.y, height: x.height };
    });
    const at = activeSlot ? all.findIndex((x) => x.slots.includes(activeSlot)) : all.length - 1;
    if (at < 0) return;
    const before = all[at - 1];
    const pair = before && before.height + all[at].height <= storyRoom;
    setStoryTall(all[at].height + (pair ? before.height : 0)); // never cuts the part being asked about
    storyTop.current = pair ? before.y : all[at].y;
    story.current?.scrollTo?.({ y: storyTop.current, animated: false });
  };
  const storyTop = useRef(0);
  useLayoutEffect(() => { story.current?.scrollTo?.({ y: storyTop.current, animated: false }); }, [storyTall]);
  useEffect(showClause, [activeSlot, askKey, storyRoom]); // eslint-disable-line react-hooks/exhaustive-deps
  const typed = useMemo(() => (turn && draft.trim() ? understand(draft, turn, answers) : null), [draft, turn, answers]);
  const setWord = useCallback((slot: SlotId, view: View | null) => { if (view) wordViews.current.set(slot, view); else wordViews.current.delete(slot); }, []);
  const onLayout = (e: LayoutChangeEvent) => { const { width, height } = e.nativeEvent.layout; if (width && height) setSize({ width, height }); };
  const restart = () => { setMoving(false); setStartNote(''); setAnswers(EMPTY); setTrail([]); setFixing(null); setSaid(''); setPractised(0); setLookChosen(false); setAt({ screen: 'welcome', step: 'main' }); };
  const covered = panel !== null;

  const onward = (from: View | null) => {
    if (turn && !turnAnswered(turn, answers, 'chosen')) { go(nextStep(turn, answers)); return; }
    settle(answers, [], from, step === 'pause' ? { line: 'Thank you for telling me.' } : {});
  };
  const options = turn && !listening ? (
    <TurnOptions turn={turn} step={step} answers={answers} fixing={!!fixing} look={look}
      onLook={(next, from) => { setLook(next); setLookChosen(true); settle(answers, [], from, { chosen: true, line: replyLook(next) }); }}
      onAnswer={(next, slots, from, stay) => settle(next, slots, from, { stay })}
      onOn={onward}
      onSkip={skip} onUrgent={() => setPanel('urgent')} />
  ) : null;

  // The way on never scrolls out of sight: it sits in the bottom bar whenever there is an answer to go on with.
  const finish = ((): Finish | null => {
    if (!turn) return null;
    const on = (label: string, testID: string, keep = false): Finish => ({ label, testID, keep, onPress: (from) => onward(from) });
    if (step === 'gear') return answers.gear.length ? on('Continue', 'talk-done') : null;
    if (step !== 'main') return null;
    if (turn === 'days') return answers.days.length ? on('Continue', 'talk-done') : null;
    if (turn === 'care') return answers.care.state === 'some' ? on('Continue', 'talk-done') : null;
    if (fixing) return turn === 'goal' && answers.goals.length ? on('Continue', 'talk-done') : null;
    const known = turn === 'place' ? answers.place !== null : turn !== 'look' && turnAnswered(turn, answers, null);
    return known ? on('Keep this answer', 'talk-keep', true) : null;
  })();

  return (
    <View ref={root} collapsable={false} testID="onboarding-talk" onLayout={onLayout} style={[s.root, { backgroundColor: c.table }]}>
      <View style={StyleSheet.absoluteFill} aria-hidden={covered || undefined} importantForAccessibility={covered ? 'no-hide-descendants' : 'auto'} accessibilityElementsHidden={covered}>
        <CoachScene width={size.width} height={size.height} horizon={horizon} mood={mood} speakKey={`${screen}-${step}-${said}`} speakMs={speakTime(`${said} ${question}`) + 500}
          nodKey={nod} gaze={listening ? null : glance ?? (draft ? { x: 0, y: 1 } : null)} waving={screen === 'welcome' || screen === 'done'} away={up} look={look} reduceMotion={reduceMotion} />
        <Header canGoBack={screen !== 'welcome' && screen !== 'done'} onBack={back} left={turn ? TURNS.length - answered : null} top={insets.top} small={short || large}
          onLook={() => setPanel('look')} />
        <Reanimated.View style={[s.content, { top: horizon }, contentStyle]}>
          <KeyboardAvoidingView style={s.fill} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
            {screen === 'welcome' ? (
              <Welcome onStart={() => go({ screen: 'goal', step: 'main' })} onAccount={() => go({ screen: 'signin', step: 'main' })} onWho={() => setPanel('who')} />
            ) : turn ? (
              <>
                <ScrollView ref={middle} style={s.fill} contentContainerStyle={s.talk} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false} testID={`talk-turn-${turn}`}>
                  {!listening ? (
                    <View style={s.asking}>
                      {said ? <T role="strong" color={c.action} testID="talk-reply" accessibilityLiveRegion="polite">{said}</T> : null}
                      <View style={s.askRow}>
                        <View style={s.fill}><Spoken key={question} text={question} header testID="talk-question" /></View>
                        <AskWhy label={`Why does the coach ask this?`} onPress={() => setPanel('why')} testID="talk-why" />
                      </View>
                    </View>
                  ) : null}
                  {listening
                    ? <Listening turn={turn} answers={answers} onUse={(text) => hear(text, input.current as unknown as View)} onType={(text) => { setListening(false); setDraft(text); later(60, () => input.current?.focus()); }} />
                    : null}
                  {!listening && segments.length && step !== 'pause' && step !== 'condition' ? (
                    <ScrollView ref={story} style={[s.story, { height: storyTall }]} nestedScrollEnabled showsVerticalScrollIndicator={false} onContentSizeChange={showClause}>
                      <View style={s.storyPad}><Sentence segments={segments} active={activeSlot} onWord={fix} wordRef={setWord} landing={landing}
                        onClause={(index, clause, total) => { clauses.current = clauses.current.slice(0, total); clauses.current[index] = clause; showClause(); }} /></View>
                    </ScrollView>
                  ) : null}
                  {options}
                </ScrollView>
                {!listening && step !== 'pause' && step !== 'condition' ? (
                  <Composer finish={finish} stacked={!!finish?.keep && !short} ref={input} draft={draft} setDraft={setDraft} placeholder={step === 'check' ? 'No, it’s an old one' : step === 'gear' ? 'Dumbbells and a chair' : placeholder(turn)} onMic={startListening} bottom={insets.bottom}
                    onSend={() => hear(draft, input.current as unknown as View)} preview={typed ? <HeardWords heard={typed} answers={answers} /> : null} />
                ) : null}
              </>
            ) : screen === 'signin' ? (
              <SignInScreen onNew={() => { setTrail([]); setAt({ screen: 'goal', step: 'main' }); }} />
            ) : screen === 'recap' ? (
              <RecapScreen answers={answers} onWord={fix} setAnswers={setAnswers} wordRef={setWord} onPlan={() => { liftWords(); setSaid(''); go({ screen: 'plan', step: 'main' }); }} />
            ) : screen === 'plan' ? (
              <PlanScreen small={short} onSwap={(move) => setAnswers((all) => ({ ...all, swaps: { ...all.swaps, [move.pattern]: move.id } }))} answers={answers} markRef={setMark} onWord={fix} onOn={() => go({ screen: 'start', step: 'main' })} width={size.width} />
            ) : screen === 'start' ? (
              <StartScreen brief={short || large} answers={answers} practised={practised} setPractised={setPractised} onFull={() => setPanel('full')} note={startNote} moving={moving} onMove={() => setMoving(true)} onCleared={() => setAnswers((all) => ({ ...all, care: { ...all.care, cleared: true } }))} onOn={() => go({ screen: 'save', step: 'main' })} stage={Math.min(L.stage, size.width * 0.8, (horizon + STAND_DROP - L.headroom) / L.feet.standing)} />
            ) : screen === 'save' ? (
              <SaveScreen answers={answers} onOn={() => go({ screen: 'done', step: 'main' })} />
            ) : (
              <DoneScreen few={short || large} answers={answers} practised={practised} onAgain={restart} onPlan={() => setAt({ screen: 'plan', step: 'main' })} />
            )}
          </KeyboardAvoidingView>
        </Reanimated.View>
        <Flights flights={flights} onDone={(id) => setFlights((all) => all.filter((f) => f.id !== id))} />
      </View>
      {panel === 'why' && turn ? <WhyPanel turn={turn} onClose={() => setPanel(null)} /> : null}
      {panel === 'who' ? (
        <Panel title="Who are you talking to?" onClose={() => setPanel(null)} testID="talk-who">
          <T>Your coach is part of the form app, not a person and not a clinician. It listens for what you want, how much time you have and what to be careful with, and turns that into a plan you can change.</T>
          <T>In this preview the replies are samples, and nothing leaves this screen.</T>
        </Panel>
      ) : null}
      {panel === 'mic' ? (
        <Panel title="Answer out loud?" onClose={() => setPanel(null)} testID="talk-mic-consent"
          actions={<><Btn label="OK, listen" icon="mic" onPress={() => { setPanel(null); setMicAgreed(true); setSaid(''); setListening(true); }} testID="talk-mic-ok" /><Btn kind="quiet" label="I’d rather type or tap" onPress={() => setPanel(null)} testID="talk-mic-no" /></>}>
          <T>Your phone will ask to use the microphone and speech recognition. When available, your words become text right on your device.</T>
          <T>The form app doesn’t make an audio file or upload audio here. You check the words before I use them.</T>
        </Panel>
      ) : null}
      {panel === 'look' ? (
        <Panel title="Comfortable to read?" onClose={() => setPanel(null)} testID="talk-look">
          <LookChoice look={look} onLook={(next) => { setLook(next); setLookChosen(true); }} />
          <T role="small" color={c.soft}>Your phone’s own text size works too. You can change this any time.</T>
        </Panel>
      ) : null}
      {panel === 'full' ? (
        <ConfirmPanel answers={answers} onClose={() => setPanel(null)} onStart={() => { setPanel(null); setStartNote('In the app your workout opens now. This preview stops here.'); }} />
      ) : null}
      {panel === 'urgent' ? <UrgentPanel onClose={() => setPanel(null)} /> : null}
    </View>
  );
}

/** Share of the screen the coach keeps once the questions are over. */
const AFTER = { recap: 0.24, plan: L.horizon.plan, start: 0.3, save: 0.46, done: 0.42, signin: 0.5 } as const;

function stepLine(turn: TurnId, step: Step, a: Answers): string {
  if (step === 'gear') return ask('place', a);
  if (step === 'pause') return 'Let’s get that checked first.';
  if (step === 'condition') return 'Has your doctor or nurse agreed to you exercising?';
  return ask(turn, a);
}
function fixLine(slot: SlotId): string {
  switch (slot) {
    case 'goal': return 'What do you want strength for?';
    case 'experience': return 'How much have you done lately?';
    case 'days': return 'Which days suit you?';
    case 'minutes': return 'How long is comfortable?';
    case 'place': return 'Where will you train?';
    case 'gear': return 'What have you got to work with?';
    case 'care': return 'What should we be careful with?';
    case 'age': return 'What age should I plan for?';
  }
}

/* ---------------- header ---------------- */

function Header({ canGoBack, onBack, left, top, small, onLook }: { small: boolean; canGoBack: boolean; onBack: () => void; /** Questions still to come. It only ever goes down. */ left: number | null; top: number; onLook: () => void }) {
  const { c } = useTalk();
  const total = TURNS.length;
  return (
    <View style={[s.header, { paddingTop: top + sp.sm }]}>
      {canGoBack ? <RoundButton icon="arrow-left" label="Back" onPress={onBack} testID="talk-back" /> : null}
      {canGoBack && left ? (
        <View testID="talk-progress" style={[s.progress, { backgroundColor: c.paper }]} accessible accessibilityRole="progressbar" accessibilityLabel={left === 1 ? 'Last question' : `${left} questions to go`}
          accessibilityValue={{ min: 0, max: total, now: total - left }}>
          <T role="smallStrong" maxFontSizeMultiplier={1.3} style={s.count}>{left === 1 ? 'Last one' : `${left} to go`}</T>
        </View>
      ) : !canGoBack ? <View style={[s.wordmark, small && { backgroundColor: c.paper }]}><T role="title" color={c.ink} maxFontSizeMultiplier={1.2} testID="talk-wordmark">form</T></View> : null}
      <View style={s.fill} />
      <RoundButton text="Aa" label="Text size and look" onPress={onLook} testID="talk-aa" />
    </View>
  );
}

/* ---------------- welcome ---------------- */

function Welcome({ onStart, onAccount, onWho }: { onStart: () => void; onAccount: () => void; onWho: () => void }) {
  return (
    <ScrollView style={s.fill} contentContainerStyle={s.welcome} showsVerticalScrollIndicator={false} testID="talk-welcome">
      <View style={s.askRow}>
        <View style={s.fill}><Spoken text="Let’s talk about what you need." role="hero" header /></View>
        <AskWhy label="Who are you talking to?" onPress={onWho} testID="talk-who-open" />
      </View>
      <T>I’m your form coach. I’ll ask a few questions, then build your first plan from your answers.</T>
      <View style={s.fill} />
      <Btn label="Begin" onPress={onStart} testID="talk-start" />
      <Btn kind="quiet" label="I already have an account" onPress={onAccount} testID="talk-account" />
    </ScrollView>
  );
}

/* ---------------- answers for each question ---------------- */

type OptionsProps = {
  turn: TurnId; step: Step; answers: Answers; fixing: boolean; look: Look;
  onLook: (look: Look, from: View | null) => void;
  onAnswer: (next: Answers, slots: readonly SlotId[], from: View | null, stay?: boolean) => void;
  onOn: (from: View | null) => void; onSkip: (from: View | null) => void; onUrgent: () => void;
};

function TurnOptions({ turn, step, answers: a, fixing, look, onLook, onAnswer, onOn, onSkip, onUrgent }: OptionsProps) {
  const { c } = useTalk();
  const doneRef = useRef<View>(null);
  switch (turn) {
    case 'goal':
      return (
        <>
          <View style={s.answers}>
            {GOALS.map((g, i) => {
              const on = a.goals.includes(g.id);
              return <Answer key={g.id} index={i} label={g.say} on={on} multi={fixing} tint={topicColor.goal} testID={`talk-goal-${g.id}`} onPress={(from) => fixing
                ? onAnswer({ ...a, goalWords: null, goals: on ? a.goals.filter((x) => x !== g.id) : [...a.goals, g.id].slice(-MAX_GOALS) }, on ? [] : ['goal'], from, true)
                : onAnswer({ ...a, goalWords: null, goals: [g.id] }, ['goal'], from)} />;
            })}
          </View>
        </>
      );
    case 'look': return <LookChoice look={look} onLook={onLook} />;
    case 'experience':
      return (
        <>
          <View style={s.answers}>{EXPERIENCES.map((o, i) => <Answer key={o.id} index={i} label={o.say} on={a.experience === o.id} tint={topicColor.experience} testID={`talk-experience-${o.id}`} onPress={(from) => onAnswer({ ...a, experience: o.id }, ['experience'], from)} />)}</View>
        </>
      );
    case 'days': return <DayAnswers a={a} onAnswer={onAnswer} />;
    case 'minutes':
      return (
        <>
          <View style={s.answers}>{MINUTE_CHOICES.map((o, i) => <Answer key={o.id} index={i} label={o.say} on={a.minutes === o.id} tint={topicColor.minutes} testID={`talk-minutes-${o.id}`} onPress={(from) => onAnswer({ ...a, minutes: o.id }, ['minutes'], from)} />)}</View>
        </>
      );
    case 'place':
      return step === 'gear' ? (
        <>
          <View style={s.answers}>
            {GEAR.map((g, i) => {
              const on = a.gear.includes(g.id);
              const next = { ...a, gear: toggleGear(a.gear, g.id) };
              return <Answer key={g.id} index={i} label={g.say} on={on} multi={g.id !== 'none'} tint={topicColor.gear} testID={`talk-gear-${g.id}`} onPress={(from) => onAnswer(next, on ? [] : ['gear'], from, g.id !== 'none' || on)} />;
            })}
          </View>
        </>
      ) : (
        <>
          <View style={s.answers}>{PLACES.map((o, i) => <Answer key={o.id} index={i} label={o.say} on={a.place === o.id} tint={topicColor.place} testID={`talk-place-${o.id}`} onPress={(from) => onAnswer({ ...a, place: o.id, gear: o.id === 'gym' ? [] : a.gear }, ['place'], from)} />)}</View>
        </>
      );
    case 'care': {
      const setCare = (care: Care, slots: readonly SlotId[], from: View | null, stay?: boolean) => onAnswer({ ...a, care }, slots, from, stay);
      if (step === 'pause') {
        return (
          <>
            <View style={[s.caution, { backgroundColor: c.carefulFill }]} accessibilityLiveRegion="polite">
              <T role="strong" color={c.carefulInk}>{`New, severe or worsening pain should be checked by a clinician before you train it. Until then, skip movements that load ${sore(a.care.areas)}.`}</T>
            </View>
            <T>I’ve left those out of your first plan. Tell me once you’ve been seen and we’ll bring them back.</T>
            <View ref={doneRef} collapsable={false}><Btn label="Carry on" onPress={() => onOn(doneRef.current)} testID="talk-pause-on" /></View>
            <Btn kind="quiet" label="When to get urgent care" onPress={onUrgent} testID="talk-urgent-open" />
          </>
        );
      }
      if (step === 'condition') {
        const say = (cleared: boolean, from: View | null) => setCare({ ...a.care, cleared }, [], from);
        return (
          <>
            <T>{`You mentioned ${yours(a.care.condition ?? A_CONDITION)}. I’m not a clinician, so I can’t tell you whether to start. They can.`}</T>
            <View style={s.answers}>
              <Answer index={0} label="Yes, they’ve agreed" tint={topicColor.care} on={a.care.cleared === true} testID="talk-cleared-yes" onPress={(from) => say(true, from)} />
              <Answer index={1} label="Not yet, I’ll ask" tint={topicColor.care} on={a.care.cleared === false} testID="talk-cleared-no" onPress={(from) => say(false, from)} />
            </View>
            <T role="small" color={c.soft}>Either way, your first plan uses no weights. You can see it now and start once they agree.</T>
            <Btn kind="quiet" label="When to get urgent care" onPress={onUrgent} testID="talk-urgent-open" />
          </>
        );
      }
      if (step === 'check') {
        const say = (worsening: Care['worsening'], from: View | null) => {
          setCare({ ...a.care, worsening }, [], from);
        };
        return (
          <View style={s.answers}>
            <Answer index={0} label="No, it’s been like this a while" tint={topicColor.care} on={a.care.worsening === 'no'} testID="talk-check-no" onPress={(from) => say('no', from)} />
            <Answer index={1} label="Yes" tint={topicColor.care} on={a.care.worsening === 'yes'} testID="talk-check-yes" onPress={(from) => say('yes', from)} />
            <Answer index={2} label="Not sure" tint={topicColor.care} on={a.care.worsening === 'unsure'} testID="talk-check-unsure" onPress={(from) => say('unsure', from)} />
          </View>
        );
      }
      return (
        <>
          <View style={s.answers}>
            <Answer index={0} label="Nothing right now" on={a.care.state === 'none'} tint={topicColor.care} testID="talk-care-none" onPress={(from) => setCare({ state: 'none', areas: [], worsening: null }, ['care'], from)} />
            <Answer index={1} label="A health condition" on={!!a.care.condition} multi tint={topicColor.care} testID="talk-care-condition"
              onPress={(from) => setCare({ ...a.care, state: a.care.areas.length || !a.care.condition ? 'some' : 'unasked', condition: a.care.condition ? null : A_CONDITION, cleared: null }, a.care.condition ? [] : ['care'], from, true)} />
            {CARE_AREAS.map((o, i) => {
              const on = a.care.areas.includes(o.id);
              const areas = toggle(a.care.areas, o.id);
              return <Answer key={o.id} index={i + 2} label={o.say} on={on} multi tint={topicColor.care} testID={`talk-care-${o.id}`}
                onPress={(from) => setCare({ ...a.care, state: areas.length || a.care.condition ? 'some' : 'unasked', areas, worsening: null }, on ? [] : ['care'], from, true)} />;
            })}
            <Answer index={11} plain label="I’d rather not say" on={a.care.state === 'skipped'} tint={topicColor.care} testID="talk-skip" onPress={onSkip} />
          </View>
          <T role="small" color={c.soft}>Not a diagnosis. It only helps me choose which movements suit you.</T>
        </>
      );
    }
    case 'age':
      return (
        <>
          <View style={s.answers}>{AGES.map((o, i) => <Answer key={o.id} index={i} label={o.say} on={a.age === o.id} tint={topicColor.age} testID={`talk-age-${o.id}`} onPress={(from) => onAnswer({ ...a, age: o.id }, ['age'], from)} />)}
            <Answer index={6} plain label="I’d rather not say" on={a.age === 'private'} tint={topicColor.age} testID="talk-skip" onPress={onSkip} />
          </View>
          <T role="small" color={c.soft}>Only for your warm-up and rests. I don’t need your weight or height.</T>
        </>
      );
  }
}

const DAY_SETS: readonly { label: string; days: readonly DayKey[]; id: string }[] = [
  { id: 'three', label: 'Choose three for me', days: ['mon', 'wed', 'fri'] },
  { id: 'two', label: 'Two to start', days: ['tue', 'fri'] },
];
function DayAnswers({ a, onAnswer }: { a: Answers; onAnswer: OptionsProps['onAnswer'] }) {
  const { scale } = useTalk();
  const [room, setRoom] = useState<number>(L.frame);
  // Seven across when every name has room; otherwise four and three, so none is squeezed.
  const seven = room >= L.dayRoom * scale;
  return (
    <>
      <View style={s.dayRow} onLayout={(e) => setRoom(e.nativeEvent.layout.width)}>
        {DAY_KEYS.map((d, i) => {
          const on = a.days.includes(d);
          return (
            <View key={d} style={[s.dayCell, !seven && (scale > 1.6 ? s.dayThird : s.dayQuarter)]}>
              <Answer index={i} label={DAY_SHORT[d]} on={on} multi round tint={topicColor.days} testID={`talk-day-${d}`}
                onPress={(from) => onAnswer({ ...a, days: DAY_KEYS.filter((x) => (x === d ? !on : a.days.includes(x))) }, on ? [] : ['days'], from, true)} />
            </View>
          );
        })}
      </View>
      {a.days.length ? null : (
        <View style={s.answers}>{DAY_SETS.map((o, i) => <Answer key={o.id} index={i + 7} label={o.label} tint={topicColor.days} testID={`talk-days-${o.id}`} onPress={(from) => onAnswer({ ...a, days: o.days }, ['days'], from)} />)}</View>
      )}
    </>
  );
}

/** The two looks, each shown as itself, so the choice is made by eye. */
function LookChoice({ look, onLook }: { look: Look; onLook: (look: Look, from: View | null) => void }) {
  return (
    <View style={s.looks} accessibilityRole="radiogroup">
      <LookCard id="standard" on={look === 'standard'} title="Just right" body="The usual look" onLook={onLook} />
      <LookCard id="clear" on={look === 'clear'} title="Easier to see" body="Bigger and bolder" onLook={onLook} />
    </View>
  );
}
function LookCard({ id, on, title, body, onLook }: { id: Look; on: boolean; title: string; body: string; onLook: (look: Look, from: View | null) => void }) {
  return (
    <TalkProvider look={id}>
      <LookCardFace id={id} on={on} title={title} body={body} onLook={onLook} />
    </TalkProvider>
  );
}
function LookCardFace({ id, on, title, body, onLook }: { id: Look; on: boolean; title: string; body: string; onLook: (look: Look, from: View | null) => void }) {
  const { c } = useTalk();
  const ref = useRef<View>(null);
  return (
    <Pressable ref={ref} testID={`talk-look-${id}`} accessibilityRole="radio" accessibilityState={{ checked: on }} aria-checked={on} accessibilityLabel={`${title}. ${body}`} onPress={() => onLook(id, ref.current)}
      style={(state) => [s.look, { backgroundColor: on || state.pressed ? topicColor.days : c.paper, borderColor: on ? c.ink : c.chipLine, borderWidth: stroke.strong }, (state as { focused?: boolean }).focused && focusRing(c)]}>
      <View style={s.lookText}><T role="title">{title}</T><T>{body}</T></View>
      <View style={[s.lookMark, { backgroundColor: topicColor.goal }, id === 'clear' && { borderBottomColor: c.ink, borderBottomWidth: stroke.strong }]}><T role="strong">your words</T></View>
    </Pressable>
  );
}

/* ---------------- speak, type ---------------- */

type Finish = Readonly<{ label: string; testID: string; /** Going on with an answer given earlier. */ keep: boolean; onPress: (from: View | null) => void }>;

function Composer({ finish, stacked, ref, draft, setDraft, placeholder: example, onMic, onSend, preview, bottom }: {
  finish: Finish | null; /** Room for the button above the field instead of in its place. */ stacked: boolean;
  ref: React.Ref<TextInput>; draft: string; setDraft: (text: string) => void; placeholder: string; onMic: () => void; onSend: () => void; preview: React.ReactNode; bottom: number;
}) {
  const { c, scale, forced } = useTalk();
  const [focused, setFocused] = useState(false);
  const typing = draft.trim().length > 0;
  const size = Math.min(scale, 1.5);
  const go = useRef<View>(null);
  const button = finish && !typing ? <View ref={go} collapsable={false} style={s.grow}><Btn label={finish.label} kind={finish.keep ? 'second' : undefined} onPress={() => finish.onPress(go.current)} testID={finish.testID} /></View> : null;
  return (
    <View style={[s.composer, { backgroundColor: c.table, paddingBottom: bottom + sp.md }]}>
      <Fade />
      {preview}
      {stacked && button ? <View style={s.composerRow}>{button}</View> : null}
      <View style={s.composerRow}>
        {button && !stacked ? button : <TextInput ref={ref} testID="talk-input" value={draft} onChangeText={setDraft} placeholder={example} placeholderTextColor={c.soft} accessibilityLabel="Type your answer"
          allowFontScaling={!forced} maxFontSizeMultiplier={1.5} returnKeyType="send" onSubmitEditing={onSend} maxLength={400} onFocus={() => setFocused(true)} onBlur={() => setFocused(false)}
          style={[s.input, { color: c.ink, backgroundColor: c.paper, borderColor: focused ? c.action : c.chipLine, fontFamily: talkType.body.fontFamily, fontSize: talkType.body.fontSize * size }]} />}
        <Pressable testID={typing ? 'talk-send' : 'talk-mic'} accessibilityRole="button" accessibilityLabel={typing ? 'Send your answer' : 'Answer out loud'} onPress={typing ? onSend : onMic}
          style={(state) => [s.mic, { backgroundColor: state.pressed ? c.actionPressed : c.action }, (state as { focused?: boolean }).focused && focusRing(c)]}>
          <Icon name={typing ? 'arrow-right' : 'mic'} size={sp.xxl} color={c.onAction} />
        </Pressable>
      </View>
    </View>
  );
}

/* ---------------- panels ---------------- */

function WhyPanel({ turn, onClose }: { turn: TurnId; onClose: () => void }) {
  const { c } = useTalk();
  const why = WHY[turn];
  const source = why.source;
  return (
    <Panel title={why.title} onClose={onClose} testID="talk-why-panel">
      <T>{why.body}</T>
      {source ? (
        <Btn kind="quiet" icon="info" label={`${source.publisher}: ${source.title}`} hint="Opens the source" onPress={() => void Linking.openURL(source.url)} testID="talk-source" style={s.source} />
      ) : null}
      {source ? <T role="small" color={c.soft}>General information, not medical advice.</T> : null}
    </Panel>
  );
}

const RED_FLAGS = [
  'Chest pain or pressure, severe or unusual shortness of breath, or fainting',
  'Sudden weakness or numbness in your face, arm or leg, or trouble speaking',
  'New numbness around your groin or buttocks, or new bladder or bowel problems',
  'Severe or unexpected muscle pain, marked weakness, or dark tea- or cola-colored urine',
  'A limb that looks deformed, or is cold, pale or numb',
] as const;
function UrgentPanel({ onClose }: { onClose: () => void }) {
  const { c } = useTalk();
  return (
    <Panel title="Get help now" onClose={onClose} testID="talk-urgent">
      <T role="strong">Stop exercising and call 911 or go to an emergency department if you have any one of these:</T>
      {RED_FLAGS.map((flag) => (
        <View key={flag} style={s.flag}><View style={[s.flagDot, { backgroundColor: c.carefulInk }]} /><T style={s.fill}>{flag}</T></View>
      ))}
      <T role="small" color={c.soft}>form can’t assess symptoms. If you’re unsure, contact a clinician.</T>
    </Panel>
  );
}

const s = StyleSheet.create({
  root: { flex: 1, overflow: 'hidden' },
  fill: { flex: 1 },
  content: { position: 'absolute', left: 0, right: 0, bottom: 0 },
  header: { position: 'absolute', top: 0, left: 0, right: 0, zIndex: 2, flexDirection: 'row', alignItems: 'center', gap: sp.sm, paddingHorizontal: sp.md },
  progress: { minHeight: L.target - sp.md, borderRadius: L.target / 2, paddingHorizontal: sp.md, justifyContent: 'center' },
  wordmark: { minHeight: L.target, justifyContent: 'center', paddingHorizontal: sp.md, marginLeft: -sp.xs, borderRadius: L.target / 2 },
  count: { fontVariant: ['tabular-nums'] },
  welcome: { flexGrow: 1, paddingHorizontal: L.gutter, paddingTop: sp.xxl + sp.xs, paddingBottom: sp.xl, gap: sp.md },
  talk: { flexGrow: 1, paddingHorizontal: L.gutter, paddingTop: sp.xxl, paddingBottom: sp.md, gap: sp.lg },
  asking: { gap: sp.xs },
  askRow: { flexDirection: 'row', alignItems: 'flex-start', gap: sp.xs },
  story: { flexGrow: 0, marginHorizontal: -sp.sm },
  storyPad: { paddingHorizontal: sp.sm },
  answers: { flexDirection: 'row', flexWrap: 'wrap', gap: sp.sm + 2 },
  dayRow: { flexDirection: 'row', flexWrap: 'wrap', gap: sp.xs + 2 },
  dayCell: { flexGrow: 1, flexBasis: L.target - sp.xs, minWidth: L.target - sp.xs },
  dayThird: { flexGrow: 0, flexBasis: L.third },
  dayQuarter: { flexGrow: 0, flexBasis: L.quarter },
  caution: { padding: sp.lg, borderRadius: L.radius.tile },
  looks: { gap: sp.md },
  lookText: { flexGrow: 1, flexShrink: 1, gap: sp.xs },
  look: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', borderRadius: L.radius.look, paddingVertical: sp.lg, paddingHorizontal: sp.xl, gap: sp.md },
  lookMark: { alignSelf: 'flex-start', paddingHorizontal: sp.sm, borderRadius: L.radius.word },
  composer: { paddingHorizontal: L.gutter, paddingTop: sp.sm, gap: sp.sm },
  grow: { flex: 1, minWidth: 0 },
  composerRow: { flexDirection: 'row', alignItems: 'center', gap: sp.md },
  input: { flex: 1, minWidth: 0, minHeight: L.mic - sp.sm, borderRadius: L.radius.button, borderWidth: stroke.hair, paddingHorizontal: sp.xl, paddingVertical: sp.md, outlineStyle: 'none' } as object,
  mic: { width: L.mic, height: L.mic, borderRadius: L.mic / 2, alignItems: 'center', justifyContent: 'center' },
  source: { alignSelf: 'flex-start', marginLeft: -sp.lg },
  flag: { flexDirection: 'row', gap: sp.md, alignItems: 'flex-start' },
  flagDot: { width: sp.sm, height: sp.sm, borderRadius: sp.xs, marginTop: sp.sm },
});
