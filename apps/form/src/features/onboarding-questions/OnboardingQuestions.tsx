// A few good questions: the whole first run, from welcome to the way into the first workout. Words, light and space.
// Local to this page: nothing is saved or sent. `state` opens a screen directly for review.
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useFonts } from 'expo-font';
import { Platform, Pressable, ScrollView, StyleSheet, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Honest, Life, Study } from './Between';
import { FirstPage, LaterPage, SavePage, WorkoutPage, type Session } from './First';
import { focusTitle, rescueFocus, useChoiceKeys } from './keys';
import { Light } from './light';
import { Arrive, LookProvider, Say, Set, useLook } from './look';
import {
  after, answerWords, before, buildPlan, COUNT_WORD, daysPhrase, EMPTY, gapBefore, learn, mainCount, MINUTE_CHOICES, minutesReply, missing, NO_EDITS, QUESTIONS, questionNumber,
  RED_FLAGS, SAMPLE, STEP_TITLE, STEP_TONE, STEPS, type Answers, stillFits, type Edits, type Learned, type Plan, type Step,
} from './model';
import { Button, Cite, ReplyLine, Sheet, SourceBody, TextButton, Undo, Glyph } from './parts';
import { PlanPage, type PlanDetail } from './Plan';
import { QuestionBody } from './Questions';
import { SOURCE_LIST, SOURCES, type SourceId } from './sources';
import { g, nameFace, tones, type ToneId } from './tokens';

const fonts = {
  SourceSerifDisplay: require('./fonts/SourceSerifDisplay.ttf'),
  SourceSerifText: require('./fonts/SourceSerifText.ttf'),
  SourceSerifBody: require('./fonts/SourceSerifBody.ttf'),
};

type SheetState =
  | { kind: 'source'; id: SourceId } | { kind: 'sources' } | { kind: 'words'; title: string; text: readonly string[] }
  | { kind: 'answers' } | { kind: 'urgent' } | { kind: 'detail'; detail: PlanDetail } | null;

const isFollowUp = (step: Step) => step === 'check' || step === 'pause' || step === 'clinician';

/** Everything Start again clears, so Undo can bring all of it back. */
type Restarted = Readonly<{ answers: Answers; step: Step; edits: Edits; session: Session | null; past: readonly Session[]; learned: Learned; furthest: number }>;

/** Where to go back to after changing one answer, and the answers as they were. */
type Return = Readonly<{ step: Step; answers: Answers }>;

const isStep = (value: string | undefined): value is Step => !!value && (STEPS as readonly string[]).includes(value);

/** Tells a page that frames the preview which screen is showing. Nothing else is sent. */
function report(screen: string) {
  if (Platform.OS !== 'web' || typeof window === 'undefined' || !window.parent || window.parent === window) return;
  window.parent.postMessage({ type: 'form-preview:screen', screen }, '*');
}

export function OnboardingQuestions({ initialStep }: { initialStep?: string }) {
  const [ready, error] = useFonts(fonts);
  if (!ready && !error) return <View style={[s.root, { backgroundColor: tones.dusk.base }]} />;
  return <Flow initialStep={initialStep} />;
}

