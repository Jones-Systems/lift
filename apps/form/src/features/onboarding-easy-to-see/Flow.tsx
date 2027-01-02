// Easy to see (ON7), the first launch of the app. It starts with the two questions that make every later page easier to
// read, word size and light, and then asks one question a page. The question is always on top, its reason under it and
// its answer right below. Any question can be tapped, typed or spoken; only Next moves on; nobody is asked to exercise.
import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { announceScreen } from '../../gallery/announce';
import type { PaletteId, TextSize } from '../../whole/look';
import { InsetsProvider, LookProvider, Say, useInsets, useLook } from './look';
import { LookSheet } from './LookSheet';
import { answered, buildPlan, INITIAL, route, SAMPLE, STEP_IDS, STEP_LABELS, type Answers, type StepId } from './model';
import { ExplainSheet, Glyph, Push, RoundButton, Sheet, TextButton, type Explain } from './parts';
import { questionOf, ratherNot } from './questions';
import { CareCheckStep, CarePauseStep, CareStep } from './screens/Care';
import { RemindStep, SaveStep } from './screens/Finish';
import { DoctorStep, LimitsStep } from './screens/Limits';
import { HelloStep, LightStep } from './screens/Look';
import { PlanStep } from './screens/Plan';
import { TimeStep, WeekStep } from './screens/When';
import { GymStep, HomeStep, OutdoorsStep, PlaceStep } from './screens/Where';
import { GoalStep, StartStep } from './screens/Why';
import { AgeStep, DetailsStep, HealthStep, HeightStep, NameStep, WeightStep } from './screens/You';
import { SignIn, type SignedIn } from './signIn';
import { keep, SAMPLE_WORDS } from './talk/hear';
import { TalkView } from './talk/TalkView';
import { APP_PALETTE, APP_TEXT, LIGHT_IDS, M, SIZE_STEPS } from './tokens';
import type { StepProps } from './types';

const BODY: Readonly<Record<StepId, (props: StepProps) => ReactNode>> = {
  hello: HelloStep, light: LightStep, name: NameStep, goal: GoalStep, start: StartStep, health: HealthStep, weight: WeightStep, tall: HeightStep, age: AgeStep, details: DetailsStep,
  care: CareStep, 'care-check': CareCheckStep, 'care-pause': CarePauseStep, limits: LimitsStep, doctor: DoctorStep, week: WeekStep, time: TimeStep, place: PlaceStep, 'kit-home': HomeStep, 'kit-gym': GymStep, 'kit-outdoors': OutdoorsStep,
  plan: PlanStep, remind: RemindStep, save: SaveStep,
};

/** `state` opens a step, or a step and one of its sub-views: `plan`, `plan-open`, `weight-talk`, `week-quiet`. */
export function parseState(state: string | undefined): { step: StepId; open?: string } {
  const step = [...STEP_IDS].sort((x, y) => y.length - x.length).find((id) => state === id || state?.startsWith(`${id}-`)) ?? 'hello';
  return { step, open: state && state !== step ? state : undefined };
}
/** `&look=clear-3` in a review address opens any step in a given light and word size. */
export function parseLook(value: string | null): Partial<Answers> {
  const [light, size] = (value ?? '').split('-');
  const id = LIGHT_IDS.find((known) => known === light), step = SIZE_STEPS.find((known) => String(known) === size);
  return { ...(id ? { light: id } : null), ...(step === undefined ? null : { size: step }) };
}

/** Setting up again starts from the look the app already has. A new phone starts one size up from standard. */
export function startingLook({ palette, text, calm }: { palette: PaletteId; text: TextSize; calm: boolean }): Partial<Answers> {
  return { light: LIGHT_IDS.find((id) => APP_PALETTE[id] === palette) ?? 'daylight', size: text === 'standard' ? 1 : SIZE_STEPS.find((step) => APP_TEXT[step] === text) ?? 1, moving: !calm };
}

