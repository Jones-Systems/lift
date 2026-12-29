// ON19, "Why this and not another": every answer shows what an ordinary fixed plan would do and what Form does instead.
// Fictional and local: nothing is saved or sent.
import { useCallback, useEffect, useRef, useState } from 'react';
import { Platform, ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import Reanimated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Figure } from './body';
import { buildPlan, EMPTY, isScreen, ready, SAMPLE, SCREENS, startOf, type Answers, type ScreenId } from './model';
import { Field, Reveal } from './Split';
import { applyEdits, applyNext, fitsFor, PlanScreen, titleOf, type Edits } from './Plan';
import { Before, Care, Expect, Honest, Look, Place, Proof, Start, Want, Week, Welcome, type ScreenProps } from './screens';
import { motion as M, size as Z, space as S } from './tokens';
import { Button, EASE, IconButton, OnField, T, UiProvider, useUi } from './ui';
import { WorkoutScreen, type WorkoutSummary } from './Workout';

/** `plan-open` opens the plan with its first row open, `workout-rest` a workout at a rest, and so on. */
function parse(state: string | undefined): { screen: ScreenId | 'workout'; detail?: string; look?: 'easier' } {
  const [name = '', detail, more] = (state ?? '').split('-');
  const easier = detail === 'easier' || more === 'easier';
  if (name === 'workout') return { screen: 'workout', detail, look: easier ? 'easier' : undefined };
  return { screen: isScreen(name) ? name : 'welcome', detail, look: easier ? 'easier' : undefined };
}

export function OnboardingWhy({ state }: { state?: string }) {
  const start = parse(state);
  return <UiProvider look={start.look}>{state === 'figure' ? <FigureCheck /> : <Flow start={start} />}</UiProvider>;
}
const FigureCheck = () => <View style={s.fill}><Figure move="chair-squat" mode="play" calm={false} label="Chair squat" /></View>;

function tell(screen: string): void {
  if (Platform.OS !== 'web' || typeof window === 'undefined') return;
  window.parent.postMessage({ type: 'form-preview:screen', screen }, '*');
}