function Flow({ initialStep }: { initialStep?: string }) {
  const start: Step = isStep(initialStep) ? initialStep : 'welcome';
  const [step, setStep] = useState<Step>(start);
  const [forward, setForward] = useState(true);
  const [answers, setAnswers] = useState<Answers>(() => (STEPS.indexOf(start) > 2 ? sampleFor(start) : EMPTY));
  const [edits, setEdits] = useState<Edits>(NO_EDITS);
  const [lean, setLean] = useState(0);
  const [sheet, setSheet] = useState<SheetState>(null);
  const [override, setOverride] = useState<{ tone: ToneId; breathing: number } | null>(null);
  /** Set while someone is changing one answer from the answers list or the plan; Continue returns there. */
  const [returnTo, setReturnTo] = useState<Return | null>(null);
  /** The furthest screen reached. Every question up to it can be opened again, answered or not. */
  const [furthest, setFurthest] = useState(STEPS.indexOf(start));
  const [keepHealth, setKeepHealth] = useState(false);
  const [session, setSession] = useState<Session | null>(null);
  const [past, setPast] = useState<readonly Session[]>([]);
  const [opens, setOpens] = useState<'set' | 'history'>('set');
  /** What finished workouts changed about where each movement begins. */
  const [learned, setLearned] = useState<Learned>({});
  const plan = useMemo(() => buildPlan(answers, edits, learned), [answers, edits, learned]);
  const [restarted, setRestarted] = useState<Restarted | null>(null);
  const clear = answers.look === 'clear';
  const tone: ToneId = override?.tone ?? STEP_TONE[step];
  const shown = useRef(step);
  useChoiceKeys('[data-testid="onboarding-questions"]');
  useEffect(() => { if (step !== 'workout' || opens !== 'history') report(step); if (shown.current !== step) { shown.current = step; focusTitle(); } }, [step, opens]);
  const update = useCallback((patch: Partial<Answers>) => { setAnswers((a) => ({ ...a, ...patch })); setRestarted(null); }, []);
  const go = useCallback((next: Step, onward = true) => {
    setForward(onward); setLean(0); setOverride(null); setStep(next); setFurthest((n) => Math.max(n, STEPS.indexOf(next)));
  }, []);
  const onTone = useCallback((next: ToneId, breathing: number) => { setForward(next !== 'workout'); setOverride({ tone: next, breathing }); }, []);

  return (
    <LookProvider clear={clear} deep={tones[tone].deep}>
      <View style={[s.root, { backgroundColor: tones[tone].base }]} testID="onboarding-questions">
        <LightBehind tone={tone} forward={forward} clear={clear} lean={lean} breathing={override?.breathing ?? 0} />
        <Page key={step} step={step} answers={answers} update={update} edits={edits} setEdits={setEdits} go={go} setLean={setLean} setSheet={setSheet} onTone={onTone}
          returnTo={returnTo} setReturnTo={setReturnTo} restarted={restarted} restore={setAnswers} keepHealth={keepHealth} setKeepHealth={setKeepHealth}
          session={session} past={past} opens={opens} plan={plan}
          onWorkout={(how, resume) => {
            // A finished workout, or one the plan has moved on from, goes to the history before another begins.
            if (how === 'set' && session && !resume) { if (session.log.length) setPast((all) => [{ ...session, partial: !session.ended, ended: true }, ...all]); setSession(null); }
            setOpens(how); go('workout');
          }}
          onLeaveWorkout={(left) => {
            setSession(left.log.length ? left : null);
            if (left.ended) setLearned((was) => learn(left.plan, left.log, was));
            go(left.ended ? 'plan' : 'first', false);
          }}
          onUndoRestart={() => {
            if (!restarted) return;
            setAnswers(restarted.answers); setEdits(restarted.edits); setSession(restarted.session); setPast(restarted.past); setLearned(restarted.learned);
            go(restarted.step); setFurthest(restarted.furthest); setRestarted(null);
          }}
          onSignIn={() => setSheet({ kind: 'words', title: 'Welcome back', text: ['Your account opens here, with your plan and history. This is a preview, so there is nothing to sign in to yet.'] })} />
        {sheet ? (
          <SheetHost sheet={sheet} clear={clear} onClose={() => setSheet(null)} setSheet={setSheet} answers={answers} update={update} plan={plan} furthest={furthest}
            onGo={(to) => { setSheet(null); setReturnTo(STEPS.indexOf(step) > STEPS.indexOf(to) ? { step: returnTo?.step ?? step, answers: returnTo?.answers ?? answers } : null); go(to, STEPS.indexOf(to) > STEPS.indexOf(step)); }}
            onRestart={() => { setRestarted({ answers, step: step === 'workout' ? 'first' : step, edits, session, past, learned, furthest }); setSheet(null); setSession(null); setPast([]); setLearned({}); setOpens('set'); setAnswers({ ...EMPTY, look: answers.look }); setEdits(NO_EDITS); setReturnTo(null); setKeepHealth(false); go('welcome', false); setFurthest(0); }} />
        ) : null}
      </View>
    </LookProvider>
  );
}