function sampleFor({ step, open }: { step: StepId; open?: string }): Answers {
  const places = step === 'kit-gym' ? (['gym'] as const) : step === 'kit-outdoors' ? (['outdoors'] as const) : SAMPLE.places;
  const gear = step === 'kit-gym' ? { ...SAMPLE.gear, gym: ['dumbbells', 'bench', 'cable', 'legpress', 'bike'] as const } : step === 'kit-outdoors' ? { ...SAMPLE.gear, outdoors: ['parkbench', 'steps'] as const } : SAMPLE.gear;
  const base: Answers = { ...SAMPLE, places, gear };
  if (step === 'care-pause' || open === 'plan-resting') return { ...base, worsening: 'yes' };
  if (open === 'plan-waiting' || open === 'save-waiting') return { ...base, areas: ['other'], worsening: 'yes' };
  if (step === 'details') return { ...base, health: 'yes', fromHealth: ['weight', 'age'] };
  if (open?.endsWith('-empty') || open?.endsWith('-talk') || open?.endsWith('-quiet')) return { ...base, [EMPTY[step] ?? 'name']: INITIAL[EMPTY[step] ?? 'name'] };
  if (open === 'remind-time') return { ...base, remind: 'yes', remindAt: 570 };
  if (open === 'doctor-note') return { ...base, doctor: 'yes', doctorNote: 'Nothing overhead since my shoulder surgery' };
  if (open === 'save-signed') return { ...base, signedIn: 'apple', remind: 'yes', remindAt: 570 };
  return base;
}
const EMPTY: Readonly<Partial<Record<StepId, keyof Answers>>> = { name: 'name', goal: 'goals', start: 'start', health: 'health', weight: 'weightKg', tall: 'heightCm', age: 'age', care: 'areas', 'care-check': 'worsening', limits: 'limits', doctor: 'doctor', week: 'days', time: 'minutes', place: 'places', remind: 'remind' };

export type EasyToSeeProps = {
  initialState?: string; look?: string | null; /** The look to open in, before anything is chosen. */ start?: Partial<Answers>;
  /** Room for the phone's own bars. */ insets?: { top: number; bottom: number }; /** Everything someone chose. The app opens its Today page with it. */ onDone?: (answers: Answers) => void;
};

export function EasyToSee({ initialState, look, start, insets, onDone }: EasyToSeeProps) {
  const [first] = useState(() => parseState(initialState));
  const [answers, setAnswers] = useState<Answers>(() => ({ ...(STEP_IDS.indexOf(first.step) > 1 ? sampleFor(first) : INITIAL), ...start, ...parseLook(look ?? null) }));
  return <InsetsProvider value={insets}><LookProvider choice={answers}><Shell first={first} a={answers} setAll={setAnswers} onDone={onDone} /></LookProvider></InsetsProvider>;
}

/** What Next says when the question is still open, and the way past it. */
function nudgeFor(step: StepId): { text: string; skip: string } {
  switch (step) {
    case 'name': return { text: 'Add a name, or go on without one.', skip: 'Go on without a name' };
    case 'weight': case 'tall': case 'age': return { text: 'This one isn’t filled in yet.', skip: 'I’d rather not say' };
    case 'care-check': return { text: 'Choose one. If you go on without an answer, we’ll treat it as “not sure”.', skip: 'Go on as “not sure”' };
    case 'remind': return { text: 'Choose a time, or “No, thank you”.', skip: 'Go on without a reminder' };
    case 'doctor': return { text: 'Choose no, or tell us what to avoid.', skip: 'Skip for now' };
    default: return { text: 'Choose at least one, or skip this for now.', skip: 'Skip for now' };
  }
}