function Flow({ start }: { start: ReturnType<typeof parse> }) {
  const { c, calm, openSheet } = useUi(), insets = useSafeAreaInsets(), { height } = useWindowDimensions();
  const [at, setAt] = useState<ScreenId | 'workout'>(start.screen), fresh = start.screen === 'welcome' || start.detail === 'empty';
  const [answers, setAnswers] = useState<Answers>(() => (fresh ? EMPTY : SAMPLE)), [past, setPast] = useState<readonly Answers[]>([]);
  const [edits, setEdits] = useState<Edits>({}), [saved, setSaved] = useState(false), /** Workouts finished here, the newest first. */ [log, setLog] = useState<readonly WorkoutSummary[]>([]), done = log[0] ?? null, /** The answers as they were when a question was opened from the plan. That question leads straight back. */ [before, setBefore] = useState<Answers | null>(null), [detail, setDetail] = useState(start.detail);
  const scroll = useRef<ScrollView | null>(null), index = at === 'workout' ? SCREENS.length : SCREENS.indexOf(at);
  const arrived = useRef(false), page = useRef<View | null>(null);
  useEffect(() => {
    tell(at);
    // A reader and a keyboard start each new screen at its heading.
    if (arrived.current && Platform.OS === 'web') {
      const el = (page.current as unknown as HTMLElement | null)?.querySelector?.<HTMLElement>('[role="heading"]');
      if (el) { el.tabIndex = -1; el.focus({ preventScroll: true }); }
    }
    arrived.current = true;
  }, [at]);

  // A second tap that lands on the next screen's button belongs to the first one.
  const turned = useRef(0);
  const go = useCallback((next: ScreenId | 'workout', moment?: string) => { if (Date.now() - turned.current < M.swap) return; turned.current = Date.now(); setAt(next); setPast([]); setDetail(moment); setBefore(null); scroll.current?.scrollTo({ y: 0, animated: false }); }, []);
  const reveal = useCallback((y: number) => { if (height < 760) scroll.current?.scrollTo({ y: Math.max(0, y - Z.target), animated: !calm }); }, [height, calm]);
  const set = (patch: Partial<Answers>) => {
    const next = { ...answers, ...patch }; if (JSON.stringify(next) === JSON.stringify(answers)) return;
    setPast((p) => [...p, answers].slice(-20)); setAnswers(next);
  };
  const undo = () => { const last = past[past.length - 1]; if (!last) return; setAnswers(last); setPast(past.slice(0, -1)); };
  const missing = at === 'workout' ? null : ready(at, answers), props: ScreenProps = { a: answers, set, undo, canUndo: past.length > 0, go };

  // The plan stands on the green that has been Form's side all along. It takes the whole screen from the right.
  const deep = at === 'plan' || at === 'workout', cover = useSharedValue(deep ? 1 : 0), { width } = useWindowDimensions();
  useEffect(() => { cover.value = deep ? withTiming(1, { duration: calm ? M.reduced : M.open, easing: EASE }) : 0; }, [deep, cover, calm]);
  const sweep = useAnimatedStyle(() => ({ transform: [{ translateX: -cover.value * (width + 2) }] }));

  const change = (screen: ScreenId) => { if (Date.now() - turned.current < M.swap) return; go(screen); setBefore(answers); };
  // Leaving a changed question half answered brings the earlier answer back, so the plan never rests on half of one.
  const back = () => { if (!before) { go(SCREENS[index - 1]); return; } if (missing) setAnswers(before); go('plan'); };

  if (at === 'workout') {
    const plan = applyEdits(buildPlan(answers), edits);
    return <View ref={page} testID="onboarding-why" style={s.fill}><Field /><OnField><WorkoutScreen past={log} fits={fitsFor(answers)} start={startOf(answers)} items={plan.items} name={titleOf(plan, answers)} initial={detail} onLeave={() => go('plan')} onFinished={(summary) => { setLog([summary, ...log]); setEdits(applyNext(edits, summary.next)); }} /></OnField></View>;
  }
  if (at === 'plan' && !buildPlan(answers).items.length) {
    return (
      <View ref={page} testID="onboarding-why" style={s.fill}><Field /><OnField>
        <Header at={at} index={index} onBack={() => go('honest')} />
        <View style={[s.fill, s.wait]} testID="why-plan-wait"><T role="title" accessibilityRole="header">Let’s get that checked first.</T><T>What you told us touches every movement we’d choose. New, severe or worsening pain should be checked by a clinician before you train it.</T><T>Your answers are kept. Come back when you’ve been seen, and your plan starts from here.</T></View>
        <View style={[s.foot, { paddingBottom: Math.max(insets.bottom, S.l) }]}><Button label="Change my answer" onPress={() => change('care')} testID="why-plan-wait-change" /></View>
      </OnField></View>
    );
  }
  const header = <Header at={at} index={index} title={done ? 'Your plan' : undefined} changing={!!before} onBack={back} />;
  if (at === 'plan') {
    return (
      <View ref={page} testID="onboarding-why" style={s.fill}>
        <Field />
        <OnField>{header}<PlanScreen answers={answers} edits={edits} setEdits={setEdits} onGo={change} onBegin={() => go('workout')} saved={saved} done={done} count={log.length} onHistory={() => go('workout', 'history')} initial={detail}
          onSave={() => openSheet({ title: 'Keep this plan', testID: 'why-save', body: <><T>An account keeps your plan and answers when you change phones. Until then, everything stays on this one.</T><T tone="soft">This is a preview, so no account is made and nothing is sent.</T></>, foot: <SaveChoices onSave={() => setSaved(true)} /> })} /></OnField>
        <Reanimated.View pointerEvents="none" style={[StyleSheet.absoluteFill, { backgroundColor: c.paper, borderBottomRightRadius: Z.turn }, sweep]} />
      </View>
    );
  }
  return (
    <View ref={page} testID="onboarding-why" style={s.fill}>
      <Field /><View style={{ backgroundColor: c.paper }}>{header}</View>
      <Reveal.Provider value={reveal}><ScrollView key={at} ref={scroll} testID="why-scroll" style={s.fill} contentContainerStyle={s.scroll} showsVerticalScrollIndicator={false}>
        {at === 'welcome' ? <Welcome /> : null}
        {at === 'before' ? <Before {...props} /> : null}
        {at === 'want' ? <Want {...props} /> : null}
        {at === 'expect' ? <Expect {...props} /> : null}
        {at === 'start' ? <Start {...props} /> : null}
        {at === 'week' ? <Week {...props} /> : null}
        {at === 'proof' ? <Proof {...props} /> : null}
        {at === 'place' ? <Place {...props} /> : null}
        {at === 'care' ? <Care {...props} /> : null}
        {at === 'look' ? <Look /> : null}
        {at === 'honest' ? <Honest {...props} /> : null}
      </ScrollView></Reveal.Provider>
      <OnField>
        <View style={[s.foot, { paddingBottom: Math.max(insets.bottom, height < 700 ? S.m : S.l) }]}>
          <Button testID="why-continue" label={missing ?? (before ? 'Back to my plan' : at === 'welcome' ? 'Begin' : at === 'honest' ? 'See my plan' : 'Continue')} disabled={!!missing && at !== 'honest' && !(at === 'care' && answers.care.length)} waits={!!missing}
            onPress={() => { if (!missing) go(before ? 'plan' : SCREENS[index + 1]); else if (at === 'honest') scroll.current?.scrollToEnd({ animated: !calm }); else scroll.current?.scrollTo({ y: 0, animated: !calm }); }} />
        </View>
      </OnField>
    </View>
  );
}