/** Opening a question directly shows it unanswered; opening a later screen shows it as if the questions were done. */
function sampleFor(step: Step): Answers {
  switch (step) {
    case 'life': return { ...EMPTY, look: 'standard', goal: 'everyday' };
    case 'experience': return { ...SAMPLE, experience: null };
    case 'minutes': return { ...SAMPLE, minutes: null };
    case 'place': return { ...SAMPLE, place: null, kit: [] };
    case 'careful': return { ...SAMPLE, areas: [], worsening: null };
    case 'check': return { ...SAMPLE, worsening: null };
    case 'pause': return { ...SAMPLE, worsening: 'yes' };
    case 'heart': return { ...SAMPLE, heart: null };
    case 'clinician': return { ...SAMPLE, heart: 'yes' };
    case 'age': return { ...SAMPLE, age: null };
    default: return SAMPLE;
  }
}

/** Words soften at the top and bottom of the page instead of being cut by the header and buttons. */
const softEdge = (Platform.OS === 'web' ? { maskImage: g.softEdge } : {}) as object;

function LightBehind({ tone, forward, clear, lean, breathing }: { tone: ToneId; forward: boolean; clear: boolean; lean: number; breathing: number }) {
  const { still } = useLook();
  return <Light tone={tone} forward={forward} still={still} flat={clear} lean={lean} breathing={breathing} />;
}

type PageProps = {
  step: Step; answers: Answers; update: (patch: Partial<Answers>) => void; edits: Edits; setEdits: (e: Edits) => void; go: (to: Step, onward?: boolean) => void;
  setLean: (n: number) => void; setSheet: (sheet: SheetState) => void; onTone: (tone: ToneId, breathing: number) => void;
  returnTo: Return | null; setReturnTo: (to: Return | null) => void; restore: (answers: Answers) => void; keepHealth: boolean; setKeepHealth: (on: boolean) => void;
  session: Session | null; past: readonly Session[]; opens: 'set' | 'history'; plan: Plan; onWorkout: (how: 'set' | 'history', resume?: boolean) => void; onLeaveWorkout: (session: Session) => void;
  restarted: Restarted | null; onUndoRestart: () => void; onSignIn: () => void;
};

