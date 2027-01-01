// ON4 "Questions first": the first launch of the app. It asks about the person, one question at a time, and the plan is
// built from the answers. Every question can be tapped, typed or talked through, from the same place on every screen.
// Nothing moves on by itself, nobody exercises here, and everything is a sample: nothing is saved, sent, heard or played.
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, TextInput, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Icon } from '../../../features/shared/icons';
import { SystemAlert } from './alerts';
import { before, DEMO_ANSWERS, needs, onward, passKey, questionNumber, questions, START_ANSWERS, STEP_NAMES, STEPS, type Answers, type Passed, type Step } from './model';
import { SCREENS, type P, type Parts } from './plan-screens';
import { BeforeQ, BodyQ, CareCheckQ, CareQ, DoctorQ, GoalsQ, KitQ, MovesQ, NameQ, PortalHost, WhereQ, type Q } from './questions';
import { TalkControls, TalkView, Understood } from './talk';
import { makeStyles } from '../../look';
import { paint, round, see, size, sp, useColor } from './tokens';
import { Button, noOutline, Settle, Sheet, Tap, Txt, UiProvider, useType, useUi } from './ui';
import { ASKS, understand, type Heard } from './understand';
import { useVoice, type Mic, type Voice } from './voice';
import { DaysQ, RemindQ } from './week';
import { skipWords, summary, whyAsk } from './words';

const QUESTIONS: Partial<Record<Step, (q: Q) => React.ReactNode>> = { name: NameQ, goals: GoalsQ, before: BeforeQ, body: BodyQ, where: WhereQ, 'kit-home': KitQ, 'kit-gym': KitQ, 'kit-outdoors': KitQ, moves: MovesQ, care: CareQ, 'care-check': CareCheckQ, doctor: DoctorQ, days: DaysQ };
const NOTHING: Heard = { found: [], patch: {}, declined: false };

/* ---------------- opening any screen or state from its address ---------------- */

