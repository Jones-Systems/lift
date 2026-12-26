// Onboarding, "Better together": a first run that starts with who is coming along. The people stay on screen the
// whole way, leaning over the page; the woven band on the page's edge is the progress; and the plan underneath is
// the person's own whichever company they choose. Preview only: nothing is saved, sent or started.
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Platform, ScrollView, StyleSheet, View, type LayoutChangeEvent, type ViewStyle } from 'react-native';
import Reanimated, { useAnimatedStyle, useSharedValue, withSequence, withSpring, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Path } from 'react-native-svg';
import { Band } from './art/Band';
import { Stage, type SceneName } from './art/Stage';
import { LookProvider, Txt, useLook } from './look';
import {
  answer, changeLine, EMPTY, mateOf, needsCheck, nextDay, pathFor, questionNumber, QUESTION_COUNT, RED_FLAGS, sampleAnswers, SKIPPABLE, STEP_NAME, stepReady, todayIndex,
  type Answers, type Company, type InfoId, type StepId,
} from './model';
import { CompanyStep, FacesSheet, InviteStep, KeepStep, NoteStep, SharingStep } from './screens/company';
import { ArriveStep, DoorStep, PlanStep, StartSheet, type Arrival } from './screens/plan';
import { CareCheckStep, CarePauseStep, CareStep, ExperienceStep, FeelStep, GoalStep, LookStep, PlaceStep, WeekStep } from './screens/questions';
import { bandGeo, easyScale, geo, motion, shellGeo as G, sp, type, type LookName } from './tokens';
import { Btn, DirectionContext, InfoContext, InfoSheet, MeContext, RevealContext, RoundBtn, Sheet } from './ui';

/** `state` in the gallery address: a step, optionally with company and look, such as `plan`, `plan-group` or `week-easy`. */
export function readState(state: string | undefined): { step: StepId; answers: Answers } {
  const words = (state ?? '').toLowerCase();
  const company: Company = /-group\b/.test(words) ? 'group' : /-solo\b/.test(words) ? 'solo' : 'friend';
  const name = words.replace(/-(group|solo|friend|easy)\b/g, '') || 'welcome';
  const sample = sampleAnswers(name === 'note' ? 'solo' : company);
  const answers: Answers = { ...sample, look: /-easy\b/.test(words) ? 'easy' : 'standard', worsening: name === 'care-pause' ? 'unsure' : sample.worsening };
  const step = pathFor(answers).find((x) => x === name) ?? 'welcome';
  return { step, answers: step === 'welcome' || step === 'company' ? { ...EMPTY, look: answers.look } : answers };
}

export function OnboardingTogether({ state }: { state?: string }) {
  const start = useMemo(() => readState(state), [state]);
  const [answers, setAnswers] = useState<Answers>(start.answers);
  return (
    <LookProvider name={answers.look}>
      <Flow first={start.step} answers={answers} setAnswers={setAnswers} />
    </LookProvider>
  );
}

const SCENE: Partial<Record<StepId, SceneName>> = { 'care-check': 'care', 'care-pause': 'care', arrive: 'cheer' };

/** Steps with little to read give the space back to the people. */
const ROOMY: ReadonlySet<StepId> = new Set(['note', 'place', 'care-check', 'care-pause', 'look', 'keep', 'door']);

/** Clipped, not just hidden: moving focus must never be able to scroll the picture away. */
const CLIP = { overflow: 'clip' } as unknown as ViewStyle;