function Page(p: PageProps) {
  const { step, answers, update, edits, setEdits, go, setLean, setSheet, returnTo, setReturnTo, session, past, plan } = p;
  const look = useLook();
  const insets = useSafeAreaInsets();
  const { height } = useWindowDimensions();
  const [nudge, setNudge] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const scroll = useRef<ScrollView>(null);
  const view = useRef({ height: 0, top: 0, offset: 0 });
  const [tried, setTried] = useState(false);
  const top = useCallback(() => scroll.current?.scrollTo({ y: 0, animated: false }), []);
  const history = session?.ended ? [session, ...past] : past;
  const finished = history.filter((x) => !x.partial);
  const need = missing(step, answers);
  const number = questionNumber(step);
  const onSource = (id: SourceId) => setSheet({ kind: 'source', id });
  // Follow-ups (check, pause, clinician) still run while changing an answer; then the person returns where they were.
  // Nothing past the questions opens while a question that shapes the plan is unanswered.
  const next = () => {
    if (need) { setNudge(true); return; }
    const to = after(step, answers);
    if (returnTo && !isFollowUp(to)) {
      const gap = gapBefore(returnTo.step, answers);
      if (gap) { go(gap); return; }
      setReturnTo(null); go(returnTo.step); return;
    }
    const gap = questionNumber(to) ? null : gapBefore(to, answers);
    if (gap) { setReturnTo({ step: to, answers }); go(gap, false); return; }
    go(to);
  };
  const back = before(step, answers);
  // Back from a change returns to where it began. A change left half finished is put back as it was.
  const goBack = () => {
    if (returnTo && !isFollowUp(step)) {
      if (gapBefore(returnTo.step, answers)) p.restore({ ...returnTo.answers, look: answers.look });
      setReturnTo(null); go(gapBefore(returnTo.step, returnTo.answers) ? before(step, answers) ?? 'welcome' : returnTo.step); return;
    }
    if (back) go(back, false);
  };
  /** Keeps a freshly opened reply above the buttons on short screens. */
  const onPlace = (_top: number, bottom: number) => {
    const end = view.current.top + bottom + g.s12;
    if (end > view.current.offset + view.current.height) scroll.current?.scrollTo({ y: end - view.current.height, animated: !look.still });
  };
  const air = (number || step === 'read') && look.scale === 1 ? Math.max(0, height - g.airFrom) * g.airShare : 0;
  const footInScroll = look.reading >= g.footScrollsFrom || (look.reading > 1.15 && height < 760);

  let content;
  let actions = <Button label={returnTo ? 'Done' : 'Continue'} onPress={next} waiting={!!need} testID="q-continue" />;
  switch (step) {
    case 'welcome':
      content = (
        <View style={s.welcome}>
          <Say role="heading" style={s.name}>form</Say>
          <View style={s.grow} />
          <Set role="hero" text="A few good questions, then your plan." testID="q-title" delay={250} />
          <Arrive index={9}><Say role="body" style={s.lead}>{`${COUNT_WORD[QUESTIONS.length]} of them, one at a time. You can question every part of the plan, and change it.`}</Say></Arrive>
          <Arrive index={12} style={s.trust}>
            <Say role="body" tone="soft">Its main rules come from published research, and you can open every source.</Say>
            <TextButton label="See the research" onPress={() => setSheet({ kind: 'sources' })} testID="q-all-sources" />
          </Arrive>
          {p.restarted ? <Undo text="Your answers were cleared." onUndo={p.onUndoRestart} /> : null}
        </View>
      );
      actions = (
        <>
          <Button label="Begin" onPress={() => go('read')} testID="q-begin" />
          <Button kind="quiet" label="I already have an account" onPress={p.onSignIn} testID="q-sign-in" />
        </>
      );
      break;
    case 'life': content = <Life answers={answers} onSource={onSource} onLean={setLean} />; break;
    case 'study': content = <Study answers={answers} onSource={onSource} onLean={setLean} />; break;
    case 'honest':
      content = <Honest answers={answers} onSource={onSource} onLean={setLean} onTried={() => setTried(true)} />;
      actions = <Button label="Show me my plan" onPress={next} waiting={!tried} testID="q-continue" />;
      break;
    case 'plan':
      content = <PlanPage plan={plan} done={history.length ? {
        title: !finished.length ? 'Kept in your history' : finished.length === 1 ? 'First workout done' : `${COUNT_WORD[finished.length] ?? finished.length} workouts done`,
        text: `${history[0].log.length} ${history[0].log.length === 1 ? 'set' : 'sets'}, ${Math.max(1, Math.round(history[0].spent / 60000))} min`,
      } : null} onHistory={() => p.onWorkout('history')}
        answers={answers} edits={edits} onEdits={setEdits} onDetail={(detail) => setSheet({ kind: 'detail', detail })} onSource={onSource} onSources={() => setSheet({ kind: 'sources' })} />;
      actions = session?.ended ? <Button label="Done for today" onPress={() => go('later')} testID="q-continue" /> : <Button label={plan.wait ? 'Continue' : 'This looks right'} onPress={() => go('save')} testID="q-continue" />;
      break;
    case 'save': {
      const say = (what: string) => { setNotice(`${what} would open here. This is a preview, so nothing was created or sent.`); rescueFocus('q-continue'); };
      content = <SavePage plan={plan} answers={answers} keepHealth={p.keepHealth} onKeepHealth={p.setKeepHealth} notice={notice} />;
      actions = notice ? (
        <>
          <Button label="Continue" onPress={() => go('first')} testID="q-continue" />
          <Button kind="quiet" label="Choose another way" onPress={() => { setNotice(null); rescueFocus('q-not-now'); }} testID="q-save-other" />
        </>
      ) : (
        <>
          <Button label="Keep it on this phone" onPress={() => go('first')} testID="q-not-now" />
          <View style={look.reading > 1.3 ? s.stack : s.pairOfButtons}>
            <Button kind="soft" label="Use Apple" onPress={() => say('Sign in with Apple')} testID="q-apple" style={look.reading > 1.3 ? undefined : s.fill} />
            <Button kind="soft" label="Use email" onPress={() => say('Email sign-up')} testID="q-email" style={look.reading > 1.3 ? undefined : s.fill} />
          </View>
        </>
      );
      break;
    }
    case 'first': {
      const wait = plan.wait || answers.heart === 'yes';
      const open = session && !session.ended ? session : null;
      const fits = !!open && stillFits(open.plan, open.log, plan);
      const resume = fits && answers.heart !== 'yes';
      const later = (label: string) => <Button kind="quiet" label={label} onPress={() => go('later')} testID="q-later" />;
      content = <FirstPage answers={answers} plan={plan} open={resume ? open : null} waiting={open && fits && !resume ? open.log.length : 0} kept={open && !fits ? open.log.length : 0} finished={finished.length} onSource={onSource} />;
      if (resume) actions = <><Button label="Continue this workout" onPress={() => p.onWorkout('set', true)} testID="q-start" />{later('Not today')}</>;
      else if (!plan.moves.length) {
        actions = (
          <>
            <Button label="Keep it for after my check" onPress={() => go('later')} testID="q-later" />
            <Button kind="quiet" label="Change my answer" onPress={() => { setReturnTo({ step, answers }); go('careful', false); }} testID="q-change-careful" />
          </>
        );
      } else if (wait) {
        actions = (
          <>
            <Button label="Keep it for after my check" onPress={() => go('later')} testID="q-later" />
            <Button kind="quiet" label={fits ? 'I have been told I can go on' : 'I have been told I can start'} onPress={() => p.onWorkout('set', fits)} testID="q-start" />
          </>
        );
      } else actions = <><Button label="Start this workout" onPress={() => p.onWorkout('set')} testID="q-start" />{later('Not today')}</>;
      break;
    }
    case 'later':
      content = <LaterPage answers={answers} wait={plan.wait || answers.heart === 'yes'} finished={!!session?.ended} />;
      actions = <><Button label="Look at my plan" onPress={() => go('plan', false)} testID="q-to-plan" /><Button kind="quiet" label={session?.ended ? 'See my next workout' : 'Start after all'} onPress={() => go('first', false)} testID="q-to-first" /></>;
      break;
    case 'workout':
      return (
        <ScrollView ref={scroll} style={s.fill} contentContainerStyle={[s.scroll, { paddingHorizontal: look.gutter, paddingTop: insets.top + g.s8, paddingBottom: insets.bottom + g.s16 }]} showsVerticalScrollIndicator={false}>
          {plan.moves.length || history.length ? (
            <WorkoutPage plan={plan} session={session} past={past} opens={p.opens} onBack={() => go('plan', false)} onTop={top} onTone={p.onTone} onScreen={report} onLeave={p.onLeaveWorkout} />
          ) : null}
        </ScrollView>
      );
    default:
      content = (
        <QuestionBody step={step} answers={answers} update={(patch) => { setNudge(false); update(patch); }} onSource={onSource} onLean={setLean} onPlace={onPlace}
          onUrgent={() => setSheet({ kind: 'urgent' })} explain={(title, text) => setSheet({ kind: 'words', title, text })} />
      );
      if (step === 'careful') {
        actions = (
          <>
            {actions}
            {need || answers.areasSkipped ? (
              <Button kind="quiet" label="Skip this question" testID="q-skip" onPress={() => {
                update({ areas: [], areasNone: false, areasSkipped: true, worsening: null });
                if (returnTo && !gapBefore(returnTo.step, { ...answers, areas: [], areasSkipped: true })) { go(returnTo.step); setReturnTo(null); } else go('heart');
              }} />
            ) : <Button kind="quiet" label="Clear my answer" onPress={() => update({ areas: [], areasNone: false, areasSkipped: false, worsening: null })} testID="q-clear" />}
          </>
        );
      }
      if (step === 'age') {
        actions = (
          <>
            {actions}
            {answers.age === 'private' ? null : <Button kind="quiet" label="I would rather not say" onPress={() => { setNudge(false); update({ age: 'private' }); rescueFocus('q-continue'); }} testID="q-private" />}
          </>
        );
      }
  }
  const foot = (
    <View style={[s.foot, { paddingHorizontal: footInScroll ? 0 : look.gutter, paddingBottom: (footInScroll ? 0 : insets.bottom) + g.s14 }]}>
      {nudge && need ? <View accessibilityLiveRegion="polite" testID="q-need"><Say role="body" tone="care" center>{need}</Say></View> : null}
      {actions}
    </View>
  );
  return (
    <View style={s.fill} testID={`q-screen-${step}`}>
      {step === 'welcome' ? <View style={{ height: insets.top }} /> : (
        <View style={[s.header, { paddingTop: insets.top, paddingHorizontal: look.gutter }, look.reading >= g.footScrollsFrom && s.headerTall]}>
          {back || returnTo ? (
            <Pressable testID="q-back" accessibilityRole="button" accessibilityLabel="Back" onPress={goBack} style={({ pressed }) => [s.back, pressed && s.pressed]}><Glyph name="arrow-left" size="standard" color={look.ink} /></Pressable>
          ) : <View style={s.back} />}
          <View style={s.fill} accessible={!!number} accessibilityRole={number ? 'progressbar' : undefined} accessibilityValue={number ? { min: 1, max: QUESTIONS.length, now: number } : undefined}
            accessibilityLabel={number ? `Question ${number} of ${QUESTIONS.length}` : undefined}>
            {number ? <Progress number={number} /> : null}
          </View>
          <Pressable testID="q-answers" accessibilityRole="button" accessibilityLabel="Your answers and reading size" onPress={() => setSheet({ kind: 'answers' })} style={({ pressed }) => [s.answers, pressed && s.pressed]}>
            <Say role="small" lines={1} style={[s.underlined, look.reading > g.markGrow && s.headText]}>Answers</Say>
          </Pressable>
        </View>
      )}
      <ScrollView ref={scroll} style={[s.fill, softEdge]} testID="q-scroll" showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled" scrollEventThrottle={32}
        onLayout={(e) => { view.current.height = e.nativeEvent.layout.height; }} onScroll={(e) => { view.current.offset = e.nativeEvent.contentOffset.y; }}
        contentContainerStyle={[s.scroll, { paddingHorizontal: look.gutter, paddingTop: g.s8 + air }]}>
        <View style={s.content} onLayout={() => { view.current.top = look.scale > 1 ? 160 : 110; }}>{content}</View>
        {footInScroll ? foot : null}
      </ScrollView>
      {footInScroll ? null : foot}
    </View>
  );
}

