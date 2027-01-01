// Onboarding, "Show your sources". Paper is the reader's side; pale sage is the research under it. Opening a study
// lifts the page like a cover, shows the study beneath, and keeps the page's lower edge in view to bring it back.
// Fictional and local: nothing is saved or sent, and the first workout opens only after it has been confirmed.
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { BackHandler, Platform, Pressable, ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import Reanimated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { motionEasing } from '../shared/motion';
import { isSourceId, linkText, SOURCES, sourceOf, type SourceId } from './evidence';
import { AGES, CARE,  GEAR, GOALS, holdFirst, INITIAL, OPTIONAL, PLACES, ready, SAMPLE, spokenDays, STARTS, STEP_IDS, STEPS, upcoming, type Answers, type Edits, type StepId } from './model';
import { BeginStep, Check, ConfirmStart, KeepSheet, PlanStep } from './PlanPages';
import { AgeStep, CareStep, GoalStep, PlaceStep, PlanLine, Reading, SafetyStep, StartStep, WeekStep, type StepProps } from './questions';
import { Ahead, Method, MissedStep, Welcome } from './research';
import { Library, StudyPage, type Under } from './StudyPages';
import { EDGE, R, S, SHADE, SHADOW, SIZE, STUDY, TIME } from './tokens';
import { Button, EdgeBelow, Reveal, type Box, Ground, Icon, Label, Light, PageMark, SourceOpener, Txt, useLook, useSourceFonts } from './ui';
import { Workout } from './Workout';

/** Where the edge of the study shows under the question, and which study that is for the answer given. */
const PEEKS: Partial<Record<StepId, (a: Answers) => SourceId | null>> = {
  goal: (a) => GOALS.find((x) => x.id === a.goal)?.source ?? null, start: (a) => STARTS.find((x) => x.id === a.start)?.source ?? null,
  age: (a) => AGES.find((x) => x.id === a.age)?.source ?? null, safety: () => 'riebe',
};
/** On the web, a covered layer cannot be reached by keyboard. Phones use the accessibility props beside it. */
const setInert = (view: unknown, on: boolean) => { if (Platform.OS === 'web') (view as { toggleAttribute?: (name: string, on: boolean) => void } | null)?.toggleAttribute?.('inert', on); };
function useInert(on: boolean) { const ref = useRef<View | null>(null); useEffect(() => { setInert(ref.current, on); }); return ref; }
/** Moves focus without drawing the browser's ring, which is for someone who got there by keyboard. It is back once focus moves on. */
function focusQuietly(node: HTMLElement | null) {
  if (!node?.focus) return;
  if (node.style) { node.style.outline = 'none'; node.addEventListener?.('blur', () => { node.style.outline = ''; }, { once: true }); }
  node.focus({ preventScroll: true });
}
/** Moves the keyboard into a layer when it opens, and back to where it was when the layer closes. */
function useFocusInside() {
  const ref = useRef<View | null>(null);
  useEffect(() => {
    if (Platform.OS !== 'web' || typeof document === 'undefined') return undefined;
    const before = document.activeElement as HTMLElement | null, node = ref.current as unknown as HTMLElement | null;
    node?.setAttribute?.('tabindex', '-1'); focusQuietly(node);
    return () => { setTimeout(() => before?.focus?.({ preventScroll: true }), 0); };
  }, []);
  return ref;
}

/** On the web, Space chooses an answer and the arrow keys move between answers in one group, as they do in any form. */
function chooseByKey(event: KeyboardEvent) {
  const node = event.target as HTMLElement | null, role = node?.getAttribute?.('role');
  if (!node || (role !== 'radio' && role !== 'checkbox' && role !== 'switch')) return;
  if (event.key === ' ') { event.preventDefault(); node.click(); return; }
  const step = event.key === 'ArrowDown' || event.key === 'ArrowRight' ? 1 : event.key === 'ArrowUp' || event.key === 'ArrowLeft' ? -1 : 0, group = role === 'radio' ? node.closest('[role="radiogroup"]') : null;
  if (!step || !group) return;
  const all = [...group.querySelectorAll<HTMLElement>('[role="radio"]')], to = all[(all.indexOf(node) + step + all.length) % all.length];
  event.preventDefault(); to?.focus(); to?.click();
}

type Turn = { from: StepId; to: StepId; forward: boolean; key: number };
const stepOf = (id: StepId) => STEPS[STEP_IDS.indexOf(id)];

/** `state` opens a step, a study (`study-hubal`), the list (`library`), a plan view (`plan-rules`) or the workout. */
function parseState(state: string | undefined) {
  const value = state ?? '', step = STEP_IDS.find((id) => id === value.split('-')[0]) ?? (value === 'workout' || value === 'confirm' ? 'begin' : null);
  const study = value.startsWith('study-') && isSourceId(value.slice(6)) ? (value.slice(6) as SourceId) : null;
  const view = value === 'plan-rules' ? 'rules' as const : value === 'plan-ahead' ? 'ahead' as const : 'moves' as const;
  return { step: step ?? (study || value === 'library' ? 'goal' as const : 'welcome' as const), under: study ? { kind: 'study' as const, id: study } : value === 'library' ? { kind: 'library' as const } : null, view, workout: value === 'workout', confirm: value === 'confirm' };
}

export function OnboardingSources({ initialState }: { initialState?: string }) {
  const fonts = useSourceFonts(), [look, setLook] = useState<Answers['look']>('standard');
  if (!fonts) return <View style={s.root} />;
  return <Ground ground="study" look={look}><Flow initialState={initialState} onLook={setLook} /></Ground>;
}

function Flow({ initialState, onLook }: { initialState?: string; onLook: (look: Answers['look']) => void }) {
  const start = useMemo(() => parseState(initialState), [initialState]), { calm } = useLook(), insets = useSafeAreaInsets();
  const [a, setA] = useState<Answers>(STEP_IDS.indexOf(start.step) > 2 || start.under ? SAMPLE : INITIAL), [edits, setEdits] = useState<Edits>({}), [step, setStep] = useState<StepId>(start.step), [turn, setTurn] = useState<Turn | null>(null), [height, setHeight] = useState(0);
  const [under, setUnder] = useState<Under | null>(start.under), [shown, setShown] = useState<Under | null>(start.under), [agreed, setAgreed] = useState(start.confirm || start.workout), [cleared, setCleared] = useState(false), [unwell, setUnwell] = useState(false), [confirm, setConfirm] = useState(start.confirm), [workout, setWorkout] = useState(start.workout), [returnTo, setReturnTo] = useState<StepId | null>(null), [sheet, setSheet] = useState<'keep' | 'sign-in' | null>(null), [kept, setKept] = useState<string | null>(null);
  const firstDay = upcoming(a, new Date(), 1)[0]?.label.split(',')[0] ?? 'later';
  // A doctor's yes covers the answers it was given for. If one of those changes, the question is asked again.
  const set = useCallback((patch: Partial<Answers>) => { if ('symptoms' in patch || 'condition' in patch || 'care' in patch || 'changing' in patch) setCleared(false); setA((x) => ({ ...x, ...patch })); }, []);
  useEffect(() => onLook(a.look), [a.look, onLook]);

  const screen = workout ? 'First workout' : sheet ? (sheet === 'keep' ? 'Keep your plan' : 'Sign in') : confirm ? 'Open the first workout' : under ? (under.kind === 'study' ? `Study: ${SOURCES.find((x) => x.id === under.id)?.name}` : under.kind === 'library' ? 'All sources' : 'Your answers') : stepOf(step).label;
  useEffect(() => {
    if (Platform.OS !== 'web' || typeof window === 'undefined' || !window.parent || typeof window.parent.postMessage !== 'function') return;
    window.parent.postMessage({ type: 'form-preview:screen', screen }, '*');
  }, [screen]);

  // Turning a page. The page left behind stays drawn until the turn is over; the new one can be used at once.
  const go = useCallback((to: StepId) => {
    setStep((from) => {
      if (from === to) return from;
      if (!calm) setTurn((x) => ({ from, to, forward: STEP_IDS.indexOf(to) > STEP_IDS.indexOf(from), key: (x?.key ?? 0) + 1 }));
      return to;
    });
  }, [calm]);
  useEffect(() => { if (!turn) return undefined; const timer = setTimeout(() => setTurn(null), TIME.lift + 60); return () => clearTimeout(timer); }, [turn]);
  // An answer opened from further on goes back to where it was opened from, not through every step again.
  const home = useCallback(() => { if (!returnTo) return false; go(returnTo); setReturnTo(null); return true; }, [returnTo, go]);
  const visit = useCallback((id: StepId) => { if (id !== step) { setReturnTo((x) => (x === id ? null : x ?? step)); go(id); } }, [step, go]);
  const back = useCallback(() => { if (home()) return; const i = STEP_IDS.indexOf(step); if (i > 0) go(STEP_IDS[i - 1]); }, [step, go, home]);
  const next = useCallback(() => { if (home()) return; const i = STEP_IDS.indexOf(step); if (i < STEP_IDS.length - 1) go(STEP_IDS[i + 1]); }, [step, go, home]);

  const beforeUnder = useRef<HTMLElement | null>(null), lift = useSharedValue(start.under ? 1 : 0), strip = SIZE.strip + insets.top, { large } = useLook(), peeks = height > 0 && !large, slim = height < SIZE.peekFrom || a.look === 'easy', edgeTall = (a.look === 'easy' ? SIZE.peekLarge : slim ? SIZE.peekSlim : SIZE.peek) + insets.bottom, peekFor = PEEKS[step], peek = peeks && peekFor ? edgeTall : 0, rise = height - peek - strip;
  const openUnder = useCallback((x: Under) => { if (Platform.OS === 'web' && typeof document !== 'undefined' && !beforeUnder.current) beforeUnder.current = document.activeElement as HTMLElement | null; setShown(x); setUnder(x); lift.value = withTiming(1, { duration: calm ? 0 : TIME.lift, easing: motionEasing.inOut }); }, [lift, calm]);
  const lower = useCallback(() => { setUnder(null); lift.value = withTiming(0, { duration: calm ? 0 : TIME.turn, easing: motionEasing.inOut }); }, [lift, calm]);
  // Once the page is back down, the study and its strip leave the tree, so nothing hidden can be reached.
  useEffect(() => { if (under || !shown) return undefined; const timer = setTimeout(() => setShown(null), calm ? 0 : TIME.turn + 40); return () => clearTimeout(timer); }, [under, shown, calm]);
  const isUnder = Boolean(under);
  useEffect(() => {
    if (Platform.OS !== 'web' || typeof document === 'undefined' || !document.getElementById) return;
    if (isUnder) { setTimeout(() => focusQuietly(document.querySelector<HTMLElement>('[data-testid="sources-back-to-page"]')), 0); }
    else if (beforeUnder.current) { const node = beforeUnder.current; beforeUnder.current = null; setTimeout(() => node.focus?.({ preventScroll: true }), 60); }
  }, [isUnder]);
  // Each new page is read from its title, so the keyboard and a screen reader never fall back to the top of the window.
  const opened = useRef(step);
  useEffect(() => {
    if (opened.current === step) return;
    opened.current = step;
    if (Platform.OS !== 'web' || typeof document === 'undefined' || !document.querySelector) return;
    const title = document.querySelector<HTMLElement>(`[data-testid="sources-step-${step}"] [role="heading"]`);
    if (title) { title.setAttribute('tabindex', '-1'); title.style.outline = 'none'; title.focus({ preventScroll: true }); }
  }, [step]);
  const openSource = useCallback((id: SourceId) => openUnder({ kind: 'study', id }), [openUnder]);
  const cover = useAnimatedStyle(() => ({ transform: [{ translateY: -lift.value * rise }], borderBottomLeftRadius: lift.value * R.sheet, borderBottomRightRadius: lift.value * R.sheet }), [rise]);
  const edge = useAnimatedStyle(() => ({ opacity: Math.min(1, Math.max(0, (lift.value - 0.02) * 9)) })), beneath = useAnimatedStyle(() => ({ flex: 1, opacity: Math.min(1, Math.max(0, (lift.value - 0.18) * 2.4)) })), teaser = useAnimatedStyle(() => ({ opacity: 1 - Math.min(1, lift.value * 7), transform: [{ translateY: -lift.value * 120 }] }));

  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (workout) setWorkout(false); else if (sheet) setSheet(null); else if (confirm) setConfirm(false); else if (under) lower(); else if (step !== 'welcome') back(); else return false;
      return true;
    });
    const escape = (event: KeyboardEvent) => { chooseByKey(event); if (event.key !== 'Escape') return; if (sheet) setSheet(null); else if (confirm) setConfirm(false); else if (under && !workout) lower(); };
    const web = Platform.OS === 'web' && typeof window !== 'undefined' && typeof window.addEventListener === 'function';
    if (web) window.addEventListener('keydown', escape);
    return () => { sub.remove(); if (web) window.removeEventListener('keydown', escape); };
  }, [workout, sheet, confirm, under, step, lower, back]);

  const props: StepProps = { a, set, edits, setEdits, onAnswers: () => openUnder({ kind: 'answers' }) }, peekId = peekFor?.(a) ?? null;
  const page = (id: StepId) => (
    <Page id={id} a={a} set={set} onBack={back} onNext={next} peek={peeks && PEEKS[id] ? edgeTall : 0} returning={returnTo !== null} agreed={agreed} setAgreed={setAgreed} hold={holdFirst(a) || unwell} cleared={cleared} setCleared={setCleared}
      onLibrary={() => openUnder({ kind: 'library' })} onAnswers={() => openUnder({ kind: 'answers' })} canStart={agreed && (!(holdFirst(a) || unwell) || cleared)} onStart={() => setConfirm(true)} onKeep={() => setSheet('keep')} keepLabel={kept ? null : `Keep it for ${firstDay}`} height={height}>
      {id === 'welcome' ? <Welcome height={height} onAccount={() => setSheet('sign-in')} /> : id === 'reading' ? <Reading {...props} /> : id === 'goal' ? <GoalStep {...props} /> : id === 'start' ? <StartStep {...props} /> : id === 'ahead' ? <Ahead />
        : id === 'week' ? <WeekStep {...props} /> : id === 'place' ? <PlaceStep {...props} /> : id === 'method' ? <Method {...props} /> : id === 'care' ? <CareStep {...props} /> : id === 'safety' ? <SafetyStep {...props} />
          : id === 'missed' ? <MissedStep {...props} /> : id === 'age' ? <AgeStep {...props} /> : id === 'plan' ? <PlanStep {...props} view={start.view} /> : <BeginStep {...props} onSafety={() => visit('safety')} unwell={unwell} kept={kept} onUnkeep={() => setKept(null)} />}
    </Page>
  );
  const covered = Boolean(under || confirm || workout || sheet), under0 = useInert(!under), page0 = useInert(covered);
  const visible = turn && turn.to === step ? [turn.from, step] : [step], hidden = covered;
  return (
    <SourceOpener value={openSource}>
      <View testID="onboarding-sources" style={s.root} onLayout={(e) => setHeight(e.nativeEvent.layout.height)}>
        <View ref={under0} style={StyleSheet.absoluteFill} accessibilityElementsHidden={!under} importantForAccessibility={under ? 'auto' : 'no-hide-descendants'} aria-hidden={!under}>
          <Light at={2} />
          <Reanimated.View style={beneath}>{shown?.kind === 'study' ? <StudyPage id={shown.id} a={a} onOpen={openSource} onLibrary={() => openUnder({ kind: 'library' })} top={strip} bottom={insets.bottom} />
            : shown?.kind === 'library' ? <Library onOpen={openSource} top={strip} bottom={insets.bottom} /> : shown ? <AnswerPage a={a} top={strip} bottom={insets.bottom} onGo={(id) => { lower(); visit(id); }} /> : null}</Reanimated.View>
        </View>
        <Reanimated.View style={[s.cover, { height: height ? height - peek : '100%' }, cover]}>
          <View ref={page0} style={height ? { height } : s.fill} pointerEvents={hidden ? 'none' : 'auto'} accessibilityElementsHidden={hidden} importantForAccessibility={hidden ? 'no-hide-descendants' : 'auto'} aria-hidden={hidden}>
            {visible.map((id) => <Sheet key={id} role={!turn || turn.to !== step ? 'still' : id === step ? 'in' : 'out'} turn={turn} height={height}>{page(id)}</Sheet>)}
          </View>
          {shown ? <Ground ground={stepOf(step).side} look={a.look}>
            <Reanimated.View style={[s.strip, { height: strip + S.s28, paddingTop: S.s28, top: rise - S.s28 }, edge]}><StripVeil /><Strip onPress={lower} label={step === 'plan' || step === 'begin' ? 'your plan' : stepOf(step).side === 'paper' && step !== 'reading' ? 'your question' : 'where you were'} top={insets.top} on={Boolean(under)} /></Reanimated.View>
          </Ground> : null}
        </Reanimated.View>
        {peek ? <Reanimated.View style={[s.peek, { height: peek, paddingBottom: insets.bottom }, teaser]} pointerEvents={hidden || turn ? 'none' : 'auto'} aria-hidden={hidden}>{(turn && !PEEKS[turn.from]) || (hidden && !under) ? null : <Peek key={peekId ?? 'none'} id={peekId} slim={slim} onPress={openSource} onAll={() => openUnder({ kind: 'library' })} off={hidden} />}</Reanimated.View> : null}
        {confirm ? <Ground ground="paper" look={a.look}><Rise onClose={() => setConfirm(false)} height={height}><ConfirmStart a={a} edits={edits} bottom={insets.bottom} onClose={() => setConfirm(false)} onStart={() => { setConfirm(false); setWorkout(true); }} /></Rise></Ground> : null}
        {sheet ? <Ground ground="paper" look={a.look}><Rise onClose={() => setSheet(null)} height={height}><KeepSheet mode={sheet} day={firstDay} bottom={insets.bottom} onClose={() => setSheet(null)} onKeep={() => { setKept(firstDay); setSheet(null); }} /></Rise></Ground> : null}
        {workout ? <Ground ground="deep" look={a.look}><View style={StyleSheet.absoluteFill}><Light at={1} /><Workout a={a} edits={edits} onUnwell={() => { setUnwell(true); setCleared(false); }} onClose={() => setWorkout(false)} top={insets.top + S.s8} bottom={insets.bottom} /></View></Ground> : null}
      </View>
    </SourceOpener>
  );
}

