// The working body: a first run in which one lit figure stands behind every screen. Each answer turns the figure and
// lights what it means for the body, and the words travel in from the side the camera is heading for.
// Fictional and local: nothing is saved or sent, and no workout ever starts by itself.
import { useFonts } from 'expo-font';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Platform, Pressable, ScrollView, StyleSheet, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useReduceMotion } from '../shared/motionProvider';
import { usePreviewReducedMotion, usePreviewTextScale } from '../shared/previewEnvironment';
import { BodyStage } from './figure/BodyStage';
import type { Group, JointId, StageLook, StageWall } from './figure/stageProps';
import { EMPTY, MUSCLE, readyFor, SAMPLE, STEPS, stepsFor, workoutOf, type Answers, type ScreenId, type StepId } from './model';
import { sceneOf, startView, todayOf, type FlowView } from './scene';
import { AboutStep, AheadStep, CarefulStep, CheckStep, DailyStep, ExperienceStep, GoalStep, KeepStep, LookStep, PlaceStep, ResearchStep, WeekStep, WelcomeStep, type StepProps } from './steps';
import { ConfirmSheet, PlanStep, StartStep } from './plan';
import type { SourceId } from './sources';
import { InfoSheet, type InfoId } from './info';
import { chapter, layout, size, space } from './tokens';
import { Button, lookOf, LookProvider, RoundButton, s, Settle, SourceView, Sheet, T, Travel, useLook } from './ui';
import { WorkoutScreen } from './Workout';

const FONT = { On18Literata: require('./type/Literata_500Medium.ttf') };
const SCREENS: readonly ScreenId[] = [...STEPS.map((x) => x.id), 'workout'];
const query = (name: string) => { try { return Platform.OS === 'web' ? new URLSearchParams(window.location.search).get(name) : null; } catch { return null; } };

export function OnboardingOn18({ initialScreen }: { initialScreen?: string }) {
  const [ready, failed] = useFonts(FONT), first = SCREENS.includes(initialScreen as ScreenId) ? (initialScreen as ScreenId) : 'welcome';
  const [lookId, setLook] = useState<StageLook>(query('look') === 'clear' ? 'clear' : 'gallery');
  const textScale = usePreviewTextScale() ?? 1, reduced = useReduceMotion(), asked = usePreviewReducedMotion(), calm = reduced || asked;
  const look = useMemo(() => lookOf(lookId, textScale, calm), [lookId, textScale, calm]);
  if (!ready && !failed) return <View style={[s.fill, { backgroundColor: look.p.wall }]} />;
  return <LookProvider value={look}><Flow first={first} setLook={setLook} /></LookProvider>;
}

/** Where the workout opens: at the first set that is not logged yet, or at the beginning after a finished one. */
function resumeAt(a: Answers, v: FlowView): Partial<FlowView> {
  const parts = todayOf(a, { ...v, skipped: v.finished ? [] : v.skipped }).parts, log = v.finished ? [] : v.log.filter((key) => parts.some((x) => x.sets.some((y) => y.key === key))), part = Math.max(0, parts.findIndex((x) => x.sets.some((y) => !log.includes(y.key))));
  return { part, set: Math.max(0, parts[part]?.sets.findIndex((y) => !log.includes(y.key)) ?? 0), log, rest: null, finished: false, lit: 0, ...(v.finished ? { skipped: [] } : {}) };
}

type Bodyless = { h: number; w: number };
/** Beside: words on the left, the body standing tall on the right. Above: the body over the words. Full: the body fills the screen. */
const PLACE: Record<ScreenId, 'beside' | 'above' | 'full'> = {
  welcome: 'full', look: 'above', goal: 'beside', daily: 'above', experience: 'beside', about: 'above', ahead: 'above', place: 'above', week: 'above', careful: 'beside', check: 'above', research: 'above', plan: 'above', keep: 'above', start: 'beside', workout: 'above',
};
const WORDS: Partial<Record<ScreenId, number>> = { look: 0.44, daily: 0.55, about: 0.55, ahead: 0.6, place: 0.57, week: 0.5, check: 0.64, research: 0.6, plan: 0.64, keep: 0.6, workout: 0.52 };
/** The light on the wall changes slowly with each chapter, and once more at the end of the workout. */
const WALL: Record<string, StageWall> = { You: 'green', 'Your week': 'sea', 'Your body': 'sea', 'Your plan': 'dusk' };
const OPTIONAL: Partial<Record<StepId, string>> = { about: 'Skip', careful: 'Skip', goal: 'Not sure yet' };