/** Progress in words, over a line of light that lengthens. */
function Progress({ number }: { number: number }) {
  const look = useLook();
  return (
    <View style={s.progress}>
      <Say role="small" lines={1} style={look.reading > g.markGrow && s.headText} center>{`${number} of ${QUESTIONS.length}`}</Say>
      <View style={[s.track, { backgroundColor: look.faint }]}><View style={[s.trackOn, { backgroundColor: look.accent, width: `${(number / QUESTIONS.length) * 100}%` }]} /></View>
    </View>
  );
}

/* ---------------- sheets ---------------- */

function SheetHost({ sheet, clear, onClose, setSheet, answers, update, plan, furthest, onGo, onRestart }: {
  sheet: NonNullable<SheetState>; clear: boolean; onClose: () => void; setSheet: (s: SheetState) => void; answers: Answers; update: (patch: Partial<Answers>) => void;
  plan: Plan; furthest: number; onGo: (step: Step) => void; onRestart: () => void;
}) {
  const tall = useLook().reading > 1.3;
  if (sheet.kind === 'source') return <Sheet key={sheet.id} clear={clear} title={SOURCES[sheet.id].topic} onClose={onClose} testID="q-sheet-source"><SourceBody id={sheet.id} /></Sheet>;
  if (sheet.kind === 'words') return <Sheet clear={clear} title={sheet.title} onClose={onClose} testID="q-sheet-words">{sheet.text.map((x) => <Say key={x} role="body">{x}</Say>)}</Sheet>;
  if (sheet.kind === 'urgent') {
    return (
      <Sheet clear={clear} title="Get help now" onClose={onClose} testID="q-sheet-urgent">
        <Say role="strong">Stop exercising and call 911 or go to an emergency department if you have any one of these:</Say>
        {RED_FLAGS.map((flag) => <Say key={flag} role="body">{flag}</Say>)}
        <Say role="body" tone="soft">Form can’t assess symptoms. If you’re unsure, contact a clinician.</Say>
      </Sheet>
    );
  }
  if (sheet.kind === 'sources') {
    return (
      <Sheet clear={clear} title="The research" onClose={onClose} testID="q-sheet-sources">
        <Say role="body">Each of these shaped a choice in your plan. None is a study of Form, and none of these groups endorses Form.</Say>
        {SOURCE_LIST.map((source) => (
          <View key={source.id} style={s.sourceItem}>
            <Pressable accessibilityRole="button" accessibilityLabel={`${source.topic}. Open`} onPress={() => setSheet({ kind: 'source', id: source.id })} style={({ pressed }) => [s.sourceRow, pressed && s.pressed]}>
              <View style={s.fill}><Say role="heading">{source.topic}</Say><Say role="body" tone="soft">{source.choice}</Say></View>
              <Glyph name="chevron-right" size="inline" color={tones.dusk.base} />
            </Pressable>
          </View>
        ))}
        <Say role="body" tone="soft">General information, not medical advice.</Say>
      </Sheet>
    );
  }
  if (sheet.kind === 'detail') return <DetailSheet detail={sheet.detail} clear={clear} onClose={onClose} answers={answers} update={update} plan={plan} onGo={onGo} />;
  return (
    <Sheet clear={clear} title="Your answers" onClose={onClose} testID="q-sheet-answers">
      <View style={s.lookRow}>
        <Say role="body" style={s.fill}>{clear ? 'Larger and clearer words' : 'Standard words'}</Say>
        <TextButton label={clear ? 'Use the standard look' : 'Make them larger'} onPress={() => update({ look: clear ? 'standard' : 'clear' })} testID="q-look-toggle" />
      </View>
      {QUESTIONS.map((step) => {
        const words = answerWords(step, answers);
        const seen = STEPS.indexOf(step) <= furthest;
        return (
          <Pressable key={step} testID={`q-jump-${step}`} accessibilityRole="button" accessibilityState={{ disabled: !seen }} disabled={!seen} onPress={() => onGo(step)}
            accessibilityLabel={`${STEP_TITLE[step]}: ${seen ? words ?? 'not answered yet' : 'comes later'}`} style={({ pressed }) => [s.answerRow, tall && s.answerTall, pressed && s.pressed]}>
            <View style={tall ? undefined : s.fill}><Say role="small" tone="soft">{STEP_TITLE[step]}</Say><Say role="answer" tone={seen && words ? 'ink' : 'soft'}>{seen ? words ?? 'Not answered yet' : 'Comes later'}</Say></View>
            {seen ? <Say role="strong" tone="accent" style={s.underlined}>{words ? 'Change' : 'Answer'}</Say> : null}
          </Pressable>
        );
      })}
      <TextButton label="Start again" onPress={onRestart} testID="q-restart" tone="ink" />
    </Sheet>
  );
}