/** Two ways to turn. Same side: pages pass sideways. Crossing between paper and research: the cover lifts or comes down. */
function Sheet({ role, turn, height, children }: { role: 'still' | 'in' | 'out'; turn: Turn | null; height: number; children: ReactNode }) {
  const { width } = useWindowDimensions(), p = useSharedValue(role === 'in' ? 0 : 1), w = Math.min(width, SIZE.maxWidth);
  const crossing = turn ? stepOf(turn.from).side !== stepOf(turn.to).side : false, forward = turn?.forward ?? true, key = turn?.key ?? 0;
  useEffect(() => { if (role === 'still') { p.value = 1; return; } p.value = 0; p.value = withTiming(1, { duration: crossing ? TIME.lift : TIME.turn, easing: crossing ? motionEasing.inOut : motionEasing.sheet }); }, [role, key, crossing, p]);
  const style = useAnimatedStyle(() => {
    if (role === 'still') return { transform: [{ translateX: 0 }, { translateY: 0 }] };
    const q = p.value;
    if (crossing) {
      // Forward: the old cover lifts away and the new page is already lying under it. Back: the cover comes down again.
      if (forward) return { transform: [{ translateX: 0 }, { translateY: role === 'out' ? -q * height : (1 - q) * 36 }] };
      return { transform: [{ translateX: 0 }, { translateY: role === 'in' ? -(1 - q) * height : q * 36 }] };
    }
    const side = forward ? 1 : -1;
    return { transform: [{ translateX: role === 'in' ? side * (1 - q) * w : -side * q * w * 0.3 }, { translateY: 0 }] };
  }, [role, crossing, forward, height, w]);
  const above = role === 'still' || (crossing ? (forward ? role === 'out' : role === 'in') : role === 'in');
  // The page underneath sits in the shade of the one that moves over it, and comes into the light as it clears.
  const shade = useAnimatedStyle(() => ({ opacity: role === 'still' || above ? 0 : SHADE * (role === 'in' ? 1 - p.value : p.value) }), [role, above]);
  const lifted = above && role !== 'still', round = lifted && crossing ? { borderBottomLeftRadius: R.sheet, borderBottomRightRadius: R.sheet } : null, ref = useInert(role === 'out');
  return (
    <Reanimated.View style={[StyleSheet.absoluteFill, { zIndex: above ? 2 : 1 }, lifted && s.moving, lifted && EDGE, round, style]} pointerEvents={role === 'out' ? 'none' : 'auto'} aria-hidden={role === 'out'}>
      <View ref={ref} style={s.fill}>{children}</View>
      {role === 'still' ? null : <Reanimated.View pointerEvents="none" style={[StyleSheet.absoluteFill, s.shade, shade]} />}
    </Reanimated.View>
  );
}