function Flow({ first, answers, setAnswers }: { first: StepId; answers: Answers; setAnswers: (next: (a: Answers) => Answers) => void }) {
  const look = useLook();
  const { c, still, large, easy } = look;
  const insets = useSafeAreaInsets();
  const [step, setStep] = useState<StepId>(first);
  const [direction, setDirection] = useState<1 | -1>(1);
  const [nod, setNod] = useState(0);
  const [info, setInfo] = useState<InfoId | null>(null);
  const [urgent, setUrgent] = useState(false);
  const [signIn, setSignIn] = useState(false);
  const [starting, setStarting] = useState(false);
  const [faces, setFaces] = useState(false);
  /** A movement is open on the plan: the picture makes room for it. */
  const [reading, setReading] = useState(false);
  const [missing, setMissing] = useState(false);
  const [arrival, setArrival] = useState<Arrival>(() => ({ kind: 'saved', when: nextDay(answers.days, todayIndex(new Date())), nudge: false }));
  const [box, setBox] = useState({ width: look.width, height: look.height });
  const [foot, setFoot] = useState<number>(G.welcomeFoot);
  const [pillEnd, setPillEnd] = useState(0);
  const [skipStart, setSkipStart] = useState<number>(look.width - geo.target * 1.5);
  const [words, setWords] = useState<number | undefined>(undefined);
  const today = useMemo(() => todayIndex(new Date()), []);
  const scroll = useRef<ScrollView | null>(null);
  const offset = useRef(0);

  const path = pathFor(answers);
  const at = Math.max(0, path.indexOf(step));
  const ready = stepReady(step, answers);
  const go = useCallback((to: number) => {
    const next = path[Math.max(0, Math.min(path.length - 1, to))];
    setDirection(to >= at ? 1 : -1);
    setMissing(false);
    setReading(false);
    setStep(next);
    offset.current = 0;
    scroll.current?.scrollTo({ y: 0, animated: false });
  }, [path, at]);
  const set = useCallback((patch: Partial<Answers>) => {
    setAnswers((a) => answer(a, patch));
    setMissing(false);
    setNod((n) => n + 1);
  }, [setAnswers]);

  // A review page that frames this preview shows the current screen's name.
  useEffect(() => {
    if (Platform.OS !== 'web' || typeof window === 'undefined' || window.parent === window) return;
    window.parent.postMessage({ type: 'form-preview:screen', screen: step }, '*');
  }, [step]);

  const cover = step === 'welcome';
  const top = insets.top;
  const share = reading ? G.readingStage : step === 'company' ? (look.short ? G.companyShort : easy ? G.companyEasy : G.companyStage) : step === 'arrive' && arrival.kind !== 'started' ? (answers.company === 'solo' && answers.note ? G.arriveNote : G.arriveStage) : look.short ? geo.stage.short : ROOMY.has(step) && !easy ? G.roomyStage : geo.stage.tall;
  const ground = cover ? box.height - foot : Math.round(Math.max(G.minStage + top, box.height * (large ? geo.stage.large : share) + top * G.insetShare));
  // On a low stage the step count moves next to Back, so faces can use the rest of that row.
  const low = !cover && ground - top < G.lowStage;
  const beside = low && pillEnd ? { left: pillEnd + sp.s8, right: (SKIPPABLE.has(step) ? skipStart : box.width) - sp.s8 } : undefined;
  const line = useSharedValue(ground);
  useEffect(() => { line.value = still ? withTiming(ground, { duration: motion.calm }) : withSpring(ground, motion.sheet); }, [ground, still, line]);
  const page = useAnimatedStyle(() => ({ transform: [{ translateY: line.value }] }));

  const reveal = useCallback((view: View | null) => {
    // One frame later, so the opened row has its new height; measured from the edge, which may still be moving.
    requestAnimationFrame(() => view?.measureInWindow((_x, y) => {
      scroll.current?.scrollTo({ y: Math.max(0, offset.current + y - line.value - G.contentTop), animated: !still });
    }));
  }, [still, line]);
  // The words ride with the page's edge, so nothing ever crosses the picture.
  const ride = useAnimatedStyle(() => ({ transform: [{ translateY: line.value - ground }] }), [ground]);

  const sway = useSharedValue(0);
  const swayStyle = useAnimatedStyle(() => ({ transform: [{ translateX: sway.value }] }));
  const next = () => {
    if (ready.ready) { go(at + 1); return; }
    setMissing(true);
    if (!still) sway.value = withSequence(withTiming(sp.s8, { duration: motion.step }), withSpring(0, motion.knot));
  };

  const q = questionNumber(step);
  const done = q ? q - 1 + (ready.ready ? 1 : 0) : cover ? 0 : QUESTION_COUNT;
  const amount = cover ? 0.04 : q ? (q - 1 + (ready.ready ? 1 : 0.35)) / (QUESTION_COUNT + 1) : 1.02;
  const ownActions = cover || step === 'invite' || step === 'keep' || step === 'door' || step === 'arrive';
  const swappable = step === 'company' || step === 'sharing';
  const w = box.width;

  const onLayout = (e: LayoutChangeEvent) => {
    const { width, height } = e.nativeEvent.layout;
    if (width && height && (Math.abs(width - box.width) > 1 || Math.abs(height - box.height) > 1)) setBox({ width, height });
  };

  const body = () => {
    const p = { a: answers, set };
    switch (step) {
      case 'company': return <CompanyStep {...p} />;
      case 'sharing': return <SharingStep {...p} />;
      case 'note': return <NoteStep {...p} />;
      case 'goal': return <GoalStep {...p} />;
      case 'experience': return <ExperienceStep {...p} />;
      case 'week': return <WeekStep {...p} />;
      case 'place': return <PlaceStep {...p} />;
      case 'care': return <CareStep {...p} />;
      case 'care-check': return <CareCheckStep {...p} />;
      case 'care-pause': return <CarePauseStep {...p} onUrgent={() => setUrgent(true)} />;
      case 'feel': return <FeelStep {...p} />;
      case 'look': return <LookStep {...p} />;
      case 'plan': return <PlanStep {...p} today={today} onReading={setReading} />;
      case 'invite': return <InviteStep {...p} onNext={() => go(at + 1)} />;
      case 'keep': return <KeepStep a={answers} onNext={() => go(at + 1)} />;
      case 'door': return <DoorStep a={answers} today={today} onStart={() => setStarting(true)} onArrive={(x) => { setArrival(x); go(at + 1); }} />;
      case 'arrive': return <ArriveStep a={answers} arrival={arrival} today={today} />;
      default: return null;
    }
  };

  return (
    <DirectionContext.Provider value={direction}>
      <InfoContext.Provider value={setInfo}>
      <MeContext.Provider value={answers.me}>
        <View testID="onboarding-together" style={[s.root, Platform.OS === 'web' ? CLIP : null, { backgroundColor: c.cloth }]} onLayout={onLayout}>
          <Stage scene={needsCheck(answers) && (step === 'plan' || step === 'arrive') ? 'care' : SCENE[step] ?? (step as SceneName)} company={cover || step === 'company' && !answers.company ? null : answers.company} me={answers.me} friend={mateOf(answers)}
            ground={ground} width={w} height={box.height} nod={nod} calm={easy} clear={cover ? words : undefined} beside={beside} />

          <Reanimated.View style={[s.page, { height: box.height * (1 + G.lift) }, page]} pointerEvents="none">
            <Svg width={w} height={geo.bow + 1}><Path d={`M0 ${geo.bow} Q ${w / 2} ${-geo.bow} ${w} ${geo.bow} V${geo.bow + 1} H0Z`} fill={c.cloth} /></Svg>
            <View style={[s.under, { backgroundColor: c.cloth }]} />
            <View style={s.band}><Band width={w} amount={amount} beads={done} company={answers.company} friend={mateOf(answers)} /></View>
          </Reanimated.View>

          {cover ? (
            <Cover top={top + G.welcomeTop} onBottom={setWords} />
          ) : (
            <Reanimated.View style={[s.fill, ride]}>
            <ScrollView ref={scroll} key={step} testID={`together-step-${step}`} style={[s.scroll, { marginTop: ground + G.contentTop }]} contentContainerStyle={[s.content, ownActions && { flexGrow: 1, paddingBottom: insets.bottom + sp.s14 }]}
              keyboardShouldPersistTaps="handled" onScroll={(e) => { offset.current = e.nativeEvent.contentOffset.y; }} scrollEventThrottle={32} showsVerticalScrollIndicator={false}>
              <RevealContext.Provider value={reveal}>{body()}</RevealContext.Provider>
              {low && swappable ? <Btn kind="plain" label="Change who’s in the picture" onPress={() => setFaces(true)} testID="together-faces" /> : null}
              {large && !ownActions ? <Txt t="label" center tone="soft">{changeLine(step, answers)}</Txt> : null}
            </ScrollView>
            </Reanimated.View>
          )}

          {cover ? (
            <View style={[s.coverFoot, { paddingBottom: insets.bottom + sp.s16 }]} onLayout={(e) => setFoot(e.nativeEvent.layout.height)}>
              <Btn label="Get started" onPress={() => go(1)} testID="together-begin-flow" />
              <Btn kind="plain" label="I already have an account" onPress={() => setSignIn(true)} testID="together-sign-in" />
            </View>
          ) : ownActions ? null : (
            <View style={[s.foot, { paddingBottom: insets.bottom + sp.s14, backgroundColor: c.cloth, boxShadow: `${G.footShadow} ${c.cloth}` }]}>
              {large && !missing ? null : <Reanimated.View style={[s.change, swayStyle]} accessibilityLiveRegion="polite">
                <Txt t="label" center tone={missing ? 'action' : 'soft'} testID="together-change">{missing && ready.reason ? ready.reason : reading ? 'Swap anything that doesn’t suit you' : changeLine(step, answers)}</Txt>
              </Reanimated.View>}
              <Btn label={step === 'plan' ? 'Use this plan' : 'Continue'} waiting={!ready.ready} hint={ready.reason} onPress={next} testID="together-next" />
            </View>
          )}

          <View style={[s.header, low && s.headerLow, { top }]} pointerEvents="box-none">
            {cover ? <View style={s.name}><Txt t="name">form</Txt></View> : <RoundBtn icon="arrow-left" label="Back" onPress={() => go(at - 1)} testID="together-back" />}
            {cover ? null : (
              <View style={[s.pill, { backgroundColor: c.cloth }]} onLayout={(e) => setPillEnd(Math.round(e.nativeEvent.layout.x + e.nativeEvent.layout.width))} accessible accessibilityRole="progressbar" accessibilityLabel={q ? `Question ${q} of ${QUESTION_COUNT}, ${STEP_NAME[step]}` : STEP_NAME[step]}
                accessibilityValue={{ min: 0, max: QUESTION_COUNT, now: q ?? QUESTION_COUNT }} aria-valuemin={0} aria-valuemax={QUESTION_COUNT} aria-valuenow={q ?? QUESTION_COUNT}>
                <Txt t="label" numberOfLines={1}>{q ? `${q} of ${QUESTION_COUNT}` : STEP_NAME[step]}</Txt>
              </View>
            )}
            {cover ? <RoundBtn text={easy ? 'Standard look' : 'Easier to see'} label={easy ? 'Use the standard look' : 'Make it easier to see'} onPress={() => setAnswers((a) => ({ ...a, look: (easy ? 'standard' : 'easy') as LookName }))} testID="together-easy" />
              : SKIPPABLE.has(step) ? <View style={low ? s.skipLow : undefined} onLayout={(e) => setSkipStart(Math.round(e.nativeEvent.layout.x))}><RoundBtn text="Skip" label="Skip this question" onPress={() => go(at + 1)} testID="together-skip" /></View> : low ? null : swappable ? <RoundBtn text="Not you?" label="Change who’s in the picture" onPress={() => setFaces(true)} testID="together-faces" /> : <View style={s.headerGap} />}
          </View>

          <StartSheet a={answers} visible={starting} onClose={() => setStarting(false)} onConfirm={() => { setStarting(false); setArrival({ kind: 'started' }); go(at + 1); }} />
          <Sheet visible={urgent} title="Get help now" onClose={() => setUrgent(false)} testID="together-urgent-sheet">
            <Txt>Stop exercising and call 911 or go to an emergency department if you have any one of these:</Txt>
            {RED_FLAGS.map((flag) => <View key={flag} style={s.flag}><View style={[s.flagDot, { backgroundColor: c.action }]} /><Txt style={s.fill}>{flag}</Txt></View>)}
            <Txt t="small" tone="soft">form can’t assess symptoms. If you’re unsure, contact a clinician.</Txt>
          </Sheet>
          <Sheet visible={signIn} title="Welcome back" onClose={() => setSignIn(false)} testID="together-sign-in-sheet">
            <Txt center>Signing in opens here, and takes you straight to your plan.</Txt>
          </Sheet>
          <FacesSheet a={answers} set={set} visible={faces} onClose={() => setFaces(false)} />
          <InfoSheet id={info} onClose={() => setInfo(null)} />
        </View>
      </MeContext.Provider>
      </InfoContext.Provider>
    </DirectionContext.Provider>
  );
}