function Flow({ first, setLook }: { first: ScreenId; setLook: (look: StageLook) => void }) {
  const base = useLook(), { large, calm } = base, insets = useSafeAreaInsets(), win = useWindowDimensions();
  const [screen, setScreen] = useState<ScreenId>(first), [heading, setHeading] = useState<1 | -1>(1);
  const [answers, setAnswers] = useState<Answers>(['welcome', 'look', 'goal'].includes(first) ? EMPTY : SAMPLE);
  const [view, setView] = useState<FlowView>(() => startView(answers)), [undo, setUndo] = useState<{ step: ScreenId; before: Answers; text: string } | null>(null);
  const [source, setSource] = useState<{ id: SourceId; applied?: string } | null>(null), [info, setInfo] = useState<InfoId | null>(null), [confirm, setConfirm] = useState(false);
  const [picked, setPicked] = useState<Group | null>(null), [turned, setTurned] = useState(false), [live, setLive] = useState(false), [box, setBox] = useState<Bodyless>({ h: Math.min(win.height, 874), w: Math.min(win.width, 402) });
  const wall = WALL[STEPS.find((x) => x.id === screen)?.part ?? ''] ?? (view.finished ? 'dusk' : 'green');
  const look = useMemo(() => (base.id === 'clear' ? base : { ...base, p: { ...base.p, ...chapter[wall] } }), [base, wall]), { p } = look;
  const steps = stepsFor(answers), index = steps.indexOf(screen as StepId), counted: readonly StepId[] = steps.filter((x) => x !== 'check'), place = counted.indexOf((screen === 'check' ? 'careful' : screen) as StepId), scroll = useRef<ScrollView | null>(null);

  useEffect(() => { if (Platform.OS === 'web') window.parent.postMessage({ type: 'form-preview:screen', screen }, '*'); }, [screen]);
  const go = useCallback((next: ScreenId, way: 1 | -1 = 1) => { setHeading(way); setScreen(next); setPicked(null); setUndo(null); scroll.current?.scrollTo({ y: 0, animated: false }); }, []);
  const look2 = useCallback((patch: Partial<FlowView>) => setView((v) => ({ ...v, ...patch })), []);
  /** Changes an answer where it stands. When it changes the plan, the change is named there and can be undone. */
  const answer = useCallback((patch: Partial<Answers>, said?: string | null) => {
    setPicked(null);
    setAnswers((now) => { const next = { ...now, ...patch }; setUndo(said ? { step: screen, before: now, text: said } : null); return next; });
  }, [screen]);
  const back = () => { if (screen === 'workout') go('start', -1); else if (index > 0) go(steps[index - 1], -1); };
  const next = () => { if (index < steps.length - 1) go(steps[index + 1]); };

  const canStart = workoutOf('A', answers).parts.length > 0;
  const kind = large || box.w < layout.smallWidth ? (PLACE[screen] === 'beside' ? 'above' : PLACE[screen]) : PLACE[screen];
  const top = insets.top + size.header, small = box.h < layout.tall;
  const share = Math.max(WORDS[screen] ?? layout.words, large ? layout.wordsLarge : small ? 0.64 : 0) + (look.id === 'clear' && !large ? 0.04 : 0) + (screen === 'workout' && view.finished && !large ? 0.05 : 0);
  const words = kind === 'above' ? Math.min(box.h * share, box.h - top - layout.bodyMin * (large ? 0.6 : 1)) : 0;
  const [foot, setFoot] = useState(0), [head, setHead] = useState(0);
  const shown = sceneOf(screen, answers, view), scene = picked ? { ...shown, main: [picked], help: [], strength: 1, names: false } : shown, blocked = screen === 'workout' ? null : readyFor(screen, answers);
  const frame = kind === 'above' ? { top: top + (small ? 0 : space.s), bottom: words + ((scene.shot.close ?? 1) > 1.4 && scene.pose === 'stand' ? (small ? space.xl : space.xxl) : 0), left: 0, right: 0 } : kind === 'full' ? { top: top + space.xxl, bottom: foot, left: 0, right: 0 } : { top: top + head, bottom: foot, left: box.w * layout.side - space.s, right: 0 };

  // Very large words on a small phone leave no room for a whole person: better none than one behind the title.
  const tight = kind === 'full' && foot > 0 && box.h - foot - frame.top < layout.bodyMin * 0.6;
  const noted = picked ? { ...frame, top: Math.max(frame.top, top + size.set) } : frame;
  const pick = useCallback(({ group, joint }: { group: Group | null; joint: JointId | null }) => {
    if (screen === 'careful' && joint) { look2({ touchedArea: joint }); return; }
    setPicked((now) => (now === group ? null : group));
  }, [screen, look2]);
  const props: StepProps = { answers, answer, view, setView: look2, undo: undo && undo.step === screen ? { text: undo.text, run: () => { setAnswers(undo.before); setUndo(null); } } : null, openSource: (id, applied) => setSource({ id, applied }), openInfo: setInfo, setLook, go, reveal: (y) => scroll.current?.scrollTo({ y, animated: !calm }) };

  const body = screen === 'welcome' ? null : screen === 'look' ? <LookStep {...props} /> : screen === 'goal' ? <GoalStep {...props} /> : screen === 'daily' ? <DailyStep {...props} /> : screen === 'experience' ? <ExperienceStep {...props} />
    : screen === 'about' ? <AboutStep {...props} /> : screen === 'ahead' ? <AheadStep {...props} /> : screen === 'place' ? <PlaceStep {...props} /> : screen === 'week' ? <WeekStep {...props} /> : screen === 'careful' ? <CarefulStep {...props} />
    : screen === 'check' ? <CheckStep {...props} /> : screen === 'research' ? <ResearchStep {...props} /> : screen === 'plan' ? <PlanStep {...props} /> : screen === 'keep' ? <KeepStep {...props} /> : screen === 'start' ? <StartStep {...props} /> : null;
  const label = STEPS.find((x) => x.id === screen)?.name ?? 'Workout';
  const footer = screen === 'welcome' ? (
    <View style={f.welcomeFoot}><WelcomeStep.Words /><Button label="Begin" onPress={next} testID="on18-next" /><Button kind="plain" label="How the plan is made" onPress={() => setInfo('made')} testID="on18-made" /></View>
  ) : (
    <View style={f.foot}>
      {kind === 'beside' && body ? <View style={screen === 'careful' ? null : f.replySlot}>{STEP_REPLY[screen]?.(props)}</View> : null}
      <View style={[f.footRow, large && f.footTall]}>
        {OPTIONAL[screen as StepId] && blocked !== null || screen === 'about' || (screen === 'careful' && !answers.areas.length && !answers.areasNone) ? <Button kind="plain" label={OPTIONAL[screen as StepId] ?? 'Skip'} onPress={next} testID="on18-skip" style={f.skip} /> : null}
        <Button label={screen === 'start' ? (!canStart || view.booked ? 'Back to my plan' : view.when === 0 ? 'See what is in it' : view.when === null ? 'Keep it for later' : 'Set the day') : screen === 'keep' ? (view.saved ? 'Continue' : 'Continue without saving') : 'Continue'} disabled={!!blocked} hint={blocked ?? undefined}
          onPress={() => { if (screen !== 'start') next(); else if (!canStart || view.booked) go('plan', -1); else if (view.when === 0) setConfirm(true); else look2({ booked: true }); }} testID="on18-next" style={large ? undefined : s.fill} />
      </View>
    </View>
  );

  return (
    <LookProvider value={look}><View testID="onboarding-on18" style={[s.fill, { backgroundColor: p.wall }]} onLayout={(e) => setBox({ h: e.nativeEvent.layout.height, w: e.nativeEvent.layout.width })}>
      <View style={[StyleSheet.absoluteFill, tight && f.away]}><BodyStage {...scene} {...noted} wall={wall} textScale={Math.min(1.4, look.scale)} look={look.id} reduceMotion={calm} onPick={pick} onTurn={() => setTurned(true)} onLive={setLive} testID="on18-body" /></View>
      {screen === 'workout' ? <WorkoutScreen {...props} words={words} onLeave={() => go('start', -1)} onLook={() => setLook(look.id === 'gallery' ? 'clear' : 'gallery')} /> : (
        <View style={StyleSheet.absoluteFill} pointerEvents="box-none">
          <View style={{ height: insets.top }} pointerEvents="none" />
          <Header step={place} total={counted.length} part={STEPS.find((x) => x.id === screen)?.part ?? ''} name={label} onBack={index > 0 ? back : undefined} onLook={() => setLook(look.id === 'gallery' ? 'clear' : 'gallery')} />
          {kind === 'beside' ? (
            <Travel key={screen} from={heading} style={s.fill}>
              <View pointerEvents="box-none" onLayout={(e) => setHead(e.nativeEvent.layout.height)}>{STEP_HEAD[screen]?.(props)}</View>
              <View style={f.beside} pointerEvents="box-none"><ScrollView ref={scroll} style={[s.fade, { width: `${layout.side * 100}%`, flexGrow: 0 }]} contentContainerStyle={f.sideScroll} showsVerticalScrollIndicator={false}>{body}</ScrollView></View>
            </Travel>
          ) : <View style={s.fill} pointerEvents="none" />}
          {kind === 'above' ? (
            <View style={{ height: words - foot }}>
              <Travel key={screen} from={heading} style={s.fill}>
                <ScrollView ref={scroll} style={s.fade} contentContainerStyle={f.scroll} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled" testID="on18-words">
                  {STEP_HEAD[screen] ? <View style={f.wide}>{STEP_HEAD[screen]?.(props)}</View> : null}{body}{PLACE[screen] === 'beside' ? STEP_REPLY[screen]?.(props) : null}
                </ScrollView>
              </Travel>
            </View>
          ) : null}
          <View onLayout={(e) => setFoot(e.nativeEvent.layout.height)} style={{ paddingBottom: Math.max(insets.bottom, space.m) }}>{footer}</View>
        </View>
      )}
      {picked && !source && !info ? <MuscleNote group={picked} top={top} onClose={() => setPicked(null)} /> : live && !turned && !large && screen === 'welcome' ? <View style={[f.hint, { top: top + space.s }]} pointerEvents="none"><T role="small" tone="soft">Drag to turn. Tap a muscle to see what it does.</T></View> : null}
      {source ? <Sheet title="The research" onClose={() => setSource(null)} testID="on18-source"><SourceView id={source.id} applied={source.applied} /></Sheet> : null}
      {info ? <InfoSheet id={info} answers={answers} onClose={() => setInfo(null)} onSource={(id) => { setInfo(null); setSource({ id }); }} /> : null}
      {confirm ? <ConfirmSheet answers={answers} view={view} onClose={() => setConfirm(false)} onBegin={() => { setConfirm(false); look2(resumeAt(answers, view)); go('workout'); }} onSource={(id) => { setConfirm(false); setSource({ id }); }} /> : null}
      <View accessibilityLiveRegion="polite" style={f.spoken}><T role="small" style={{ opacity: 0 }}>{index > 0 ? `Step ${place} of ${counted.length - 1}: ${label}` : label}</T></View>
    </View></LookProvider>
  );
}

