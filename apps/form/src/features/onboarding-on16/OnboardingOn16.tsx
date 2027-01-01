// Onboarding: Know your starting point. A calm first run for adults: a few questions, three optional check-ins that each
// leave one private mark, and a first plan with a reason for every part. Fictional and local: nothing is saved or sent.
import { useCallback, useEffect, useMemo, useRef, useState, type RefObject } from 'react';
import { Platform, Pressable, ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import Reanimated, { useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Person } from './body/Person';
import { CheckDoing, CheckList, CheckMemory, CheckNote, CheckReady } from './checks';
import { FlowContext, openCheck, parseRoute, routeName, useFlow, type FlowValue, type Route } from './flow';
import { canTry, CHECKS, EMPTY, isReading, missing, SAMPLE, SCREENS, SCREEN_IDS, workoutName, type Answers } from './model';
import { ConfirmBody, ConfirmFoot, Keep, Plan, Ready, StartingPoint, } from './plan';
import { Aim, Care, Expect, ExperienceScreen, PlaceScreen, Rules, Week, Weight } from './questions';
import { finishedWorkout, forgetWorkouts, keptWorkout, Workout } from './workout';
import { face, gap, needle, settle, size, type LookId } from './settings';
import { Ask, Button, Chips, EnvProvider, IconButton, Room, Sheet, Txt, useEnv, type SheetContent } from './ui';
import { useReduceMotion } from '../shared/motionProvider';
import { dim } from './tokens';

export function OnboardingOn16({ initialScreen }: { initialScreen?: string }) {
  const [first] = useState(() => parseRoute(initialScreen));
  const [route, setRoute] = useState<Route>(first), [answers, setAnswers] = useState<Answers>(first.screen === 'welcome' ? EMPTY : SAMPLE), [before, setBefore] = useState<Answers | null>(null), [sheet, setSheet] = useState<SheetContent | null>(null), [way, setWay] = useState<1 | -1>(1), scroll = useRef<ScrollView | null>(null), offset = useRef(0);
  const index = SCREEN_IDS.indexOf(route.screen), screen = SCREENS[index], name = sheet?.testID === 'confirm-sheet' ? 'confirm' : routeName(route), calm = useReduceMotion();

  // The owner's preview frame shows which screen is open.
  useEffect(() => { if (Platform.OS === 'web' && typeof window !== 'undefined') window.parent?.postMessage({ type: 'form-preview:screen', screen: name }, '*'); }, [name]);

  const marked = CHECKS.some((c) => isReading(answers.checks[c.id]));
  const go = useCallback((to: Route) => { setSheet(null); setBefore(null); setWay(1); setRoute(to); }, []);
  const flow = useMemo<FlowValue>(() => ({
    answers, route, before, go, way,
    bringUp: (part) => { setTimeout(() => part?.measureInWindow((_x, y) => { const list = scroll.current as unknown as View | null; list?.measureInWindow?.((_lx, top) => scroll.current?.scrollTo({ y: Math.max(0, offset.current + y - top - gap.s12), animated: !calm })); }), 60); },
    update: (patch, undoable) => { setBefore(undoable ? answers : null); setAnswers({ ...answers, ...patch }); },
    undo: () => { if (before) { setAnswers(before); setBefore(null); } },
    next: () => {
      if (route.check) { go({ screen: 'checks' }); return; }
      // With no mark there is no starting point to show, so that page is passed by in both directions.
      go({ screen: SCREEN_IDS[Math.min(SCREEN_IDS.length - 1, index + (route.screen === 'checks' && !marked ? 2 : 1))] });
    },
    back: () => {
      if (route.check && route.phase && route.phase !== 'ready' && canTry(route.check, answers)) go({ ...route, phase: 'ready' });
      else if (route.check || route.panel) go({ screen: route.screen });
      else go({ screen: SCREEN_IDS[Math.max(0, index - (route.screen === 'weight' && !marked ? 2 : 1))] });
      setWay(-1);
    },
    startOver: () => { forgetWorkouts(); setAnswers({ ...EMPTY, look: answers.look }); go({ screen: 'welcome' }); },
  }), [answers, route, before, go, index, way, calm, marked]);

  return (
    <FlowContext.Provider value={flow}>
      <EnvProvider tone={screen.tone} look={answers.look} openSheet={setSheet}>
        <View testID="onboarding-on16" style={s.root}>
          <Room tone={screen.tone} look={answers.look} along={index / (SCREENS.length - 1)} calm={calm} />
          <Page key={routeName(route)} sheetFor={setSheet} scroll={scroll} offset={offset} />
          <Sheet sheet={sheet} onClose={() => setSheet(null)} look={answers.look} />
          {route.panel === 'confirm' && !sheet ? <OpenConfirm open={setSheet} /> : null}
        </View>
      </EnvProvider>
    </FlowContext.Provider>
  );
}

function confirmSheet(flow: FlowValue, close: () => void): SheetContent {
  return { title: workoutName, testID: 'confirm-sheet', body: <ConfirmBody />, foot: <ConfirmFoot onStart={() => flow.go({ screen: 'ready', panel: 'session' })} onLater={() => { close(); flow.go({ screen: 'ready' }); }} /> };
}
/** Opens the confirmation when a reviewer goes straight to it. */
function OpenConfirm({ open }: { open: (s: SheetContent | null) => void }) {
  const flow = useFlow(), done = useRef(false);
  useEffect(() => { if (!done.current) { done.current = true; open(confirmSheet(flow, () => open(null))); } }, [flow, open]);
  return null;
}

/* ---------------- one page: header, content, one main action ---------------- */

function Page({ sheetFor, scroll, offset }: { sheetFor: (s: SheetContent | null) => void; scroll: RefObject<ScrollView | null>; offset: RefObject<number> }) {
  useEffect(() => { offset.current = 0; }, [offset]);
  const flow = useFlow(), { route, answers, way } = flow, { tone, calm, big } = useEnv(), insets = useSafeAreaInsets(), { height } = useWindowDimensions();
  const slide = useSharedValue(calm ? 1 : 0);
  useEffect(() => { slide.value = calm ? 1 : withSpring(1, settle); }, [calm, slide]);
  // The page comes in from the right and settles; it is readable and tappable from its first frame.
  const move = useAnimatedStyle(() => ({ opacity: 0.65 + Math.min(1, slide.value) * 0.35, transform: [{ translateX: (1 - slide.value) * 36 * way }] }));
  if (route.screen === 'welcome') return <Welcome />;
  if (route.panel && route.panel !== 'confirm') return <Workout start={route.panel} onLeave={() => flow.go({ screen: 'ready' })} />;
  const doing = route.phase === 'doing', footer = route.check ? null : <Footer sheetFor={sheetFor} />, inline = big || height < 560;
  return (
    <View style={[s.fill, { paddingTop: insets.top }]}>
      <Header />
      <Reanimated.View style={[s.fill, move]}>
        {route.check && !doing ? <Body /> : (
        <ScrollView ref={scroll} onScroll={(e) => { offset.current = e.nativeEvent.contentOffset.y; }} scrollEventThrottle={32} testID="on16-scroll" style={s.fill} contentContainerStyle={[s.content, doing && s.contentFull, { paddingBottom: (footer && !inline ? gap.s24 : insets.bottom + gap.s24) }]} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
          <Body />
          {inline ? footer : null}
        </ScrollView>)}
      </Reanimated.View>
      {inline || !footer ? null : <View style={[s.footer, { paddingBottom: insets.bottom + gap.s12, backgroundColor: answers.look === 'easy' ? tone.room : undefined }]}>{footer}</View>}
    </View>
  );
}

function Body() {
  const { route } = useFlow();
  if (route.check) {
    if (route.phase === 'doing') return <CheckDoing id={route.check} />;
    if (route.phase === 'note') return <CheckNote id={route.check} />;
    if (route.phase === 'memory') return <CheckMemory id={route.check} />;
    return <CheckReady id={route.check} />;
  }
  switch (route.screen) {
    case 'aim': return <Aim />;
    case 'experience': return <ExperienceScreen />;
    case 'expect': return <Expect />;
    case 'place': return <PlaceScreen />;
    case 'week': return <Week />;
    case 'rules': return <Rules />;
    case 'care': return <Care />;
    case 'checks': return <CheckList />;
    case 'start': return <StartingPoint />;
    case 'weight': return <Weight />;
    case 'plan': return <Plan />;
    case 'keep': return <Keep />;
    default: return <Ready />;
  }
}

function Footer({ sheetFor }: { sheetFor: (s: SheetContent | null) => void }) {
  const flow = useFlow(), { answers, route, next, go, update } = flow, why = missing(route.screen, answers);
  if (route.screen === 'checks') {
    const left = CHECKS.filter((c) => !answers.checks[c.id]), any = CHECKS.some((c) => isReading(answers.checks[c.id]));
    if (!left.length) return <Button label={any ? 'See my starting point' : 'Continue'} onPress={next} testID="on16-continue" />;
    return (
      <View style={s.actions}>
        <Button label={left.length === CHECKS.length ? 'Begin with the first' : `Next: ${left[0].name.toLowerCase()}`} onPress={() => go(openCheck(left[0].id, answers))} testID="on16-continue" />
        <Button kind="plain" label={any ? 'That’s enough for today' : 'Continue without them'} onPress={next} testID="on16-skip" />
      </View>
    );
  }
  if (route.screen === 'ready') {
    const kept = keptWorkout(answers), over = <Button kind="plain" label="Start the setup over" testID="on16-over" onPress={() => sheetFor({ title: 'Start the setup over?', testID: 'over-sheet', body: <Ask text="Your answers, your marks and anything you logged are erased." yes="Erase and start over" no="Keep everything" onNo={() => sheetFor(null)} onYes={flow.startOver} /> })} />;
    if (finishedWorkout()) return <View style={s.actions}><Button label="See what you did" onPress={() => go({ screen: 'ready', panel: 'finished' })} testID="on16-continue" />{over}</View>;
    if (kept) return (
      <View style={s.actions}>
        <Button label="Carry on" onPress={() => go({ screen: 'ready', panel: 'session' })} testID="on16-continue" />
        <Button kind="plain" label="See what is in it" onPress={() => sheetFor(confirmSheet(flow, () => sheetFor(null)))} testID="on16-see" />
      </View>
    );
    return (
      <View style={s.actions}>
        <Button label="See the first workout" onPress={() => sheetFor(confirmSheet(flow, () => sheetFor(null)))} testID="on16-continue" />
        {over}
      </View>
    );
  }
  if (route.screen === 'weight') return <Button label={answers.weight === null ? 'Continue without it' : 'Use this weight'} onPress={next} testID="on16-continue" />;
  if (route.screen === 'keep') return <Button label="Continue" onPress={() => { if (!answers.keep) update({ keep: 'phone' }); next(); }} testID="on16-continue" />;
  const untouched = route.screen === 'care' && !answers.areas.length && !answers.areasNone && !answers.condition;
  return (
    <View style={s.actions}>
      {why ? <Txt role="small" soft align="center" accessibilityLiveRegion="polite">{why}</Txt> : null}
      <Button label={untouched ? 'Skip these questions' : route.screen === 'plan' ? 'This looks right' : 'Continue'} disabled={!!why} note={why} onPress={next} testID="on16-continue" />
    </View>
  );
}

function Header() {
  const { route, back } = useFlow(), { tone, calm, look } = useEnv(), index = SCREEN_IDS.indexOf(route.screen), share = index / (SCREENS.length - 1), at = useSharedValue(calm ? share : Math.max(0, (index - 1) / (SCREENS.length - 1)));
  useEffect(() => { at.value = calm ? share : withSpring(share, needle); }, [share, calm, at]);
  const run = useAnimatedStyle(() => ({ width: `${Math.max(0, at.value) * 100}%` }));
  return (
    <View style={s.header}>
      <View style={s.headerRow}>
        <IconButton icon="arrow-left" label="Back" onPress={back} testID="on16-back" />
        <Txt role="smallStrong" cap soft align="center" numberOfLines={1} style={s.fill}>{SCREENS[index].part}</Txt>
        <LookButton />
      </View>
      <View style={[s.progress, { backgroundColor: tone.faint, height: look === 'easy' ? 4 : 3 }]} accessible accessibilityRole="progressbar" accessibilityLabel={`Step ${index} of ${SCREENS.length - 1}`} aria-valuemin={0} aria-valuemax={SCREENS.length - 1} aria-valuenow={index}>
        <Reanimated.View style={[s.progressRun, { backgroundColor: tone.mark }, run]}><View style={[s.progressMark, { backgroundColor: tone.mark }]} /></Reanimated.View>
      </View>
    </View>
  );
}

const LOOKS: readonly { id: LookId; title: string }[] = [{ id: 'standard', title: 'Standard' }, { id: 'easy', title: 'Easier to see' }];
function LookButton() {
  const { answers, update } = useFlow(), { tone } = useEnv(), easy = answers.look === 'easy';
  return (
    <Pressable testID="on16-look" accessibilityRole="switch" aria-checked={easy} accessibilityLabel="Easier to see: larger letters and stronger contrast" onPress={() => update({ look: easy ? 'standard' : 'easy' })}
      style={({ pressed }) => [s.look, { backgroundColor: easy || pressed ? tone.liftOn : tone.lift }]}><Text allowFontScaling={false} style={{ fontFamily: face.strong, fontSize: dim.shell.inline.fontSize, lineHeight: dim.shell.inline.lineHeight, color: tone.ink }}>Aa</Text></Pressable>
  );
}

function Welcome() {
  const { answers, update, next } = useFlow(), { tone, calm, big, openSheet } = useEnv(), insets = useSafeAreaInsets(), { height } = useWindowDimensions(), room = big ? 0 : Math.max(0, height - 500);
  return (
    <ScrollView style={s.fill} contentContainerStyle={[s.welcome, { paddingTop: insets.top + gap.s16, paddingBottom: insets.bottom + gap.s12 }]} showsVerticalScrollIndicator={false} testID="on16-welcome">
      <Txt role="heading" accessibilityLabel="form" style={{ fontFamily: dim.shell.inline.fontFamily, fontSize: dim.shell.inline.fontSize2, lineHeight: dim.shell.inline.lineHeight2 }}>form</Txt>
      {room > 90 ? <Person move="stand" mode={calm ? 'still' : 'play'} at={0} tone="paper" person="three" turnable zoom={1} reduceMotion={calm} label="A person standing at ease" style={{ height: Math.min(420, room), marginHorizontal: -size.gutter }} /> : null}
      <View style={s.welcomeText}>
        <Txt role="hero" accessibilityRole="header">Know your starting point</Txt>
        <Txt soft>A few questions and three short check-ins, if you want them. Then a strength plan with a reason for every part.</Txt>
      </View>
      <View style={s.actions}>
        <Chips row single label="How the app looks" testID="on16-look-choice" options={LOOKS} selected={[answers.look]} onToggle={(look) => update({ look })} />
        <Button label="Begin" onPress={next} testID="on16-continue" style={{ marginTop: gap.s8 }} />
        <Button kind="plain" label="I already have an account" testID="on16-sign-in" onPress={() => openSheet({ title: 'Welcome back', testID: 'sign-in-sheet', body: <SignIn /> })} />
      </View>
    </ScrollView>
  );
}
function SignIn() {
  const [asked, setAsked] = useState<string | null>(null);
  return (
    <View style={{ gap: gap.s12 }}>
      <Txt soft>Sign in and your plan and marks come back.</Txt>
      <Button kind="soft" label="Continue with Apple" onPress={() => setAsked('Sign in with Apple would open here.')} /><Button kind="soft" icon="mail" label="Continue with email" onPress={() => setAsked('Email sign-in would open here.')} />
      {asked ? <Txt role="small" accessibilityLiveRegion="polite">{`${asked} This is a preview, so nothing is sent.`}</Txt> : null}
    </View>
  );
}

const s = StyleSheet.create({
  root: { flex: 1, overflow: 'hidden' }, fill: { flex: 1 }, actions: { gap: gap.s4 },
  content: { paddingHorizontal: size.gutter, paddingTop: gap.s20, gap: gap.s20, width: '100%', maxWidth: size.maxWidth, alignSelf: 'center' }, contentFull: { flexGrow: 1 },
  footer: { paddingHorizontal: size.gutter, paddingTop: gap.s12, width: '100%', maxWidth: size.maxWidth, alignSelf: 'center' },
  header: { paddingTop: gap.s8 }, headerRow: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: gap.s12, minHeight: size.header - 4 },
  look: { width: size.target, height: size.target, borderRadius: size.target / 2, alignItems: 'center', justifyContent: 'center' },
  progress: { marginTop: gap.s4 }, progressRun: { position: 'absolute', left: 0, top: 0, bottom: 0 }, progressMark: { position: 'absolute', right: dim.shell.progressMark.right, top: dim.shell.progressMark.top, width: dim.shell.progressMark.width, height: dim.shell.progressMark.height, borderRadius: dim.shell.progressMark.borderRadius },
  welcome: { flexGrow: 1, justifyContent: 'space-between', paddingHorizontal: size.gutter, gap: gap.s12, width: '100%', maxWidth: size.maxWidth, alignSelf: 'center' }, welcomeText: { gap: gap.s8 },
});
