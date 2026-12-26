// Onboarding: a garden that grows. One continuous picture stays on screen from the first moment to the first
// flower. Questions sit in its sky, answers lie as seeds in its earth, and every answer grows something that means
// something in the plan. Local preview: nothing is saved or sent, and no workout ever starts by itself.
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Platform, ScrollView, StyleSheet, View, useWindowDimensions, type LayoutChangeEvent } from 'react-native';
import Reanimated, { Easing, ReduceMotion, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Icon } from '../shared/icons';
import { Garden } from './garden/Garden';
import {
  demoAt, gardenFor, INITIAL, lookAhead, nextStep, questionNumber, QUESTIONS, stepReady, STEPS, WHY,
  type Answers, type Step, type WhyId,
} from './model';
import { stepViews } from './steps';
import { WhySheet } from './steps/WhySheet';
import { FRESH_SESSION, type Session, type StepProps } from './steps/types';
import { layout as L, motion, space } from './tokens';
import { ActButton, GardenUi, QuietButton, RoundButton, SheetHost, Txt, useGardenUi, VineProgress } from './ui';

/** Path a person would have walked to reach a screen, so Back works when the gallery opens it directly. */
function pathTo(step: Step, answers: Answers): Step[] {
  const path: Step[] = ['welcome'];
  while (path[path.length - 1] !== step && path.length < STEPS.length) path.push(nextStep(path[path.length - 1], answers));
  return path[path.length - 1] === step ? path : ['welcome', step];
}

function openAt(state: string | undefined): { path: Step[]; answers: Answers; session: Session } {
  const clear = !!state?.endsWith('-clear');
  const name = (clear ? state?.slice(0, -'-clear'.length) : state) as Step | undefined;
  const step = name && STEPS.includes(name) ? name : 'welcome';
  const look = clear ? 'clear' : 'standard';
  const answers: Answers = { ...demoAt(step), look, ...(step === 'care-pause' ? { worse: 'yes' as const } : {}) };
  return { path: pathTo(step, answers), answers, session: FRESH_SESSION };
}

export function OnboardingGarden({ initialState }: { initialState?: string }) {
  const start = useMemo(() => openAt(initialState), [initialState]);
  const [answers, setAnswers] = useState<Answers>(start.answers);
  return (
    <GardenUi look={answers.look}>
      <SheetHost>
        <Flow start={start} answers={answers} setAnswers={setAnswers} />
      </SheetHost>
    </GardenUi>
  );
}