function SaveChoices({ onSave }: { onSave: () => void }) {
  const { closeSheet } = useUi(), done = () => { onSave(); closeSheet(); };
  return <><Button label="Continue with Apple" onPress={done} testID="why-save-apple" /><Button kind="second" label="Use email" onPress={done} testID="why-save-email" /><Button kind="plain" label="Not now" onPress={closeSheet} testID="why-save-later" /></>;
}

function Header({ at, index, onBack, changing = false, title = 'Your first plan' }: { /** Opened from the plan to change one answer. */ changing?: boolean; at: ScreenId; index: number; onBack: () => void; title?: string }) {
  const { c, look, setLook, openSheet } = useUi(), insets = useSafeAreaInsets(), deep = at === 'plan', steps = SCREENS.length - 2, step = Math.min(index, steps);
  return (
    <View style={[s.header, { paddingTop: insets.top }]}>
      {at === 'welcome' ? <T role="title" style={s.word}>form</T> : <IconButton icon="arrow-left" label="Back" onPress={onBack} testID="why-back" />}
      {at === 'welcome' ? <View style={s.fill} /> : deep || changing ? <T role="strong" style={s.fill}>{deep ? title : 'Change your answer'}</T> : (
        <View style={s.progress} accessible accessibilityRole="progressbar" accessibilityLabel={`Step ${step} of ${steps}`} accessibilityValue={{ min: 1, max: steps, now: step }}>
          <View style={[s.track, { backgroundColor: c.track }]}><View style={[s.track, { backgroundColor: c.green, width: `${(step / steps) * 100}%` }]} /></View>
          <T role="small" tone="soft">{`${step} of ${steps}`}</T>
        </View>
      )}
      {at === 'welcome' ? <Button kind="plain" testID="why-have-account" label="Sign in" onPress={() => openSheet({ title: 'Sign in', body: 'Sign-in opens here in the app. This is a preview, so there is no account to open.' })} /> : null}
      <Button kind="plain" label="Aa" say="Easier to see" on={look === 'easier'} testID="why-look-toggle" onPress={() => setLook(look === 'easier' ? 'standard' : 'easier')} />
    </View>
  );
}

const s = StyleSheet.create({
  fill: { flex: 1 }, scroll: { flexGrow: 1 }, header: { minHeight: Z.header, flexDirection: 'row', alignItems: 'center', paddingHorizontal: S.s }, word: { paddingLeft: Z.gutter - S.s },
  progress: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: S.m, paddingLeft: S.xs }, track: { height: S.xs, borderRadius: S.hair, flexGrow: 1 },
  wait: { paddingHorizontal: Z.gutter, paddingTop: S.xl, gap: S.l }, foot: { paddingHorizontal: Z.gutter, paddingTop: S.m },
});