/** The edge of the study, showing under the question. It follows the answer; a tap lifts the page off it. Before an answer it opens the whole list. */
function Peek({ id, slim, onPress, onAll, off }: { id: SourceId | null; slim: boolean; onPress: (id: SourceId) => void; onAll: () => void; off: boolean }) {
  const { palette: c, calm, easy } = useLook(), { width } = useWindowDimensions(), source = id ? sourceOf(id) : null, glance = source?.glance ?? null, p = useSharedValue(calm ? 1 : 0), tight = slim && (easy || width < SIZE.narrow);
  useEffect(() => { p.value = withTiming(1, { duration: calm ? 0 : TIME.lift, easing: motionEasing.out }); }, [p, calm]);
  const up = useAnimatedStyle(() => ({ transform: [{ translateY: (1 - p.value) * 40 }] })), name = source ? source.link ?? source.tag : 'See them all';
  const big = glance ? glance[0] : `${SOURCES.length} sources`, small = glance ? glance[1] : 'lie under these questions';
  return (
    <Reanimated.View style={[s.fill, up]}>
      <Pressable testID={source ? 'sources-peek' : 'sources-peek-all'} disabled={off} accessibilityRole="button" accessibilityLabel={source ? `${big}, ${small}. Open ${name}` : `${big} ${small}. ${name}`} onPress={() => (source ? onPress(source.id) : onAll())} style={({ pressed }) => [s.peekRow, pressed && { backgroundColor: c.pressed }]}>
        <Txt role="heading" tone="mark" style={tight ? s.fill : s.peekBig} numberOfLines={slim ? 1 : 2}>{big}</Txt>
        {tight ? <PageMark color={c.mark} /> : <View style={s.fill}>{slim ? null : <Txt role="meta" numberOfLines={source ? 2 : 1}>{small}</Txt>}<Label role="metaStrong" color={c.mark} lines={1} style={s.underline}>{name}</Label></View>}
        <Icon name="chevron-up" size="standard" color={c.mark} />
      </Pressable>
    </Reanimated.View>
  );
}