function Flow({ start, answers, setAnswers }: {
  start: ReturnType<typeof openAt>; answers: Answers; setAnswers: (change: (current: Answers) => Answers) => void;
}) {
  const { color, clear, reduceMotion, large, short } = useGardenUi();
  const insets = useSafeAreaInsets();
  const windowSize = useWindowDimensions();
  const [frame, setFrame] = useState({ width: Math.min(windowSize.width, 402), height: Math.min(windowSize.height, 874) });
  const [path, setPath] = useState<Step[]>(start.path);
  const [session, setSession] = useState<Session>(start.session);
  const [why, setWhy] = useState<WhyId | null>(null);
  const [breeze, setBreeze] = useState<{ id: number; direction: 1 | -1 }>({ id: 0, direction: 1 });
  const [burst, setBurst] = useState({ id: 0, plot: 2 });
  const [sizes, setSizes] = useState<Partial<Record<string, number>>>({});
  const [fromPlan, setFromPlan] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const scroll = useRef<ScrollView | null>(null);

  const step = path[path.length - 1];
  const view = stepViews[step];
  const { width, height } = frame;

  /* ---------------- moving through ---------------- */

  const update = useCallback((patch: Partial<Answers>) => setAnswers((current) => ({ ...current, ...patch })), [setAnswers]);
  const updateSession = useCallback((patch: Partial<Session>) => setSession((current) => ({ ...current, ...patch })), []);
  const arrive = useCallback((next: Step, direction: 1 | -1) => {
    if (next === 'week') update({ weekSeen: true });
    setBreeze((current) => ({ id: current.id + 1, direction }));
    setScrolled(false);
    scroll.current?.scrollTo({ y: 0, animated: false });
  }, [update]);
  const go = useCallback((next: Step) => {
    setPath((current) => {
      const seen = current.indexOf(next);
      return seen === -1 ? [...current, next] : current.slice(0, seen + 1);
    });
    if (next === 'plan') setFromPlan(false);
    else if (step === 'plan' && questionNumber(next)) setFromPlan(true);
    arrive(next, 1);
  }, [arrive, step]);
  /** A question opened from the plan leads straight back to it, unless the answer still needs the pain check. */
  const following = nextStep(step, answers);
  const backToPlan = fromPlan && !['care-check', 'care-pause'].includes(following);
  const next = useCallback(() => {
    if (!backToPlan) { go(following); return; }
    setFromPlan(false);
    setPath(pathTo('plan', answers));
    arrive('plan', 1);
  }, [answers, arrive, backToPlan, following, go]);
  const back = useCallback(() => {
    if (path.length < 2) return;
    setPath(path.slice(0, -1));
    arrive(path[path.length - 2], -1);
  }, [arrive, path]);
  const startOver = useCallback(() => {
    setAnswers((current) => ({ ...INITIAL, look: current.look }));
    setSession(FRESH_SESSION);
    setFromPlan(false);
    setPath(['welcome']);
    arrive('welcome', -1);
  }, [arrive, setAnswers]);

  // The private review page shows which screen is open.
  useEffect(() => {
    if (Platform.OS === 'web' && typeof window !== 'undefined' && window.parent && window.parent !== window) {
      window.parent.postMessage({ type: 'form-preview:screen', screen: step }, '*');
    }
  }, [step]);

  /* ---------------- layout: sky, window, earth ---------------- */

  const measure = (part: string) => (event: LayoutChangeEvent) => {
    const value = Math.ceil(event.nativeEvent.layout.height);
    const key = `${step}:${part}`;
    setSizes((current) => (current[key] === value ? current : { ...current, [key]: value }));
  };
  const top = insets.top + L.header + space.s4;
  const sky = sizes[`${step}:sky`] ?? 96;
  const earth = sizes[`${step}:earth`] ?? (view.Earth ? height * 0.3 : 0);
  const foot = sizes[`${step}:foot`] ?? 84;
  const least = height < L.window.mediumFrom ? L.window.short : height < L.window.tallFrom ? L.window.medium * 0.85 : L.window.medium;
  const left = height - top - sky - earth - foot;
  /** Before anything has been answered the picture is the whole garden in flower: the welcome, and signing back in. */
  const inviting = step === 'welcome' || (step === 'save' && !answers.goals.length);
  const windowHeight = Math.round(typeof view.window === 'number' ? Math.max(least, height * view.window)
    : inviting || view.window === 'fill' ? Math.max(height * (large ? L.window.bedLarge : L.window.bed), left) : Math.min(L.window.tall + 60, Math.max(least, left)));
  const groundY = top + sky + windowHeight;
  const pageHeight = Math.max(height, groundY + earth + foot);

  // The earth's contents glide with the ground they lie in, using the picture's own timing.
  const shift = useSharedValue(0);
  const lastGround = useRef<{ step: Step; y: number } | null>(null);
  useEffect(() => {
    const last = lastGround.current;
    lastGround.current = { step, y: groundY };
    if (!last || last.y === groundY || reduceMotion) { shift.value = 0; return; }
    shift.value = last.y - groundY;
    shift.value = withTiming(0, { duration: motion.camera, easing: Easing.out(Easing.cubic), reduceMotion: ReduceMotion.Never });
  }, [groundY, reduceMotion, shift, step]);
  const withGround = useAnimatedStyle(() => ({ transform: [{ translateY: shift.value }] }));

  /* ---------------- the picture ---------------- */

  const garden = useMemo(() => {
    const ahead = step === 'plan' ? lookAhead(answers, session.week) : null;
    const today = answers.days.indexOf(true);
    const bloomed = session.bloomed ? answers.days.map((on, i) => (i === today ? OPENING : on ? ahead?.bloomed[i] ?? 0.4 : 0)) : ahead?.bloomed;
    return gardenFor(answers, step, { bloomed, fullness: ahead?.fullness });
  }, [answers, session.week, session.bloomed, step]);

  const props: StepProps = {
    answers, update, session, updateSession, go, next, back, startOver, why: setWhy,
    breeze: () => setBreeze((current) => ({ id: current.id + 1, direction: 1 })),
    burst: (plot) => setBurst((current) => ({ id: current.id + 1, plot })),
    size: { width, height, windowHeight },
  };
  const { Sky, Over, Earth } = view;
  const ready = stepReady(step, answers);
  const footer = view.Footer === null ? null : view.Footer ? <view.Footer {...props} /> : (
    <View style={s.footRow}>
      {view.skippable ? <QuietButton label="Skip" onPress={() => { skip(step, update); go(step === 'care-check' ? 'care-pause' : step === 'body' || fromPlan ? 'plan' : 'body'); }} testID="garden-skip" /> : null}
      <ActButton label={ready.ready ? (backToPlan && questionNumber(step) ? 'Back to my plan' : step === 'body' ? 'See my plan' : 'Continue') : ready.reason ?? 'Continue'} icon="arrow-right"
        disabled={!ready.ready} reason={ready.reason} onPress={next} testID="garden-continue" />
    </View>
  );
  const footInScroll = large && height < 760;
  const footBlock = footer ? (
    <View key={`foot:${step}`} onLayout={footInScroll ? undefined : measure('foot')}
      style={[s.foot, { paddingBottom: Math.max(insets.bottom, L.footer.bottom) }, !footInScroll && [s.footFixed, { backgroundColor: color.earthDeep }]]}>
      {footer}
    </View>
  ) : null;

  return (
    <View testID="onboarding-garden" style={[s.root, { backgroundColor: color.earthDeep }]}
      onLayout={(event) => {
        const { width: w, height: h } = event.nativeEvent.layout;
        if (w > 0 && h > 0 && (w !== width || h !== height)) setFrame({ width: w, height: h });
      }}>
      <ScrollView ref={scroll} testID="garden-scroll" style={s.fill} contentContainerStyle={{ minHeight: height }} bounces={false}
        showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled" scrollEventThrottle={32}
        onScroll={(event) => { const on = event.nativeEvent.contentOffset.y > space.s12; if (on !== scrolled) setScrolled(on); }}>
        <View style={[s.picture, { height: pageHeight }]} pointerEvents="none">
          <Garden width={width} height={pageHeight} groundY={groundY} windowHeight={windowHeight} state={garden} scene={inviting ? 'welcome' : 'plot'}
            breeze={breeze} burst={burst} shower={step === 'body' ? garden.water : 0} clear={clear} reduceMotion={reduceMotion} />
        </View>
        <View key={step} testID={`garden-step-${step}`} style={{ paddingTop: top }}>
          <View style={s.sky} onLayout={measure('sky')}><Sky {...props} /></View>
          <Reanimated.View style={withGround}>
            <View style={{ height: windowHeight }}>{Over ? <Over {...props} /> : null}</View>
            {Earth ? <View style={[s.earth, short && s.earthShort]} onLayout={measure('earth')}><Earth {...props} /></View> : null}
            {footInScroll ? footBlock : <View style={{ height: foot }} />}
          </Reanimated.View>
        </View>
      </ScrollView>
      <Header step={step} scrolled={scrolled} canGoBack={path.length > 1} onBack={back} onLook={() => update({ look: clear ? 'standard' : 'clear' })} />
      {footInScroll ? null : footBlock}
      <WhySheet id={why} why={why ? WHY[why] : null} onClose={() => setWhy(null)} />
    </View>
  );
}