const STEP_HEAD: Partial<Record<ScreenId, (p: StepProps) => React.ReactNode>> = { goal: GoalStep.Head, experience: ExperienceStep.Head, careful: CarefulStep.Head, start: StartStep.Head };
const STEP_REPLY: Partial<Record<ScreenId, (p: StepProps) => React.ReactNode>> = { goal: GoalStep.Reply, experience: ExperienceStep.Reply, careful: CarefulStep.Reply, start: StartStep.Reply };

function Header({ step, total, part, name, onBack, onLook }: { step: number; total: number; part: string; name: string; onBack?: () => void; onLook: () => void }) {
  const { p, id, large } = useLook();
  return (
    <View style={f.header}>
      {onBack ? <RoundButton icon="arrow-left" label="Back" onPress={onBack} testID="on18-back" /> : <T role="heading" accessibilityLabel="form" style={f.brand}>form</T>}
      {step > 0 ? (
        <View style={f.progress} accessible accessibilityRole="progressbar" accessibilityLabel={`Step ${step} of ${total - 1}, ${name}`} accessibilityValue={{ min: 0, max: total - 1, now: step }}>
          <T role="small" tone="soft" maxFontSizeMultiplier={1.2} numberOfLines={1} style={s.center}>{part && !large ? `${part}, ` : ''}{step} of {total - 1}</T>
          <View style={[f.track, { backgroundColor: p.track }]}><View style={[f.done, { backgroundColor: p.lit, width: `${(step / (total - 1)) * 100}%` }]} /></View>
        </View>
      ) : <View style={s.fill} />}
      <Pressable accessibilityRole="switch" accessibilityState={{ checked: id === 'clear' }} accessibilityLabel="Easier to see" onPress={onLook} testID="on18-look" style={({ pressed }) => [s.round, pressed && { backgroundColor: p.pressed }]}>
        <T role="strong" maxFontSizeMultiplier={1.2}>Aa</T>
      </Pressable>
    </View>
  );
}
/** What a tapped muscle does in a day. Stands at the top of the picture, near the body. */
function MuscleNote({ group, top, onClose }: { group: Group; top: number; onClose: () => void }) {
  const { p } = useLook(), m = MUSCLE[group];
  return (
    <Settle on={group} style={[f.note, { top, backgroundColor: p.sheet }]}>
      <View style={s.fill} accessibilityLiveRegion="polite"><T role="strong" tone="lit">{m.name}</T><T role="small">{m.does}</T></View>
      <RoundButton icon="x" label="Close" onPress={onClose} />
    </Settle>
  );
}