type Talk = { start: Mic; hold?: 'quiet' | 'wait'; say?: string };
export type Opening = Readonly<{ step: Step; answers: Answers; talk?: Talk; skip?: boolean; asking?: boolean; sheet?: boolean }>;
const D = DEMO_ANSWERS, NONE_YET = { age: null, heightIn: null, weightLb: null } as const;
const blank = (step: Step): Answers => {
  // Opened by itself, a question shows a person who has answered everything before it, and this one too.
  if (step === 'hello' || step === 'signin' || step === 'name') return START_ANSWERS;
  if (step === 'health') return { ...D, ...NONE_YET, health: null };
  if (step === 'care-pause') return { ...D, worsening: 'yes' };
  return D;
};
const STATES: Record<string, () => Opening> = {
  'name-from-sign-in': () => ({ step: 'name', answers: { ...START_ANSWERS, name: 'Sam', nameFrom: 'apple', signedIn: 'apple' } }),
  'health-sheet': () => ({ step: 'health', answers: blank('health'), sheet: true }),
  'body-all': () => ({ step: 'body', answers: { ...D, health: 'all', fromHealth: ['age', 'height', 'weight'] } }), 'body-some': () => ({ step: 'body', answers: { ...D, weightLb: null, health: 'some', fromHealth: ['age', 'height'] } }), 'body-none': () => ({ step: 'body', answers: { ...D, ...NONE_YET, health: 'none' } }), 'body-empty': () => ({ step: 'body', answers: { ...D, ...NONE_YET } }),
  'days-every-day': () => ({ step: 'days', answers: { ...D, days: ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'] } }), 'save-done': () => ({ step: 'save', answers: { ...D, signedIn: 'apple' } }),
  'remind-ask': () => ({ step: 'remind', answers: D, asking: true }), 'remind-on': () => ({ step: 'remind', answers: { ...D, remind: 'on' } }), 'remind-each': () => ({ step: 'remind', answers: { ...D, remind: 'on', remindEach: { fri: 17 * 60 + 30 } } }), 'remind-refused': () => ({ step: 'remind', answers: { ...D, remind: 'refused' } }),
  'plan-no-answers': () => ({ step: 'plan', answers: { ...START_ANSWERS, places: ['home'], days: ['mon', 'thu'], passed: ['name', 'goals', 'before', 'body', 'where', 'moves', 'care', 'doctor', 'days'] } }), 'plan-held': () => ({ step: 'plan', answers: { ...D, worsening: 'unsure' } }),
  'talk-ask': () => ({ step: 'goals', answers: { ...D, goals: [] }, talk: { start: 'ask' } }), talk: () => ({ step: 'goals', answers: { ...D, goals: [] }, talk: { start: 'listening' } }), 'talk-quiet': () => ({ step: 'goals', answers: { ...D, goals: [] }, talk: { start: 'listening', hold: 'quiet' } }), 'talk-unclear': () => ({ step: 'goals', answers: { ...D, goals: [] }, talk: { start: 'listening', say: ASKS.goals!.unclear } }),
  'talk-muted': () => ({ step: 'goals', answers: { ...D, goals: [] }, talk: { start: 'muted' } }), 'talk-refused': () => ({ step: 'goals', answers: { ...D, goals: [] }, talk: { start: 'refused' } }), 'talk-offline': () => ({ step: 'goals', answers: { ...D, goals: [] }, talk: { start: 'offline' } }), 'talk-stopped': () => ({ step: 'goals', answers: { ...D, goals: [] }, talk: { start: 'stopped' } }),
};
export const OPENINGS = Object.keys(STATES);
export function openingFor(state?: string): Opening {
  if (!state) return { step: 'hello', answers: START_ANSWERS };
  if (STATES[state]) return STATES[state]();
  const skip = state.startsWith('skip-') ? state.slice(5) : null, step = (STEPS as readonly string[]).includes(skip ?? state) ? ((skip ?? state) as Step) : 'hello';
  return skip ? { step, answers: step === 'body' ? { ...D, ...NONE_YET } : blank(step), skip: true } : { step, answers: blank(step) };
}

/* ---------------- the flow ---------------- */

export function OnboardingOn4({ initialStep, onScreen, onFinish }: { initialStep?: string; /** Tells the preview which screen shows. */ onScreen?: (name: string) => void; /** Hands the finished answers to the app, which then shows Today. */ onFinish?: (answers: Answers) => void }) { const s = useS();
  const [opening] = useState(() => openingFor(initialStep)), window = useWindowDimensions(), insets = useSafeAreaInsets(), web = Platform.OS === 'web';
  const [box, setBox] = useState({ width: Math.min(window.width, size.phone), height: Math.min(window.height, size.phoneHigh) });
  return (
    <View testID="onboarding-on4" style={s.root} onLayout={(e) => { const { width, height } = e.nativeEvent.layout; if (width > 0 && height > 0) setBox({ width, height }); }}>
      <UiProvider width={box.width} height={box.height} top={web ? size.safeTop : insets.top} bottom={web ? size.safeBottom : insets.bottom}>
        <Flow opening={opening} onScreen={onScreen} onFinish={onFinish} />
      </UiProvider>
    </View>
  );
}

function Flow({ opening, onScreen, onFinish }: { opening: Opening; onScreen?: (name: string) => void; onFinish?: (answers: Answers) => void }) { const s = useS(), color = useColor();
  const ui = useUi(), [trail, setTrail] = useState<readonly Step[]>([opening.step]), step = trail[trail.length - 1];
  const [a, setA] = useState<Answers>(opening.answers), latest = useRef(a); latest.current = a;
  /** What someone typed or said on this question, and the answers from before those words. */
  const [words, setWords] = useState(''), base = useRef(a), [heard, setHeard] = useState<Heard>(NOTHING);
  const [skip, setSkip] = useState(!!opening.skip), [short, setShort] = useState<string | null>(null), [asking, setAsking] = useState(!!opening.asking);
  /** Talking stays on from question to question. Its first state is only used once. */
  const [talk, setTalk] = useState<Talk | null>(opening.talk ?? null), allowed = useRef<boolean | null>(opening.talk && opening.talk.start !== 'ask' ? opening.talk.start !== 'refused' : null), mic = useRef<Mic>('listening');
  const ask = ASKS[step], key = passKey(step), talking = !!talk && !!ask;

  useEffect(() => { onScreen?.(STEP_NAMES[step]); }, [onScreen, step]);
  const write = useCallback((next: Answers) => { latest.current = next; setA(next); }, []);
  const answered = useCallback((next: Answers): Answers => (key && next.passed.includes(key) ? { ...next, passed: next.passed.filter((x) => x !== key) } : next), [key]);
  /** A tap replaces any words: the last thing someone did is the answer. */
  const set = useCallback((patch: Partial<Answers>) => { write(answered({ ...latest.current, ...patch })); setWords(''); setHeard(NOTHING); setShort(null); }, [answered, write]);
  /** Words are read again from the answers before them, each time they change. */
  const read = useCallback((text: string) => {
    if (!words && !heard.found.length) base.current = latest.current;
    const h = understand(step, text, base.current); setWords(text); setShort(null);
    if (h.declined) { setHeard(NOTHING); write(base.current); setSkip(true); return; }
    setHeard(h); write(h.found.length ? answered({ ...base.current, ...h.patch }) : base.current);
  }, [answered, heard.found.length, step, words, write]);

  const clear = () => { setWords(''); setHeard(NOTHING); setShort(null); setSkip(false); };
  /** Talking stays on for the next question; so does a mute. */
  const carry = () => setTalk((t) => (t ? { start: mic.current === 'muted' || mic.current === 'refused' ? mic.current : 'listening' } : null));
  const go = useCallback((to: Step) => { clear(); carry(); setTrail((t) => [...t, to]); base.current = latest.current; }, []);
  const next = useCallback(() => {
    const now = latest.current, missing = needs(step, now); if (missing) { setShort(missing); return; }
    // The phone asks about notifications only when reminders are turned on, whichever way that was said.
    go(onward(trail, now));
  }, [go, step, trail]);
  const back = useCallback(() => { clear(); carry(); base.current = latest.current; setTrail((t) => (t.length > 1 ? t.slice(0, -1) : [before(t[0], latest.current)])); }, []);
  const pass = () => {
    const now = latest.current, patch: Partial<Answers> = step === 'body' && now.age !== null && now.heightIn !== null && now.weightLb !== null ? { age: null, heightIn: null, weightLb: null } : step === 'name' ? { name: '', nameFrom: null } : step === 'care-check' ? { worsening: 'unsure' } : step === 'days' && !now.days.length ? { days: ['mon', 'thu'] } : step === 'where' && !now.places.length ? { places: ['home'] }
      : step === 'moves' ? { limits: {}, limitsNone: false } : step === 'care' ? { care: [], careNone: false, worsening: null } : step === 'doctor' ? { doctor: null, doctorNote: '', doctorLimits: [], doctorAreas: [] } : step === 'goals' ? { goals: [], goalNote: '' } : step === 'before' ? { start: null } : {};
    write({ ...now, ...patch, passed: [...now.passed.filter((x) => x !== key), ...(key ? [key as Passed] : [])] }); clear(); go(onward(trail, latest.current));
  };
  // Saying a reminder time turns reminders on, and only the phone can allow that.
  const reading = useCallback((text: string) => { const was = latest.current.remind; read(text); if (step === 'remind' && was !== 'on' && latest.current.remind === 'on') { base.current = { ...base.current, remind: was }; } }, [read, step]);
  const leaving = step === 'remind' && a.remind === 'on' && opening.answers.remind !== 'on';
  const [granted, setGranted] = useState(opening.answers.remind === 'on');
  const confirm = () => { if (leaving && !granted) { setAsking(true); return; } next(); };

  const toPlan = trail.slice(0, -1).includes('plan') && questionNumber(step, a) > 0, at = questionNumber(step, a), all = questions(a).length, Question = QUESTIONS[step], missing = ask ? needs(step, a) : null;
  const q: Q = { step, a, set, go }, screen = SCREENS[step];
  const skipping = skip ? skipWords(step, a) : null;
  return (
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={[s.fill, { paddingTop: ui.top }]}>
      <View style={s.header}>
        {step === 'hello' ? <View style={s.brand}><Txt role="heading">Form</Txt></View> : <Tap label="Back" onPress={back} testID="on4-back" style={s.back}><Icon name="chevron-left" color={color.ink} /></Tap>}
        {at > 0 ? <><View style={s.track} accessible accessibilityRole="progressbar" accessibilityLabel={`Question ${at} of ${all}`}><View style={[s.done, { width: `${(at / all) * 100}%` }]} /></View><Txt role="tiny" tone="soft">{`${at} of ${all}`}</Txt></> : null}
      </View>
      <View key={step} style={s.fill} testID={`on4-step-${step}`}>
        {talking ? <Talking key={step} step={step} talk={talk} mic={mic} allowed={allowed} heard={heard} answered={summary(step, a)} onText={reading} onNext={confirm} onLeave={() => setTalk(null)} short={short} ready={!missing} toPlan={toPlan} />
          : ask ? (
            <Frame foot={<Dock step={step} text={words} heard={heard} onText={reading} onTalk={() => setTalk({ start: allowed.current === null ? 'ask' : allowed.current ? 'listening' : 'refused' })} onNext={confirm} short={short} ready={!missing} toPlan={toPlan} />}>
              <View style={s.gap6}><Txt role="title" accessibilityRole="header">{ask.title}</Txt><Txt tone="soft">{whyAsk(step, a)}</Txt></View>
              {Question ? <Question {...q} /> : <RemindQ {...q} asking={asking} setAsking={(on) => { setAsking(on); if (!on) setGranted(true); }} />}
              {key ? <Button kind="quiet" label="I’d rather not say" onPress={() => setSkip(true)} testID="on4-rather-not" style={s.rather} /> : null}
            </Frame>
          ) : screen ? <Plain use={screen} p={{ ...q, next, sheet: opening.sheet, finish: () => onFinish?.(latest.current) }} /> : null}
      </View>
      {talking && asking ? <SystemAlert testID="on4-notify" title="“Form” Would Like to Send You Notifications" body="Notifications may include alerts, sounds, and icon badges. These can be configured in Settings." no="Don’t Allow" yes="Allow" onNo={() => { setAsking(false); setGranted(true); set({ remind: 'refused' }); }} onYes={() => { setAsking(false); setGranted(true); }} /> : null}
      <View pointerEvents="box-none" style={StyleSheet.absoluteFill}><PortalHost /></View>
      {skipping ? <Sheet title={skipping.title} testID="on4-skip" onClose={() => setSkip(false)} actions={<><Button label="Go back and answer" onPress={() => { setSkip(false); setWords(''); setHeard(NOTHING); }} testID="on4-skip-back" /><Button kind="soft" label={skipping.go} onPress={pass} testID="on4-skip-go" /></>}>{skipping.lines.map((x) => <Txt key={x}>{x}</Txt>)}</Sheet> : null}
    </KeyboardAvoidingView>
  );
}

/** Content that scrolls, above buttons that stay put. With very large words on a small phone, the buttons come after it. */
function Frame({ children, foot }: { children: React.ReactNode; foot: React.ReactNode }) { const s = useS();
  const ui = useUi(), joined = ui.large && ui.height < 600, end = <View style={[s.dock, joined ? null : s.pinned, { paddingBottom: joined ? sp.s16 : ui.bottom + sp.s4 }]}>{foot}</View>;
  return <><ScrollView style={s.fill} contentContainerStyle={s.page} keyboardShouldPersistTaps="handled" testID="on4-scroll"><Settle style={s.content}>{children}</Settle>{joined ? end : null}</ScrollView>{joined ? null : end}</>;
}
function Plain({ use, p }: { use: (p: P) => Parts; p: P }) { const { body, foot } = use(p); return <Frame foot={foot}>{body}</Frame>; }

function Next({ short, ready, toPlan, onNext }: { short: string | null; ready: boolean; toPlan: boolean; onNext: () => void }) {
  return <>{short && !ready ? <Txt role="smallStrong" tone="warn" align="center" accessibilityLiveRegion="assertive" testID="on4-short">{short}</Txt> : null}<Button label={toPlan ? 'Back to my plan' : 'Next'} onPress={onNext} faint={!ready} testID="on4-next" /></>;
}
type DockProps = { step: Step; text: string; heard: Heard; onText: (text: string) => void; onTalk: () => void; onNext: () => void; short: string | null; ready: boolean; toPlan: boolean };
/** The same row on every question: type here, or tap the microphone. Then Next. */
function Dock({ step, text, heard, onText, onTalk, ...rest }: DockProps) { const s = useS(), color = useColor();
  const look = useType('field'), ui = useUi(), [focus, setFocus] = useState(false);
  return (
    <>
      {text ? <ScrollView style={{ maxHeight: ui.height * 0.2, flexGrow: 0 }} keyboardShouldPersistTaps="handled"><Understood heard={heard} text={text} step={step} /></ScrollView> : null}
      <View style={[s.field, focus && s.focus]}>
        <TextInput testID="on4-type" accessibilityLabel={`Type your answer: ${ASKS[step]!.title}`} value={text} onChangeText={onText} onFocus={() => setFocus(true)} onBlur={() => setFocus(false)} placeholder={ui.large ? 'Type or say it' : 'Type or say your answer'} placeholderTextColor={color.soft} allowFontScaling={false} returnKeyType="done" style={[s.input, look, noOutline]} />
        <Tap label="Answer by talking" hint="Opens talking mode" onPress={onTalk} testID="on4-mic-open" style={s.mic}><Icon name="mic" color={color.onAccent} /></Tap>
      </View>
      <Next {...rest} />
    </>
  );
}

/** Talking mode for one question, with the phone's own microphone alert the first time. */
function Talking({ step, talk, mic, allowed, heard, answered, onText, onLeave, ...rest }: { step: Step; talk: Talk; mic: React.MutableRefObject<Mic>; allowed: React.MutableRefObject<boolean | null>; heard: Heard; answered: readonly string[]; onText: (text: string) => void; onLeave: () => void; onNext: () => void; short: string | null; ready: boolean; toPlan: boolean }) { const s = useS();
  const ui = useUi(), first = useRef(talk), sample = first.current.say ?? ASKS[step]!.samples[0], used = allowed.current;
  // The address only sets how the first question opens; later ones start by listening, because talking is already on.
  const start: Mic = first.current.start === 'ask' && used !== null ? (used ? 'listening' : 'refused') : first.current.start;
  const voice: Voice = useVoice({ start, sample, hold: first.current.hold, onText }); mic.current = voice.mic;
  const joined = ui.large && ui.height < 600;
  const foot = <View style={[s.dock, s.pinned, { paddingBottom: ui.bottom + sp.s4 }]}><TalkControls voice={voice} onLeave={onLeave} /><Next {...rest} /></View>;
  const quiet = useMemo(() => answered, [step]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <>
      <TalkView step={step} voice={voice} heard={heard} answered={quiet} compact={joined} />
      {foot}
      {voice.mic === 'ask' ? <View style={s.over}><SystemAlert testID="on4-mic-alert" title="“Form” Would Like to Access the Microphone" body="Form listens only while you answer a question by talking, and turns your words into your answer." no="Don’t Allow" yes="Allow" onNo={() => { allowed.current = false; voice.turn('refused'); }} onYes={() => { allowed.current = true; voice.turn('listening'); }} /></View> : null}
    </>
  );
}

const useS = makeStyles(({ c }) => { const color = paint(c); return {
  root: { flex: 1, width: '100%', maxWidth: size.maxWidth, alignSelf: 'center', backgroundColor: color.paper, overflow: 'hidden' }, fill: { flex: 1 }, gap6: { gap: sp.s6 },
  header: { minHeight: size.header, flexDirection: 'row', alignItems: 'center', gap: sp.s12, paddingHorizontal: size.gutter }, back: { width: size.target, height: size.target, marginLeft: -sp.s12, alignItems: 'center', justifyContent: 'center' }, brand: { justifyContent: 'center' },
  track: { flex: 1, height: size.progress, borderRadius: round.bar, backgroundColor: color.line, overflow: 'hidden' }, done: { height: size.progress, borderRadius: round.bar, backgroundColor: color.accent },
  page: { paddingHorizontal: size.gutter, paddingTop: sp.s8, paddingBottom: sp.s24, flexGrow: 1 }, content: { gap: sp.s16 }, rather: { alignSelf: 'center' },
  dock: { gap: sp.s8, paddingTop: sp.s10 }, pinned: { paddingHorizontal: size.gutter, backgroundColor: color.paper, borderTopWidth: size.line, borderTopColor: color.line },
  field: { minHeight: size.field, borderRadius: round.button, borderWidth: size.edge, borderColor: color.clear, backgroundColor: color.sunk, flexDirection: 'row', alignItems: 'center', paddingLeft: sp.s20, paddingRight: sp.s6 }, focus: { borderColor: color.accent, backgroundColor: color.card }, input: { flex: 1, minWidth: 0, color: color.ink, paddingVertical: sp.s8 }, mic: { width: size.mic, height: size.mic, borderRadius: round.full, backgroundColor: color.accent, alignItems: 'center', justifyContent: 'center' },
  over: { ...StyleSheet.absoluteFill, top: -size.header * 3 }, off: { opacity: see.off },
}; });