function Shell({ first, a, setAll, onDone }: { first: { step: StepId; open?: string }; a: Answers; setAll: (change: (was: Answers) => Answers) => void; onDone?: (answers: Answers) => void }) {
  const look = useLook();
  const { c } = look;
  const insets = useInsets();
  const [step, setStep] = useState(first.step);
  const [open, setOpen] = useState(first.open);
  const [explain, setExplain] = useState<Explain | null>(null);
  const [talking, setTalking] = useState(!!first.open?.match(/-(talk|quiet)$/));
  const [looking, setLooking] = useState<Pick<Answers, 'size' | 'light' | 'moving'> | null>(first.open?.endsWith('-look') ? { size: a.size, light: a.light, moving: a.moving } : null);
  const [returning, setReturning] = useState(first.open === 'hello-account');
  const [byEmail, setByEmail] = useState(false);
  const [nudge, setNudge] = useState(false);
  const [sub, setSub] = useState<string | null>(null);
  const [more, setMore] = useState(false);
  /** Set when someone came from "Are these right?" to change one thing, so Next goes back there. */
  const [backTo, setBackTo] = useState<StepId | null>(null);
  const scroll = useRef<ScrollView>(null);
  const at = useRef({ y: 0, view: 0, content: 0 });
  const steps = route(a), index = Math.max(0, steps.indexOf(step));

  // A moment later than the app, which names its own screen ("first") in the same turn.
  useEffect(() => { const timer = setTimeout(() => announceScreen(talking ? `${step}-talk` : sub ?? open ?? step), 0); return () => clearTimeout(timer); }, [step, sub, open, talking]);

  const set = useCallback((patch: Partial<Answers>) => { setAll((was) => ({ ...was, ...patch })); setNudge(false); }, [setAll]);
  const show = useCallback((next: StepId) => {
    setStep(next); setOpen(undefined); setSub(null); setExplain(null); setNudge(false); setTalking(false);
    at.current.y = 0; scroll.current?.scrollTo({ y: 0, animated: false });
  }, []);
  // Signing in changes what the page holds, so it starts again from its heading.
  const emailing = !!sub?.endsWith('-email');
  useEffect(() => { at.current.y = 0; scroll.current?.scrollTo({ y: 0, animated: false }); }, [emailing, a.signedIn]);
  const go = useCallback((next: StepId) => { setBackTo(step); show(next); }, [show, step]);
  const next = (patch?: Partial<Answers>) => {
    let merged: Answers = { ...a, ...patch };
    // A named sore spot always passes the "new, severe or getting worse" check; an unanswered check counts as unsure.
    if (step === 'care-check' && patch && merged.worsening === null) merged = { ...merged, worsening: 'unsure' };
    if (!patch && !answered(step, a)) { setNudge(true); return; }
    setAll(() => merged);
    if (backTo && route(merged).includes(backTo) && (step === 'weight' || step === 'tall' || step === 'age')) { setBackTo(null); show(backTo); return; }
    setBackTo(null);
    const way = route(merged), to = way[way.indexOf(step) + 1];
    if (to) show(to); else onDone?.(merged);
  };
  const back = () => { const to = backTo && steps.includes(backTo) ? backTo : steps[index - 1]; setBackTo(null); if (to) show(to); };
  const pass = () => {
    const item = step === 'tall' ? 'height' : step;
    if (item === 'weight' || item === 'height' || item === 'age') setExplain(ratherNot(item, () => next({ kept: keep(a, item) })));
    else if (step === 'name') setExplain(ratherNot('name', () => next({ name: '' })));
    else next(step === 'remind' ? { remind: 'no', remindAt: null } : step === 'doctor' && !a.doctorNote.trim() ? { doctor: null } : {});
  };
  const signBackIn = (who: SignedIn) => { setReturning(false); onDone?.({ ...SAMPLE, ...{ size: a.size, light: a.light, moving: a.moving }, name: who.name ?? SAMPLE.name, signedIn: who.by }); };

  const checkMore = () => setMore(at.current.content - at.current.view - at.current.y > M.more);
  const Body = BODY[step];
  const waiting = nudgeFor(step);
  return (
    <View testID="easy-to-see" style={[s.root, { backgroundColor: c.page }]}>
      <View style={[s.header, { paddingTop: insets.top + M.tight }]}>
        {index > 0 ? <RoundButton glyph="back" label="Back" onPress={back} testID="ets-back" size={M.header} /> : <View style={s.spacer} />}
        <View style={s.fill} accessible accessibilityRole="progressbar" accessibilityLabel={`Question ${index + 1} of ${steps.length}, ${STEP_LABELS[step]}`} accessibilityValue={{ min: 1, max: steps.length, now: index + 1 }} testID="ets-progress">
          <View style={[s.track, { backgroundColor: c.quietDown }]}><View style={[s.done, { backgroundColor: c.action, width: `${((index + 1) / steps.length) * 100}%` }]} /></View>
        </View>
        <Pressable testID="ets-look" accessibilityRole="button" accessibilityLabel="Change word size and light" onPress={() => setLooking({ size: a.size, light: a.light, moving: a.moving })} style={({ pressed }) => [s.eye, { backgroundColor: c.quiet }, pressed && s.pressed]}>
          <Say role="title" style={s.letters}>Aa</Say>
        </Pressable>
      </View>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={s.fill}>
        <ScrollView ref={scroll} testID="ets-scroll" style={s.fill} contentContainerStyle={[s.content, emailing && { paddingBottom: insets.bottom + M.wide }]} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled" scrollEventThrottle={32}
          onScroll={(e) => { at.current.y = e.nativeEvent.contentOffset.y; checkMore(); }} onLayout={(e) => { at.current.view = e.nativeEvent.layout.height; checkMore(); }} onContentSizeChange={(_w, h) => { at.current.content = h; checkMore(); }}>
          <View key={step} testID={`ets-step-${step}`}><Body a={a} set={set} ask={setExplain} next={next} go={go} view={setSub} open={open} /></View>
        </ScrollView>
        {emailing ? null : <View style={[s.footer, { paddingBottom: insets.bottom + M.gap, backgroundColor: c.page, borderTopColor: more ? c.line : c.page }]}>
          {nudge ? (
            <View testID="ets-nudge" accessibilityLiveRegion="polite" style={[s.nudge, { backgroundColor: c.care }]}>
              <Say role="strong" color={c.onCare}>{waiting.text}</Say>
              <TextButton label={waiting.skip} onPress={pass} testID="ets-skip" />
            </View>
          ) : null}
          <View style={s.buttons}>
            {SAMPLE_WORDS[step] ? (
              <Pressable testID="ets-mic" accessibilityRole="button" accessibilityLabel="Say or type your answer" onPress={() => setTalking(true)} style={({ pressed }) => [s.mic, { backgroundColor: c.quiet, borderColor: c.quietDown, borderWidth: c.lineWidth }, pressed && s.pressed]}><Glyph name="mic" size={M.label} color={c.action} /></Pressable>
            ) : null}
            <Push label={nextLabel(step, a)} onPress={() => next()} testID="ets-next" style={s.fill} />
          </View>
          {step === 'hello' ? <TextButton align="center" label="I already have an account" onPress={() => setReturning(true)} testID="ets-returning" /> : null}
        </View>}
      </KeyboardAvoidingView>
      {talking && SAMPLE_WORDS[step] ? <TalkView key={step} step={step} question={questionOf(step, a)} a={a} silent={open?.endsWith('-quiet')} onClose={() => setTalking(false)} onUse={(patch) => { set(patch); setTalking(false); }} /> : null}
      <LookSheet visible={!!looking} a={a} set={set} onKeep={() => setLooking(null)} onClose={() => { if (looking) set(looking); setLooking(null); }} />
      <Sheet visible={returning} title="Welcome back" onClose={() => { setReturning(false); setByEmail(false); }} closeLabel="Not now" testID="ets-returning-sheet" view={byEmail ? 'email' : 'ways'}>
        {byEmail ? null : <Say>Use the account you signed in with before, and your plan comes back.</Say>}
        <SignIn onDone={signBackIn} onEmail={setByEmail} />
      </Sheet>
      <ExplainSheet item={explain} onClose={() => setExplain(null)} />
    </View>
  );
}