/** Paper above the edge, tall enough to cover the button it takes the place of. */
function StripVeil() { const { palette: c } = useLook(); return <View style={[StyleSheet.absoluteFill, { backgroundColor: c.page }]} />; }
function Strip({ onPress, label, top, on }: { onPress: () => void; label: string; top: number; on: boolean }) {
  const { palette: c, large } = useLook();
  return (
    <Pressable testID="sources-back-to-page" disabled={!on} accessibilityRole="button" accessibilityLabel={`Back to ${label}`} onPress={onPress} style={[s.stripButton, { backgroundColor: c.page, paddingTop: top }]}>
      <Icon name="chevron-down" size="standard" color={c.ink} /><Label color={c.ink} lines={1} style={s.stripText}>{large ? 'Back' : `Back to ${label}`}</Label>
    </Pressable>
  );
}

function Rise({ children, onClose, height }: { children: ReactNode; onClose: () => void; height: number }) {
  const { calm } = useLook(), p = useSharedValue(calm ? 1 : 0), inside = useFocusInside();
  useEffect(() => { p.value = withTiming(1, { duration: calm ? 0 : TIME.turn, easing: motionEasing.sheet }); }, [p, calm]);
  const sheet = useAnimatedStyle(() => ({ transform: [{ translateY: (1 - p.value) * 360 }] })), veil = useAnimatedStyle(() => ({ opacity: p.value * 0.5 }));
  return (
    <View style={[StyleSheet.absoluteFill, s.rise]}>
      <Reanimated.View style={[StyleSheet.absoluteFill, s.veil, veil]}><Pressable style={s.fill} accessibilityLabel="Close" onPress={onClose} /></Reanimated.View>
      <Reanimated.View style={[{ maxHeight: height * 0.9 }, sheet]}><View ref={inside} style={s.riseIn}>{children}</View></Reanimated.View>
    </View>
  );
}