/** One practice set opens the first flower partway. The whole workout opens it fully. */
const OPENING = 0.7;

/** Skipping an optional answer clears it. Skipping the pain check never counts as "no": the sore area stays, treated as unsure. */
function skip(step: Step, update: (patch: Partial<Answers>) => void) {
  if (step === 'care') update({ care: [], careNone: false, worse: null });
  if (step === 'care-check') update({ worse: 'unsure' });
  if (step === 'body') update({ age: null });
}

function Header({ step, scrolled, canGoBack, onBack, onLook }: { step: Step; scrolled: boolean; canGoBack: boolean; onBack: () => void; onLook: () => void }) {
  const { color, clear } = useGardenUi();
  const insets = useSafeAreaInsets();
  const number = questionNumber(step);
  const total = QUESTIONS.length;
  return (
    <View pointerEvents="box-none" style={[s.header, { paddingTop: insets.top + space.s2 }, scrolled && { backgroundColor: color.day[1] }]}>
      {canGoBack ? (
        <RoundButton label="Back" onPress={onBack} testID="garden-back"><Icon name="arrow-left" size="nav" color={color.ink} /></RoundButton>
      ) : <Txt role="heading" accessibilityLabel="Form" style={s.name}>form</Txt>}
      {number ? <VineProgress step={number} total={total} label={`Question ${number} of ${total}`} /> : <View style={s.fill} pointerEvents="none" />}
      {number ? <Txt role="label" maxFontSizeMultiplier={1.2} accessibilityElementsHidden importantForAccessibility="no">{`${number} of ${total}`}</Txt> : null}
      <RoundButton label={clear ? 'Switch to the standard look' : 'Switch to the easier to see look'} onPress={onLook} testID="garden-look">
        <Txt role="strong" maxFontSizeMultiplier={1.2} style={clear ? s.lookOn : undefined}>Aa</Txt>
      </RoundButton>
    </View>
  );
}

const s = StyleSheet.create({
  root: { flex: 1, overflow: 'hidden' },
  fill: { flex: 1 },
  picture: { position: 'absolute', top: 0, left: 0, right: 0, overflow: 'hidden' },
  sky: { paddingHorizontal: L.gutter, width: '100%', maxWidth: L.maxWidth, alignSelf: 'center' },
  earth: { paddingHorizontal: L.gutter, paddingTop: space.s20, paddingBottom: space.s8, width: '100%', maxWidth: L.maxWidth, alignSelf: 'center' },
  earthShort: { paddingTop: space.s14, paddingBottom: space.s4 },
  foot: { paddingHorizontal: L.gutter, paddingTop: L.footer.top, width: '100%', maxWidth: L.maxWidth, alignSelf: 'center' },
  footFixed: { position: 'absolute', bottom: 0, left: 0, right: 0 },
  footRow: { flexDirection: 'row', gap: L.footer.gap, alignItems: 'center' },
  header: { position: 'absolute', top: 0, left: 0, right: 0, paddingHorizontal: space.s6, flexDirection: 'row', alignItems: 'center', gap: space.s8 },
  name: { paddingLeft: L.gutter - space.s6 },
  lookOn: { textDecorationLine: 'underline' },
});