function Cover({ top, onBottom }: { top: number; onBottom: (y: number) => void }) {
  const { width, scale, short, large, narrow } = useLook();
  // The title keeps its two short lines on narrow phones and in the larger look by fitting the width first.
  const fit = Math.min(1, width / G.heroFit / Math.min(scale('hero'), easyScale));
  return (
    <View style={[s.cover, { paddingTop: top }]} pointerEvents="none" testID="together-step-welcome" onLayout={(e) => onBottom(Math.round(e.nativeEvent.layout.height))}>
      <Txt t="hero" center accessibilityRole="header" style={{ fontSize: type.hero.fontSize * scale('hero') * fit, lineHeight: type.hero.lineHeight * scale('hero') * fit }}>{'Come as you are.\nBring who you like.'}</Txt>
      <Txt t={short ? 'body' : 'strong'} center>{large || narrow ? 'A strength plan built from your answers.' : 'A strength plan built from your answers. Follow it with someone, or on your own.'}</Txt>
    </View>
  );
}

const s = StyleSheet.create({
  root: { flex: 1, overflow: 'hidden' },
  fill: { flex: 1 },
  under: { flex: 1, marginTop: -sp.s2 },
  page: { position: 'absolute', left: 0, right: 0, top: 0 },
  band: { position: 'absolute', left: 0, right: 0, top: -bandGeo.pad },
  scroll: { flex: 1, width: '100%', maxWidth: geo.maxWidth, alignSelf: 'center' },
  content: { paddingHorizontal: geo.gutter, paddingBottom: sp.s20, gap: sp.s14 },
  cover: { position: 'absolute', left: 0, right: 0, top: 0, paddingHorizontal: sp.s16, gap: sp.s10, maxWidth: geo.maxWidth, alignSelf: 'center' },
  coverFoot: { position: 'absolute', left: 0, right: 0, bottom: 0, paddingHorizontal: geo.gutter, paddingTop: sp.s48, gap: sp.s6 },
  foot: { paddingHorizontal: geo.gutter, paddingTop: sp.s6, gap: sp.s8, width: '100%', maxWidth: geo.maxWidth, alignSelf: 'center' },
  change: { minHeight: sp.s24, justifyContent: 'center' },
  header: { position: 'absolute', left: 0, right: 0, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: sp.s12, paddingTop: sp.s8 },
  headerLow: { justifyContent: 'flex-start', gap: sp.s8 },
  skipLow: { marginLeft: 'auto' },
  headerGap: { width: geo.target },
  pill: { flexShrink: 1, minHeight: G.pill, borderRadius: G.pill, paddingHorizontal: sp.s16, justifyContent: 'center' },
  name: { paddingLeft: sp.s12, justifyContent: 'center' },
  flag: { flexDirection: 'row', gap: sp.s10, alignItems: 'flex-start' },
  flagDot: { width: sp.s8, height: sp.s8, borderRadius: sp.s8, marginTop: sp.s8 },
});
