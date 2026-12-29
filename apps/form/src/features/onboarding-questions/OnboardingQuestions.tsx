// A few good questions: the whole first run, from welcome to the way into the first workout. Words, light and space.
// Local to this page: nothing is saved or sent. `state` opens a screen directly for review.
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useFonts } from 'expo-font';
import { Platform, Pressable, ScrollView, StyleSheet, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Icon } from '../shared/icons';
import { Honest, Life, Study } from './Between';
import { FirstPage, LaterPage, SavePage, WorkoutPage } from './First';
import { Light } from './light';
import { Arrive, LookProvider, Say, Set, useLook } from './look';
import {
  after, answerWords, before, buildPlan, COUNT_WORD, daysPhrase, daysReply, EMPTY, MINUTE_CHOICES, minutesReply, missing, NO_EDITS, QUESTIONS, questionNumber,
  RED_FLAGS, SAMPLE, STEP_TITLE, STEP_TONE, STEPS, type Answers, type Edits, type Step,
} from './model';
import { Button, Cite, ReplyLine, Sheet, SourceBody, TextButton, Undo } from './parts';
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
  const [override, setOverride] = useState<{ tone: ToneId; breathing: boolean } | null>(null);
  /** Set while someone is changing one answer from the answers list or the plan; Continue returns there. */
  const [returnTo, setReturnTo] = useState<Step | null>(null);
  const [restarted, setRestarted] = useState<{ answers: Answers; step: Step; edits: Edits } | null>(null);
  const clear = answers.look === 'clear';
  const tone: ToneId = override?.tone ?? STEP_TONE[step];
  useEffect(() => { report(step); }, [step]);
  const update = useCallback((patch: Partial<Answers>) => setAnswers((a) => ({ ...a, ...patch })), []);
  const go = useCallback((next: Step, onward = true) => {
    setForward(onward); setLean(0); setOverride(null); setStep(next);
  }, []);
  const onTone = useCallback((next: ToneId, breathing: boolean) => { setForward(next !== 'workout'); setOverride({ tone: next, breathing }); }, []);

  return (
    <LookProvider clear={clear} deep={tones[tone].deep}>
      <View style={[s.root, { backgroundColor: tones[tone].base }]} testID="onboarding-questions">
        <LightBehind tone={tone} forward={forward} clear={clear} lean={lean} breathing={!!override?.breathing} />
        <Page key={step} step={step} answers={answers} update={update} edits={edits} setEdits={setEdits} go={go} setLean={setLean} setSheet={setSheet} onTone={onTone}
          returnTo={returnTo} setReturnTo={setReturnTo} restarted={restarted}
          onUndoRestart={() => { if (restarted) { setAnswers(restarted.answers); setEdits(restarted.edits); go(restarted.step); setRestarted(null); } }}
          onSignIn={() => setSheet({ kind: 'words', title: 'Welcome back', text: ['Your account opens here, with your plan and history. This is a preview, so there is nothing to sign in to yet.'] })} />
        {sheet ? (
          <SheetHost sheet={sheet} clear={clear} onClose={() => setSheet(null)} setSheet={setSheet} answers={answers} update={update} edits={edits}
            onGo={(to) => { setSheet(null); setReturnTo(STEPS.indexOf(step) > STEPS.indexOf(to) ? (questionNumber(step) ? null : step) : null); go(to, STEPS.indexOf(to) > STEPS.indexOf(step)); }}
            onRestart={() => { setRestarted({ answers, step, edits }); setSheet(null); setAnswers({ ...EMPTY, look: answers.look }); setEdits(NO_EDITS); setReturnTo(null); go('welcome', false); }} />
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

function LightBehind({ tone, forward, clear, lean, breathing }: { tone: ToneId; forward: boolean; clear: boolean; lean: number; breathing: boolean }) {
  const { still } = useLook();
  return <Light tone={tone} forward={forward} still={still} flat={clear} lean={lean} breathing={breathing} />;
}

type PageProps = {
  step: Step; answers: Answers; update: (patch: Partial<Answers>) => void; edits: Edits; setEdits: (e: Edits) => void; go: (to: Step, onward?: boolean) => void;
  setLean: (n: number) => void; setSheet: (sheet: SheetState) => void; onTone: (tone: ToneId, breathing: boolean) => void;
  returnTo: Step | null; setReturnTo: (step: Step | null) => void; restarted: { answers: Answers } | null; onUndoRestart: () => void; onSignIn: () => void;
};

function Page(p: PageProps) {
  const { step, answers, update, edits, setEdits, go, setLean, setSheet, returnTo, setReturnTo } = p;
  const look = useLook();
  const insets = useSafeAreaInsets();
  const { height } = useWindowDimensions();
  const [nudge, setNudge] = useState(false);
  const [keepHealth, setKeepHealth] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const scroll = useRef<ScrollView>(null);
  const view = useRef({ height: 0, top: 0, offset: 0 });
  const plan = useMemo(() => buildPlan(answers, edits), [answers, edits]);
  const need = missing(step, answers);
  const number = questionNumber(step);
  const onSource = (id: SourceId) => setSheet({ kind: 'source', id });
  // Follow-ups (check, pause, clinician) still run while changing an answer; then the person returns where they were.
  const next = () => {
    if (need) { setNudge(true); return; }
    const to = after(step, answers);
    const followUp = to === 'check' || to === 'pause' || to === 'clinician';
    if (returnTo && !followUp) { const back = returnTo; setReturnTo(null); go(back); return; }
    go(to);
  };
  const back = before(step, answers);
  const goBack = () => { if (returnTo) { const to = returnTo; setReturnTo(null); go(to); return; } if (back) go(back, false); };
  /** Keeps a freshly opened reply above the buttons on short screens. */
  const onPlace = (_top: number, bottom: number) => {
    const end = view.current.top + bottom + g.s12;
    if (end > view.current.offset + view.current.height) scroll.current?.scrollTo({ y: end - view.current.height, animated: !look.still });
  };
  const air = number && look.scale === 1 ? Math.max(0, height - g.airFrom) * g.airShare : 0;
  const footInScroll = look.scale > 1.15 && height < 760;

  let content;
  let actions = <Button label={returnTo ? 'Done' : 'Continue'} onPress={next} testID="q-continue" />;
  switch (step) {
    case 'welcome':
      content = (
        <View style={s.welcome}>
          <Say role="heading" style={s.name}>form</Say>
          <View style={s.grow} />
          <Set role="hero" text="Good training starts with good questions." testID="q-title" delay={250} />
          <Arrive index={9}><Say role="body" style={s.lead}>{`${COUNT_WORD[QUESTIONS.length]} of them, about three minutes. Then a plan you can read, question and change.`}</Say></Arrive>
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
      content = <Honest answers={answers} onSource={onSource} onLean={setLean} />;
      actions = <Button label="Show me my plan" onPress={next} testID="q-continue" />;
      break;
    case 'plan':
      content = <PlanPage answers={answers} edits={edits} onEdits={setEdits} onDetail={(detail) => setSheet({ kind: 'detail', detail })} onSource={onSource} onSources={() => setSheet({ kind: 'sources' })} />;
      actions = <Button label="This looks right" onPress={() => go('save')} testID="q-continue" />;
      break;
    case 'save': {
      const say = (what: string) => setNotice(`${what} would open here. This is a preview, so nothing was created or sent.`);
      content = <SavePage answers={answers} keepHealth={keepHealth} onKeepHealth={setKeepHealth} notice={notice} />;
      actions = notice ? (
        <>
          <Button label="Continue" onPress={() => go('first')} testID="q-continue" />
          <Button kind="quiet" label="Choose another way" onPress={() => setNotice(null)} testID="q-save-other" />
        </>
      ) : (
        <>
          <Button label="Continue with Apple" onPress={() => say('Sign in with Apple')} testID="q-apple" />
          <Button kind="soft" label="Continue with email" onPress={() => say('Email sign-up')} testID="q-email" />
          <Button kind="quiet" label="Not now" onPress={() => go('first')} testID="q-not-now" />
        </>
      );
      break;
    }
    case 'first':
      content = <FirstPage answers={answers} plan={plan} onSource={onSource} />;
      actions = answers.heart === 'yes' ? (
        <>
          <Button label="Keep it for after my check" onPress={() => go('later')} testID="q-later" />
          <Button kind="quiet" label="I have been told I can start" onPress={() => go('workout')} testID="q-start" />
        </>
      ) : (
        <>
          <Button label="Start this workout" onPress={() => go('workout')} testID="q-start" />
          <Button kind="quiet" label="Not today" onPress={() => go('later')} testID="q-later" />
        </>
      );
      break;
    case 'later':
      content = <LaterPage answers={answers} saved={null} />;
      actions = <><Button label="Look at my plan" onPress={() => go('plan', false)} testID="q-to-plan" /><Button kind="quiet" label="Start after all" onPress={() => go('first', false)} testID="q-to-first" /></>;
      break;
    case 'workout':
      return (
        <ScrollView style={s.fill} contentContainerStyle={[s.scroll, { paddingHorizontal: look.gutter, paddingTop: insets.top + g.s8, paddingBottom: insets.bottom + g.s16 }]} showsVerticalScrollIndicator={false}>
          <WorkoutPage plan={plan} onTone={p.onTone} onScreen={report} onLeave={(finished) => go(finished ? 'plan' : 'first', false)} />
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
            {need ? <Button kind="quiet" label="Skip this question" onPress={() => { update({ areas: [], areasNone: false, worsening: null }); go(returnTo ?? 'heart'); setReturnTo(null); }} testID="q-skip" /> : null}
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
        <View style={[s.header, { paddingTop: insets.top, paddingHorizontal: look.gutter }]}>
          {back || returnTo ? (
            <Pressable testID="q-back" accessibilityRole="button" accessibilityLabel="Back" onPress={goBack} style={({ pressed }) => [s.back, pressed && s.pressed]}><Icon name="arrow-left" size="standard" color={look.ink} /></Pressable>
          ) : <View style={s.back} />}
          <View style={s.fill} accessible={!!number} accessibilityRole={number ? 'progressbar' : undefined} accessibilityValue={number ? { min: 1, max: QUESTIONS.length, now: number } : undefined}
            accessibilityLabel={number ? `Question ${number} of ${QUESTIONS.length}` : undefined}>
            {number ? <Progress number={number} /> : null}
          </View>
          <Pressable testID="q-answers" accessibilityRole="button" accessibilityLabel="Your answers and reading size" onPress={() => setSheet({ kind: 'answers' })} style={({ pressed }) => [s.answers, pressed && s.pressed]}>
            <Say role="body" style={s.underlined}>Answers</Say>
          </Pressable>
        </View>
      )}
      <ScrollView ref={scroll} style={s.fill} testID="q-scroll" showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled" scrollEventThrottle={32}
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
      <Say role="small" center>{`${number} of ${QUESTIONS.length}`}</Say>
      <View style={[s.track, { backgroundColor: look.line }]}><View style={[s.trackOn, { backgroundColor: look.accent, width: `${(number / QUESTIONS.length) * 100}%` }]} /></View>
    </View>
  );
}

/* ---------------- sheets ---------------- */

function SheetHost({ sheet, clear, onClose, setSheet, answers, update, edits, onGo, onRestart }: {
  sheet: NonNullable<SheetState>; clear: boolean; onClose: () => void; setSheet: (s: SheetState) => void; answers: Answers; update: (patch: Partial<Answers>) => void;
  edits: Edits; onGo: (step: Step) => void; onRestart: () => void;
}) {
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
              <Icon name="chevron-right" size="inline" color={tones.dusk.base} />
            </Pressable>
          </View>
        ))}
        <Say role="body" tone="soft">General information, not medical advice.</Say>
      </Sheet>
    );
  }
  if (sheet.kind === 'detail') return <DetailSheet detail={sheet.detail} clear={clear} onClose={onClose} answers={answers} update={update} edits={edits} onGo={onGo} />;
  return (
    <Sheet clear={clear} title="Your answers" onClose={onClose} testID="q-sheet-answers">
      <View style={s.lookRow}>
        <Say role="body" style={s.fill}>{clear ? 'Larger and clearer words' : 'Standard words'}</Say>
        <TextButton label={clear ? 'Use the standard look' : 'Make them larger'} onPress={() => update({ look: clear ? 'standard' : 'clear' })} testID="q-look-toggle" />
      </View>
      {QUESTIONS.map((step) => {
        const words = answerWords(step, answers);
        const seen = words !== null;
        return (
          <Pressable key={step} testID={`q-jump-${step}`} accessibilityRole="button" accessibilityState={{ disabled: !seen }} disabled={!seen} onPress={() => onGo(step)}
            accessibilityLabel={`${STEP_TITLE[step]}: ${words ?? 'not answered yet'}`} style={({ pressed }) => [s.answerRow, pressed && s.pressed]}>
            <View style={s.fill}><Say role="small" tone="soft">{STEP_TITLE[step]}</Say><Say role="answer" tone={seen ? 'ink' : 'soft'}>{words ?? 'Not answered yet'}</Say></View>
            {seen ? <Say role="strong" tone="accent" style={s.underlined}>Change</Say> : null}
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
  sets: { title: 'How many sets', text: 'Two sets are enough to learn a movement well. More are added when you ask for them, or when two feel easy. This is our judgment as coaches of a first plan, and not a finding from one study.' },
  limit: { title: 'Stopping early', text: 'End each set while one or two good repetitions are still in you. It is easier to do well, and easier to come back from.', source: 'short' },
  rest: { title: 'Your rests', text: 'Longer rests make the next set steadier. From 65, or if you would rather not give your age, we begin with two minutes. This is our judgment, and not a finding from one study.' },
};

function DetailSheet({ detail, clear, onClose, answers, update, edits, onGo }: {
  detail: PlanDetail; clear: boolean; onClose: () => void; answers: Answers; update: (patch: Partial<Answers>) => void; edits: Edits; onGo: (step: Step) => void;
}) {
  const [was] = useState(answers.minutes);
  const d = DETAIL[detail];
  const source = d.source ? SOURCES[d.source] : null;
  return (
    <Sheet clear={clear} title={d.title} onClose={onClose} testID={`q-sheet-${detail}`}>
      {detail === 'minutes' ? (
        <>
          <View style={s.minutes}>
            {MINUTE_CHOICES.map((m) => <Button key={m} kind={answers.minutes === m ? 'main' : 'soft'} label={`${m}`} onPress={() => update({ minutes: m })} testID={`q-detail-${m}`} style={s.fill} />)}
          </View>
          {answers.minutes !== was && was ? <Undo text={`${COUNT_WORD[buildPlan(answers, edits).moves.length]} movements now.`} onUndo={() => update({ minutes: was })} /> : null}
          {answers.minutes ? <Say role="body">{minutesReply(answers.minutes, answers.days.length).text}</Say> : null}
        </>
      ) : detail === 'days' ? (
        <>
          <Say role="heading">{`${daysPhrase(answers.days)}.`}</Say>
          <Say role="body">{daysReply(answers.days).text}</Say>
          <Button kind="soft" label="Change my days" onPress={() => onGo('days')} testID="q-detail-days" />
        </>
      ) : null}
      <Say role="body">{d.text}</Say>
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
  sourceItem: {},
  sourceRow: { flexDirection: 'row', alignItems: 'center', gap: g.s12, minHeight: g.s56 },
  minutes: { flexDirection: 'row', gap: g.s8 },
  detailSource: { gap: g.s6 },
});
