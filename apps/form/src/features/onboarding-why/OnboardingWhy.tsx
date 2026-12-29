// ON19, "Why this and not another": every answer shows what an ordinary fixed plan would do and what Form does instead.
// Fictional and local: nothing is saved or sent.
import { useCallback, useEffect, useRef, useState } from 'react';
import { Platform, ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import Reanimated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Figure } from './body';
import { buildPlan, EMPTY, isScreen, ready, SAMPLE, SCREENS, type Answers, type ScreenId } from './model';
import { applyEdits, PlanScreen, type Edits } from './Plan';
import { Before, Care, Expect, Honest, Look, Place, Proof, Start, Want, Week, Welcome, type ScreenProps } from './screens';
import { motion as M, size as Z, space as S } from './tokens';
import { Button, EASE, IconButton, OnField, T, UiProvider, useUi } from './ui';
import { WorkoutScreen } from './Workout';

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
  const { c, calm, openSheet, look } = useUi(), insets = useSafeAreaInsets(), { height } = useWindowDimensions();
  const [at, setAt] = useState<ScreenId | 'workout'>(start.screen), fresh = start.screen === 'welcome' || start.detail === 'empty';
  const [answers, setAnswers] = useState<Answers>(() => (fresh ? EMPTY : SAMPLE)), [past, setPast] = useState<readonly Answers[]>([]);
  const [edits, setEdits] = useState<Edits>({}), [saved, setSaved] = useState(false), [detail, setDetail] = useState(start.detail);
  const scroll = useRef<ScrollView | null>(null), index = at === 'workout' ? SCREENS.length : SCREENS.indexOf(at);
  useEffect(() => { tell(at); }, [at]);

  const go = useCallback((next: ScreenId | 'workout') => { setAt(next); setPast([]); setDetail(undefined); scroll.current?.scrollTo({ y: 0, animated: false }); }, []);
  const set = (patch: Partial<Answers>) => { setPast((p) => [...p, answers].slice(-20)); setAnswers({ ...answers, ...patch }); };
  const undo = () => { const last = past[past.length - 1]; if (!last) return; setAnswers(last); setPast(past.slice(0, -1)); };
  const missing = at === 'workout' ? null : ready(at, answers), props: ScreenProps = { a: answers, set, undo, canUndo: past.length > 0, go };

  // The plan stands on the green that has been Form's side all along. It takes the whole screen from the right.
  const deep = at === 'plan' || at === 'workout', cover = useSharedValue(deep ? 1 : 0), { width } = useWindowDimensions();
  useEffect(() => { cover.value = deep ? withTiming(1, { duration: calm ? M.reduced : M.open, easing: EASE }) : 0; }, [deep, cover, calm]);
  const sweep = useAnimatedStyle(() => ({ transform: [{ translateX: (1 - cover.value) * width * (1 - Z.fixedShare) }] }));

  if (at === 'workout') {
    const plan = applyEdits(buildPlan(answers), edits);
    return <View testID="onboarding-why" style={[s.fill, { backgroundColor: c.field }]}><OnField><WorkoutScreen key={look} items={plan.items} name={plan.name} initial={detail} onLeave={() => go('plan')} onFinished={() => undefined} /></OnField></View>;
  }
  const header = <Header at={at} index={index} onBack={() => go(SCREENS[index - 1])} />;
  if (at === 'plan') {
    return (
      <View testID="onboarding-why" style={[s.fill, { backgroundColor: c.paper }]}>
        <Reanimated.View style={[StyleSheet.absoluteFill, { backgroundColor: c.field }, sweep]} />
        <OnField>{header}<PlanScreen answers={answers} edits={edits} setEdits={setEdits} onGo={go} onBegin={() => go('workout')} saved={saved} initial={detail}
          onSave={() => openSheet({ title: 'Keep this plan', testID: 'why-save', body: <><T>An account keeps your plan and answers when you change phones. Until then, everything stays on this one.</T><T tone="soft">This is a preview, so no account is made and nothing is sent.</T></>, foot: <SaveChoices onSave={() => setSaved(true)} /> })} /></OnField>
      </View>
    );
  }
  const open = at === 'welcome' || at === 'expect' || at === 'proof' || (at === 'before' && !!answers.before) || (at === 'want' && !!answers.goals.length) || (at === 'start' && !!answers.start) || (at === 'week' && !!answers.minutes)
    || (at === 'place' && (answers.place === 'gym' || (answers.place === 'home' && answers.gear.length > 0))) || (at === 'care' && (answers.careState !== 'open' || answers.care.length > 0));
  return (
    <View testID="onboarding-why" style={[s.fill, { backgroundColor: c.paper }]}>
      {header}
      <ScrollView key={at} ref={scroll} testID="why-scroll" style={s.fill} contentContainerStyle={s.scroll} showsVerticalScrollIndicator={false}>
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
      </ScrollView>
      <OnField>
        <View style={[s.foot, { backgroundColor: c.field, paddingBottom: Math.max(insets.bottom, height < 700 ? S.m : S.l) }]}>
          {open ? <Corner /> : null}
          <Button testID="why-continue" label={missing ?? (at === 'welcome' ? 'Begin' : at === 'honest' ? 'See my plan' : 'Continue')} disabled={!!missing} onPress={() => go(SCREENS[index + 1])} />
          {at === 'welcome' ? <Button kind="plain" testID="why-have-account" label="I already have an account" onPress={() => openSheet({ title: 'Sign in', body: 'Sign-in opens here in the app. This is a preview, so there is no account to open.' })} /> : null}
        </View>
      </OnField>
    </View>
  );
}