function nextLabel(step: StepId, a: Answers): string {
  if (step === 'plan') return buildPlan(a).moves.length ? 'Keep this plan' : 'Next';
  if (step === 'save') return a.signedIn ? 'Go to Today' : 'Keep it on this phone';
  if (step === 'details') return 'Yes, they’re right';
  return 'Next';
}

const s = StyleSheet.create({
  root: { flex: 1, overflow: 'hidden' }, fill: { flex: 1 }, pressed: { opacity: M.faded }, spacer: { width: M.header },
  header: { flexDirection: 'row', alignItems: 'center', gap: M.gap, paddingHorizontal: M.gutter, paddingBottom: M.tight }, track: { height: M.bar, borderRadius: M.bar, overflow: 'hidden' }, done: { height: M.bar, borderRadius: M.bar },
  eye: { width: M.header, height: M.header, borderRadius: M.header, alignItems: 'center', justifyContent: 'center' }, letters: { fontSize: M.gutter, lineHeight: M.wide },
  content: { paddingHorizontal: M.gutter, paddingTop: M.tight, paddingBottom: M.wide },
  footer: { paddingHorizontal: M.gutter, paddingTop: M.tight + M.hair, gap: M.tight, borderTopWidth: M.ring / 2 }, buttons: { flexDirection: 'row', alignItems: 'center', gap: M.tight + M.hair }, mic: { width: M.footerMic, height: M.footerMic, borderRadius: M.footerMic, alignItems: 'center', justifyContent: 'center' },
  nudge: { borderRadius: M.tile, paddingHorizontal: M.gap, paddingTop: M.tight + M.hair },
});