type PageProps = { id: StepId; a: Answers; set: (patch: Partial<Answers>) => void; onBack: () => void; onNext: () => void; /** How much of the study's edge shows under this page. */ peek: number; returning: boolean; agreed: boolean; setAgreed: (x: boolean) => void; /** The first workout waits for a doctor's word. */ hold: boolean; cleared: boolean; setCleared: (x: boolean) => void; onLibrary: () => void; onAnswers: () => void; canStart: boolean; onStart: () => void; onKeep: () => void; keepLabel: string | null; height: number; children: ReactNode };
function Page(props: PageProps) {
  return <Ground ground={stepOf(props.id).side} look={props.a.look}><PageBody {...props} /></Ground>;
}
function PageBody({ id, a, set, onBack, onNext, peek, returning, agreed, setAgreed, hold, cleared, setCleared, onLibrary, onAnswers, canStart, onStart, onKeep, keepLabel, children, height }: PageProps) {
  const { palette: c, large, easy, calm } = useLook(), insets = useSafeAreaInsets(), index = STEP_IDS.indexOf(id), missing = ready(id, a), note = missing, paper = stepOf(id).side === 'paper', inline = large, short = height > 0 && height < 620;
  const scroll = useRef<ScrollView | null>(null), at = useRef(0);
  // On a small phone an answer can open below the fold. The page then moves just far enough to show all of it.
  const reveal = useCallback((box: Box | null) => {
    const view = scroll.current as unknown as Box | null;
    if (!box?.measureInWindow || !view?.measureInWindow) return;
    view.measureInWindow((_x, top, _w, tall) => box.measureInWindow((_bx, y, _bw, h) => {
      const by = Math.min(y + h + S.s8 - (top + tall), y - top - S.s8);
      if (by > 0) scroll.current?.scrollTo({ y: at.current + by, animated: !calm });
    }));
  }, [calm]);
  const footer = (
    <View style={[s.footer, { paddingBottom: (peek ? 0 : insets.bottom) + S.s12, backgroundColor: inline || id === 'welcome' ? 'transparent' : c.page }]}>
      {paper && index >= 5 && id !== 'plan' && id !== 'begin' && !(short && missing) ? <PlanLine a={a} onPress={onAnswers} /> : null}
      {id === 'begin' && hold ? <Check on={cleared} onPress={() => setCleared(!cleared)} text={holdFirst(a) ? 'A doctor has told me I can start' : 'I feel well again, or a doctor has said I can start'} testID="sources-cleared" /> : null}
      {id === 'begin' ? <Check on={agreed} onPress={() => setAgreed(!agreed)} text="I understand this is general guidance, not medical care" testID="sources-agree" /> : null}
      {note ? <Txt role="meta" tone="soft" center accessibilityLiveRegion="polite">{note}</Txt> : null}
      <View style={s.footerRow}>
        {OPTIONAL.includes(id) && missing ? <Button label="Skip" kind="plain" onPress={onNext} testID="sources-skip" /> : null}
        <View style={s.fill}>{id === 'begin' ? <Button label="First workout" icon="arrow-right" disabled={!canStart} onPress={onStart} testID="sources-first-workout" />
          : <Button label={returning ? 'Done' : id === 'welcome' ? 'Begin' : id === 'plan' ? 'This looks right' : 'Continue'} icon={returning ? 'check' : 'arrow-right'} disabled={Boolean(missing)} onPress={onNext} testID="sources-continue" />}</View>
      </View>
      {id === 'begin' && keepLabel ? <Button label={keepLabel} kind="plain" onPress={onKeep} testID="sources-keep" /> : null}
    </View>
  );
  return (
    <View style={peek ? [s.pageShort, { marginBottom: peek }] : s.fill} testID={`sources-step-${id}`}>
      <Light at={index} />
      <View style={[s.header, { paddingTop: insets.top + S.s4 }]}>
        <View style={s.headerRow}>
          {index > 0 ? <Pressable testID="sources-back" accessibilityRole="button" accessibilityLabel="Back" onPress={onBack} style={s.icon}><Icon name="arrow-left" size="standard" color={c.ink} /></Pressable> : <Label role="heading" color={c.ink} style={s.name}>form</Label>}
          <View style={s.fill} accessible={index > 0} accessibilityRole="progressbar" accessibilityLabel={`${stepOf(id).label}, ${index} of ${STEPS.length - 1}`} aria-valuemin={0} aria-valuemax={STEPS.length - 1} aria-valuenow={index}>
            {index > 0 ? <View style={s.progressRow}><View style={[s.progress, { backgroundColor: c.ghost }]}><View style={[s.progressFill, { backgroundColor: c.mark, width: `${(index / (STEPS.length - 1)) * 100}%` }]} /></View>{large ? null : <Txt role="tick" tone="soft">{`${index} of ${STEPS.length - 1}`}</Txt>}</View> : null}
          </View>
          <Pressable testID="sources-text-size" accessibilityRole="switch" aria-checked={easy} accessibilityLabel="Easier to see" onPress={() => set({ look: easy ? 'standard' : 'easy' })} style={s.icon}><Label role="heading" color={c.ink} style={easy ? s.underline : undefined}>Aa</Label></Pressable>
          <Pressable testID="sources-library-open" accessibilityRole="button" accessibilityLabel={`All ${SOURCES.length} sources`} onPress={onLibrary} style={s.icon}><PageMark color={c.ink} size={S.s24} /></Pressable>
        </View>
      </View>
      <ScrollView ref={scroll} onScroll={(e) => { at.current = e.nativeEvent.contentOffset.y; }} scrollEventThrottle={32} testID={`sources-scroll-${id}`} style={s.fill} contentContainerStyle={s.scroll} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
        <View style={s.content}><Reveal value={reveal}><EdgeBelow value={peek > 0}>{children}</EdgeBelow></Reveal></View>
        {inline ? footer : null}
      </ScrollView>
      {inline ? null : footer}
    </View>
  );
}

