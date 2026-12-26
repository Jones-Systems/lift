// ON4, "Move first, ask later". One friendly minute comes before any question. The stripe the person draws by
// moving stays behind every later screen and changes with each answer, until the first plan hangs from it.
// Fictional and local: nothing is saved or sent, and no workout starts by itself.
import { useCallback, useEffect, useMemo, useRef, useState, type ComponentType } from 'react';
import { Platform, StyleSheet, useWindowDimensions, View } from 'react-native';
import Reanimated, { ReduceMotion, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { bandsFor, type BandShape } from './bandShapes';
import { Bands } from './bands';
import { after, DEMO_ANSWERS, START_ANSWERS, STEPS, STEP_NAMES, type Answers, type Step } from './model';
import { FULL_BLEED, Header, heroHeight, type ScreenProps } from './page';
import { easy, field, size, type Field } from './tokens';
import { SheetHost, UiProvider, useUi } from './ui';
import { BodyScreen } from './screens/body';
import { BeforeScreen } from './screens/before';
import { CareCheckScreen, CarePauseScreen, CareScreen } from './screens/care';
import { DoneScreen } from './screens/done';
import { FirstScreen } from './screens/first';
import { HelloScreen } from './screens/hello';
import { KitScreen } from './screens/kit';
import { LookScreen } from './screens/look';
import { MinuteScreen } from './screens/minute';
import { PlanScreen } from './screens/plan';
import { SaveScreen } from './screens/save';
import { WantScreen } from './screens/want';
import { WeekScreen } from './screens/week';

const SCREENS: Record<Step, ComponentType<ScreenProps>> = {
  hello: HelloScreen, minute: MinuteScreen, done: DoneScreen, want: WantScreen, before: BeforeScreen, week: WeekScreen, kit: KitScreen, care: CareScreen,
  'care-check': CareCheckScreen, 'care-pause': CarePauseScreen, body: BodyScreen, look: LookScreen, plan: PlanScreen, save: SaveScreen, first: FirstScreen,
};
const FIELDS: Record<Step, Field> = {
  hello: 'marigold', minute: 'marigold', done: 'glow', want: 'cream', before: 'aqua', week: 'mint', kit: 'butter', care: 'dawn', 'care-check': 'dawn', 'care-pause': 'dawn',
  body: 'mist', look: 'cream', plan: 'paper', save: 'aqua', first: 'marigold',
};

export function OnboardingOn4({ initialStep }: { initialStep?: string }) {
  const start = (STEPS as readonly string[]).includes(initialStep ?? '') ? (initialStep as Step) : 'hello';
  const [answers, setAnswers] = useState<Answers>(() => (STEPS.indexOf(start) > 1 ? demoFor(start) : START_ANSWERS));
  const window = useWindowDimensions();
  const [box, setBox] = useState({ width: Math.min(window.width, 402), height: Math.min(window.height, 874) });
  return (
    <View testID="onboarding-on4" style={s.fill} onLayout={(e) => { const { width, height } = e.nativeEvent.layout; if (width > 0 && height > 0) setBox({ width, height }); }}>
      <UiProvider easier={answers.look === 'easy'} width={box.width} height={box.height}>
        <Flow start={start} answers={answers} setAnswers={setAnswers} />
      </UiProvider>
    </View>
  );
}

function demoFor(step: Step): Answers {
  if (step === 'done' || step === 'want') return { ...START_ANSWERS, minute: 'done', reps: 5, seconds: 60, feel: step === 'want' ? 'right' : null };
  if (step === 'care-pause') return { ...DEMO_ANSWERS, worsening: 'yes' };
  return DEMO_ANSWERS;
}

function Flow({ start, answers, setAnswers }: { start: Step; answers: Answers; setAnswers: (update: (a: Answers) => Answers) => void }) {
  const ui = useUi();
  const insets = useSafeAreaInsets();
  const [trail, setTrail] = useState<readonly Step[]>([start]);
  const [reps, setReps] = useState(0);
  const step = trail[trail.length - 1];
  const [stage, setStageState] = useState({ y: 140, height: ui.height * 0.42 });
  const setStage = useCallback((y: number, height: number) => setStageState((s) => (Math.abs(s.y - y) < 1 && Math.abs(s.height - height) < 1 ? s : { y, height })), []);
  const drive = useSharedValue(0);
  const scrollY = useSharedValue(0);
  const latest = useRef(answers);
  latest.current = answers;

  useEffect(() => {
    if (Platform.OS === 'web' && typeof window !== 'undefined' && window.parent) window.parent.postMessage({ type: 'form-preview:screen', screen: STEP_NAMES[step] }, '*');
  }, [step]);

  const set = useCallback((patch: Partial<Answers>) => { latest.current = { ...latest.current, ...patch }; setAnswers((a) => ({ ...a, ...patch })); }, [setAnswers]);
  const go = useCallback((to: Step) => {
    scrollY.value = 0;
    drive.value = withTiming(0, { duration: 300, reduceMotion: ReduceMotion.Never });
    setTrail((t) => [...t, to]);
  }, [drive, scrollY]);
  const next = useCallback((patch?: Partial<Answers>) => { if (patch) set(patch); go(onward(trail, latest.current)); }, [go, set, trail]);
  const back = useCallback(() => {
    scrollY.value = 0;
    // Going back never drops an answer. The minute itself is not replayed by accident: back from it means hello.
    setTrail((t) => { const cut = t.slice(0, -1).filter((x, i, all) => !(x === 'minute' && i === all.length - 1)); return cut.length ? cut : [previous(t[t.length - 1], latest.current)]; });
  }, [scrollY]);
  const restart = useCallback(() => { setAnswers(() => START_ANSWERS); latest.current = START_ANSWERS; setReps(0); scrollY.value = 0; setTrail(['hello']); }, [setAnswers, scrollY]);

  const top = insets.top + size.header;
  const full = FULL_BLEED.includes(step);
  const heroH = heroHeight(step, ui);
  const shape = useMemo<BandShape>(() => {
    const base = bandsFor(step, answers, reps, ui);
    const y = full ? stage.y : 0, h = full ? stage.height : heroH;
    const place = (p: readonly number[]) => p.map((v, i) => (i % 2 ? (top + y + v * h) / ui.height : v));
    return { ...base, thick: base.thick * (full ? Math.min(1.15, Math.max(0.5, h / 320)) : ui.short ? 0.72 : 1), points: place(base.points), lifted: base.lifted ? place(base.lifted) : undefined };
  }, [step, answers, reps, full, heroH, stage, top, ui]);

  const ride = useAnimatedStyle(() => ({ transform: [{ translateY: -scrollY.value }] }));
  const Screen = SCREENS[step];
  return (
    <View style={[s.fill, { paddingTop: insets.top }]}>
      <FieldColor color={ui.easier ? easy.field : field[FIELDS[step]]} reduce={ui.reduce} />
      <Reanimated.View pointerEvents="none" style={[StyleSheet.absoluteFill, ride]}>
        <Bands shape={shape} width={ui.width} height={ui.height} drive={full ? drive : undefined} reduce={ui.reduce} />
      </Reanimated.View>
      <SheetHost>
        <Header field={ui.easier ? easy.field : field[FIELDS[step]]} scrollY={scrollY} step={step} answers={answers} back={step !== 'hello' || trail.length > 1} onBack={back} onLook={() => set({ look: answers.look === 'easy' ? 'standard' : 'easy' })} />
        <View key={step} style={s.fill} testID={`on4-${step}`}>
          <Screen step={step} answers={answers} set={set} next={next} back={back} go={go} drive={drive} setReps={setReps} setStage={setStage} scrollY={scrollY} restart={restart} />
        </View>
      </SheetHost>
    </View>
  );
}

/** Someone who opened a question from their plan goes straight back to the plan, once any safety check is answered. */
function onward(trail: readonly Step[], a: Answers): Step {
  const step = trail[trail.length - 1];
  const to = after(step, a);
  const asked = STEPS.indexOf(step) >= STEPS.indexOf('want') && STEPS.indexOf(step) < STEPS.indexOf('plan');
  return trail.includes('plan') && asked && to !== 'care-check' && to !== 'care-pause' ? 'plan' : to;
}

function previous(step: Step, a: Answers): Step {
  if (step === 'body') return a.care.length ? 'care-check' : 'care';
  if (step === 'done') return 'hello';
  return STEPS[Math.max(0, STEPS.indexOf(step) - 1)];
}

/** The whole screen's colour. A new colour opens over the old one from the bottom, like a sheet of paper. */
function FieldColor({ color, reduce }: { color: string; reduce: boolean }) {
  const [pair, setPair] = useState({ under: color, over: color });
  const open = useSharedValue(1);
  useEffect(() => {
    if (pair.over === color) return;
    setPair({ under: pair.over, over: color });
    open.value = 0;
    open.value = withTiming(1, { duration: reduce ? 120 : 420, reduceMotion: ReduceMotion.Never });
  }, [color, pair.over, open, reduce]);
  const over = useAnimatedStyle(() => (reduce ? { opacity: open.value } : { opacity: 1, transform: [{ translateY: `${(1 - open.value) * 100}%` }] }));
  return (
    <View pointerEvents="none" style={[StyleSheet.absoluteFill, { backgroundColor: pair.under }]}>
      <Reanimated.View style={[StyleSheet.absoluteFill, { backgroundColor: pair.over }, over]} />
    </View>
  );
}

const s = StyleSheet.create({ fill: { flex: 1, overflow: 'hidden' } });