const DETAIL: Record<PlanDetail, { title: string; text: string; source?: SourceId }> = {
  days: { title: 'Your days', text: 'Rest days sit between sessions wherever your week allows.', source: 'who' },
  minutes: { title: 'Your session length', text: 'Chosen by you. Changing it changes how many movements fit.', source: 'hour' },
  sets: { title: 'How many sets', text: '' },
  limit: { title: 'Stopping early', text: 'End each set while one or two good repetitions are still in you. It is easier to do well, and easier to come back from.', source: 'short' },
  rest: { title: 'Your rests', text: 'Longer rests make the next set steadier. From 65, or if you would rather not give your age, we begin with two minutes. This is our own judgment, and not a finding from one study.' },
};
const setsText = (sets: number, fewer: boolean) => `${sets > 2 ? 'You train most weeks, so each movement gets three sets, and the first is lighter than usual.' : 'Two sets are enough to learn a movement well.'}${fewer ? ' Where a movement felt too hard, it has one set fewer until it feels easy.' : ''} This is our own judgment for a first plan, not a finding from one study.`;

function DetailSheet({ detail, clear, onClose, answers, update, plan, onGo }: {
  detail: PlanDetail; clear: boolean; onClose: () => void; answers: Answers; update: (patch: Partial<Answers>) => void; plan: Plan; onGo: (step: Step) => void;
}) {
  const [was] = useState(answers.minutes);
  const d = DETAIL[detail];
  const source = d.source ? SOURCES[d.source] : null;
  return (
    <Sheet clear={clear} title={d.title} onClose={onClose} testID={`q-sheet-${detail}`}>
      {detail === 'minutes' ? (
        <>
          <View style={s.minutes}>
            {MINUTE_CHOICES.map((m) => <Button key={m} figures kind={answers.minutes === m ? 'main' : 'soft'} label={`${m}`} onPress={() => update({ minutes: m })} testID={`q-detail-${m}`} style={s.fill} />)}
          </View>
          {answers.minutes !== was && was ? <Undo text={`${COUNT_WORD[mainCount(plan)]} movements now.`} onUndo={() => update({ minutes: was })} /> : null}
          {answers.minutes ? <Say role="body">{minutesReply(answers.minutes, answers.days.length, mainCount(plan)).text}</Say> : null}
        </>
      ) : detail === 'days' ? (
        <>
          <Say role="heading">{`${daysPhrase(answers.days)}.`}</Say>
          <Button kind="soft" label="Change my days" onPress={() => onGo('days')} testID="q-detail-days" />
        </>
      ) : null}
      <Say role="body">{detail === 'sets' ? setsText(plan.sets, plan.moves.some((m) => m.sets.length < m.usual)) : d.text}</Say>
      {source ? (
        <View style={s.detailSource}>
          <Say role="small" tone="soft">The study behind it</Say>
          <Say role="body">{source.finding}</Say>
          <Say role="body" tone="soft">{source.limit}</Say>
          {source.cite.map((c) => <Cite key={c.url} text={c.text} url={c.url} />)}
        </View>
      ) : null}
    </Sheet>
  );
}
export { ReplyLine };