function AnswerPage({ a, top, bottom, onGo }: { a: Answers; top: number; bottom: number; onGo: (id: StepId) => void }) {
  const { palette: c } = useLook(), title = <T extends string>(list: readonly { id: T; title: string }[], id: T | null) => list.find((x) => x.id === id)?.title ?? 'Skipped';
  const rows: [StepId, string, string][] = [
    ['goal', 'What it is for', title(GOALS, a.goal)], ['start', 'Training now', title(STARTS, a.start)], ['week', 'Your week', `${spokenDays(a.days)}, ${a.minutes} minutes`],
    ['place', 'Place and equipment', [title(PLACES, a.place), ...(a.place === 'gym' ? [] : a.gear.map((g) => title(GEAR, g).toLowerCase()))].join(', ')],
    ['care', 'Careful with', a.care.length ? `${a.care.map((x) => title(CARE, x)).join(', ')}${a.changing === 'no' ? '' : a.changing === null ? '. Not said whether it is new' : '. Check first'}` : a.careNone ? 'Nothing right now' : 'Not answered'],
    ['safety', 'Safety questions', a.symptoms === null || a.condition === null ? 'Not answered' : a.symptoms || a.condition ? 'Check first' : 'Answered'], ['age', 'Age', a.age ? title(AGES, a.age) : 'Not answered'], ['reading', 'Reading comfort', a.look === 'easy' ? 'Easier to see' : 'Standard'],
  ];
  return (
    <ScrollView testID="sources-answers" style={s.fill} contentContainerStyle={{ paddingTop: top + S.s16, paddingBottom: bottom + S.s32, paddingHorizontal: S.s24 }}>
      <Txt role="title" accessibilityRole="header">What you have told us</Txt><Txt tone="soft">Tap any answer to change it. The others stay as they are.</Txt>
      <View style={s.rows}>{rows.map(([id, label, value]) => <Pressable key={id} testID={`sources-answer-${id}`} accessibilityRole="button" accessibilityLabel={`${label}: ${value}. Change`} onPress={() => onGo(id)} style={({ pressed }) => [s.row, pressed && { backgroundColor: c.raised }]}><View style={s.fill}><Txt role="meta" tone="soft">{label}</Txt><Txt role="heading">{value}</Txt></View><Icon name="pencil" size="inline" color={c.mark} /></Pressable>)}</View>
    </ScrollView>
  );
}