const f = StyleSheet.create({
  header: { minHeight: size.header, flexDirection: 'row', alignItems: 'center', paddingHorizontal: space.s, gap: space.s }, brand: { paddingLeft: space.m }, progress: { flex: 1, gap: space.xs, paddingHorizontal: space.s },
  track: { height: size.progress, borderRadius: size.progress, overflow: 'hidden' }, done: { height: size.progress, borderRadius: size.progress },
  away: { opacity: 0 }, welcomeFoot: { paddingHorizontal: space.xl, gap: space.s }, foot: { paddingHorizontal: space.xl, paddingTop: space.s, gap: space.s }, wide: { marginHorizontal: -space.xl }, footTall: { flexDirection: 'column-reverse', alignItems: 'stretch', gap: space.none }, footRow: { flexDirection: 'row', gap: space.s, alignItems: 'center' }, skip: { paddingHorizontal: space.l }, replySlot: { minHeight: layout.reply },
  beside: { flex: 1, flexDirection: 'row' }, sideScroll: { paddingLeft: space.s, paddingRight: space.s, paddingBottom: size.fade, gap: space.hair }, scroll: { paddingHorizontal: space.xl, paddingBottom: size.fade, gap: space.m },
  hint: { position: 'absolute', left: space.none, right: space.none, alignItems: 'center' }, note: { position: 'absolute', left: space.m, right: space.m, borderRadius: size.radius, paddingLeft: space.l, paddingVertical: space.s, flexDirection: 'row', alignItems: 'center' },
  spoken: { position: 'absolute', width: size.line, height: size.line, overflow: 'hidden' },
});