/** Rounds the inner corner where the paper column ends and the green runs under it. */
function Corner() {
  const { c, stacked } = useUi();
  if (stacked) return null;
  return <View pointerEvents="none" style={[s.corner, { backgroundColor: c.field }]}><View style={[s.fill, { backgroundColor: c.paper, borderBottomRightRadius: Z.turn }]} /></View>;
}

function SaveChoices({ onSave }: { onSave: () => void }) {
  const { closeSheet } = useUi(), done = () => { onSave(); closeSheet(); };
  return <><Button label="Continue with Apple" onPress={done} testID="why-save-apple" /><Button kind="second" label="Use email" onPress={done} testID="why-save-email" /><Button kind="plain" label="Not now" onPress={closeSheet} testID="why-save-later" /></>;
}

function Header({ at, index, onBack }: { at: ScreenId; index: number; onBack: () => void }) {
  const { c, look, setLook } = useUi(), insets = useSafeAreaInsets(), deep = at === 'plan', steps = SCREENS.length - 2, step = Math.min(index, steps);
  return (
    <View style={[s.header, { paddingTop: insets.top }]}>
      {at === 'welcome' ? <T role="title" style={s.word}>form</T> : <IconButton icon="arrow-left" label="Back" onPress={onBack} testID="why-back" />}
      {at === 'welcome' ? <View style={s.fill} /> : deep ? <T role="strong" style={s.fill}>Your first plan</T> : (
        <View style={s.progress} accessible accessibilityRole="progressbar" accessibilityLabel={`Step ${step} of ${steps}`} accessibilityValue={{ min: 1, max: steps, now: step }}>
          <View style={[s.track, { backgroundColor: c.track }]}><View style={[s.track, { backgroundColor: c.green, width: `${(step / steps) * 100}%` }]} /></View>
          <T role="small" tone="soft">{`${step} of ${steps}`}</T>
        </View>
      )}
      <Button kind="plain" label="Aa" testID="why-look-toggle" onPress={() => setLook(look === 'easier' ? 'standard' : 'easier')} />
    </View>
  );
}

const s = StyleSheet.create({
  fill: { flex: 1 }, scroll: { flexGrow: 1 }, header: { minHeight: Z.header, flexDirection: 'row', alignItems: 'center', paddingHorizontal: S.s }, word: { paddingLeft: Z.gutter - S.s },
  progress: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: S.m, paddingLeft: S.xs }, track: { height: S.xs, borderRadius: S.hair, flexGrow: 1 },
  foot: { paddingHorizontal: Z.gutter, paddingTop: S.m }, corner: { position: 'absolute', top: -Z.turn, left: `${Z.fixedShare * 100}%`, marginLeft: -Z.turn, width: Z.turn, height: Z.turn },
});