const s = StyleSheet.create({
  root: { flex: 1, overflow: 'hidden', backgroundColor: STUDY.page }, fill: { flex: 1 }, cover: { position: 'absolute', top: 0, left: 0, right: 0, overflow: 'hidden' }, underline: { textDecorationLine: 'underline' },
  stripButton: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: S.s8, paddingHorizontal: S.s24 }, stripText: { flexShrink: 1 },
  strip: { position: 'absolute', left: 0, right: 0, overflow: 'hidden', borderBottomLeftRadius: R.sheet, borderBottomRightRadius: R.sheet }, pageShort: { flex: 1, overflow: 'hidden', borderBottomLeftRadius: R.sheet, borderBottomRightRadius: R.sheet },
  peek: { position: 'absolute', left: 0, right: 0, bottom: 0, overflow: 'hidden' }, peekRow: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: S.s14, paddingHorizontal: S.s24 }, peekBig: { maxWidth: SIZE.peekFigure },
  shade: { backgroundColor: SHADOW }, moving: { overflow: 'hidden' },
  rise: { justifyContent: 'flex-end' }, riseIn: { flexShrink: 1, outlineWidth: 0, outlineColor: 'transparent' }, veil: { backgroundColor: SHADOW },
  header: { paddingHorizontal: S.s12 }, headerRow: { flexDirection: 'row', alignItems: 'center', minHeight: SIZE.target }, icon: { width: SIZE.target, height: SIZE.target, alignItems: 'center', justifyContent: 'center' }, name: { paddingLeft: S.s12 },
  progressRow: { flexDirection: 'row', alignItems: 'center', gap: S.s10, paddingHorizontal: S.s6 }, progress: { flex: 1, height: SIZE.progress, borderRadius: R.full }, progressFill: { height: '100%', borderRadius: R.full },
  scroll: { flexGrow: 1, paddingBottom: S.s16 }, content: { flexGrow: 1, paddingHorizontal: SIZE.gutter, paddingTop: S.s12, gap: S.s20 },
  footer: { paddingHorizontal: SIZE.gutter, paddingTop: S.s8, gap: S.s6 }, footerRow: { flexDirection: 'row', alignItems: 'center', gap: S.s8 },
  rows: { marginTop: S.s16, marginHorizontal: -S.s12 }, row: { minHeight: SIZE.day, borderRadius: R.field, paddingHorizontal: S.s12, paddingVertical: S.s8, flexDirection: 'row', alignItems: 'center', gap: S.s12 },
});