const s = StyleSheet.create({
  root: { flex: 1, overflow: 'hidden' },
  fill: { flex: 1 },
  pressed: { opacity: g.dim },
  underlined: { textDecorationLine: 'underline' },
  header: { flexDirection: 'row', alignItems: 'center', gap: g.s8, width: g.full, maxWidth: g.maxWidth, alignSelf: 'center', minHeight: g.s56 },
  headText: { fontSize: g.s24, lineHeight: g.s32 },
  headerTall: { paddingBottom: g.s12, gap: g.s16 },
  back: { width: g.s64, height: g.target, justifyContent: 'center' },
  answers: { minWidth: g.s64, minHeight: g.target, alignItems: 'flex-end', justifyContent: 'center' },
  progress: { gap: g.s4, alignItems: 'center' },
  track: { width: g.s64 + g.s32, height: g.s2, borderRadius: g.s2, overflow: 'hidden' },
  trackOn: { height: g.s2 },
  scroll: { flexGrow: 1, width: g.full, maxWidth: g.maxWidth, alignSelf: 'center', paddingTop: g.s8, paddingBottom: g.s16 },
  content: { flexGrow: 1, gap: g.s20 },
  welcome: { flexGrow: 1, gap: g.s16, paddingTop: g.s16 },
  name: { fontFamily: nameFace },
  grow: { flexGrow: 1 },
  lead: { maxWidth: g.s64 * 5 },
  trust: { gap: g.s0, paddingBottom: g.s8 },
  foot: { gap: g.s6, paddingTop: g.s8, width: g.full, maxWidth: g.maxWidth, alignSelf: 'center' },
  lookRow: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: g.s8 },
  answerRow: { minHeight: g.s56, flexDirection: 'row', alignItems: 'center', gap: g.s12 },
  answerTall: { flexDirection: 'column', alignItems: 'flex-start', gap: g.s0, paddingVertical: g.s8 },
  stack: { gap: g.s8 },
  pairOfButtons: { flexDirection: 'row', gap: g.s8 },
  sourceItem: {},
  sourceRow: { flexDirection: 'row', alignItems: 'center', gap: g.s12, minHeight: g.s56 },
  minutes: { flexDirection: 'row', gap: g.s8 },
  detailSource: { gap: g.s6 },
});
